import { useEffect, useState } from "react";
import {
  User,
  Lock,
  Bell,
  ShieldCheck,
  Target,
  Save,
  Loader2,
  Trash2
} from "lucide-react";
import { apiRequest } from "../utils/api.js";
import ConfirmModal from "./ConfirmModal.jsx";

function SettingsView({ user, onUserUpdate, onAccountDeleted, notify }) {
  const [name, setName] = useState(user?.name || "");
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(
    user?.dailyGoalMinutes ?? 60
  );
  const [weeklyGoalMinutes, setWeeklyGoalMinutes] = useState(
    user?.weeklyGoalMinutes ?? 420
  );
  const [studyReminderEnabled, setStudyReminderEnabled] = useState(
    Boolean(user?.studyReminderEnabled)
  );
  const [studyReminderTime, setStudyReminderTime] = useState(
    user?.studyReminderTime || "20:00"
  );
  const [autoResumeEnabled, setAutoResumeEnabled] = useState(
    user?.autoResumeEnabled ?? true
  );
  const [manualTrackingOnly, setManualTrackingOnly] = useState(
    user?.manualTrackingOnly ?? true
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileLoadError, setProfileLoadError] = useState("");

  // Fetch fresh profile once when Settings opens so email & name are always up to date
  useEffect(() => {
    let cancelled = false;
    setProfileLoading(true);
    setProfileLoadError("");

    apiRequest("/api/auth/me")
      .then((data) => {
        if (cancelled || !data?.user) return;
        setName(data.user.name || "");
        setDailyGoalMinutes(data.user.dailyGoalMinutes ?? 60);
        setWeeklyGoalMinutes(data.user.weeklyGoalMinutes ?? 420);
        setStudyReminderEnabled(Boolean(data.user.studyReminderEnabled));
        setStudyReminderTime(data.user.studyReminderTime || "20:00");
        setAutoResumeEnabled(data.user.autoResumeEnabled ?? true);
        setManualTrackingOnly(data.user.manualTrackingOnly ?? true);
        onUserUpdate(data.user);
      })
      .catch((err) => {
        if (cancelled || err.status === 401) return;
        setProfileLoadError(
          err.status === 404
            ? "Profile endpoint not found — restart your backend server to load the latest routes."
            : err.message || "Could not load your account email from the server."
        );
      })
      .finally(() => {
        if (!cancelled) setProfileLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Password form
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  // Delete account
  const [deletePassword, setDeletePassword] = useState("");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const data = await apiRequest("/api/auth/profile", {
        method: "PATCH",
        body: {
          name: name.trim(),
          dailyGoalMinutes: Number(dailyGoalMinutes),
          weeklyGoalMinutes: Number(weeklyGoalMinutes),
          studyReminderEnabled,
          studyReminderTime,
          autoResumeEnabled,
          manualTrackingOnly
        }
      });
      onUserUpdate(data.user);
      if (studyReminderEnabled && "Notification" in window && Notification.permission === "default") {
        Notification.requestPermission().catch(() => {});
      }
      notify("Settings saved successfully!", "success");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      notify("New password must be at least 8 characters.", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      notify("New passwords do not match.", "error");
      return;
    }

    setSavingPassword(true);
    try {
      await apiRequest("/api/auth/password", {
        method: "PATCH",
        body: { currentPassword, newPassword }
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      notify("Password updated successfully!", "success");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      await apiRequest("/api/auth/account", {
        method: "DELETE",
        body: { password: deletePassword }
      });
      setConfirmDeleteOpen(false);
      onAccountDeleted();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-white">Account & Preferences</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Manage your profile, learning goals, tracking privacy, and security.
        </p>
      </div>

      {/* Profile & Preferences */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl border border-white/10 bg-[#12121c] p-6 space-y-6"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-base font-bold text-white">
            <User size={18} className="text-violet-400" />
            Profile Information
          </div>
          {profileLoading && (
            <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
              <Loader2 size={13} className="animate-spin" />
              Loading...
            </span>
          )}
        </div>

        {profileLoadError && (
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-300">
            {profileLoadError}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Full Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name"
              className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500 placeholder:text-zinc-600"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Email Address
            </label>
            <input
              type="email"
              disabled
              readOnly
              value={user?.email || ""}
              placeholder={
                profileLoading
                  ? "Loading email..."
                  : "Email unavailable — please log out and log in again"
              }
              className="w-full rounded-xl border border-white/10 bg-[#09090f]/80 px-3.5 py-2.5 text-sm text-zinc-300 placeholder:text-zinc-500 cursor-not-allowed"
            />
          </div>
        </div>

        <div className="border-t border-white/10 pt-5 space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-white">
            <Target size={18} className="text-violet-400" />
            Learning Goals
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Daily Goal (minutes)
              </label>
              <input
                type="number"
                min={5}
                max={720}
                value={dailyGoalMinutes}
                onChange={(e) => setDailyGoalMinutes(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Weekly Goal (minutes)
              </label>
              <input
                type="number"
                min={30}
                max={5040}
                value={weeklyGoalMinutes}
                onChange={(e) => setWeeklyGoalMinutes(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 pt-5 space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-white">
            <Bell size={18} className="text-violet-400" />
            Study Reminders
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#09090f] p-4">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={studyReminderEnabled}
                onChange={(e) => setStudyReminderEnabled(e.target.checked)}
                className="h-4 w-4 accent-violet-600"
              />
              <div>
                <p className="text-sm font-medium text-white">Daily Study Reminder</p>
                <p className="text-xs text-zinc-500">
                  Receive a gentle reminder when PausePoint is open.
                </p>
              </div>
            </label>

            <input
              type="time"
              value={studyReminderTime}
              onChange={(e) => setStudyReminderTime(e.target.value)}
              disabled={!studyReminderEnabled}
              className="rounded-lg border border-white/10 bg-[#12121c] px-3 py-1.5 text-sm text-white outline-none disabled:opacity-40"
            />
          </div>
        </div>

        <div className="border-t border-white/10 pt-5 space-y-3">
          <div className="flex items-center gap-2 text-base font-bold text-white">
            <ShieldCheck size={18} className="text-violet-400" />
            Tracking Privacy
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#09090f] p-4 cursor-pointer">
            <input
              type="checkbox"
              checked={manualTrackingOnly}
              onChange={(e) => setManualTrackingOnly(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-violet-600"
            />
            <div>
              <p className="text-sm font-medium text-white">
                Only track videos I explicitly select
              </p>
              <p className="text-xs text-zinc-500 mt-0.5">
                Prevents music, shorts, and entertainment videos from ever being saved automatically.
              </p>
            </div>
          </label>

          <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#09090f] p-4 cursor-pointer">
            <input
              type="checkbox"
              checked={autoResumeEnabled}
              onChange={(e) => setAutoResumeEnabled(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-violet-600"
            />
            <div>
              <p className="text-sm font-medium text-white">
                Prompt to resume exact timestamp
              </p>
              <p className="text-xs text-zinc-500 mt-0.5">
                Automatically show the resume bar in the Chrome extension when reopening a saved video.
              </p>
            </div>
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
          >
            {savingProfile ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            Save Settings
          </button>
        </div>
      </form>

      {/* Change Password */}
      <form
        onSubmit={handleSavePassword}
        className="rounded-2xl border border-white/10 bg-[#12121c] p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-base font-bold text-white">
          <Lock size={18} className="text-violet-400" />
          Change Password
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <input
            type="password"
            required
            placeholder="Current password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500 placeholder:text-zinc-600"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="New password (min 8)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500 placeholder:text-zinc-600"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Confirm new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500 placeholder:text-zinc-600"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingPassword}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/5 disabled:opacity-50"
          >
            {savingPassword && <Loader2 size={15} className="animate-spin" />}
            Update Password
          </button>
        </div>
      </form>

      {/* Danger Zone */}
      <div className="rounded-2xl border border-red-500/25 bg-red-500/5 p-6 space-y-4">
        <div className="flex items-center gap-2 text-base font-bold text-red-400">
          <Trash2 size={18} />
          Danger Zone
        </div>
        <p className="text-xs text-zinc-400">
          Deleting your account permanently removes all saved videos, playlists, and watch history.
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="password"
            placeholder="Enter password to confirm"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            className="flex-1 rounded-xl border border-red-500/20 bg-[#09090f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-red-500 placeholder:text-zinc-600"
          />
          <button
            type="button"
            disabled={!deletePassword}
            onClick={() => setConfirmDeleteOpen(true)}
            className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-500 disabled:opacity-40"
          >
            Delete Account
          </button>
        </div>
      </div>

      <ConfirmModal
        open={confirmDeleteOpen}
        title="Permanently delete account?"
        message="This action cannot be undone. All your saved study videos, playlists, and learning statistics will be erased."
        confirmLabel="Yes, Delete Account"
        loading={deletingAccount}
        onConfirm={handleDeleteAccount}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}

export default SettingsView;
