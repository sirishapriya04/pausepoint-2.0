const DEFAULT_API_BASE = "https://pausepoint-api.onrender.com";
const RETRY_ALARM_NAME = "pausepoint-flush-queue";

// ------------------------------
// API BASE URL HELPER
// ------------------------------

async function getApiUrl() {
  const { apiBaseUrl } = await chrome.storage.local.get("apiBaseUrl");
  const base = (apiBaseUrl || DEFAULT_API_BASE).replace(/\/+$/, "");
  return `${base}/api`;
}

// Schedule periodic retry queue flush
chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create(RETRY_ALARM_NAME, { periodInMinutes: 1 });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === RETRY_ALARM_NAME) {
    flushPendingQueue().catch(() => {});
  }
});

// ------------------------------
// MESSAGE LISTENER
// ------------------------------

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const handle = async () => {
    switch (message.type) {
      case "LOGIN":
        return loginUser(message.email, message.password);

      case "SYNC_AUTH":
        return syncAuthFromWebApp(message);

      case "LOGOUT":
        await chrome.storage.local.remove([
          "token",
          "user",
          "videosCache",
          "videosCacheAt"
        ]);
        return { success: true };

      case "GET_AUTH_STATUS": {
        const data = await chrome.storage.local.get([
          "token",
          "user",
          "pendingQueue",
          "apiBaseUrl"
        ]);
        return {
          success: true,
          loggedIn: Boolean(data.token),
          user: data.user || null,
          pendingCount: (data.pendingQueue || []).length,
          apiBaseUrl: data.apiBaseUrl || DEFAULT_API_BASE
        };
      }

      case "SET_API_URL": {
        const cleaned = String(message.apiBaseUrl || DEFAULT_API_BASE)
          .trim()
          .replace(/\/+$/, "");
        await chrome.storage.local.set({
          apiBaseUrl: cleaned,
          videosCache: null,
          videosCacheAt: 0
        });
        return { success: true, apiBaseUrl: cleaned };
      }

      case "TRACK_PROGRESS":
        return saveVideoProgress(message);

      case "GET_VIDEO_PROGRESS":
        return getVideoProgress(message.youtubeId);

      case "ADD_VIDEO":
        return addSelectedVideo(message);

      case "FLUSH_QUEUE":
        return flushPendingQueue();

      default:
        return { success: false, message: "Unknown message type." };
    }
  };

  handle()
    .then(sendResponse)
    .catch((error) => {
      console.error("PausePoint background error:", error);
      sendResponse({
        success: false,
        message: error.message || "Unexpected extension error."
      });
    });

  return true;
});

// ------------------------------
// AUTHENTICATION
// ------------------------------

async function loginUser(email, password) {
  const apiUrl = await getApiUrl();

  const response = await fetch(`${apiUrl}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });

  const data = await response.json();

  if (!response.ok || !data.success || !data.token) {
    throw new Error(data.message || "Login failed.");
  }

  await chrome.storage.local.set({
    token: data.token,
    user: data.user,
    videosCache: null,
    videosCacheAt: 0
  });

  // Flush any queued offline checkpoints right after login
  flushPendingQueue().catch(() => {});

  return {
    success: true,
    message: "Login successful!",
    user: data.user
  };
}

async function syncAuthFromWebApp({ token, user, apiUrl }) {
  const update = {
    token,
    user,
    videosCache: null,
    videosCacheAt: 0
  };
  if (apiUrl) {
    update.apiBaseUrl = String(apiUrl).replace(/\/api\/?$/, "").replace(/\/+$/, "");
  }
  await chrome.storage.local.set(update);
  flushPendingQueue().catch(() => {});
  return { success: true };
}

async function handleUnauthorized() {
  await chrome.storage.local.remove([
    "token",
    "user",
    "videosCache",
    "videosCacheAt"
  ]);
}

// ------------------------------
// FETCH SAVED VIDEOS (cached 30s)
// ------------------------------

async function getSavedVideos(token, forceRefresh = false) {
  const stored = await chrome.storage.local.get(["videosCache", "videosCacheAt"]);

  if (
    !forceRefresh &&
    Array.isArray(stored.videosCache) &&
    Date.now() - (stored.videosCacheAt || 0) < 30000
  ) {
    return stored.videosCache;
  }

  const apiUrl = await getApiUrl();
  const response = await fetch(`${apiUrl}/videos`, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` }
  });

  if (response.status === 401) {
    await handleUnauthorized();
    throw new Error("Session expired. Please login again.");
  }

  const data = await response.json();
  if (!response.ok || data.success === false) {
    throw new Error(data.message || "Could not fetch saved videos.");
  }

  const videos = data.videos || [];
  await chrome.storage.local.set({
    videosCache: videos,
    videosCacheAt: Date.now()
  });

  return videos;
}

// ------------------------------
// GET PROGRESS FOR ONE VIDEO
// ------------------------------

async function getVideoProgress(youtubeId) {
  const { token } = await chrome.storage.local.get("token");
  if (!token) {
    return {
      success: false,
      needsLogin: true,
      message: "Please login first."
    };
  }

  const videos = await getSavedVideos(token, true);
  const video = videos.find((item) => item.youtubeVideoId === youtubeId);

  if (!video) {
    return {
      success: false,
      notSaved: true,
      message: "This video is not in your PausePoint study library."
    };
  }

  return { success: true, video };
}

