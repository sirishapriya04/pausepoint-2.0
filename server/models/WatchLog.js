import mongoose from "mongoose";

const watchLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/
    },

    secondsWatched: {
      type: Number,
      default: 0,
      min: 0
    },

    videosCompleted: {
      type: Number,
      default: 0,
      min: 0
    },

    sessionsCount: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  {
    timestamps: true
  }
);

watchLogSchema.index(
  { user: 1, date: 1 },
  { unique: true }
);

const WatchLog = mongoose.model("WatchLog", watchLogSchema);

export default WatchLog;
