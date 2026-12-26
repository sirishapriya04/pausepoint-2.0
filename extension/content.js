console.log("PausePoint 2.0 tracking & resume active");

let currentVideoId = null;
let attachedVideo = null;
let lastSentTime = -1;
let lastSentWallTime = 0;

// ------------------------------
// YOUTUBE HELPERS
// ------------------------------

function getVideoId() {
  try {
    const url = new URL(window.location.href);

    if (url.hostname === "youtu.be") {
      const id = url.pathname.slice(1).split("/")[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }

    const v = url.searchParams.get("v");
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) {
      return v;
    }

    const parts = url.pathname.split("/");
    if (["shorts", "embed", "live"].includes(parts[1]) && parts[2]) {
      return /^[a-zA-Z0-9_-]{11}$/.test(parts[2]) ? parts[2] : null;
    }

    return null;
  } catch {
    return null;
  }
}

function getVideoPlayer() {
  return document.querySelector("video.html5-main-video") || document.querySelector("video");
}

function getVideoMetadata() {
  const titleEl =
    document.querySelector("h1.ytd-watch-metadata yt-formatted-string") ||
    document.querySelector("h1.title yt-formatted-string") ||
    document.querySelector("meta[name='title']");
  const channelEl =
    document.querySelector("#owner #channel-name a") ||
    document.querySelector("ytd-channel-name a");

  const rawTitle =
    titleEl?.textContent?.trim() ||
    titleEl?.getAttribute?.("content")?.trim() ||
    document.title.replace(/\s*-\s*YouTube$/i, "").trim();

  const channel = channelEl?.textContent?.trim() || "";
  const video = getVideoPlayer();
  const durationSeconds =
    video && Number.isFinite(video.duration) && video.duration > 0
      ? Math.floor(video.duration)
      : 0;

  return {
    youtubeId: getVideoId(),
    title: rawTitle,
    channel,
    durationSeconds
  };
}

// ------------------------------
// PROGRESS SENDING
// ------------------------------

function sendProgress(video, force = false) {
  const youtubeId = getVideoId();
  if (!youtubeId || !video) return;

  const positionSeconds = Math.floor(video.currentTime);
  const durationSeconds = Math.floor(video.duration);

  if (
    !Number.isFinite(positionSeconds) ||
    !Number.isFinite(durationSeconds) ||
    durationSeconds <= 0 ||
    positionSeconds < 0
  ) {
    return;
  }

  // Skip tiny duplicate updates unless forced (pause/ended/unload)
  if (!force && Math.abs(positionSeconds - lastSentTime) < 5) {
    return;
  }

  const now = Date.now();
  const elapsedSec =
    lastSentWallTime > 0 ? Math.min(30, Math.round((now - lastSentWallTime) / 1000)) : 0;

  // Estimate real watch delta (only count forward playback while watching)
  const watchedDeltaSeconds =
    !video.paused && elapsedSec > 0
      ? elapsedSec
      : positionSeconds > lastSentTime && positionSeconds - lastSentTime <= 30
        ? positionSeconds - lastSentTime
        : 0;

  lastSentTime = positionSeconds;
  lastSentWallTime = now;

  try {
    chrome.runtime.sendMessage(
      {
        type: "TRACK_PROGRESS",
        youtubeId,
        positionSeconds,
        durationSeconds,
        watchedDeltaSeconds
      },
      (response) => {
        if (chrome.runtime.lastError) {
          return;
        }
        if (response?.success) {
          console.log("PausePoint: saved", `${positionSeconds}s / ${durationSeconds}s`);
        }
      }
    );
  } catch {
    // Extension context invalidated after reload — ignore gracefully
  }
}

// ------------------------------
// ATTACH PLAYER EVENTS
// ------------------------------

function attachPlayerListeners(video) {
  if (!video || video === attachedVideo) return;
  attachedVideo = video;

  video.addEventListener("play", () => {
    lastSentWallTime = Date.now();
  });

  video.addEventListener("pause", () => {
    if (getVideoId() === currentVideoId) {
      sendProgress(video, true);
    }
  });

  video.addEventListener("ended", () => {
    if (getVideoId() === currentVideoId) {
      sendProgress(video, true);
    }
  });
}

function handleNavigationCheck() {
  const youtubeId = getVideoId();
  if (!youtubeId) {
    currentVideoId = null;
    return;
  }

  if (youtubeId !== currentVideoId) {
    // Flush previous video progress before switching if player exists
    const prevVideo = getVideoPlayer();
    if (currentVideoId && prevVideo && !prevVideo.paused) {
      lastSentTime = -1;
    }

    currentVideoId = youtubeId;
    lastSentTime = -1;
    lastSentWallTime = Date.now();
    attachedVideo = null;
    console.log("PausePoint: detected video", youtubeId);
  }

  const video = getVideoPlayer();
  if (video) {
    attachPlayerListeners(video);
  }
}

// Periodic tracking every 10 seconds while video is playing
setInterval(() => {
  handleNavigationCheck();
  const video = getVideoPlayer();
  if (video && currentVideoId && !video.paused && !video.ended) {
    sendProgress(video, false);
  }
}, 10000);

// Fast SPA navigation detection (YouTube navigates without full page reload)
window.addEventListener("yt-navigate-finish", () => {
  setTimeout(handleNavigationCheck, 300);
});
setInterval(handleNavigationCheck, 1500);

// Save progress when tab is hidden, switched, or browser closes
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    const video = getVideoPlayer();
    if (video && currentVideoId) {
      sendProgress(video, true);
    }
  }
});

window.addEventListener("pagehide", () => {
  const video = getVideoPlayer();
  if (video && currentVideoId) {
    sendProgress(video, true);
  }
});

window.addEventListener("beforeunload", () => {
  const video = getVideoPlayer();
  if (video && currentVideoId) {
    sendProgress(video, true);
  }
});

// ------------------------------
// MESSAGE HANDLERS FROM POPUP
// ------------------------------

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "GET_CURRENT_VIDEO_INFO") {
    sendResponse({
      success: true,
      ...getVideoMetadata()
    });
    return;
  }

  if (message.type === "RESUME_VIDEO") {
    const video = getVideoPlayer();
    const currentId = getVideoId();

    if (!video) {
      sendResponse({
        success: false,
        message: "YouTube video player not found."
      });
      return;
    }

    if (message.youtubeId && message.youtubeId !== currentId) {
      sendResponse({
        success: false,
        message: "The open YouTube video does not match the saved video."
      });
      return;
    }

    const targetPosition = Number(message.positionSeconds);
    if (!Number.isFinite(targetPosition) || targetPosition < 0) {
      sendResponse({
        success: false,
        message: "Invalid saved video position."
      });
      return;
    }

    const performSeek = () => {
      try {
        const safePosition = Number.isFinite(video.duration)
          ? Math.min(targetPosition, video.duration)
          : targetPosition;
        video.currentTime = safePosition;
        lastSentTime = Math.floor(safePosition);
        lastSentWallTime = Date.now();

        video
          .play()
          .then(() => {
            sendResponse({
              success: true,
              message: "Resumed right where you left off!"
            });
          })
          .catch(() => {
            sendResponse({
              success: true,
              message: "Timestamp restored. Press Play to continue."
            });
          });
      } catch (err) {
        sendResponse({
          success: false,
          message: "Unable to seek video: " + err.message
        });
      }
    };

    if (video.readyState >= 1) {
      performSeek();
    } else {
      video.addEventListener("loadedmetadata", performSeek, { once: true });
    }

    return true;
  }
});
