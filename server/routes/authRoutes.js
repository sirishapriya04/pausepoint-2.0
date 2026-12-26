import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Video from "../models/Video.js";
import Playlist from "../models/Playlist.js";
import WatchLog from "../models/WatchLog.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

const formatUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  dailyGoalMinutes: user.dailyGoalMinutes ?? 60,
  weeklyGoalMinutes: user.weeklyGoalMinutes ?? 420,
  studyReminderEnabled: user.studyReminderEnabled ?? false,
  studyReminderTime: user.studyReminderTime || "20:00",
  autoResumeEnabled: user.autoResumeEnabled ?? true,
  manualTrackingOnly: user.manualTrackingOnly ?? true,
  createdAt: user.createdAt
});

const signToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: "7d" });

// REGISTER
router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide all fields."
      });
    }

    if (String(password).length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters."
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address."
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: hashedPassword
    });

    const token = signToken(user._id);

    res.status(201).json({
      success: true,
      message: "Registration successful!",
      token,
      user: formatUser(user)
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already registered."
      });
    }

    console.error("Registration error:", error);
    res.status(500).json({
      success: false,
      message: "Registration failed."
    });
  }
});

// LOGIN
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required."
      });
    }

    const user = await User.findOne({
      email: String(email).trim().toLowerCase()
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    const token = signToken(user._id);

    res.json({
      success: true,
      message: "Login successful!",
      token,
      user: formatUser(user)
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      success: false,
      message: "Login failed."
    });
  }
});

// GET CURRENT USER (session validation & persistence)
router.get("/me", protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Account no longer exists."
      });
    }

    res.json({
      success: true,
      user: formatUser(user)
    });
  } catch (error) {
    console.error("Get me error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load profile."
    });
  }
});

// UPDATE PROFILE & PREFERENCES
router.patch("/profile", protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    const {
      name,
      dailyGoalMinutes,
      weeklyGoalMinutes,
      studyReminderEnabled,
      studyReminderTime,
      autoResumeEnabled,
      manualTrackingOnly
    } = req.body;

    if (name !== undefined) {
      const trimmed = String(name).trim();
      if (!trimmed) {
        return res.status(400).json({
          success: false,
          message: "Name cannot be empty."
        });
      }
      user.name = trimmed.slice(0, 80);
    }

    if (dailyGoalMinutes !== undefined) {
      const value = Number(dailyGoalMinutes);
      if (!Number.isFinite(value) || value < 5 || value > 720) {
        return res.status(400).json({
          success: false,
          message: "Daily goal must be between 5 and 720 minutes."
        });
      }
      user.dailyGoalMinutes = Math.round(value);
    }

    if (weeklyGoalMinutes !== undefined) {
      const value = Number(weeklyGoalMinutes);
      if (!Number.isFinite(value) || value < 30 || value > 5040) {
        return res.status(400).json({
          success: false,
          message: "Weekly goal must be between 30 and 5040 minutes."
        });
      }
      user.weeklyGoalMinutes = Math.round(value);
    }

    if (studyReminderEnabled !== undefined) {
      user.studyReminderEnabled = Boolean(studyReminderEnabled);
    }

    if (studyReminderTime !== undefined) {
      if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(String(studyReminderTime))) {
        return res.status(400).json({
          success: false,
          message: "Reminder time must be in HH:MM format."
        });
      }
      user.studyReminderTime = String(studyReminderTime);
    }

    if (autoResumeEnabled !== undefined) {
      user.autoResumeEnabled = Boolean(autoResumeEnabled);
    }

    if (manualTrackingOnly !== undefined) {
      user.manualTrackingOnly = Boolean(manualTrackingOnly);
    }

    await user.save();

    res.json({
      success: true,
      message: "Settings saved successfully!",
      user: formatUser(user)
    });
  } catch (error) {
    console.error("Update profile error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to update settings."
    });
  }
});

// CHANGE PASSWORD
router.patch("/password", protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current and new passwords are required."
      });
    }

    if (String(newPassword).length < 8) {
      return res.status(400).json({
        success: false,
        message: "New password must contain at least 8 characters."
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect."
      });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();

    res.json({
      success: true,
      message: "Password updated successfully!"
    });
  } catch (error) {
    console.error("Password update error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to update password."
    });
  }
});

// DELETE ACCOUNT
router.delete("/account", protect, async (req, res) => {
  try {
    const { password } = req.body || {};

    if (!password) {
      return res.status(400).json({
        success: false,
        message: "Please confirm your password to delete your account."
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Incorrect password."
      });
    }

    await Promise.all([
      Video.deleteMany({ user: user._id }),
      Playlist.deleteMany({ user: user._id }),
      WatchLog.deleteMany({ user: user._id }),
      User.deleteOne({ _id: user._id })
    ]);

    res.json({
      success: true,
      message: "Account deleted successfully."
    });
  } catch (error) {
    console.error("Delete account error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to delete account."
    });
  }
});

export default router;
