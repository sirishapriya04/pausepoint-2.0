import { useCallback, useEffect, useState } from "react";
import { Loader2, Play } from "lucide-react";
import Auth from "./components/Auth.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import ToastContainer from "./components/Toast.jsx";
import { apiRequest, setUnauthorizedHandler, API_URL } from "./utils/api.js";

// Broadcast session state to the PausePoint Chrome extension content bridge
const syncAuthWithExtension = (payload) => {
  try {
    window.postMessage(
      {
        source: "pausepoint-webapp",
        ...payload
      },
      window.location.origin
    );
  } catch {
    // ignore if unavailable
  }
};

function App() {
  const [session, setSession] = useState(() => {
    try {
      const token = localStorage.getItem("pausepoint_token");
      const user = JSON.parse(
        localStorage.getItem("pausepoint_user") || "null"
      );
      return token && user ? { token, user } : null;
    } catch {
      return null;
    }
  });
  const [verifying, setVerifying] = useState(() =>
    Boolean(localStorage.getItem("pausepoint_token"))
  );
  const [authNotice, setAuthNotice] = useState("");
  const [authMode, setAuthMode] = useState(() =>
    window.location.pathname === "/signup" ? "signup" : "login"
  );
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = "success") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearSession = useCallback((noticeMessage = "") => {
    localStorage.removeItem("pausepoint_token");
    localStorage.removeItem("pausepoint_user");
    setSession(null);
    setAuthNotice(noticeMessage);
    syncAuthWithExtension({ type: "PAUSEPOINT_LOGOUT" });
  }, []);

  // Register global 401 handler for expired/invalid JWTs
  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      clearSession(msg || "Your session expired. Please login again.");
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  // Verify stored session on initial mount / page refresh
  useEffect(() => {
    const storedToken = localStorage.getItem("pausepoint_token");
    if (!storedToken) {
      setVerifying(false);
      return;
    }

    let cancelled = false;

    apiRequest("/api/auth/me", { token: storedToken })
      .then((data) => {
        if (cancelled) return;
        if (!data?.user || typeof data.user !== "object") {
          throw new Error("Invalid profile response.");
        }
        localStorage.setItem("pausepoint_user", JSON.stringify(data.user));
        setSession({ token: storedToken, user: data.user });
        syncAuthWithExtension({
          type: "PAUSEPOINT_AUTH_SYNC",
          token: storedToken,
          user: data.user,
          apiUrl: API_URL
        });
      })
      .catch((err) => {
        if (cancelled) return;
        // Only clear session if token is rejected (401/403), keep cached user if server is temporarily offline
        if (err.status === 401 || err.status === 403) {
          clearSession("Your session expired. Please login again.");
        } else {
          addToast("Offline mode: showing cached profile.", "info");
        }
      })
      .finally(() => {
        if (!cancelled) setVerifying(false);
      });

    return () => {
      cancelled = true;
    };
  }, [clearSession, addToast]);

  // Respond when the Chrome extension requests current web app auth state
  useEffect(() => {
    const handleMessage = (event) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.source !== "pausepoint-extension") return;
      if (event.data?.type === "REQUEST_AUTH_SYNC" && session) {
        syncAuthWithExtension({
          type: "PAUSEPOINT_AUTH_SYNC",
          token: session.token,
          user: session.user,
          apiUrl: API_URL
        });
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [session]);

  const handleAuthSuccess = (data) => {
    localStorage.setItem("pausepoint_token", data.token);
    localStorage.setItem("pausepoint_user", JSON.stringify(data.user));
    setAuthNotice("");
    setSession({ token: data.token, user: data.user });
    if (window.location.pathname === "/login" || window.location.pathname === "/signup") {
      window.history.replaceState({}, "", "/");
    }
    syncAuthWithExtension({
      type: "PAUSEPOINT_AUTH_SYNC",
      token: data.token,
      user: data.user,
      apiUrl: API_URL
    });
    addToast(`Welcome${data.user?.name ? `, ${data.user.name.split(" ")[0]}` : ""}!`, "success");
  };

  const handleUserUpdate = useCallback((updatedUser) => {
    if (!updatedUser || typeof updatedUser !== "object") return;
    localStorage.setItem("pausepoint_user", JSON.stringify(updatedUser));
    setSession((prev) => {
      if (!prev) return null;
      syncAuthWithExtension({
        type: "PAUSEPOINT_AUTH_SYNC",
        token: prev.token,
        user: updatedUser,
        apiUrl: API_URL
      });
      return { ...prev, user: updatedUser };
    });
  }, []);

  const handleLogout = () => {
    clearSession("");
    addToast("Logged out successfully.", "info");
  };

  const handleModeChange = (nextMode) => {
    setAuthMode(nextMode);
    window.history.replaceState({}, "", nextMode === "signup" ? "/signup" : "/login");
  };

  if (verifying) {
    return (
      <div className="min-h-screen bg-[#09090f] flex flex-col items-center justify-center gap-4 text-zinc-400">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-600 shadow-lg shadow-violet-900/40">
          <Play size={26} fill="white" className="text-white ml-0.5" />
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Loader2 size={16} className="animate-spin text-violet-400" />
          Restoring your learning session...
        </div>
      </div>
    );
  }

  return (
    <>
      {!session ? (
        <Auth
          onAuthSuccess={handleAuthSuccess}
          initialMode={authMode}
          notice={authNotice}
          onModeChange={handleModeChange}
        />
      ) : (
        <Dashboard
          user={session.user}
          token={session.token}
          onLogout={handleLogout}
          onUserUpdate={handleUserUpdate}
          notify={addToast}
        />
      )}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default App;
