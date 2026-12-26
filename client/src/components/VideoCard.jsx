import {
  Play,
  Bookmark,
  Trash2,
  CheckCircle2,
  RotateCcw,
  Pencil,
  Clock3,
  ExternalLink
} from "lucide-react";
import {
  formatTime,
  formatRelativeTime,
  buildResumeUrl,
  PLAYLIST_COLORS
} from "../utils/format.js";

function VideoCard({
  video,
  onToggleBookmark,
  onToggleComplete,
  onResetProgress,
  onEdit,
  onDelete,
  showLastWatched = false
}) {
  const progress = Math.min(100, Math.round(video.progressPercent || 0));
  const resumeUrl = buildResumeUrl(video);
  const hasProgress = (video.lastPositionSeconds || 0) > 0;
  const playlistStyle = video.playlist?.color
    ? PLAYLIST_COLORS[video.playlist.color] || PLAYLIST_COLORS.violet
    : null;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#12121c] transition duration-200 hover:-translate-y-0.5 hover:border-violet-500/40">
      {/* Thumbnail */}
      <div className="relative aspect-video w-full overflow-hidden bg-zinc-900">
        <img
          src={
            video.thumbnail ||
            `https://img.youtube.com/vi/${video.youtubeVideoId}/hqdefault.jpg`
          }
          alt={video.title}
          loading="lazy"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />

        {/* Top badges */}
        <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
          {video.isCompleted ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2.5 py-1 text-[11px] font-semibold text-white shadow">
              <CheckCircle2 size={12} />
              Completed
            </span>
          ) : video.playlist ? (
            <span
              className={`inline-flex max-w-[70%] items-center truncate rounded-full border px-2.5 py-1 text-[11px] font-medium backdrop-blur-md bg-black/50 ${playlistStyle?.border} ${playlistStyle?.text}`}
            >
              {video.playlist.name}
            </span>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={() => onToggleBookmark(video)}
            title={video.isBookmarked ? "Remove bookmark" : "Bookmark video"}
            aria-label={video.isBookmarked ? "Remove bookmark" : "Bookmark video"}
            className={`rounded-full p-2 backdrop-blur-md transition ${
              video.isBookmarked
                ? "bg-amber-500 text-zinc-950 shadow-lg"
                : "bg-black/55 text-zinc-200 hover:bg-black/80 hover:text-white"
            }`}
          >
            <Bookmark
              size={14}
              fill={video.isBookmarked ? "currentColor" : "none"}
            />
          </button>
        </div>

        {/* Bottom timestamp overlay */}
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-medium text-white">
          <span className="inline-flex items-center gap-1 rounded-md bg-black/75 px-2 py-0.5 backdrop-blur-sm">
            <Clock3 size={11} className="text-violet-300" />
            {video.durationSeconds > 0
              ? `${formatTime(video.lastPositionSeconds)} / ${formatTime(video.durationSeconds)}`
              : hasProgress
                ? `At ${formatTime(video.lastPositionSeconds)}`
                : "Not started"}
          </span>

          {video.playlist && video.isCompleted && (
            <span className="truncate rounded-md bg-black/75 px-2 py-0.5 text-zinc-200">
              {video.playlist.name}
            </span>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
          <span className="truncate">{video.channel || "YouTube"}</span>
          {showLastWatched && (
            <span className="shrink-0 text-zinc-400">
              {formatRelativeTime(video.lastWatchedAt)}
            </span>
          )}
        </div>

        <h3 className="mt-1.5 line-clamp-2 min-h-[2.75rem] text-sm font-semibold leading-snug text-white">
          {video.title}
        </h3>

        {video.notes && (
          <p className="mt-1.5 line-clamp-1 text-xs text-zinc-500 italic">
            “{video.notes}”
          </p>
        )}

        {/* Progress bar */}
        <div className="mt-3">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-zinc-400">{progress}% completed</span>
            {hasProgress && !video.isCompleted && (
              <span className="text-violet-400">
                Resume {formatTime(video.lastPositionSeconds)}
              </span>
            )}
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                video.isCompleted ? "bg-emerald-500" : "bg-violet-500"
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Actions */}
        <div className="mt-auto pt-4 flex items-center justify-between gap-2">
          <a
            href={resumeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-violet-500"
          >
            <Play size={13} fill="white" />
            {video.isCompleted ? "Rewatch" : hasProgress ? "Resume" : "Watch"}
            <ExternalLink size={12} className="opacity-70" />
          </a>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onToggleComplete(video)}
              title={video.isCompleted ? "Mark as in progress" : "Mark completed"}
              aria-label={video.isCompleted ? "Mark as in progress" : "Mark completed"}
              className={`rounded-lg p-2 transition ${
                video.isCompleted
                  ? "text-emerald-400 hover:bg-emerald-500/15"
                  : "text-zinc-500 hover:bg-white/10 hover:text-emerald-400"
              }`}
            >
              <CheckCircle2 size={16} />
            </button>

            {hasProgress && (
              <button
                type="button"
                onClick={() => onResetProgress(video)}
                title="Reset progress to 00:00"
                aria-label="Reset progress"
                className="rounded-lg p-2 text-zinc-500 transition hover:bg-white/10 hover:text-amber-400"
              >
                <RotateCcw size={15} />
              </button>
            )}

            <button
              type="button"
              onClick={() => onEdit(video)}
              title="Edit details & notes"
              aria-label="Edit video"
              className="rounded-lg p-2 text-zinc-500 transition hover:bg-white/10 hover:text-white"
            >
              <Pencil size={15} />
            </button>

            <button
              type="button"
              onClick={() => onDelete(video)}
              title="Delete video"
              aria-label="Delete video"
              className="rounded-lg p-2 text-zinc-500 transition hover:bg-red-500/15 hover:text-red-400"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export default VideoCard;
