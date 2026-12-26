import { useEffect, useState } from "react";
import {
  X,
  Link2,
  Sparkles,
  Loader2,
  Bookmark,
  Plus,
  Save
} from "lucide-react";
import { apiRequest } from "../utils/api.js";
import { extractYouTubeId, parseDurationInput } from "../utils/format.js";

function AddVideoModal({
  open,
  editingVideo = null,
  playlists = [],
  onClose,
  onSaved,
  notify
}) {
  const isEditing = Boolean(editingVideo);

  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [title, setTitle] = useState("");
  const [channel, setChannel] = useState("");
  const [durationInput, setDurationInput] = useState("");
  const [playlistId, setPlaylistId] = useState("");
  const [notes, setNotes] = useState("");
  const [isBookmarked, setIsBookmarked] = useState(false);

  const [fetchingMeta, setFetchingMeta] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (editingVideo) {
      setYoutubeUrl(editingVideo.youtubeUrl || "");
      setTitle(editingVideo.title || "");
      setChannel(editingVideo.channel || "");
      setDurationInput("");
      setPlaylistId(editingVideo.playlist?._id || editingVideo.playlist || "");
      setNotes(editingVideo.notes || "");
      setIsBookmarked(Boolean(editingVideo.isBookmarked));
    } else {
      setYoutubeUrl("");
      setTitle("");
      setChannel("");
      setDurationInput("");
      setPlaylistId("");
      setNotes("");
      setIsBookmarked(false);
    }
  }, [open, editingVideo]);

  if (!open) return null;

  const detectedId = extractYouTubeId(youtubeUrl);

  const handleFetchMetadata = async () => {
    setError("");
    if (!detectedId) {
      setError("Please enter a valid YouTube video URL first.");
      return;
    }

    setFetchingMeta(true);
    try {
      const data = await apiRequest(
        `/api/videos/metadata?url=${encodeURIComponent(youtubeUrl.trim())}`
      );
      if (data.title) setTitle(data.title);
      if (data.channel) setChannel(data.channel);
      if (data.title || data.channel) {
        notify("Fetched video details from YouTube!", "info");
      } else {
        notify("Could not auto-fetch title. Please enter it manually.", "info");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setFetchingMeta(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!isEditing) {
      if (!detectedId) {
        setError("Please enter a valid YouTube URL (youtube.com/watch?v=... or youtu.be/...).");
        return;
      }
    }

    if (!title.trim()) {
      setError("Please provide a video title.");
      return;
    }

    setSubmitting(true);
    try {
      if (isEditing) {
        const data = await apiRequest(`/api/videos/${editingVideo._id}`, {
          method: "PATCH",
          body: {
            title: title.trim(),
            channel: channel.trim(),
            playlist: playlistId || null,
            notes: notes.trim(),
            isBookmarked
          }
        });
        notify("Video updated!", "success");
        onSaved(data.video, "edit");
      } else {
        const durationSeconds = parseDurationInput(durationInput);
        const data = await apiRequest("/api/videos", {
          method: "POST",
          body: {
            youtubeUrl: youtubeUrl.trim(),
            title: title.trim(),
            channel: channel.trim(),
            durationSeconds,
            playlist: playlistId || null,
            notes: notes.trim(),
            isBookmarked
          }
        });
        notify("Study video added to your library!", "success");
        onSaved(data.video, "create");
      }
      onClose();
    } catch (err) {
      setError(err.message || "Unable to save video.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl border border-white/10 bg-[#12121c] p-6 shadow-2xl my-8 animate-[fadeIn_0.15s_ease-out]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-xl font-bold text-white">
              {isEditing ? "Edit Study Video" : "Add Study Video"}
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              {isEditing
                ? "Update playlist, notes, or bookmark status."
                : "Only videos you explicitly add are tracked by PausePoint."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/10 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isEditing && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                YouTube URL *
              </label>
              <div className="flex gap-2">
                <div className="flex flex-1 items-center gap-2 rounded-xl border border-white/10 bg-[#09090f] px-3 focus-within:border-violet-500">
                  <Link2 size={16} className="shrink-0 text-zinc-500" />
                  <input
                    type="url"
                    required
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full bg-transparent py-2.5 text-sm text-white outline-none placeholder:text-zinc-600"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleFetchMetadata}
                  disabled={fetchingMeta || !detectedId}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-violet-500/30 bg-violet-500/15 px-3 py-2 text-xs font-semibold text-violet-300 transition hover:bg-violet-500/25 disabled:opacity-40"
                >
                  {fetchingMeta ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Sparkles size={14} />
                  )}
                  Fetch
                </button>
              </div>
              {youtubeUrl && !detectedId && (
                <p className="mt-1 text-xs text-red-400">
                  Enter a valid youtube.com/watch?v=, youtu.be/, or shorts/ URL.
                </p>
              )}
            </div>
          )}

          {/* Live thumbnail preview */}
          {(detectedId || isEditing) && (
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#09090f] flex items-center gap-3 p-2.5">
              <img
                src={`https://img.youtube.com/vi/${
                  isEditing ? editingVideo.youtubeVideoId : detectedId
                }/hqdefault.jpg`}
                alt="Video thumbnail preview"
                className="h-16 w-28 shrink-0 rounded-xl object-cover bg-zinc-900"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-white">
                  {title || "Video title preview"}
                </p>
                <p className="truncate text-xs text-zinc-500 mt-0.5">
                  {channel || `YouTube ID: ${isEditing ? editingVideo.youtubeVideoId : detectedId}`}
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Video Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Data Structures & Algorithms Full Course"
              className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500 placeholder:text-zinc-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Channel Name
              </label>
              <input
                type="text"
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                placeholder="e.g., freeCodeCamp"
                className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500 placeholder:text-zinc-600"
              />
            </div>

            {!isEditing && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Duration (optional)
                </label>
                <input
                  type="text"
                  value={durationInput}
                  onChange={(e) => setDurationInput(e.target.value)}
                  placeholder="HH:MM:SS or mins"
                  className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500 placeholder:text-zinc-600"
                />
              </div>
            )}

            <div className={isEditing ? "" : "sm:col-span-2"}>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Playlist
              </label>
              <select
                value={playlistId}
                onChange={(e) => setPlaylistId(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
              >
                <option value="">No playlist</option>
                {playlists.map((pl) => (
                  <option key={pl._id} value={pl._id}>
                    {pl.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Study Notes (optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Key chapters, concepts to revisit, or exam reminders..."
              className="w-full resize-none rounded-xl border border-white/10 bg-[#09090f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500 placeholder:text-zinc-600"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-[#09090f] px-3.5 py-2.5 text-sm text-zinc-300">
            <input
              type="checkbox"
              checked={isBookmarked}
              onChange={(e) => setIsBookmarked(e.target.checked)}
              className="h-4 w-4 accent-amber-500"
            />
            <Bookmark size={15} className="text-amber-400" />
            Save to Bookmarks for quick access
          </label>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/25 bg-red-500/10 p-3 text-xs text-red-300"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 size={16} className="animate-spin" />
              ) : isEditing ? (
                <Save size={16} />
              ) : (
                <Plus size={16} />
              )}
              {isEditing ? "Save Changes" : "Add Video"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AddVideoModal;
