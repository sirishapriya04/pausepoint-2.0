import express from "express";
import mongoose from "mongoose";
import Video from "../models/Video.js";
import Playlist from "../models/Playlist.js";
import WatchLog from "../models/WatchLog.js";
import User from "../models/User.js";
import protect from "../middleware/authMiddleware.js";
import {
  getYouTubeId,
  buildThumbnailUrl,
  buildCanonicalUrl,
  fetchYouTubeMetadata,
  getDateKey
} from "../utils/youtube.js";

const router = express.Router();

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

// FETCH YOUTUBE VIDEO METADATA (oEmbed helper)
router.get("/metadata", protect, async (req, res) => {
  const youtubeVideoId = getYouTubeId(req.query.url || "");

  if (!youtubeVideoId) {
    return res.status(400).json({
      success: false,
      message: "Please provide a valid YouTube video URL."
    });
  }

  const meta = await fetchYouTubeMetadata(youtubeVideoId);

  res.json({
    success: true,
    youtubeVideoId,
    youtubeUrl: buildCanonicalUrl(youtubeVideoId),
    thumbnail: meta?.thumbnail || buildThumbnailUrl(youtubeVideoId),
    title: meta?.title || "",
    channel: meta?.channel || ""
  });
});

// ADD A SELECTED VIDEO
router.post("/", protect, async (req, res) => {
  try {
    const {
      youtubeUrl,
      title,
      channel,
      durationSeconds,
      playlist,
      notes,
      isBookmarked
    } = req.body;

    const youtubeVideoId = getYouTubeId(youtubeUrl || "");

    if (!youtubeVideoId) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid YouTube video URL."
      });
    }

    const existingVideo = await Video.findOne({
      user: req.user.id,
      youtubeVideoId
    });

    if (existingVideo) {
      return res.status(409).json({
        success: false,
        message: "This video is already in your library."
      });
    }

    let resolvedTitle = String(title || "").trim();
    let resolvedChannel = String(channel || "").trim();
    let resolvedThumbnail = buildThumbnailUrl(youtubeVideoId);

    if (!resolvedTitle || !resolvedChannel) {
      const meta = await fetchYouTubeMetadata(youtubeVideoId);
      if (meta) {
        if (!resolvedTitle) resolvedTitle = meta.title;
        if (!resolvedChannel) resolvedChannel = meta.channel;
        if (meta.thumbnail) resolvedThumbnail = meta.thumbnail;
      }
    }

    if (!resolvedTitle) {
      return res.status(400).json({
        success: false,
        message: "Please provide a video title."
      });
    }

    const duration = Number(durationSeconds ?? 0);

    if (!Number.isFinite(duration) || duration < 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid video duration."
      });
    }

    let playlistId = null;
    if (playlist) {
      if (!isValidObjectId(playlist)) {
        return res.status(400).json({
          success: false,
          message: "Invalid playlist ID."
        });
      }
      const ownedPlaylist = await Playlist.findOne({
        _id: playlist,
        user: req.user.id
      });
      if (!ownedPlaylist) {
        return res.status(404).json({
          success: false,
          message: "Selected playlist not found."
        });
      }
      playlistId = ownedPlaylist._id;
    }

    const video = await Video.create({
      user: req.user.id,
      youtubeVideoId,
      youtubeUrl: buildCanonicalUrl(youtubeVideoId),
      title: resolvedTitle.slice(0, 200),
      channel: resolvedChannel.slice(0, 120),
      thumbnail: resolvedThumbnail,
      durationSeconds: Math.floor(duration),
      playlist: playlistId,
      notes: String(notes || "").slice(0, 2000),
      isBookmarked: Boolean(isBookmarked)
    });

    await video.populate("playlist", "name color");

    res.status(201).json({
      success: true,
      message: "Study video added successfully!",
      video
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This video is already in your library."
      });
    }

    console.error("Add video error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to add video."
    });
  }
});

