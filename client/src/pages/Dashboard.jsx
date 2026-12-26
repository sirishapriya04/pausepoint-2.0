import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  LayoutDashboard,
  Library,
  ListVideo,
  History,
  Bookmark,
  BarChart3,
  Target,
  Settings,
  Search,
  Bell,
  Play,
  Clock3,
  BookOpen,
  Flame,
  ArrowUpRight,
  Plus,
  Menu,
  X,
  CheckCircle2,
  LogOut,
  ChevronDown,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  ExternalLink,
  Award
} from "lucide-react";

import { apiRequest } from "../utils/api.js";
import {
  formatTime,
  formatWatchTime,
  formatRelativeTime,
  buildResumeUrl,
  PLAYLIST_COLORS
} from "../utils/format.js";
import VideoCard from "../components/VideoCard.jsx";
import AddVideoModal from "../components/AddVideoModal.jsx";
import ConfirmModal from "../components/ConfirmModal.jsx";
import AnalyticsSection from "../components/AnalyticsSection.jsx";
import PlaylistsView from "../components/PlaylistsView.jsx";
import SettingsView from "../components/SettingsView.jsx";

const navigation = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "My Library", icon: Library },
  { name: "Playlists", icon: ListVideo },
  { name: "Watch History", icon: History },
  { name: "Bookmarks", icon: Bookmark },
  { name: "Analytics", icon: BarChart3 },
  { name: "Learning Goals", icon: Target }
];

