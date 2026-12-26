import express from "express";
import mongoose from "mongoose";
import Playlist from "../models/Playlist.js";
import Video from "../models/Video.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);
const ALLOWED_COLORS = ["violet", "blue", "emerald", "amber", "rose", "cyan"];

// GET ALL PLAYLISTS WITH COMPUTED STATS
router.get("/", protect, async (req, res) => {
  try {
    const [playlists, videos] = await Promise.all([
      Playlist.find({ user: req.user.id }).sort({ createdAt: -1 }).lean(),
      Video.find({ user: req.user.id }).lean()
    ]);

    const enriched = playlists.map((playlist) => {
      const members = videos.filter(
        (v) => v.playlist && String(v.playlist) === String(playlist._id)
      );
      const videoCount = members.length;
      const completedCount = members.filter((v) => v.isCompleted).length;
      const totalDurationSeconds = members.reduce(
        (sum, v) => sum + (v.durationSeconds || 0),
        0
      );
      const avgProgress =
        videoCount > 0
          ? Math.round(
              members.reduce((sum, v) => sum + (v.progressPercent || 0), 0) /
                videoCount
            )
          : 0;

      return {
        ...playlist,
        videoCount,
        completedCount,
        totalDurationSeconds,
        avgProgress
      };
    });

    res.json({
      success: true,
      count: enriched.length,
      playlists: enriched
    });
  } catch (error) {
    console.error("Fetch playlists error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to fetch playlists."
    });
  }
});

// CREATE PLAYLIST
router.post("/", protect, async (req, res) => {
  try {
    const { name, description, color } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide a playlist name."
      });
    }

    const safeColor = ALLOWED_COLORS.includes(color) ? color : "violet";

    const playlist = await Playlist.create({
      user: req.user.id,
      name: String(name).trim().slice(0, 80),
      description: String(description || "").trim().slice(0, 300),
      color: safeColor
    });

    res.status(201).json({
      success: true,
      message: "Playlist created successfully!",
      playlist: {
        ...playlist.toObject(),
        videoCount: 0,
        completedCount: 0,
        totalDurationSeconds: 0,
        avgProgress: 0
      }
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "You already have a playlist with that name."
      });
    }

    console.error("Create playlist error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to create playlist."
    });
  }
});

// UPDATE PLAYLIST
router.patch("/:id", protect, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid playlist ID."
      });
    }

    const playlist = await Playlist.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!playlist) {
      return res.status(404).json({
        success: false,
        message: "Playlist not found."
      });
    }

    const { name, description, color } = req.body;

    if (name !== undefined) {
      const trimmed = String(name).trim();
      if (!trimmed) {
        return res.status(400).json({
          success: false,
          message: "Playlist name cannot be empty."
        });
      }
      playlist.name = trimmed.slice(0, 80);
    }

    if (description !== undefined) {
      playlist.description = String(description).trim().slice(0, 300);
    }

    if (color !== undefined && ALLOWED_COLORS.includes(color)) {
      playlist.color = color;
    }

    await playlist.save();

    res.json({
      success: true,
      message: "Playlist updated successfully!",
      playlist
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "You already have a playlist with that name."
      });
    }

    console.error("Update playlist error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to update playlist."
    });
  }
});

// DELETE PLAYLIST (unassigns videos rather than deleting them)
router.delete("/:id", protect, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid playlist ID."
      });
    }

    const playlist = await Playlist.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id
    });

    if (!playlist) {
      return res.status(404).json({
        success: false,
        message: "Playlist not found."
      });
    }

    await Video.updateMany(
      { user: req.user.id, playlist: playlist._id },
      { $set: { playlist: null } }
    );

    res.json({
      success: true,
      message: "Playlist deleted. Videos remain in your library."
    });
  } catch (error) {
    console.error("Delete playlist error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to delete playlist."
    });
  }
});

export default router;
