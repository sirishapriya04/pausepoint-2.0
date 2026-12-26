// Bridges authentication state between the PausePoint web app and the extension

console.log("PausePoint web app sync bridge active");

// Ask the web app for its current session when the tab loads
window.postMessage(
  {
    source: "pausepoint-extension",
    type: "REQUEST_AUTH_SYNC"
  },
  window.location.origin
);

// Listen for login, profile update, and logout broadcasts from the web app
window.addEventListener("message", (event) => {
  if (event.source !== window || event.origin !== window.location.origin) {
    return;
  }

  const data = event.data;
  if (!data || data.source !== "pausepoint-webapp") return;

  if (data.type === "PAUSEPOINT_AUTH_SYNC" && data.token && data.user) {
    chrome.runtime.sendMessage(
      {
        type: "SYNC_AUTH",
        token: data.token,
        user: data.user,
        apiUrl: data.apiUrl
      },
      () => {
        if (chrome.runtime.lastError) {
          // ignore if service worker is waking
        }
      }
    );
  }

  if (data.type === "PAUSEPOINT_LOGOUT") {
    chrome.runtime.sendMessage({ type: "LOGOUT" }, () => {
      if (chrome.runtime.lastError) {
        // ignore
      }
    });
  }
});
