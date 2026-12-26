import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    password: {
      type: String,
      required: true
    },

    dailyGoalMinutes: {
      type: Number,
      default: 60,
      min: 5,
      max: 720
    },

    weeklyGoalMinutes: {
      type: Number,
      default: 420,
      min: 30,
      max: 5040
    },

    studyReminderEnabled: {
      type: Boolean,
      default: false
    },

    studyReminderTime: {
      type: String,
      default: "20:00",
      match: /^([01]\d|2[0-3]):([0-5]\d)$/
    },

    autoResumeEnabled: {
      type: Boolean,
      default: true
    },

    manualTrackingOnly: {
      type: Boolean,
      default: true
    },

    lastActiveDate: {
      type: String,
      default: null
    }
  },
  {
    timestamps: true
  }
);

const User = mongoose.model("User", userSchema);

export default User;
