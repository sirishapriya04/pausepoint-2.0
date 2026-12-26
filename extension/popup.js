const DASHBOARD_URL = "https://pausepoint-2-0.vercel.app";

const loginForm = document.getElementById("loginForm");
const loginSection = document.getElementById("loginSection");
const userSection = document.getElementById("userSection");
const statusText = document.getElementById("status");
const loginButton = document.getElementById("loginButton");

const userAvatar = document.getElementById("userAvatar");
const userName = document.getElementById("userName");
const userEmail = document.getElementById("userEmail");
const logoutButton = document.getElementById("logoutButton");
const queueNotice = document.getElementById("queueNotice");
const openDashboardBtn = document.getElementById("openDashboardBtn");

// Add video elements
const addVideoSection = document.getElementById("addVideoSection");
const currentVideoTitle = document.getElementById("currentVideoTitle");
const currentVideoChannel = document.getElementById("currentVideoChannel");
const addVideoButton = document.getElementById("addVideoButton");

// Resume elements
const resumeSection = document.getElementById("resumeSection");
const videoThumbnail = document.getElementById("videoThumbnail");
const videoTitle = document.getElementById("videoTitle");
const lastPosition = document.getElementById("lastPosition");
const progressBar = document.getElementById("progressBar");
const progressText = document.getElementById("progressText");
const resumeButton = document.getElementById("resumeButton");

// Settings
const apiUrlInput = document.getElementById("apiUrlInput");
const saveApiUrlBtn = document.getElementById("saveApiUrlBtn");

let currentTabId = null;
let currentYouTubeId = null;
let currentSavedPosition = 0;
let pendingVideoMeta = null;

document.addEventListener("DOMContentLoaded", checkLogin);

function checkLogin() {
  chrome.runtime.sendMessage({ type: "GET_AUTH_STATUS" }, (response) => {
    if (chrome.runtime.lastError) {
      statusText.textContent = chrome.runtime.lastError.message;
      return;
    }

    if (response?.apiBaseUrl) {
      apiUrlInput.value = response.apiBaseUrl;
    }

    if (response?.pendingCount > 0) {
      queueNotice.textContent = `${response.pendingCount} offline progress update(s) queued for retry.`;
      queueNotice.classList.remove("hidden");
    } else {
      queueNotice.classList.add("hidden");
    }

    if (response?.loggedIn) {
      showUser(response.user);
    } else {
      showLogin();
    }
  });
}

loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  loginButton.disabled = true;
  loginButton.textContent = "Logging in...";
  statusText.textContent = "";

  chrome.runtime.sendMessage({ type: "LOGIN", email, password }, (response) => {
    loginButton.disabled = false;
    loginButton.textContent = "Login";

    if (chrome.runtime.lastError) {
      statusText.textContent = chrome.runtime.lastError.message;
      return;
    }

    if (response?.success) {
      loginForm.reset();
      statusText.textContent = "Logged in successfully!";
      showUser(response.user);
    } else {
      statusText.textContent = response?.message || "Login failed.";
    }
  });
});

function showUser(user) {
  loginSection.classList.add("hidden");
  userSection.classList.remove("hidden");

  userAvatar.textContent = (user?.name || "U").charAt(0).toUpperCase();
  userName.textContent = user?.name || "Learner";
  userEmail.textContent = user?.email || "";

  loadCurrentTabVideo();
}

function showLogin() {
  userSection.classList.add("hidden");
  loginSection.classList.remove("hidden");
  resumeSection.classList.add("hidden");
  addVideoSection.classList.add("hidden");
}

function getYouTubeId(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname === "youtu.be") {
      return parsed.pathname.slice(1).split("/")[0];
    }
    const v = parsed.searchParams.get("v");
    if (v) return v;
    const parts = parsed.pathname.split("/");
    if (["shorts", "embed", "live"].includes(parts[1])) {
      return parts[2];
    }
    return null;
  } catch {
    return null;
  }
}

function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function loadCurrentTabVideo() {
  resumeSection.classList.add("hidden");
  addVideoSection.classList.add("hidden");
  statusText.textContent = "";

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (chrome.runtime.lastError || !tabs.length) {
      statusText.textContent = "Could not detect active tab.";
      return;
    }

    const tab = tabs[0];
    const youtubeId = getYouTubeId(tab.url || "");
    if (!youtubeId) {
      statusText.textContent = "Open any YouTube video to track or resume.";
      return;
    }

    currentTabId = tab.id;
    currentYouTubeId = youtubeId;
    statusText.textContent = "Checking your PausePoint library...";

    chrome.runtime.sendMessage(
      { type: "GET_VIDEO_PROGRESS", youtubeId },
      (response) => {
        if (chrome.runtime.lastError) {
          statusText.textContent = chrome.runtime.lastError.message;
          return;
        }

        if (response?.needsLogin) {
          showLogin();
          statusText.textContent = response.message;
          return;
        }

        if (response?.success && response.video) {
          renderTrackedVideo(response.video, youtubeId);
          return;
        }

        if (response?.notSaved) {
          renderAddVideoPrompt(tab, youtubeId);
          return;
        }

        statusText.textContent = response?.message || "Could not load video info.";
      }
    );
  });
}

