export function formatTime(seconds = 0) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatWatchTime(seconds = 0) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  if (total === 0) return "0m";

  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);

  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h`;
  if (minutes > 0) return `${minutes}m`;
  return `${total}s`;
}

export function formatRelativeTime(dateInput) {
  if (!dateInput) return "Not watched yet";
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "Recently";

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 30) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

export function extractYouTubeId(url) {
  try {
    const trimmed = String(url || "").trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

    const parsed = new URL(trimmed);
    let id = null;

    if (parsed.hostname === "youtu.be") {
      id = parsed.pathname.slice(1).split("/")[0];
    } else if (
      ["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"].includes(
        parsed.hostname
      )
    ) {
      if (parsed.pathname === "/watch") {
        id = parsed.searchParams.get("v");
      } else if (
        parsed.pathname.startsWith("/embed/") ||
        parsed.pathname.startsWith("/shorts/") ||
        parsed.pathname.startsWith("/live/")
      ) {
        id = parsed.pathname.split("/")[2];
      }
    }

    return /^[a-zA-Z0-9_-]{11}$/.test(id || "") ? id : null;
  } catch {
    return null;
  }
}

export function buildResumeUrl(video) {
  const id = video?.youtubeVideoId || extractYouTubeId(video?.youtubeUrl);
  if (!id) return video?.youtubeUrl || "#";
  const pos = Math.max(0, Math.floor(video?.lastPositionSeconds || 0));
  if (pos > 0 && !video?.isCompleted) {
    return `https://www.youtube.com/watch?v=${id}&t=${pos}s`;
  }
  return `https://www.youtube.com/watch?v=${id}`;
}

export function parseDurationInput(raw) {
  const value = String(raw || "").trim();
  if (!value) return 0;

  if (/^\d+$/.test(value)) {
    return Number(value) * 60; // plain minutes convenience
  }

  const parts = value.split(":").map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;

  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return 0;
}

export const PLAYLIST_COLORS = {
  violet: { bg: "bg-violet-500", soft: "bg-violet-500/15", text: "text-violet-300", border: "border-violet-500/30", swatch: "#8b5cf6" },
  blue: { bg: "bg-blue-500", soft: "bg-blue-500/15", text: "text-blue-300", border: "border-blue-500/30", swatch: "#3b82f6" },
  emerald: { bg: "bg-emerald-500", soft: "bg-emerald-500/15", text: "text-emerald-300", border: "border-emerald-500/30", swatch: "#10b981" },
  amber: { bg: "bg-amber-500", soft: "bg-amber-500/15", text: "text-amber-300", border: "border-amber-500/30", swatch: "#f59e0b" },
  rose: { bg: "bg-rose-500", soft: "bg-rose-500/15", text: "text-rose-300", border: "border-rose-500/30", swatch: "#f43f5e" },
  cyan: { bg: "bg-cyan-500", soft: "bg-cyan-500/15", text: "text-cyan-300", border: "border-cyan-500/30", swatch: "#06b6d4" }
};