// GET ALL SELECTED VIDEOS (with search, filter, sort)
router.get("/", protect, async (req, res) => {
  try {
    const { search, status, playlist, sort } = req.query;

    const filter = { user: req.user.id };

    if (search && String(search).trim()) {
      const escaped = String(search)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [{ title: regex }, { channel: regex }, { notes: regex }];
    }

    if (status === "completed") {
      filter.isCompleted = true;
    } else if (status === "in_progress") {
      filter.isCompleted = false;
      filter.lastPositionSeconds = { $gt: 0 };
    } else if (status === "unstarted") {
      filter.isCompleted = false;
      filter.lastPositionSeconds = 0;
    } else if (status === "bookmarked") {
      filter.isBookmarked = true;
    }

    if (playlist === "none") {
      filter.playlist = null;
    } else if (playlist && isValidObjectId(playlist)) {
      filter.playlist = playlist;
    }

    const sortMap = {
      recent: { lastWatchedAt: -1, updatedAt: -1 },
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      progress_desc: { progressPercent: -1, updatedAt: -1 },
      progress_asc: { progressPercent: 1, updatedAt: -1 },
      title: { title: 1 },
      duration_desc: { durationSeconds: -1 }
    };

    const sortOption = sortMap[sort] || { updatedAt: -1 };

    const videos = await Video.find(filter)
      .populate("playlist", "name color")
      .sort(sortOption);

    res.json({
      success: true,
      count: videos.length,
      videos
    });
  } catch (error) {
    console.error("Fetch videos error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to fetch videos."
    });
  }
});

// GET SINGLE VIDEO
router.get("/:id", protect, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid video ID."
      });
    }

    const video = await Video.findOne({
      _id: req.params.id,
      user: req.user.id
    }).populate("playlist", "name color");

    if (!video) {
      return res.status(404).json({
        success: false,
        message: "Video not found."
      });
    }

    res.json({
      success: true,
      video
    });
  } catch (error) {
    console.error("Get video error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to fetch video."
    });
  }
});

// UPDATE VIDEO DETAILS (bookmark, playlist, title, notes, reset, complete)
router.patch("/:id", protect, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid video ID."
      });
    }

    const video = await Video.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!video) {
      return res.status(404).json({
        success: false,
        message: "Video not found."
      });
    }

    const { title, channel, isBookmarked, playlist, notes, isCompleted, resetProgress } =
      req.body;

    if (title !== undefined) {
      const trimmed = String(title).trim();
      if (!trimmed) {
        return res.status(400).json({
          success: false,
          message: "Title cannot be empty."
        });
      }
      video.title = trimmed.slice(0, 200);
    }

    if (channel !== undefined) {
      video.channel = String(channel).trim().slice(0, 120);
    }

    if (isBookmarked !== undefined) {
      video.isBookmarked = Boolean(isBookmarked);
    }

    if (notes !== undefined) {
      video.notes = String(notes).slice(0, 2000);
    }

    if (playlist !== undefined) {
      if (playlist === null || playlist === "") {
        video.playlist = null;
      } else {
        if (!isValidObjectId(playlist)) {
          return res.status(400).json({
            success: false,
            message: "Invalid playlist ID."
          });
        }
        const ownedPlaylist = await Playlist.findOne({
          _id: playlist,
          user: req.user.id
        });
        if (!ownedPlaylist) {
          return res.status(404).json({
            success: false,
            message: "Playlist not found."
          });
        }
        video.playlist = ownedPlaylist._id;
      }
    }

    if (resetProgress === true) {
      video.lastPositionSeconds = 0;
      video.progressPercent = 0;
      video.isCompleted = false;
      video.completedAt = null;
    } else if (isCompleted !== undefined) {
      const wasCompleted = video.isCompleted;
      video.isCompleted = Boolean(isCompleted);
      if (video.isCompleted) {
        video.progressPercent = 100;
        if (video.durationSeconds > 0) {
          video.lastPositionSeconds = video.durationSeconds;
        }
        if (!wasCompleted) {
          video.completedAt = new Date();
          const todayKey = getDateKey();
          await WatchLog.findOneAndUpdate(
            { user: req.user.id, date: todayKey },
            { $inc: { videosCompleted: 1 } },
            { upsert: true, new: true }
          );
        }
      } else {
        video.completedAt = null;
        if (video.durationSeconds > 0 && video.lastPositionSeconds >= video.durationSeconds) {
          video.lastPositionSeconds = 0;
          video.progressPercent = 0;
        }
      }
    }

    await video.save();
    await video.populate("playlist", "name color");

    res.json({
      success: true,
      message: "Video updated successfully!",
      video
    });
  } catch (error) {
    console.error("Update video error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to update video."
    });
  }
});