function Dashboard({ user, token, onLogout, onUserUpdate, notify }) {
  const [activePage, setActivePage] = useState("Dashboard");
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const [apiStatus, setApiStatus] = useState("Checking");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");

  const [videos, setVideos] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [analytics, setAnalytics] = useState(null);

  // Library filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [playlistFilter, setPlaylistFilter] = useState("all");
  const [sortBy, setSortBy] = useState("recent");

  // Modals
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Goals quick-edit
  const [goalDailyInput, setGoalDailyInput] = useState(user?.dailyGoalMinutes ?? 60);
  const [goalWeeklyInput, setGoalWeeklyInput] = useState(user?.weeklyGoalMinutes ?? 420);
  const [savingGoals, setSavingGoals] = useState(false);

  const profileRef = useRef(null);
  const notifRef = useRef(null);

  useEffect(() => {
    setGoalDailyInput(user?.dailyGoalMinutes ?? 60);
    setGoalWeeklyInput(user?.weeklyGoalMinutes ?? 420);
  }, [user?.dailyGoalMinutes, user?.weeklyGoalMinutes]);

  // Close popovers when clicking outside
  useEffect(() => {
    const handleOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Backend health check
  useEffect(() => {
    const checkBackend = async () => {
      try {
        const data = await apiRequest("/api/health", { skipAuth: true });
        setApiStatus(data?.success ? "Connected" : "Unavailable");
      } catch {
        setApiStatus("Offline");
      }
    };
    checkBackend();
  }, []);

  // Load all real user data from MongoDB
  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setLoadError("");

      try {
        const [videoRes, playlistRes, analyticsRes] = await Promise.all([
          apiRequest("/api/videos", { token }),
          apiRequest("/api/playlists", { token }),
          apiRequest("/api/analytics/summary", { token })
        ]);

        setVideos(videoRes.videos || []);
        setPlaylists(playlistRes.playlists || []);
        setAnalytics(analyticsRes);
        setApiStatus("Connected");
      } catch (err) {
        if (err.status !== 401) {
          setLoadError(err.message || "Could not load your learning data.");
          if (err.isNetworkError) setApiStatus("Offline");
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token]
  );

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  // In-app daily study reminder check
  useEffect(() => {
    if (!user?.studyReminderEnabled || !user?.studyReminderTime) return;
    const interval = setInterval(() => {
      const now = new Date();
      const currentHHMM = `${String(now.getHours()).padStart(2, "0")}:${String(
        now.getMinutes()
      ).padStart(2, "0")}`;
      const reminderKey = `pausepoint_reminded_${now.toDateString()}_${user.studyReminderTime}`;
      if (currentHHMM === user.studyReminderTime && !localStorage.getItem(reminderKey)) {
        localStorage.setItem(reminderKey, "1");
        notify("Time for your daily PausePoint study session! 📚", "info");
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification("PausePoint 2.0 Study Reminder", {
            body: "Pick up right where you left off on your saved videos!"
          });
        }
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [user?.studyReminderEnabled, user?.studyReminderTime, notify]);

  const stats = analytics?.stats || {
    totalWatchTimeSeconds: 0,
    videosTracked: videos.length,
    completedVideos: videos.filter((v) => v.isCompleted).length,
    inProgressVideos: 0,
    bookmarkedVideos: videos.filter((v) => v.isBookmarked).length,
    playlistsCount: playlists.length,
    streakDays: 0,
    todaySecondsWatched: 0,
    dailyGoalMinutes: user?.dailyGoalMinutes ?? 60,
    dailyGoalPercent: 0,
    weekSecondsWatched: 0,
    weeklyGoalMinutes: user?.weeklyGoalMinutes ?? 420,
    weeklyGoalPercent: 0
  };

  // Filtered & sorted library videos
  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = videos.filter((v) => {
      if (q) {
        const hay = `${v.title} ${v.channel || ""} ${v.notes || ""} ${v.playlist?.name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (statusFilter === "completed" && !v.isCompleted) return false;
      if (statusFilter === "in_progress" && (v.isCompleted || (v.lastPositionSeconds || 0) <= 0)) return false;
      if (statusFilter === "unstarted" && (v.isCompleted || (v.lastPositionSeconds || 0) > 0)) return false;
      if (statusFilter === "bookmarked" && !v.isBookmarked) return false;
      if (playlistFilter === "none" && v.playlist) return false;
      if (playlistFilter !== "all" && playlistFilter !== "none") {
        if ((v.playlist?._id || v.playlist) !== playlistFilter) return false;
      }
      return true;
    });

    const sorted = [...list];
    switch (sortBy) {
      case "newest":
        sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        break;
      case "oldest":
        sorted.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        break;
      case "progress_desc":
        sorted.sort((a, b) => (b.progressPercent || 0) - (a.progressPercent || 0));
        break;
      case "progress_asc":
        sorted.sort((a, b) => (a.progressPercent || 0) - (b.progressPercent || 0));
        break;
      case "title":
        sorted.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case "duration_desc":
        sorted.sort((a, b) => (b.durationSeconds || 0) - (a.durationSeconds || 0));
        break;
      case "recent":
      default:
        sorted.sort(
          (a, b) =>
            new Date(b.lastWatchedAt || b.updatedAt) -
            new Date(a.lastWatchedAt || a.updatedAt)
        );
        break;
    }
    return sorted;
  }, [videos, searchQuery, statusFilter, playlistFilter, sortBy]);

  const continueLearningVideos = useMemo(() => {
    const inProgress = videos
      .filter((v) => !v.isCompleted)
      .sort(
        (a, b) =>
          new Date(b.lastWatchedAt || b.updatedAt) -
          new Date(a.lastWatchedAt || a.updatedAt)
      );
    return (inProgress.length > 0 ? inProgress : videos).slice(0, 3);
  }, [videos]);

  const historyVideos = useMemo(
    () =>
      videos
        .filter((v) => v.lastWatchedAt)
        .sort((a, b) => new Date(b.lastWatchedAt) - new Date(a.lastWatchedAt)),
    [videos]
  );

  const bookmarkedVideos = useMemo(
    () => videos.filter((v) => v.isBookmarked),
    [videos]
  );

  // Video CRUD actions
  const handleOpenAddVideo = () => {
    setEditingVideo(null);
    setVideoModalOpen(true);
  };

  const handleOpenEditVideo = (video) => {
    setEditingVideo(video);
    setVideoModalOpen(true);
  };

  const handleVideoSaved = async () => {
    await loadData(true);
  };

  const handleToggleBookmark = async (video) => {
    const next = !video.isBookmarked;
    setVideos((prev) =>
      prev.map((v) => (v._id === video._id ? { ...v, isBookmarked: next } : v))
    );
    try {
      await apiRequest(`/api/videos/${video._id}`, {
        method: "PATCH",
        body: { isBookmarked: next }
      });
      notify(next ? "Saved to Bookmarks!" : "Removed from Bookmarks.", "info");
      loadData(true);
    } catch (err) {
      setVideos((prev) =>
        prev.map((v) => (v._id === video._id ? { ...v, isBookmarked: !next } : v))
      );
      notify(err.message, "error");
    }
  };

  const handleToggleComplete = async (video) => {
    const next = !video.isCompleted;
    try {
      await apiRequest(`/api/videos/${video._id}`, {
        method: "PATCH",
        body: { isCompleted: next }
      });
      notify(next ? "Marked as completed! 🎉" : "Moved back to in-progress.", "success");
      await loadData(true);
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const handleResetProgress = async (video) => {
    try {
      await apiRequest(`/api/videos/${video._id}`, {
        method: "PATCH",
        body: { resetProgress: true }
      });
      notify("Progress reset to 00:00.", "info");
      await loadData(true);
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/videos/${deleteTarget._id}`, {
        method: "DELETE"
      });
      notify("Video removed from your library.", "info");
      setDeleteTarget(null);
      await loadData(true);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveGoals = async (e) => {
    e.preventDefault();
    setSavingGoals(true);
    try {
      const data = await apiRequest("/api/auth/profile", {
        method: "PATCH",
        body: {
          dailyGoalMinutes: Number(goalDailyInput),
          weeklyGoalMinutes: Number(goalWeeklyInput)
        }
      });
      onUserUpdate(data.user);
      notify("Learning goals updated!", "success");
      await loadData(true);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSavingGoals(false);
    }
  };

  const videoCardActions = {
    onToggleBookmark: handleToggleBookmark,
    onToggleComplete: handleToggleComplete,
    onResetProgress: handleResetProgress,
    onEdit: handleOpenEditVideo,
    onDelete: (video) => setDeleteTarget(video)
  };

  const handleNavigate = (page) => {
    setActivePage(page);
    setMenuOpen(false);
    setProfileMenuOpen(false);
  };

  const firstName = user?.name?.split(" ")[0] || "Learner";
  const initials = (user?.name || "U")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#09090f] text-zinc-100">
      {/* Mobile Sidebar Backdrop */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-white/10 bg-[#101019] p-5 transition-transform duration-300 lg:translate-x-0 ${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-8 flex items-center justify-between">
          <button
            type="button"
            onClick={() => handleNavigate("Dashboard")}
            className="flex items-center gap-3 text-left"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-600 shadow-lg shadow-violet-900/40">
              <Play size={20} fill="white" className="ml-0.5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">
                PausePoint
              </h1>
              <p className="text-[11px] text-zinc-500">
                Your learning companion
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 lg:hidden"
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        <p className="mb-2.5 px-2 text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
          Workspace
        </p>

        <nav className="space-y-1 flex-1 overflow-y-auto">
          {navigation.map((item) => {
            const Icon = item.icon;
            const selected = activePage === item.name;
            const badge =
              item.name === "My Library"
                ? videos.length
                : item.name === "Bookmarks"
                  ? bookmarkedVideos.length
                  : item.name === "Playlists"
                    ? playlists.length
                    : null;

            return (
              <button
                key={item.name}
                type="button"
                onClick={() => handleNavigate(item.name)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm transition ${
                  selected
                    ? "bg-violet-600 text-white shadow-lg shadow-violet-950/40 font-medium"
                    : "text-zinc-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon size={18} />
                  {item.name}
                </span>
                {badge !== null && badge > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      selected
                        ? "bg-white/20 text-white"
                        : "bg-white/5 text-zinc-400"
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="my-4 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={() => handleNavigate("Settings")}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition ${
                activePage === "Settings"
                  ? "bg-violet-600 text-white font-medium"
                  : "text-zinc-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Settings size={18} />
              Settings
            </button>
          </div>
        </nav>

        {/* Live Daily Goal Card */}
        <button
          type="button"
          onClick={() => handleNavigate("Learning Goals")}
          className="mt-4 w-full rounded-2xl border border-violet-500/20 bg-violet-500/10 p-4 text-left transition hover:border-violet-500/40"
        >
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-white">
            <span className="flex items-center gap-1.5">
              <Target size={15} className="text-violet-400" />
              Daily Goal
            </span>
            <span className="text-violet-300">{stats.dailyGoalPercent}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-violet-500 transition-all duration-500"
              style={{ width: `${stats.dailyGoalPercent}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-zinc-400">
            {formatWatchTime(stats.todaySecondsWatched)} / {stats.dailyGoalMinutes}m today
          </p>
        </button>
      </aside>

      {/* Main Content */}
      <main className="min-h-screen lg:ml-64 flex flex-col">
        {/* Header */}
        <header className="sticky top-0 z-20 flex h-18 items-center justify-between gap-3 border-b border-white/10 bg-[#09090f]/90 px-4 backdrop-blur-xl sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 lg:hidden"
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <div className="truncate">
              <p className="hidden sm:block text-xs text-zinc-500">
                Workspace / {activePage}
              </p>
              <h2 className="font-semibold text-white truncate">{activePage}</h2>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Global Search */}
            <div className="hidden md:flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-2 text-sm focus-within:border-violet-500/60 w-56 lg:w-64">
              <Search size={16} className="shrink-0 text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activePage !== "My Library" && e.target.value.trim()) {
                    setActivePage("My Library");
                  }
                }}
                placeholder="Search saved videos..."
                className="w-full bg-transparent text-xs text-white outline-none placeholder:text-zinc-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-zinc-500 hover:text-white"
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleOpenAddVideo}
              className="inline-flex items-center gap-1.5 rounded-full bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-violet-500 shadow-lg shadow-violet-900/30"
            >
              <Plus size={16} />
              <span className="hidden sm:inline">Add Video</span>
            </button>

            <button
              type="button"
              onClick={() => loadData(true)}
              disabled={refreshing}
              title="Refresh data"
              aria-label="Refresh data"
              className="rounded-full border border-white/10 p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
            >
              <RefreshCw size={17} className={refreshing ? "animate-spin" : ""} />
            </button>

            {/* Notifications popover */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative rounded-full border border-white/10 p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              >
                <Bell size={17} />
                {stats.dailyGoalPercent < 100 && videos.length > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-violet-500" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-white/10 bg-[#12121c] p-4 shadow-2xl">
                  <h4 className="text-sm font-bold text-white mb-2">Study Updates</h4>
                  <div className="space-y-2.5 text-xs text-zinc-300">
                    <div className="rounded-xl bg-white/5 p-3">
                      {stats.dailyGoalPercent >= 100 ? (
                        <p className="text-emerald-300">
                          Awesome! You reached today’s {stats.dailyGoalMinutes}m goal! 🎉
                        </p>
                      ) : (
                        <p>
                          Today’s goal: {stats.dailyGoalPercent}% complete (
                          {formatWatchTime(stats.todaySecondsWatched)} /{" "}
                          {stats.dailyGoalMinutes}m).
                        </p>
                      )}
                    </div>
                    <div className="rounded-xl bg-white/5 p-3">
                      {user?.studyReminderEnabled
                        ? `Daily study reminder set for ${user.studyReminderTime}.`
                        : "Enable daily study reminders in Settings to stay consistent."}
                    </div>
                    <div className="rounded-xl bg-white/5 p-3 flex items-center justify-between">
                      <span>Backend status</span>
                      <span
                        className={
                          apiStatus === "Connected"
                            ? "text-emerald-400 font-medium"
                            : "text-amber-400 font-medium"
                        }
                      >
                        {apiStatus}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pl-1 pr-2.5 transition hover:border-violet-500/40"
                aria-label="Account menu"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-600 text-xs font-bold text-white">
                  {initials}
                </span>
                <ChevronDown size={14} className="hidden sm:block text-zinc-400" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-white/10 bg-[#12121c] shadow-2xl">
                  <div className="border-b border-white/10 px-4 py-3">
                    <p className="truncate text-sm font-semibold text-white">
                      {user?.name || "Learner"}
                    </p>
                    <p className="truncate text-xs text-zinc-500">
                      {user?.email || ""}
                    </p>
                  </div>
                  <div className="p-1.5">
                    <button
                      type="button"
                      onClick={() => handleNavigate("Settings")}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-zinc-300 hover:bg-white/5 hover:text-white"
                    >
                      <Settings size={16} />
                      Account Settings
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavigate("Learning Goals")}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-zinc-300 hover:bg-white/5 hover:text-white"
                    >
                      <Target size={16} />
                      Learning Goals
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavigate("Analytics")}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-zinc-300 hover:bg-white/5 hover:text-white"
                    >
                      <BarChart3 size={16} />
                      My Analytics
                    </button>
                  </div>
                  <div className="border-t border-white/10 p-1.5">
                    <button
                      type="button"
                      onClick={onLogout}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-red-400 hover:bg-red-500/10"
                    >
                      <LogOut size={16} />
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Area */}
        <div className="mx-auto w-full max-w-7xl flex-1 space-y-8 p-4 sm:p-8">
          {loadError && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/25 bg-red-500/10 p-4 text-sm text-red-300">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => loadData(false)}
                className="rounded-lg bg-red-500/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500/30"
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <LoadingSkeleton />
          ) : (
            <>
              {/* ============ DASHBOARD OVERVIEW ============ */}
              {activePage === "Dashboard" && (
                <div className="space-y-8">
                  <section className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-widest text-violet-400">
                        Your personal learning space
                      </p>
                      <h1 className="text-3xl font-bold tracking-tight md:text-4xl text-white">
                        Welcome back, {firstName}! 👋
                      </h1>
                      <p className="mt-2 text-sm text-zinc-400">
                        Pick up where you left off and keep your streak alive.
                      </p>
                    </div>
                  </section>

                  {/* Real Stats */}
                  <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatCard
                      title="Total Watch Time"
                      value={formatWatchTime(stats.totalWatchTimeSeconds)}
                      icon={Clock3}
                      detail={`Today: ${formatWatchTime(stats.todaySecondsWatched)}`}
                      color="text-violet-400"
                    />
                    <StatCard
                      title="Videos Tracked"
                      value={String(stats.videosTracked)}
                      icon={Play}
                      detail={`${stats.inProgressVideos} in progress`}
                      color="text-blue-400"
                    />
                    <StatCard
                      title="Completed Videos"
                      value={String(stats.completedVideos)}
                      icon={CheckCircle2}
                      detail={`${stats.avgCompletionPercent || 0}% avg. progress`}
                      color="text-emerald-400"
                    />
                    <StatCard
                      title="Learning Streak"
                      value={`${stats.streakDays} ${stats.streakDays === 1 ? "Day" : "Days"}`}
                      icon={Flame}
                      detail={
                        stats.streakDays > 0
                          ? "Keep studying today!"
                          : "Watch a video to start"
                      }
                      color="text-orange-400"
                    />
                  </section>

                  {/* Continue Learning */}
                  <section>
                    <div className="mb-5 flex items-center justify-between gap-3">
                      <div>
                        <h2 className="text-xl font-bold text-white">
                          Continue Learning
                        </h2>
                        <p className="mt-1 text-sm text-zinc-500">
                          Resume your saved YouTube study videos at the exact timestamp.
                        </p>
                      </div>
                      {videos.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleNavigate("My Library")}
                          className="flex shrink-0 items-center gap-1 text-sm text-violet-400 hover:text-violet-300"
                        >
                          View all <ArrowUpRight size={16} />
                        </button>
                      )}
                    </div>

                    {videos.length === 0 ? (
                      <EmptyLibraryState onAddVideo={handleOpenAddVideo} />
                    ) : (
                      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                        {continueLearningVideos.map((video) => (
                          <VideoCard
                            key={video._id}
                            video={video}
                            showLastWatched
                            {...videoCardActions}
                          />
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Playlists & Weekly Activity */}
                  <section className="grid gap-5 lg:grid-cols-2">
                    <div className="rounded-2xl border border-white/10 bg-[#12121c] p-6 flex flex-col">
                      <div className="mb-5 flex items-center justify-between">
                        <div>
                          <h2 className="font-bold text-white">My Learning Playlists</h2>
                          <p className="text-xs text-zinc-500 mt-0.5">
                            {playlists.length} {playlists.length === 1 ? "collection" : "collections"}
                          </p>
                        </div>
                        <ListVideo className="text-violet-400" size={20} />
                      </div>

                      {playlists.length === 0 ? (
                        <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 py-8 text-center">
                          <p className="text-sm text-zinc-400">No playlists yet.</p>
                          <p className="text-xs text-zinc-500 mt-1">
                            Group your videos by topic or course.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-4 flex-1">
                          {playlists.slice(0, 4).map((pl) => {
                            const style = PLAYLIST_COLORS[pl.color] || PLAYLIST_COLORS.violet;
                            return (
                              <div key={pl._id}>
                                <div className="mb-1.5 flex justify-between gap-2 text-sm">
                                  <div className="min-w-0">
                                    <p className="truncate font-medium text-white">{pl.name}</p>
                                    <p className="text-xs text-zinc-500">
                                      {pl.videoCount} videos · {pl.completedCount} completed
                                    </p>
                                  </div>
                                  <span className="shrink-0 text-xs font-semibold text-zinc-300">
                                    {pl.avgProgress || 0}%
                                  </span>
                                </div>
                                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                                  <div
                                    className={`h-full rounded-full ${style.bg}`}
                                    style={{ width: `${pl.avgProgress || 0}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => handleNavigate("Playlists")}
                        className="mt-5 inline-flex items-center gap-2 text-sm text-violet-400 hover:text-violet-300"
                      >
                        <Plus size={16} />
                        Manage playlists
                      </button>
                    </div>

                    <AnalyticsSection analytics={analytics} compact />
                  </section>

                  {/* Privacy Banner */}
                  <section className="rounded-2xl border border-violet-500/20 bg-gradient-to-r from-violet-600/15 to-indigo-600/10 p-6">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div>
                        <div className="mb-1.5 flex items-center gap-2 font-semibold text-white">
                          <BookOpen className="text-violet-400" size={18} />
                          Your learning. Your choice.
                        </div>
                        <p className="max-w-xl text-sm text-zinc-400">
                          PausePoint tracks only the videos you explicitly add to
                          your library. Your music and entertainment stay private.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleNavigate("Settings")}
                        className="shrink-0 rounded-xl border border-violet-400/30 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-violet-500/15"
                      >
                        Tracking preferences
                      </button>
                    </div>
                  </section>
                </div>
              )}

              {/* ============ MY LIBRARY ============ */}
              {activePage === "My Library" && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h1 className="text-2xl font-bold text-white">My Library</h1>
                      <p className="mt-1 text-sm text-zinc-500">
                        {videos.length} saved study {videos.length === 1 ? "video" : "videos"}
                        {filteredVideos.length !== videos.length
                          ? ` · showing ${filteredVideos.length}`
                          : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenAddVideo}
                      className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
                    >
                      <Plus size={17} />
                      Add YouTube Video
                    </button>
                  </div>

                  {/* Filter toolbar */}
                  {videos.length > 0 && (
                    <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#12121c] p-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex flex-1 min-w-[200px] items-center gap-2 rounded-xl border border-white/10 bg-[#09090f] px-3.5 py-2">
                          <Search size={16} className="text-zinc-500" />
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search by title, channel, notes, or playlist..."
                            className="w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-600"
                          />
                          {searchQuery && (
                            <button
                              type="button"
                              onClick={() => setSearchQuery("")}
                              className="text-zinc-500 hover:text-white"
                            >
                              <X size={15} />
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <SlidersHorizontal size={15} className="text-zinc-500" />
                          <select
                            value={playlistFilter}
                            onChange={(e) => setPlaylistFilter(e.target.value)}
                            className="rounded-xl border border-white/10 bg-[#09090f] px-3 py-2 text-xs text-white outline-none"
                          >
                            <option value="all">All playlists</option>
                            <option value="none">Unassigned</option>
                            {playlists.map((pl) => (
                              <option key={pl._id} value={pl._id}>
                                {pl.name}
                              </option>
                            ))}
                          </select>

                          <select
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value)}
                            className="rounded-xl border border-white/10 bg-[#09090f] px-3 py-2 text-xs text-white outline-none"
                          >
                            <option value="recent">Recently Watched</option>
                            <option value="newest">Newest Added</option>
                            <option value="oldest">Oldest Added</option>
                            <option value="progress_desc">Progress: High → Low</option>
                            <option value="progress_asc">Progress: Low → High</option>
                            <option value="duration_desc">Longest Duration</option>
                            <option value="title">Title: A → Z</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {[
                          { id: "all", label: "All" },
                          { id: "in_progress", label: "In Progress" },
                          { id: "completed", label: "Completed" },
                          { id: "unstarted", label: "Not Started" },
                          { id: "bookmarked", label: "Bookmarked" }
                        ].map((chip) => (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() => setStatusFilter(chip.id)}
                            className={`rounded-full px-3.5 py-1 text-xs font-medium transition ${
                              statusFilter === chip.id
                                ? "bg-violet-600 text-white"
                                : "bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white"
                            }`}
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {videos.length === 0 ? (
                    <EmptyLibraryState onAddVideo={handleOpenAddVideo} />
                  ) : filteredVideos.length === 0 ? (
                    <div className="rounded-3xl border border-dashed border-white/15 bg-[#12121c] p-12 text-center">
                      <Search size={34} className="mx-auto text-zinc-600 mb-3" />
                      <h3 className="text-lg font-semibold text-white">No matching videos</h3>
                      <p className="mt-1 text-sm text-zinc-500">
                        Try clearing your search or changing the active filters.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setStatusFilter("all");
                          setPlaylistFilter("all");
                        }}
                        className="mt-4 rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/5"
                      >
                        Reset Filters
                      </button>
                    </div>
                  ) : (
                    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                      {filteredVideos.map((video) => (
                        <VideoCard
                          key={video._id}
                          video={video}
                          showLastWatched
                          {...videoCardActions}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ============ PLAYLISTS ============ */}
              {activePage === "Playlists" && (
                <PlaylistsView
                  playlists={playlists}
                  videos={videos}
                  onPlaylistsChanged={() => loadData(true)}
                  onVideoActions={videoCardActions}
                  onOpenAddVideo={handleOpenAddVideo}
                  notify={notify}
                />
              )}

              {/* ============ WATCH HISTORY ============ */}
              {activePage === "Watch History" && (
                <div className="space-y-6">
                  <div>
                    <h1 className="text-2xl font-bold text-white">Watch History</h1>
                    <p className="mt-1 text-sm text-zinc-500">
                      Recently watched study videos synced from your browser extension.
                    </p>
                  </div>

                  {historyVideos.length === 0 ? (
                    <div className="rounded-3xl border border-dashed border-white/15 bg-[#12121c] p-12 text-center">
                      <History size={38} className="mx-auto text-zinc-600 mb-3" />
                      <h3 className="text-lg font-semibold text-white">No watch history yet</h3>
                      <p className="mt-1 text-sm text-zinc-500 max-w-md mx-auto">
                        Once you watch a saved YouTube video with the PausePoint
                        extension enabled, your session history will appear here.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {historyVideos.map((video) => {
                        const pct = Math.min(100, Math.round(video.progressPercent || 0));
                        return (
                          <div
                            key={video._id}
                            className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-2xl border border-white/10 bg-[#12121c] p-4 transition hover:border-violet-500/40"
                          >
                            <img
                              src={video.thumbnail}
                              alt={video.title}
                              className="h-24 w-full sm:w-40 shrink-0 rounded-xl object-cover bg-zinc-900"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                                <span>{video.channel || "YouTube"}</span>
                                <span>•</span>
                                <span>{formatRelativeTime(video.lastWatchedAt)}</span>
                                {video.isCompleted && (
                                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-400 font-medium">
                                    Completed
                                  </span>
                                )}
                              </div>
                              <h3 className="mt-1 truncate text-base font-semibold text-white">
                                {video.title}
                              </h3>
                              <div className="mt-2.5 flex items-center gap-3">
                                <div className="h-1.5 flex-1 max-w-xs overflow-hidden rounded-full bg-white/10">
                                  <div
                                    className={`h-full rounded-full ${
                                      video.isCompleted ? "bg-emerald-500" : "bg-violet-500"
                                    }`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="text-xs text-zinc-400">
                                  {formatTime(video.lastPositionSeconds)}
                                  {video.durationSeconds > 0
                                    ? ` / ${formatTime(video.durationSeconds)}`
                                    : ""}{" "}
                                  ({pct}%)
                                </span>
                              </div>
                            </div>
                            <a
                              href={buildResumeUrl(video)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-500"
                            >
                              <Play size={13} fill="white" />
                              {video.isCompleted ? "Rewatch" : "Resume"}
                              <ExternalLink size={12} className="opacity-70" />
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ============ BOOKMARKS ============ */}
              {activePage === "Bookmarks" && (
                <div className="space-y-6">
                  <div>
                    <h1 className="text-2xl font-bold text-white">Bookmarked Videos</h1>
                    <p className="mt-1 text-sm text-zinc-500">
                      Quick access to your most important revision lectures and courses.
                    </p>
                  </div>

                  {bookmarkedVideos.length === 0 ? (
                    <div className="rounded-3xl border border-dashed border-white/15 bg-[#12121c] p-12 text-center">
                      <Bookmark size={38} className="mx-auto text-amber-400/70 mb-3" />
                      <h3 className="text-lg font-semibold text-white">No bookmarks yet</h3>
                      <p className="mt-1 text-sm text-zinc-500">
                        Click the bookmark icon on any video card to pin it here.
                      </p>
                    </div>
                  ) : (
                    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                      {bookmarkedVideos.map((video) => (
                        <VideoCard key={video._id} video={video} {...videoCardActions} />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ============ ANALYTICS ============ */}
              {activePage === "Analytics" && (
                <div className="space-y-6">
                  <div>
                    <h1 className="text-2xl font-bold text-white">Learning Analytics</h1>
                    <p className="mt-1 text-sm text-zinc-500">
                      Visualize your consistency, weekly/monthly watch time, and completion rates.
                    </p>
                  </div>
                  <AnalyticsSection analytics={analytics} />
                </div>
              )}

              {/* ============ LEARNING GOALS ============ */}
              {activePage === "Learning Goals" && (
                <div className="space-y-6 max-w-4xl">
                  <div>
                    <h1 className="text-2xl font-bold text-white">Learning Goals</h1>
                    <p className="mt-1 text-sm text-zinc-500">
                      Set realistic daily and weekly study targets to build lasting momentum.
                    </p>
                  </div>

                  <div className="grid gap-5 md:grid-cols-2">
                    <GoalProgressCard
                      title="Today’s Progress"
                      icon={Clock3}
                      current={formatWatchTime(stats.todaySecondsWatched)}
                      target={`${stats.dailyGoalMinutes}m`}
                      percent={stats.dailyGoalPercent}
                      color="bg-violet-500"
                    />
                    <GoalProgressCard
                      title="Weekly Progress"
                      icon={Award}
                      current={formatWatchTime(stats.weekSecondsWatched)}
                      target={formatWatchTime(stats.weeklyGoalMinutes * 60)}
                      percent={stats.weeklyGoalPercent}
                      color="bg-emerald-500"
                    />
                  </div>

                  <form
                    onSubmit={handleSaveGoals}
                    className="rounded-2xl border border-white/10 bg-[#12121c] p-6 space-y-5"
                  >
                    <h2 className="text-base font-bold text-white">Adjust Targets</h2>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          Daily Goal (minutes)
                        </label>
                        <input
                          type="number"
                          min={5}
                          max={720}
                          value={goalDailyInput}
                          onChange={(e) => setGoalDailyInput(e.target.value)}
                          className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                        />
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {[30, 60, 90, 120].map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setGoalDailyInput(m)}
                              className="rounded-lg bg-white/5 px-2.5 py-1 text-[11px] text-zinc-300 hover:bg-violet-600 hover:text-white"
                            >
                              {m}m
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          Weekly Goal (minutes)
                        </label>
                        <input
                          type="number"
                          min={30}
                          max={5040}
                          value={goalWeeklyInput}
                          onChange={(e) => setGoalWeeklyInput(e.target.value)}
                          className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                        />
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {[180, 420, 600, 840].map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setGoalWeeklyInput(m)}
                              className="rounded-lg bg-white/5 px-2.5 py-1 text-[11px] text-zinc-300 hover:bg-violet-600 hover:text-white"
                            >
                              {m / 60}h
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={savingGoals}
                      className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
                    >
                      {savingGoals ? "Saving..." : "Update Goals"}
                    </button>
                  </form>

                  {/* Milestones */}
                  <div className="rounded-2xl border border-white/10 bg-[#12121c] p-6">
                    <h2 className="text-base font-bold text-white mb-4 flex items-center gap-2">
                      <Sparkles size={18} className="text-amber-400" />
                      Streak & Learning Milestones
                    </h2>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <MilestoneCard
                        title="First Video"
                        achieved={stats.videosTracked >= 1}
                        desc="Add your first study video"
                      />
                      <MilestoneCard
                        title="First Completion"
                        achieved={stats.completedVideos >= 1}
                        desc="Finish 1 full video"
                      />
                      <MilestoneCard
                        title="3-Day Streak"
                        achieved={stats.streakDays >= 3}
                        desc="Study 3 days in a row"
                      />
                      <MilestoneCard
                        title="7-Day Streak"
                        achieved={stats.streakDays >= 7}
                        desc="A full week of learning"
                      />
                      <MilestoneCard
                        title="Collector"
                        achieved={stats.videosTracked >= 10}
                        desc="Track 10 study videos"
                      />
                      <MilestoneCard
                        title="Course Finisher"
                        achieved={stats.completedVideos >= 5}
                        desc="Complete 5 videos"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* ============ SETTINGS ============ */}
              {activePage === "Settings" && (
                <SettingsView
                  user={user}
                  onUserUpdate={onUserUpdate}
                  onAccountDeleted={onLogout}
                  notify={notify}
                />
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <footer className="mt-auto flex flex-col justify-between gap-2 border-t border-white/10 px-4 py-4 text-xs text-zinc-500 sm:flex-row sm:px-8">
          <span>© 2026 PausePoint 2.0 · MERN Stack Learning Tracker</span>
          <span className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                apiStatus === "Connected"
                  ? "bg-emerald-500"
                  : apiStatus === "Checking"
                    ? "bg-yellow-500"
                    : "bg-red-500"
              }`}
            />
            Backend: {apiStatus}
          </span>
        </footer>
      </main>

      {/* Modals */}
      <AddVideoModal
        open={videoModalOpen}
        editingVideo={editingVideo}
        playlists={playlists}
        onClose={() => {
          setVideoModalOpen(false);
          setEditingVideo(null);
        }}
        onSaved={handleVideoSaved}
        notify={notify}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remove video from library?"
        message={`"${deleteTarget?.title}" and its saved watch progress will be permanently removed from your PausePoint library.`}
        confirmLabel="Delete Video"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function StatCard({ title, value, icon: Icon, detail, color }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#12121c] p-5 transition hover:border-violet-500/30">
      <div className="flex items-center justify-between">
        <p className="text-sm text-zinc-400">{title}</p>
        <Icon className={color} size={20} />
      </div>
      <h3 className="mt-3 text-3xl font-bold text-white">{value}</h3>
      <p className="mt-1.5 text-xs text-zinc-500">{detail}</p>
    </div>
  );
}

function EmptyLibraryState({ onAddVideo }) {
  return (
    <div className="rounded-3xl border border-dashed border-violet-500/30 bg-gradient-to-br from-[#12121c] to-violet-950/20 p-10 sm:p-14 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-600/20 text-violet-400 border border-violet-500/30">
        <Library size={26} />
      </div>
      <h3 className="text-xl font-bold text-white">Your study library is empty</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">
        Add your first YouTube tutorial, lecture, or full course to start
        automatically tracking and resuming your progress across devices.
      </p>
      <button
        type="button"
        onClick={onAddVideo}
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-500 shadow-lg shadow-violet-900/40"
      >
        <Plus size={18} />
        Add Your First Study Video
      </button>
    </div>
  );
}

function GoalProgressCard({ title, icon: Icon, current, target, percent, color }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#12121c] p-6">
      <div className="flex items-center justify-between mb-4">
        <span className="flex items-center gap-2 text-sm font-semibold text-white">
          <Icon size={17} className="text-violet-400" />
          {title}
        </span>
        <span className="text-lg font-bold text-white">{percent}%</span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-3 text-xs text-zinc-400">
        {current} completed of {target} target
      </p>
    </div>
  );
}

function MilestoneCard({ title, achieved, desc }) {
  return (
    <div
      className={`rounded-xl border p-4 transition ${
        achieved
          ? "border-emerald-500/30 bg-emerald-500/10"
          : "border-white/5 bg-[#09090f] opacity-60"
      }`}
    >
      <div className="flex items-center gap-2">
        <CheckCircle2
          size={16}
          className={achieved ? "text-emerald-400" : "text-zinc-600"}
        />
        <span className="text-sm font-semibold text-white">{title}</span>
      </div>
      <p className="mt-1 text-xs text-zinc-400">{desc}</p>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-10 w-64 rounded-xl bg-white/5" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-2xl bg-white/5" />
        ))}
      </div>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-72 rounded-2xl bg-white/5" />
        ))}
      </div>
    </div>
  );
}

export default Dashboard;
