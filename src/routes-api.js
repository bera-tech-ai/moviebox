"use strict";
const express = require("express");
const providers = require("./providers.cjs");
const { apiKeyAuth } = require("./apikey");
const { ok, fail } = require("./envelope");
const { PLANS } = require("./plans");

const { moviebox, sports, livetv, music, news, novels, shorts } = providers;
const { musicDownload } = require("./ytv");

// --- tiny in-memory TTL cache (playback/search are slow provider calls) ---
const cache = new Map();
async function cached(key, ttlMs, fn) {
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.value;
  const value = await fn();
  cache.set(key, { value, exp: Date.now() + ttlMs });
  if (cache.size > 500) cache.clear();
  return value;
}

const router = express.Router();
router.use(apiKeyAuth);

function handler(fn, { params = [], ttl = 0 } = {}) {
  return async (req, res) => {
    for (const p of params) {
      if (req.query[p] === undefined || req.query[p] === "") {
        return fail(res, 400, `Missing required parameter: ${p}`);
      }
    }
    try {
      const run = () => fn(req.query);
      const data = ttl ? await cached(req.baseUrl + req.path + "?" + new URLSearchParams(req.query).toString(), ttl, run) : await run();
      return ok(res, data);
    } catch (e) {
      console.error("provider error", req.path, e.message);
      return fail(res, 502, "The content provider failed to answer. Please try again.");
    }
  };
}
const int = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : d; };
const dayRange = (dateStr) => {
  const d = dateStr ? new Date(dateStr + "T00:00:00") : new Date();
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return [start, start + 86400000];
};

// ---------------- Movies (6) ----------------
router.get("/movies/home", handler(() => moviebox.home(), { ttl: 5 * 60e3 }));
router.get("/movies/trending", handler((q) => moviebox.trending(int(q.page, 1), int(q.perPage, 30)), { ttl: 5 * 60e3 }));
router.get("/movies/search", handler((q) => moviebox.search(q.q, int(q.page, 1), int(q.perPage, 30)), { params: ["q"], ttl: 2 * 60e3 }));
router.get("/movies/detail", handler((q) => moviebox.detail(q.subjectId), { params: ["subjectId"], ttl: 10 * 60e3 }));
router.get("/movies/playback", handler((q) => moviebox.playback(q.subjectId, q.detailPath, int(q.season, 0), int(q.episode, 0)), { params: ["subjectId"], ttl: 10 * 60e3 }));
// Download = the same files playback returns, shaped as downloads:
// one direct MP4 per quality (with file size) + subtitle files.
router.get("/movies/download", handler(async (q) => {
  const season = int(q.season, 0), episode = int(q.episode, 0);
  const pb = await moviebox.playback(q.subjectId, q.detailPath, season, episode);
  return {
    subjectId: q.subjectId, season, episode,
    downloads: pb.streams.map((st) => ({
      quality: st.label || (st.resolution ? st.resolution + "p" : "Auto"),
      format: "mp4",
      size: st.size || null,
      url: st.url,
    })),
    subtitles: pb.subtitles,
  };
}, { params: ["subjectId"], ttl: 10 * 60e3 }));
// Provider caps staff/subject-list at perPage 20 ("perPage too large" above that).
router.get("/movies/actor", handler((q) => moviebox.actor(q.staffId, q.name, int(q.page, 1), Math.min(int(q.perPage, 20), 20), q.detailPath, q.avatar), { params: ["staffId"], ttl: 10 * 60e3 }));