function renderTrackedVideo(video, youtubeId) {
  currentSavedPosition = video.lastPositionSeconds || 0;
  videoTitle.textContent = video.title;
  videoThumbnail.src =
    video.thumbnail || `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;

  const percentage = Math.min(100, Number(video.progressPercent || 0));
  progressBar.style.width = `${percentage}%`;
  progressText.textContent = `${percentage.toFixed(1)}% completed`;

  if (currentSavedPosition > 0) {
    lastPosition.textContent = `Last watched: ${formatTime(currentSavedPosition)}`;
    resumeButton.textContent = `Resume from ${formatTime(currentSavedPosition)}`;
    resumeButton.disabled = false;
  } else {
    lastPosition.textContent = "Ready to track — press Play on YouTube.";
    resumeButton.textContent = "Tracking Active";
    resumeButton.disabled = true;
  }

  resumeSection.classList.remove("hidden");
  statusText.textContent = "";
}

function renderAddVideoPrompt(tab, youtubeId) {
  statusText.textContent = "";
  pendingVideoMeta = {
    youtubeId,
    title: (tab.title || "YouTube Study Video").replace(/\s*-\s*YouTube$/i, "").trim(),
    channel: "",
    durationSeconds: 0
  };

  currentVideoTitle.textContent = pendingVideoMeta.title;
  currentVideoChannel.textContent = "Click below to explicitly track this video.";
  addVideoSection.classList.remove("hidden");

  // Query live metadata from content.js if available
  chrome.tabs.sendMessage(
    tab.id,
    { type: "GET_CURRENT_VIDEO_INFO" },
    (info) => {
      if (chrome.runtime.lastError || !info?.success) return;
      pendingVideoMeta = {
        youtubeId,
        title: info.title || pendingVideoMeta.title,
        channel: info.channel || "",
        durationSeconds: info.durationSeconds || 0
      };
      currentVideoTitle.textContent = pendingVideoMeta.title;
      currentVideoChannel.textContent = pendingVideoMeta.channel
        ? `${pendingVideoMeta.channel}${
            pendingVideoMeta.durationSeconds
              ? ` · ${formatTime(pendingVideoMeta.durationSeconds)}`
              : ""
          }`
        : "";
    }
  );
}

addVideoButton.addEventListener("click", () => {
  if (!pendingVideoMeta) return;
  addVideoButton.disabled = true;
  addVideoButton.textContent = "Adding...";

  chrome.runtime.sendMessage(
    {
      type: "ADD_VIDEO",
      ...pendingVideoMeta
    },
    (response) => {
      addVideoButton.disabled = false;
      addVideoButton.textContent = "+ Track This Study Video";

      if (chrome.runtime.lastError) {
        statusText.textContent = chrome.runtime.lastError.message;
        return;
      }

      if (response?.success && response.video) {
        addVideoSection.classList.add("hidden");
        renderTrackedVideo(response.video, currentYouTubeId);
        statusText.textContent = "Added! Progress will now save automatically.";
      } else {
        statusText.textContent = response?.message || "Could not add video.";
      }
    }
  );
});

resumeButton.addEventListener("click", () => {
  if (!currentTabId || currentSavedPosition <= 0) return;

  resumeButton.disabled = true;
  resumeButton.textContent = "Resuming...";

  chrome.tabs.sendMessage(
    currentTabId,
    {
      type: "RESUME_VIDEO",
      youtubeId: currentYouTubeId,
      positionSeconds: currentSavedPosition
    },
    (response) => {
      resumeButton.disabled = false;
      resumeButton.textContent = `Resume from ${formatTime(currentSavedPosition)}`;

      if (chrome.runtime.lastError) {
        statusText.textContent = "Please refresh the YouTube tab and try again.";
        return;
      }

      statusText.textContent =
        response?.message || "Unable to resume video.";
    }
  );
});

openDashboardBtn.addEventListener("click", () => {
  chrome.tabs.create({ url: DASHBOARD_URL });
});

logoutButton.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "LOGOUT" }, (response) => {
    if (response?.success) {
      showLogin();
      statusText.textContent = "Logged out successfully.";
    }
  });
});

saveApiUrlBtn.addEventListener("click", () => {
  const url = apiUrlInput.value.trim();
  if (!url) return;
  chrome.runtime.sendMessage(
    { type: "SET_API_URL", apiBaseUrl: url },
    (response) => {
      if (response?.success) {
        statusText.textContent = `API URL set to ${response.apiBaseUrl}`;
      }
    }
  );
});
