"use strict";
// Endpoint catalogue — drives the public docs site and its testers.
const CATEGORIES = [
  { id: "movies", name: "Movies", blurb: "Search, stream & download any title" },
  { id: "sports", name: "Sports", blurb: "Live matches, stats, lineups, tables" },
  { id: "live", name: "Live TV", blurb: "Kenyan + world channels, HLS" },
  { id: "music", name: "Music", blurb: "Tracks with download links" },
  { id: "novels", name: "Novels", blurb: "Search, chapters & full text" },
  { id: "news", name: "News", blurb: "Fresh headlines, updated daily" },
  { id: "shorts", name: "Shorts", blurb: "Vertical dramas, episode by episode" },
];
// params: [name, required, example]
const ENDPOINTS = [
  ["movies", "GET", "/api/v1/movies/home", "Home hero + all home sections", []],
  ["movies", "GET", "/api/v1/movies/trending", "Trending movies & series", [["page", false, "1"], ["perPage", false, "30"]]],
  ["movies", "GET", "/api/v1/movies/search", "Search the full catalogue", [["q", true, "avatar"], ["page", false, "1"], ["perPage", false, "30"]]],
  ["movies", "GET", "/api/v1/movies/detail", "Title details, seasons, episodes, cast", [["subjectId", true, "8906247916759695608"]]],
  ["movies", "GET", "/api/v1/movies/playback", "Stream URLs (qualities) + subtitles", [["subjectId", true, "8906247916759695608"], ["detailPath", false, ""], ["season", false, "0"], ["episode", false, "0"]]],
  ["movies", "GET", "/api/v1/movies/actor", "Actor page: bio + filmography", [["staffId", true, ""], ["name", false, ""]]],
  ["sports", "GET", "/api/v1/sports/home", "Sports home: live & upcoming", []],
  ["sports", "GET", "/api/v1/sports/events", "All stream events with server counts", []],
  ["sports", "GET", "/api/v1/sports/channels", "Channels for one event (DRM/dead flagged)", [["link", true, ""]]],
  ["sports", "GET", "/api/v1/sports/leagues", "League list", []],
  ["sports", "GET", "/api/v1/sports/matches", "Matches for one day (default today)", [["date", false, ""]]],
  ["sports", "GET", "/api/v1/sports/league-matches", "Matches inside one league", [["leagueId", true, ""], ["page", false, "1"]]],
  ["sports", "GET", "/api/v1/sports/match", "Match centre: score, status, streams", [["matchId", true, ""]]],
  ["sports", "GET", "/api/v1/sports/match/events", "Match events timeline", [["matchId", true, ""]]],
  ["sports", "GET", "/api/v1/sports/match/stats", "Match statistics", [["matchId", true, ""]]],
  ["sports", "GET", "/api/v1/sports/match/lineup", "Lineups & formations", [["matchId", true, ""]]],
  ["sports", "GET", "/api/v1/sports/match/h2h", "Head-to-head history", [["matchId", true, ""]]],
  ["sports", "GET", "/api/v1/sports/match/flow", "Live commentary flow", [["matchId", true, ""], ["lastSort", false, ""]]],
  ["sports", "GET", "/api/v1/sports/standings", "League table", [["leagueId", true, ""]]],
  ["live", "GET", "/api/v1/live/channels", "Live TV channel list", []],
  ["music", "GET", "/api/v1/music/search", "Search music tracks", [["q", false, "Afrobeats"], ["page", false, "1"]]],
  ["novels", "GET", "/api/v1/novels/search", "Search novels", [["q", false, "werewolf"]]],
  ["novels", "GET", "/api/v1/novels/chapters", "Chapter list of a novel", [["novelId", true, ""]]],
  ["novels", "GET", "/api/v1/novels/chapter", "Full chapter text", [["fileUrl", true, ""]]],
  ["novels", "GET", "/api/v1/novels/recommendations", "You may also like", [["novelId", true, ""]]],
  ["news", "GET", "/api/v1/news", "Latest news articles", []],
  ["shorts", "GET", "/api/v1/shorts/feed", "Shorts feed", [["kind", false, "latest"], ["page", false, "1"]]],
  ["shorts", "GET", "/api/v1/shorts/info", "One short drama's info", [["subjectId", true, ""]]],
  ["shorts", "GET", "/api/v1/shorts/episodes", "Episodes of a short drama", [["subjectId", true, ""]]],
  ["shorts", "GET", "/api/v1/shorts/categories", "Shorts category filters", [["tabId", false, "0"]]],
  ["shorts", "GET", "/api/v1/shorts/category", "Shorts inside one category", [["tabId", false, "0"], ["page", false, "1"]]],
].map(([category, method, path, description, params]) => ({
  category, method, path, description,
  params: params.map(([name, required, example]) => ({ name, required, example })),
}));
module.exports = { CATEGORIES, ENDPOINTS };
