"use strict";
// Music downloads via the ytv service — the same source VYBE downloads
// songs from. Search returns YouTube-based tracks; the download route
// serves real MP3 (128/320 kbps) and MP4 (360p/720p) files.
const YTV = "https://ytv.xcasper.space";

async function ytvSearch(q) {
  const r = await fetch(`${YTV}/api/search?q=${encodeURIComponent(q)}&type=video`);
  if (!r.ok) throw new Error(`Music search failed (HTTP ${r.status})`);
  const j = await r.json().catch(() => ({}));
  const list = Array.isArray(j.results) ? j.results : [];
  return list.filter((v) => v && v.id && v.type === "video");
}

async function musicDownload({ q, id, format, bitrate, quality } = {}) {
  let videoId = id ? String(id).trim() : "";
  let title = "";
  let duration = "";
  if (!videoId) {
    const results = await ytvSearch(String(q || ""));
    if (!results.length) throw new Error("No track found for that search.");
    const top = results[0];
    videoId = top.id;
    title = top.title || "";
    duration = top.duration || top.durationText || top.length || "";
  }
  const fmt = format === "mp4" ? "mp4" : "mp3";
  if (fmt === "mp3") {
    const br = String(bitrate) === "128" ? 128 : 320;
    return {
      id: videoId, title, duration, format: "mp3", bitrate: br,
      downloadUrl: `${YTV}/api/download/${videoId}?format=mp3&bitrate=${br}`,
    };
  }
  const ql = String(quality) === "720" ? 720 : 360;
  return {
    id: videoId, title, duration, format: "mp4", quality: ql,
    downloadUrl: `${YTV}/api/download/${videoId}?format=mp4&quality=${ql}`,
  };
}

module.exports = { musicDownload, ytvSearch };
