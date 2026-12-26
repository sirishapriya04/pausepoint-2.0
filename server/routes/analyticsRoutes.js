import express from "express";
import Video from "../models/Video.js";
import Playlist from "../models/Playlist.js";
import WatchLog from "../models/WatchLog.js";
import User from "../models/User.js";
import protect from "../middleware/authMiddleware.js";
import { getDateKey } from "../utils/youtube.js";

const router = express.Router();

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

router.get("/summary", protect, async (req, res) => {
  try {
    const userId = req.user.id;

    const [user, videos, playlistsCount, logs] = await Promise.all([
      User.findById(userId).select(
        "dailyGoalMinutes weeklyGoalMinutes studyReminderEnabled studyReminderTime"
      ),
      Video.find({ user: userId })
        .populate("playlist", "name color")
        .sort({ lastWatchedAt: -1, updatedAt: -1 })
        .lean(),
      Playlist.countDocuments({ user: userId }),
      WatchLog.find({ user: userId }).sort({ date: -1 }).lean()
    ]);

    const logByDate = new Map(logs.map((entry) => [entry.date, entry]));

    const videosTracked = videos.length;
    const completedVideos = videos.filter((v) => v.isCompleted).length;
    const inProgressVideos = videos.filter(
      (v) => !v.isCompleted && (v.lastPositionSeconds || 0) > 0
    ).length;
    const bookmarkedVideos = videos.filter((v) => v.isBookmarked).length;

    const totalFromLogs = logs.reduce(
      (sum, entry) => sum + (entry.secondsWatched || 0),
      0
    );
    const totalFromVideos = videos.reduce(
      (sum, v) => sum + Math.max(v.totalWatchedSeconds || 0, v.lastPositionSeconds || 0),
      0
    );
    const totalWatchTimeSeconds = Math.max(totalFromLogs, totalFromVideos);

    // Compute streak (consecutive days with activity ending today or yesterday)
    const today = new Date();
    const todayKey = getDateKey(today);

    const hasActivity = (dateKey) => {
      const log = logByDate.get(dateKey);
      return Boolean(log && (log.secondsWatched > 0 || log.videosCompleted > 0 || log.sessionsCount > 0));
    };

    let streakDays = 0;
    const cursor = new Date(today);
    if (!hasActivity(todayKey)) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (streakDays < 365 && hasActivity(getDateKey(cursor))) {
      streakDays += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    // Build last 7 days weekly chart
    const weeklyChart = [];
    let weekSecondsWatched = 0;
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = getDateKey(d);
      const log = logByDate.get(key);
      const seconds = log?.secondsWatched || 0;
      weekSecondsWatched += seconds;
      weeklyChart.push({
        date: key,
        label: DAY_LABELS[d.getDay()],
        secondsWatched: seconds,
        minutesWatched: Number((seconds / 60).toFixed(1)),
        videosCompleted: log?.videosCompleted || 0
      });
    }

    // Build last 30 days monthly chart
    const monthlyChart = [];
    let monthSecondsWatched = 0;
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = getDateKey(d);
      const log = logByDate.get(key);
      const seconds = log?.secondsWatched || 0;
      monthSecondsWatched += seconds;
      monthlyChart.push({
        date: key,
        label: `${d.getDate()}`,
        secondsWatched: seconds,
        minutesWatched: Number((seconds / 60).toFixed(1)),
        videosCompleted: log?.videosCompleted || 0
      });
    }

    // Build 84-day (12-week) activity heatmap calendar
    const calendarHeatmap = [];
    for (let i = 83; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = getDateKey(d);
      const log = logByDate.get(key);
      const seconds = log?.secondsWatched || 0;
      calendarHeatmap.push({
        date: key,
        secondsWatched: seconds,
        minutesWatched: Math.round(seconds / 60),
        videosCompleted: log?.videosCompleted || 0,
        sessionsCount: log?.sessionsCount || 0
      });
    }

    const dailyGoalMinutes = user?.dailyGoalMinutes ?? 60;
    const weeklyGoalMinutes = user?.weeklyGoalMinutes ?? 420;
    const todaySecondsWatched = logByDate.get(todayKey)?.secondsWatched || 0;

    const dailyGoalPercent = Math.min(
      100,
      Math.round((todaySecondsWatched / (dailyGoalMinutes * 60)) * 100)
    );
    const weeklyGoalPercent = Math.min(
      100,
      Math.round((weekSecondsWatched / (weeklyGoalMinutes * 60)) * 100)
    );

    const recentHistory = videos
      .filter((v) => v.lastWatchedAt)
      .slice(0, 10);

    res.json({
      success: true,
      stats: {
        totalWatchTimeSeconds,
        videosTracked,
        completedVideos,
        inProgressVideos,
        bookmarkedVideos,
        playlistsCount,
        streakDays,
        todaySecondsWatched,
        dailyGoalMinutes,
        dailyGoalPercent,
        weekSecondsWatched,
        weeklyGoalMinutes,
        weeklyGoalPercent,
        monthSecondsWatched,
        avgCompletionPercent:
          videosTracked > 0
            ? Math.round(
                videos.reduce((sum, v) => sum + (v.progressPercent || 0), 0) /
                  videosTracked
              )
            : 0
      },
      weeklyChart,
      monthlyChart,
      calendarHeatmap,
      recentHistory
    });
  } catch (error) {
    console.error("Analytics summary error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load analytics."
    });
  }
});

export default router;
