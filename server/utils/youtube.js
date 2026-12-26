export const getYouTubeId = (url) => {
  try {
    const trimmed = String(url || "").trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
      return trimmed;
    }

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
};

export const buildThumbnailUrl = (videoId) =>
  `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;

export const buildCanonicalUrl = (videoId) =>
  `https://www.youtube.com/watch?v=${videoId}`;

export const getDateKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const fetchYouTubeMetadata = async (videoId) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);

  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
      buildCanonicalUrl(videoId)
    )}&format=json`;

    const response = await fetch(oembedUrl, {
      signal: controller.signal
    });

    if (!response.ok) return null;

    const data = await response.json();
    return {
      title: data.title || "",
      channel: data.author_name || "",
      thumbnail: data.thumbnail_url || buildThumbnailUrl(videoId)
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
};