// ------------------------------
// EXPLICITLY ADD SELECTED VIDEO
// ------------------------------

async function addSelectedVideo({ youtubeId, title, channel, durationSeconds }) {
  const { token } = await chrome.storage.local.get("token");
  if (!token) {
    throw new Error("Please login to PausePoint first.");
  }

  const apiUrl = await getApiUrl();
  const response = await fetch(`${apiUrl}/videos`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      youtubeUrl: `https://www.youtube.com/watch?v=${youtubeId}`,
      title,
      channel: channel || "",
      durationSeconds: Number(durationSeconds || 0)
    })
  });

  if (response.status === 401) {
    await handleUnauthorized();
    throw new Error("Session expired. Please login again.");
  }

  const data = await response.json();
  if (!response.ok || data.success === false) {
    throw new Error(data.message || "Could not add video.");
  }

  await chrome.storage.local.set({ videosCacheAt: 0 });
  return {
    success: true,
    message: "Added to PausePoint! Tracking enabled.",
    video: data.video
  };
}

// ------------------------------
// OFFLINE RETRY QUEUE
// ------------------------------

async function enqueueProgress(item) {
  const { pendingQueue = [] } = await chrome.storage.local.get("pendingQueue");
  // Deduplicate by youtubeId, keeping the furthest/latest checkpoint
  const filtered = pendingQueue.filter((q) => q.youtubeId !== item.youtubeId);
  filtered.push({
    ...item,
    queuedAt: Date.now(),
    attempts: (item.attempts || 0) + 1
  });
  await chrome.storage.local.set({ pendingQueue: filtered.slice(-50) });
}

async function flushPendingQueue() {
  const { token, pendingQueue = [] } = await chrome.storage.local.get([
    "token",
    "pendingQueue"
  ]);

  if (!token || pendingQueue.length === 0) {
    return { success: true, flushed: 0, remaining: pendingQueue.length };
  }

  const remaining = [];
  let flushed = 0;

  for (const item of pendingQueue) {
    try {
      const result = await sendProgressToApi(token, item);
      if (result.success || result.notSaved) {
        flushed += 1;
      } else {
        remaining.push(item);
      }
    } catch (err) {
      if (err.isAuthError) {
        // Keep queue until user signs back in
        remaining.push(item);
      } else if ((item.attempts || 0) < 10) {
        remaining.push({ ...item, attempts: (item.attempts || 0) + 1 });
      }
    }
  }

  await chrome.storage.local.set({ pendingQueue: remaining });
  return { success: true, flushed, remaining: remaining.length };
}

// ------------------------------
// SEND PROGRESS TO BACKEND
// (ONLY tracks explicitly saved videos!)
// ------------------------------

async function sendProgressToApi(token, message) {
  const videos = await getSavedVideos(token);
  const savedVideo = videos.find((v) => v.youtubeVideoId === message.youtubeId);

  // Explicit opt-in privacy: NEVER auto-store untracked videos (music/entertainment)
  if (!savedVideo) {
    return {
      success: false,
      notSaved: true,
      message: "Video not saved in PausePoint (auto-tracking skipped)."
    };
  }

  const apiUrl = await getApiUrl();
  const response = await fetch(`${apiUrl}/videos/${savedVideo._id}/progress`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      positionSeconds: Math.floor(message.positionSeconds),
      durationSeconds: Math.floor(message.durationSeconds),
      watchedDeltaSeconds: Number(message.watchedDeltaSeconds || 0)
    })
  });

  if (response.status === 401) {
    await handleUnauthorized();
    const err = new Error("Session expired. Please login again.");
    err.isAuthError = true;
    throw err;
  }

  const data = await response.json();
  if (!response.ok || data.success === false) {
    throw new Error(data.message || "Progress update failed.");
  }

  // Update cached video entry in place
  const updatedVideos = videos.map((v) =>
    v._id === savedVideo._id ? data.video : v
  );
  await chrome.storage.local.set({
    videosCache: updatedVideos,
    videosCacheAt: Date.now()
  });

  return {
    success: true,
    message: "Progress saved!",
    video: data.video
  };
}

async function saveVideoProgress(message) {
  const { token } = await chrome.storage.local.get("token");
  if (!token) {
    return {
      success: false,
      needsLogin: true,
      message: "Please login to PausePoint first."
    };
  }

  try {
    const result = await sendProgressToApi(token, message);
    // opportunistically flush any previously queued checkpoints
    flushPendingQueue().catch(() => {});
    return result;
  } catch (error) {
    if (!error.isAuthError) {
      await enqueueProgress({
        youtubeId: message.youtubeId,
        positionSeconds: message.positionSeconds,
        durationSeconds: message.durationSeconds,
        watchedDeltaSeconds: message.watchedDeltaSeconds || 0
      });
      return {
        success: false,
        queued: true,
        message: "Offline — progress queued and will retry automatically."
      };
    }
    throw error;
  }
}

console.log("PausePoint 2.0 background service worker ready");
