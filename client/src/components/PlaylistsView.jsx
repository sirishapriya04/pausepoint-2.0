import { useState } from "react";
import {
  ListVideo,
  Plus,
  Trash2,
  Pencil,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  X
} from "lucide-react";
import { apiRequest } from "../utils/api.js";
import { PLAYLIST_COLORS } from "../utils/format.js";
import VideoCard from "./VideoCard.jsx";
import ConfirmModal from "./ConfirmModal.jsx";

const COLOR_KEYS = Object.keys(PLAYLIST_COLORS);

function PlaylistsView({
  playlists,
  videos,
  onPlaylistsChanged,
  onVideoActions,
  onOpenAddVideo,
  notify
}) {
  const [selectedPlaylistId, setSelectedPlaylistId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("violet");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const selectedPlaylist = playlists.find((p) => p._id === selectedPlaylistId);
  const playlistVideos = selectedPlaylist
    ? videos.filter(
        (v) => (v.playlist?._id || v.playlist) === selectedPlaylist._id
      )
    : [];

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setColor("violet");
    setModalOpen(true);
  };

  const openEdit = (pl) => {
    setEditing(pl);
    setName(pl.name);
    setDescription(pl.description || "");
    setColor(pl.color || "violet");
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (editing) {
        await apiRequest(`/api/playlists/${editing._id}`, {
          method: "PATCH",
          body: { name: name.trim(), description: description.trim(), color }
        });
        notify("Playlist updated!", "success");
      } else {
        await apiRequest("/api/playlists", {
          method: "POST",
          body: { name: name.trim(), description: description.trim(), color }
        });
        notify("Playlist created!", "success");
      }
      setModalOpen(false);
      await onPlaylistsChanged();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/playlists/${deleteTarget._id}`, {
        method: "DELETE"
      });
      notify("Playlist deleted. Videos remain in your library.", "info");
      if (selectedPlaylistId === deleteTarget._id) setSelectedPlaylistId(null);
      setDeleteTarget(null);
      await onPlaylistsChanged();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setDeleting(false);
    }
  };

  if (selectedPlaylist) {
    const style = PLAYLIST_COLORS[selectedPlaylist.color] || PLAYLIST_COLORS.violet;
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedPlaylistId(null)}
              className="rounded-xl border border-white/10 p-2.5 text-zinc-400 hover:bg-white/5 hover:text-white"
              aria-label="Back to playlists"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className={`h-3 w-3 rounded-full ${style.bg}`} />
                <h1 className="text-2xl font-bold text-white">{selectedPlaylist.name}</h1>
              </div>
              {selectedPlaylist.description && (
                <p className="mt-1 text-sm text-zinc-400">
                  {selectedPlaylist.description}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAddVideo}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
          >
            <Plus size={16} />
            Add Video
          </button>
        </div>

        {playlistVideos.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/15 bg-[#12121c] p-12 text-center">
            <ListVideo size={36} className="mx-auto text-zinc-600 mb-3" />
            <h3 className="text-lg font-semibold text-white">No videos in this playlist yet</h3>
            <p className="mt-1 text-sm text-zinc-500">
              Add a new study video or edit an existing video to assign it here.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {playlistVideos.map((video) => (
              <VideoCard key={video._id} video={video} {...onVideoActions} />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Learning Playlists</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Group your courses and tutorials into structured study collections.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500"
        >
          <Plus size={17} />
          New Playlist
        </button>
      </div>

      {playlists.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/15 bg-[#12121c] p-12 text-center">
          <ListVideo size={40} className="mx-auto text-violet-400/70 mb-3" />
          <h3 className="text-lg font-semibold text-white">Create your first playlist</h3>
          <p className="mt-1.5 text-sm text-zinc-500 max-w-md mx-auto">
            Organize topics like “DSA Preparation”, “Java Full Course”, or
            “System Design” to track progress per subject.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
          >
            <Plus size={16} />
            Create Playlist
          </button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {playlists.map((pl) => {
            const style = PLAYLIST_COLORS[pl.color] || PLAYLIST_COLORS.violet;
            return (
              <div
                key={pl._id}
                onClick={() => setSelectedPlaylistId(pl._id)}
                className="group cursor-pointer rounded-2xl border border-white/10 bg-[#12121c] p-5 transition hover:-translate-y-0.5 hover:border-violet-500/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className={`rounded-xl p-2.5 ${style.soft} ${style.text}`}>
                    <ListVideo size={20} />
                  </div>
                  <div
                    className="flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => openEdit(pl)}
                      className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/10 hover:text-white"
                      aria-label="Edit playlist"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(pl)}
                      className="rounded-lg p-1.5 text-zinc-500 hover:bg-red-500/15 hover:text-red-400"
                      aria-label="Delete playlist"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <h3 className="mt-4 text-lg font-bold text-white group-hover:text-violet-300 transition">
                  {pl.name}
                </h3>
                {pl.description && (
                  <p className="mt-1 line-clamp-2 text-xs text-zinc-500">
                    {pl.description}
                  </p>
                )}

                <div className="mt-4 flex items-center justify-between text-xs text-zinc-400">
                  <span>
                    {pl.videoCount} {pl.videoCount === 1 ? "video" : "videos"}
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 size={12} />
                    {pl.completedCount} done
                  </span>
                </div>

                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full ${style.bg} transition-all duration-300`}
                    style={{ width: `${pl.avgProgress || 0}%` }}
                  />
                </div>
                <p className="mt-1.5 text-right text-[11px] text-zinc-500">
                  {pl.avgProgress || 0}% average progress
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-white/10 bg-[#12121c] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-white">
                {editing ? "Edit Playlist" : "New Playlist"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-zinc-500 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Playlist Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., DSA Preparation"
                  className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Description (optional)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What are you learning in this collection?"
                  className="w-full resize-none rounded-xl border border-white/10 bg-[#09090f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-zinc-300">
                  Accent Color
                </label>
                <div className="flex items-center gap-2.5">
                  {COLOR_KEYS.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setColor(key)}
                      aria-label={key}
                      className={`h-7 w-7 rounded-full transition ${
                        color === key
                          ? "ring-2 ring-white ring-offset-2 ring-offset-[#12121c] scale-110"
                          : "opacity-70 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: PLAYLIST_COLORS[key].swatch }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-white/10 px-4 py-2 text-sm text-zinc-300 hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
                >
                  {saving && <Loader2 size={14} className="animate-spin" />}
                  {editing ? "Save" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete playlist?"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? Your saved videos will NOT be deleted — they will simply be unassigned.`}
        confirmLabel="Delete Playlist"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export default PlaylistsView;
