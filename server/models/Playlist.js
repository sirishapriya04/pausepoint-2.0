import mongoose from "mongoose";

const playlistSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80
    },

    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 300
    },

    color: {
      type: String,
      default: "violet",
      enum: ["violet", "blue", "emerald", "amber", "rose", "cyan"]
    }
  },
  {
    timestamps: true
  }
);

playlistSchema.index(
  { user: 1, name: 1 },
  { unique: true }
);

const Playlist = mongoose.model("Playlist", playlistSchema);

export default Playlist;