// ---------------- Sports (13) ----------------
router.get("/sports/home", handler(() => sports.sportsHome(), { ttl: 60e3 }));
router.get("/sports/events", handler(() => sports.sportsEvents(), { ttl: 60e3 }));
router.get("/sports/channels", handler((q) => sports.eventChannels(q.link), { params: ["link"] }));
router.get("/sports/leagues", handler(() => sports.sportLeagues(), { ttl: 60 * 60e3 }));
router.get("/sports/matches", handler((q) => { const [s, e] = dayRange(q.date); return sports.dayMatches(s, e); }, { ttl: 60e3 }));
router.get("/sports/league-matches", handler((q) => sports.leagueMatches(q.leagueId, int(q.page, 1), int(q.pageSize, 20)), { params: ["leagueId"], ttl: 60e3 }));
router.get("/sports/match", handler((q) => sports.matchDetail(q.matchId), { params: ["matchId"], ttl: 30e3 }));
router.get("/sports/match/events", handler((q) => sports.matchEvents(q.matchId), { params: ["matchId"], ttl: 30e3 }));
router.get("/sports/match/stats", handler((q) => sports.matchStats(q.matchId), { params: ["matchId"], ttl: 30e3 }));
router.get("/sports/match/lineup", handler((q) => sports.matchLineup(q.matchId), { params: ["matchId"], ttl: 5 * 60e3 }));
router.get("/sports/match/h2h", handler((q) => sports.matchH2h(q.matchId), { params: ["matchId"], ttl: 5 * 60e3 }));
router.get("/sports/match/flow", handler((q) => sports.matchFlow(q.matchId, q.lastSort || ""), { params: ["matchId"], ttl: 30e3 }));
router.get("/sports/standings", handler((q) => sports.leagueStandings(q.leagueId), { params: ["leagueId"], ttl: 10 * 60e3 }));

// ---------------- Live TV (1) ----------------
router.get("/live/channels", handler(() => livetv.liveTv(), { ttl: 60 * 60e3 }));

// ---------------- Music (1) ----------------
router.get("/music/search", handler((q) => music.search(q.q || "Afrobeats", int(q.page, 1)), { ttl: 2 * 60e3 }));
router.get("/music/download", async (req, res) => {
  const { q, id, format, bitrate, quality } = req.query;
  if (!q && !id) return fail(res, 400, "Provide q (a song name) or id (a video id).");
  try {
    const data = await cached("music-dl:" + JSON.stringify(req.query), 2 * 60e3,
      () => musicDownload({ q, id, format, bitrate, quality }));
    return ok(res, data);
  } catch (e) {
    return fail(res, 502, e.message || "Music download failed. Please try again.");
  }
});

// ---------------- Novels (4) ----------------
router.get("/novels/search", handler((q) => novels.search(q.q || "werewolf"), { ttl: 5 * 60e3 }));
router.get("/novels/chapters", handler((q) => novels.chapters(q.novelId), { params: ["novelId"], ttl: 60 * 60e3 }));
router.get("/novels/chapter", handler((q) => novels.chapterContent(q.fileUrl), { params: ["fileUrl"], ttl: 60 * 60e3 }));
router.get("/novels/recommendations", handler((q) => novels.recommendations(q.novelId), { params: ["novelId"], ttl: 10 * 60e3 }));

// ---------------- News (1) ----------------
router.get("/news", handler(() => news.news(), { ttl: 10 * 60e3 }));

// ---------------- Shorts (5) ----------------
router.get("/shorts/feed", handler((q) => shorts.shortsFeed(q.kind || "latest", int(q.page, 1), int(q.perPage, 8)), { ttl: 2 * 60e3 }));
router.get("/shorts/info", handler((q) => shorts.shortInfo(q.subjectId), { params: ["subjectId"], ttl: 10 * 60e3 }));
router.get("/shorts/episodes", handler((q) => shorts.shortEpisodes(q.subjectId), { params: ["subjectId"], ttl: 10 * 60e3 }));
router.get("/shorts/categories", handler((q) => shorts.categoryFilters(int(q.tabId, 0)), { ttl: 10 * 60e3 }));
router.get("/shorts/category", handler((q) => shorts.categoryList(int(q.tabId, 0), int(q.page, 1), int(q.perPage, 20)), { ttl: 2 * 60e3 }));

// Public plan catalogue (mounted separately, no key needed).
const publicRouter = express.Router();
publicRouter.get("/plans", (req, res) => ok(res, PLANS));

module.exports = { apiRouter: router, publicRouter };