// UPDATE WATCH PROGRESS
router.patch("/:id/progress", protect, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid video ID."
      });
    }

    const { positionSeconds, durationSeconds, watchedDeltaSeconds, forceUpdate } =
      req.body;

    const position = Number(positionSeconds);
    const duration = Number(durationSeconds);

    if (
      !Number.isFinite(position) ||
      !Number.isFinite(duration) ||
      position < 0 ||
      duration <= 0 ||
      position > duration + 2
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid playback progress."
      });
    }

    const video = await Video.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!video) {
      return res.status(404).json({
        success: false,
        message: "Video not found in your library."
      });
    }

    // Ignore stale checkpoints that arrive out of order unless forced by user.
    if (!forceUpdate && position + 5 < video.lastPositionSeconds) {
      return res.json({
        success: true,
        ignored: true,
        message: "Older checkpoint ignored.",
        video
      });
    }

    const previousPosition = video.lastPositionSeconds || 0;
    const wasCompleted = video.isCompleted;

    const safePosition = Math.min(Math.floor(position), Math.floor(duration));
    const safeDuration = Math.floor(duration);

    let delta = 0;
    if (
      watchedDeltaSeconds !== undefined &&
      Number.isFinite(Number(watchedDeltaSeconds)) &&
      Number(watchedDeltaSeconds) > 0
    ) {
      delta = Math.min(Math.floor(Number(watchedDeltaSeconds)), 120);
    } else if (safePosition > previousPosition) {
      // Cap automatic jump deltas to avoid inflating watch time when scrubbing forward
      const rawDelta = safePosition - previousPosition;
      delta = rawDelta <= 60 ? rawDelta : 0;
    }

    video.durationSeconds = safeDuration;
    video.lastPositionSeconds = safePosition;
    video.totalWatchedSeconds = (video.totalWatchedSeconds || 0) + delta;
    video.progressPercent = Math.min(
      100,
      Number(((safePosition / safeDuration) * 100).toFixed(1))
    );

    const nowCompleted = safePosition >= safeDuration - 10;
    video.isCompleted = nowCompleted;
    if (nowCompleted && !wasCompleted) {
      video.completedAt = new Date();
    }

    video.lastWatchedAt = new Date();

    await video.save();

    // Update daily WatchLog & user active date for analytics and streaks
    const todayKey = getDateKey();
    const incUpdate = { sessionsCount: 1 };
    if (delta > 0) incUpdate.secondsWatched = delta;
    if (nowCompleted && !wasCompleted) incUpdate.videosCompleted = 1;

    await Promise.all([
      WatchLog.findOneAndUpdate(
        { user: req.user.id, date: todayKey },
        { $inc: incUpdate },
        { upsert: true, new: true }
      ),
      User.updateOne(
        { _id: req.user.id },
        { $set: { lastActiveDate: todayKey } }
      )
    ]);

    await video.populate("playlist", "name color");

    res.json({
      success: true,
      message: "Progress saved successfully!",
      video
    });
  } catch (error) {
    console.error("Progress update error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to update progress."
    });
  }
});

// DELETE A SELECTED VIDEO
router.delete("/:id", protect, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid video ID."
      });
    }

    const video = await Video.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id
    });

    if (!video) {
      return res.status(404).json({
        success: false,
        message: "Video not found."
      });
    }

    res.json({
      success: true,
      message: "Video removed from your library."
    });
  } catch (error) {
    console.error("Delete video error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to delete video."
    });
  }
});

export default router;
