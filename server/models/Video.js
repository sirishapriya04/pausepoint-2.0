import mongoose from "mongoose";

const videoSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    youtubeVideoId: {
      type: String,
      required: true
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },

    channel: {
      type: String,
      default: "",
      trim: true,
      maxlength: 120
    },

    youtubeUrl: {
      type: String,
      required: true
    },

    thumbnail: {
      type: String,
      default: ""
    },

    durationSeconds: {
      type: Number,
      default: 0,
      min: 0
    },

    lastPositionSeconds: {
      type: Number,
      default: 0,
      min: 0
    },

    totalWatchedSeconds: {
      type: Number,
      default: 0,
      min: 0
    },

    progressPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },

    isCompleted: {
      type: Boolean,
      default: false
    },

    completedAt: {
      type: Date,
      default: null
    },

    isBookmarked: {
      type: Boolean,
      default: false
    },

    playlist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Playlist",
      default: null
    },

    notes: {
      type: String,
      default: "",
      maxlength: 2000
    },

    lastWatchedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

// A user cannot add the same YouTube video twice.
videoSchema.index(
  { user: 1, youtubeVideoId: 1 },
  { unique: true }
);

const Video = mongoose.model("Video", videoSchema);

export default Video;
