var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// ts-src/index.ts
var index_exports = {};
__export(index_exports, {
  livetv: () => live_tv_exports,
  moviebox: () => moviebox_exports,
  music: () => music_exports,
  news: () => news_exports,
  novels: () => novels_exports,
  shorts: () => shorts_exports,
  sports: () => sports_exports
});
module.exports = __toCommonJS(index_exports);

// ts-src/server/moviebox.ts
var moviebox_exports = {};
__export(moviebox_exports, {
  actor: () => actor,
  bffPost: () => bffPost,
  detail: () => detail,
  home: () => home,
  parseHome: () => parseHome,
  playback: () => playback,
  search: () => search,
  trending: () => trending
});
var API_BASE = "https://h5.aoneroom.com";
var BFF_BASE = "https://h5-api.aoneroom.com";
var SITE = "https://moviebox.ph";
var PLAYBACK_HOSTS = [
  "https://123movienow.cc",
  SITE,
  "https://movie-box.co",
  "https://moviebox.net",
  "https://filmboom.top"
];
var PLAYBACK_PATHS = ["/wefeed-h5api-bff/subject/play", "/wefeed-h5api-bff/subject/download"];
var USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36";
var REQUEST_TIMEOUT_MS = 3e4;
var cookies = /* @__PURE__ */ new Map();
var sessionReadyAt = 0;
var requestCount = 0;
var bffToken = "";
var bffTokenExpiresAt = 0;
function text(value) {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}
function imageUrl(value, ...keys) {
  if (!value) return "";
  for (const key of keys) {
    const raw = value[key];
    const candidate = raw && typeof raw === "object" ? text(raw.url) : text(raw);
    if (candidate.startsWith("//")) return `https:${candidate}`;
    if (candidate.startsWith("http")) return candidate;
  }
  return "";
}
function cookieHeader() {
  return [...cookies.entries()].map(([key, value]) => `${key}=${value}`).join("; ");
}
function mergeCookies(response) {
  const header = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie().join("; ") : response.headers.get("set-cookie") ?? "";
  for (const item of header.split(/,(?=[^;,]+=)/)) {
    const first = item.split(";", 1)[0];
    const index = first.indexOf("=");
    if (index > 0) cookies.set(first.slice(0, index).trim(), first.slice(index + 1).trim());
  }
}
function legacyHeaders(referer = `${API_BASE}/`) {
  return {
    accept: "application/json, text/plain, */*",
    "accept-language": "en-GB,en-US;q=0.9,en;q=0.8",
    "cache-control": "no-cache",
    pragma: "no-cache",
    "user-agent": USER_AGENT,
    referer,
    origin: API_BASE,
    "x-client-info": JSON.stringify({ timezone: "Africa/Nairobi" }),
    ...cookieHeader() ? { cookie: cookieHeader() } : {}
  };
}
function bffHeaders() {
  return {
    accept: "application/json",
    "accept-language": "en-GB,en-US;q=0.9,en;q=0.8",
    "x-client-info": JSON.stringify({ timezone: "Africa/Nairobi" }),
    "x-request-lang": "en",
    referer: `${SITE}/`,
    origin: SITE,
    "user-agent": USER_AGENT
  };
}
function bffPlayHeaders(referer, sameOrigin) {
  return {
    accept: "application/json",
    "accept-language": "en-GB,en-US;q=0.9,en;q=0.8",
    "cache-control": "no-cache",
    pragma: "no-cache",
    "sec-ch-ua": '"Chromium";v="139", "Not;A=Brand";v="99"',
    "sec-ch-ua-mobile": "?0",
    "sec-ch-ua-platform": '"Linux"',
    "sec-fetch-site": sameOrigin ? "same-origin" : "cross-site",
    "sec-fetch-mode": "cors",
    "sec-fetch-dest": "empty",
    "x-client-info": JSON.stringify({ timezone: "Africa/Nairobi" }),
    referer,
    "user-agent": USER_AGENT
  };
}
function withQuery(base, path, params) {
  const url = new URL(path, base);
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== void 0 && String(value) !== "") url.searchParams.set(key, String(value));
  }
  return url.toString();
}
async function request(url, init = {}, attempts = 3, timeoutMs = REQUEST_TIMEOUT_MS) {
  let lastError;
  for (let attempt = 0; attempt <= attempts; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { ...init, signal: controller.signal });
      if (![408, 429, 500, 502, 503, 504].includes(response.status) || attempt === attempts) return response;
      await new Promise((resolve) => setTimeout(resolve, Math.min(2e3, 300 * 2 ** attempt)));
    } catch (error) {
      lastError = error;
      if (attempt === attempts) throw error;
      await new Promise((resolve) => setTimeout(resolve, Math.min(2e3, 300 * 2 ** attempt)));
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Provider request failed");
}
async function jsonResponse(response, name) {
  const body = await response.text();
  let parsed;
  try {
    parsed = JSON.parse(body);
  } catch {
    throw new Error(`${name} returned an invalid response (HTTP ${response.status}).`);
  }
  if (!response.ok) throw new Error(`${name} failed (HTTP ${response.status})`);
  return parsed;
}
function unwrap(payload, name) {
  const code = Number(payload.code ?? -1);
  if (code === 0) return payload.data ?? {};
  const message = text(payload.message);
  throw new Error(message || `${name} returned code ${code}.`);
}
async function ensureLegacySession(force = false) {
  const now = Date.now();
  if (!force && sessionReadyAt > now - 15e5 && requestCount < 200) return;
  cookies.clear();
  const response = await request(withQuery(API_BASE, "/wefeed-h5-bff/app/get-latest-app-pkgs", { app_name: "moviebox" }), { headers: legacyHeaders() });
  mergeCookies(response);
  sessionReadyAt = Date.now();
  requestCount = 0;
}
async function legacyGet(path, params, referer, retrySession = true, timeoutMs = REQUEST_TIMEOUT_MS) {
  await ensureLegacySession();
  requestCount += 1;
  const response = await request(withQuery(API_BASE, path, params), { headers: legacyHeaders(referer) }, 3, timeoutMs);
  mergeCookies(response);
  if ((response.status === 401 || response.status === 403) && retrySession) {
    await ensureLegacySession(true);
    return legacyGet(path, params, referer, false, timeoutMs);
  }
  return unwrap(await jsonResponse(response, "MovieBox"), "MovieBox");
}
function tokenFromResponse(response) {
  const xUser = response.headers.get("x-user");
  if (xUser) {
    try {
      const parsed = JSON.parse(xUser);
      if (text(parsed.token)) return text(parsed.token);
    } catch {
    }
  }
  const cookie = response.headers.get("set-cookie") ?? "";
  const match2 = cookie.match(/(?:^|[,;]\s*)token=([^;,]+)/);
  return match2?.[1] ?? "";
}
function jwtExpiry(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    if (payload.exp) return payload.exp * 1e3;
  } catch {
  }
  return Date.now() + 36e5;
}
async function ensureBffToken(force = false) {
  if (!force && bffToken && Date.now() < bffTokenExpiresAt - 3e5) return bffToken;
  const response = await request(withQuery(BFF_BASE, "/wefeed-h5api-bff/subject/search-suggest"), {
    method: "POST",
    headers: { ...bffHeaders(), "content-type": "application/json" },
    body: JSON.stringify({ keyword: "", perPage: 0 })
  });
  const token = tokenFromResponse(response);
  if (!token) throw new Error(`Couldn't get a search token from MovieBox (HTTP ${response.status}).`);
  bffToken = token;
  bffTokenExpiresAt = jwtExpiry(token);
  return token;
}
async function bffGet(path, params) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const token = await ensureBffToken(attempt > 0);
    const response = await request(withQuery(BFF_BASE, path, params), { headers: { ...bffHeaders(), authorization: `Bearer ${token}` } }, 1, 12e3);
    if ((response.status === 401 || response.status === 403) && attempt === 0) continue;
    return unwrap(await jsonResponse(response, "MovieBox"), "MovieBox");
  }
  throw new Error("MovieBox request failed. Please try again.");
}
async function bffPost(path, body) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const token = await ensureBffToken(attempt > 0);
    const response = await request(withQuery(BFF_BASE, path), {
      method: "POST",
      headers: { ...bffHeaders(), authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(body)
    }, 1, 12e3);
    if ((response.status === 400 || response.status === 401 || response.status === 403) && attempt === 0) continue;
    return unwrap(await jsonResponse(response, "MovieBox"), "MovieBox");
  }
  throw new Error("MovieBox request failed. Please try again.");
}
function genreText(value) {
  if (Array.isArray(value)) return value.map(text).filter(Boolean).join(", ");
  return text(value);
}
function parseTitle(value) {
  const nested = value.subject && typeof value.subject === "object" ? value.subject : void 0;
  const id = text(value.subjectId) || text(nested?.subjectId);
  const title = text(value.title) || text(nested?.title);
  if (!id || !title) return null;
  const releaseDate = text(value.releaseDate) || text(nested?.releaseDate);
  const trailer = value.trailer && typeof value.trailer === "object" ? value.trailer : void 0;
  const videoAddress = trailer?.videoAddress && typeof trailer.videoAddress === "object" ? trailer.videoAddress : void 0;
  const subjectType = text(value.subjectType) || text(nested?.subjectType);
  return {
    id,
    title,
    cover: imageUrl(value, "cover", "poster", "thumbnail") || imageUrl(nested, "cover", "poster") || imageUrl(value, "image"),
    backdrop: imageUrl(value, "stills", "backdrop", "banner", "bannerImage", "image") || imageUrl(nested, "stills", "backdrop"),
    year: releaseDate.slice(0, 4),
    rating: text(value.imdbRatingValue) || text(nested?.imdbRatingValue),
    description: text(value.description) || text(value.subtitle) || text(nested?.description) || text(nested?.subtitle),
    genre: genreText(value.genre ?? nested?.genre),
    isSeries: subjectType === "2" || subjectType === "7",
    hasResource: value.hasResource == null ? nested?.hasResource !== false : value.hasResource !== false,
    ...videoAddress ? { trailer: text(videoAddress.url) } : {}
  };
}
function collectTitles(value, output = [], seen = /* @__PURE__ */ new Set()) {
  if (Array.isArray(value)) {
    for (const child of value) collectTitles(child, output, seen);
  } else if (value && typeof value === "object") {
    const record = value;
    const title = parseTitle(record);
    if (title && !seen.has(title.id)) {
      seen.add(title.id);
      output.push(title);
    } else {
      for (const child of Object.values(record)) collectTitles(child, output, seen);
    }
  }
  return output;
}
function directTitles(value) {
  if (!Array.isArray(value)) return [];
  const seen = /* @__PURE__ */ new Set();
  return value.map((item) => item && typeof item === "object" ? parseTitle(item) : null).filter((item) => Boolean(item && !seen.has(item.id) && seen.add(item.id)));
}
function parseHome(data) {
  const hero = [];
  const sections = [];
  const operatingList = Array.isArray(data.operatingList) ? data.operatingList : [];
  for (const item of operatingList) {
    if (!item || typeof item !== "object") continue;
    const record = item;
    const type = text(record.type).toUpperCase();
    if (type === "BANNER") {
      const banner = record.banner && typeof record.banner === "object" ? record.banner : void 0;
      hero.push(...directTitles(banner?.items).filter((title) => !/premium|download|vip/i.test(title.title)));
      continue;
    }
    if (type === "SPORT_LIVE" || type === "FILTER") continue;
    const subjects = directTitles(record.subjects);
    if (subjects.length >= (type === "APPOINTMENT_LIST" ? 1 : 2)) {
      sections.push({ title: text(record.title) || text(record.name) || "More to watch", comingSoon: type === "APPOINTMENT_LIST", items: subjects });
    }
  }
  if (!hero.length && !sections.length) {
    const all = collectTitles(data);
    sections.push({ title: "Popular", comingSoon: false, items: all });
  }
  return { hero: [...new Map(hero.map((item) => [item.id, item])).values()], sections };
}
function parseStream(value, fallbackFormat = "") {
  const url = text(value.url);
  if (!url) return null;
  const quality = text(value.resolutions) || text(value.resolution) || text(value.quality);
  const resolution = Number((quality.match(/\d{3,4}/) ?? ["0"])[0]);
  const format = text(value.format) || fallbackFormat.toUpperCase();
  return { id: text(value.id) || url, url, label: resolution > 0 ? `${resolution}p` : format || "Auto", format, resolution, size: Number(value.size ?? 0) };
}
function parseStreams(data) {
  const streams = [];
  const seen = /* @__PURE__ */ new Set();
  for (const key of ["streams", "downloads", "hls", "dash"]) {
    const values = Array.isArray(data[key]) ? data[key] : [];
    for (const value of values) {
      if (!value || typeof value !== "object") continue;
      const stream = parseStream(value, key);
      if (stream && !seen.has(stream.url)) {
        seen.add(stream.url);
        streams.push(stream);
      }
    }
  }
  return streams.sort((a, b) => a.resolution - b.resolution);
}
function parseSubtitles(data) {
  const captions = Array.isArray(data.captions) ? data.captions : [];
  return captions.flatMap((value) => {
    if (!value || typeof value !== "object") return [];
    const record = value;
    const url = text(record.url);
    if (!url) return [];
    const code = text(record.lan);
    return [{ url, code, language: text(record.lanName) || code || "Subtitles" }];
  });
}
async function home() {
  let data;
  try {
    data = await bffGet("/wefeed-h5api-bff/home", { host: "moviebox.ph" });
  } catch {
    data = await legacyGet("/wefeed-h5-bff/web/home");
  }
  return parseHome(data);
}
async function trending(page = 1, perPage = 30) {
  try {
    return collectTitles(await legacyGet("/wefeed-h5-bff/web/subject/trending", { page, perPage }));
  } catch {
    const data = await home();
    return data.sections.flatMap((section) => section.items);
  }
}
async function search(keyword, page = 1, perPage = 30) {
  const data = await bffPost("/wefeed-h5api-bff/subject/search", { keyword: keyword.trim(), page: Math.max(1, page), perPage: Math.min(50, Math.max(perPage, 20)), subjectType: 0 });
  return collectTitles(data);
}
function parseStaff(value) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const record = item;
    const staffId = text(record.staffId);
    const name = text(record.name);
    if (!staffId || !name) return [];
    return [{
      staffId,
      name,
      character: text(record.character),
      avatar: imageUrl(record, "avatarUrl", "avatar"),
      detailPath: text(record.detailPath),
      staffType: Number(record.staffType ?? 0)
    }];
  });
}
function detailFrom(subjectId, primary, secondary) {
  const values = [secondary, primary].filter(Boolean);
  const first = values[0] ?? {};
  const base = parseTitle({ subjectId, ...first, ...primary ?? {} }) ?? {
    id: subjectId,
    title: "",
    cover: "",
    backdrop: "",
    year: "",
    rating: "",
    description: "",
    genre: "",
    isSeries: false,
    hasResource: true
  };
  const seasons = [];
  const episodes = {};
  const resource = secondary?.resource ?? primary?.resource;
  const seasonValues = Array.isArray(resource?.seasons) ? resource.seasons : [];
  seasonValues.forEach((value, index) => {
    if (!value || typeof value !== "object") return;
    const record = value;
    const season = Number(record.se ?? index + 1);
    const rawEpisodes = record.episodes ?? record.epList ?? record.episodeList ?? record.list;
    const parsedEpisodes = Array.isArray(rawEpisodes) ? rawEpisodes.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const ep = item;
      return [{ number: Number(ep.ep ?? ep.episode ?? ep.episodeNumber ?? ep.number ?? 0), title: text(ep.title) || text(ep.name) || text(ep.epName), image: imageUrl(ep, "still", "stills", "cover", "image", "thumbnail"), overview: text(ep.overview) || text(ep.description), minutes: Number(ep.minutes ?? ep.duration ?? ep.runtime ?? 0), rating: text(ep.imdbRatingValue) || text(ep.rating) || text(ep.voteAverage) }];
    }).filter((episode) => episode.number > 0) : [];
    const listedEpisodes = text(record.allEp).split(",").map(Number).filter((number3) => number3 > 0);
    const availableEpisodes = parsedEpisodes.length ? parsedEpisodes : listedEpisodes.map((number3) => ({ number: number3, title: `Episode ${number3}`, image: "", overview: "", minutes: 0, rating: "" }));
    const maxEpisode = Math.max(1, Number(record.maxEp ?? 0), ...availableEpisodes.map((episode) => episode.number));
    seasons.push({ season, maxEpisode });
    if (availableEpisodes.length) episodes[String(season)] = availableEpisodes;
  });
  if (base.isSeries && !seasons.length) seasons.push({ season: 1, maxEpisode: 1 });
  const related = values.flatMap((value) => collectTitles(value)).filter((title) => title.id !== subjectId).slice(0, 24);
  const genres = values.flatMap((value) => genreText(value.genre).split(/[|,]/).map((item) => item.trim()).filter(Boolean));
  const cast = values.flatMap((value) => parseStaff(value.stars));
  return { ...base, detailPath: values.map((value) => text(value.detailPath)).find(Boolean) ?? "", duration: values.map((value) => text(value.duration)).find(Boolean) ?? "", contentRating: values.map((value) => text(value.contentRating)).find(Boolean) ?? "", country: values.map((value) => text(value.countryName)).find(Boolean) ?? "", trailerUrl: values.map((value) => text(value.trailer?.videoAddress?.url)).find(Boolean) ?? "", genres: [...new Set(genres)], cast, seasons, episodes, related };
}
async function detail(subjectId) {
  let legacy;
  try {
    legacy = await legacyGet("/wefeed-h5-bff/web/subject/detail", { subjectId });
  } catch {
  }
  const subject = legacy?.subject && typeof legacy.subject === "object" ? legacy.subject : void 0;
  let bff;
  const detailPath = text(subject?.detailPath);
  if (detailPath) {
    try {
      bff = await bffGet("/wefeed-h5api-bff/detail", { detailPath });
    } catch {
    }
  }
  if (!subject && !bff) throw new Error("Title not found.");
  const bffSubject = bff?.subject && typeof bff.subject === "object" ? bff.subject : void 0;
  const bffDetail = bffSubject ? { ...bffSubject, resource: bff?.resource ?? bffSubject.resource, stars: bff?.stars } : bff;
  const legacySubject = subject ? { ...subject, stars: legacy?.stars } : void 0;
  return detailFrom(subjectId, legacySubject, bffDetail);
}
function parseActorProfile(value) {
  const rawTypes = value.staffType;
  const types = Array.isArray(rawTypes) ? rawTypes.map(text).filter(Boolean) : text(rawTypes) ? [text(rawTypes)] : [];
  return {
    staffId: text(value.staffId),
    name: text(value.name),
    avatar: imageUrl(value, "avatarUrl", "avatar"),
    description: text(value.description),
    types,
    birthDate: "",
    detailPath: text(value.detailPath)
  };
}
function findPerson(value) {
  if (Array.isArray(value)) {
    for (const child of value) {
      const found = findPerson(child);
      if (found) return found;
    }
    return null;
  }
  if (value && typeof value === "object") {
    const record = value;
    if (record["@type"] === "Person") return record;
    for (const child of Object.values(record)) {
      const found = findPerson(child);
      if (found) return found;
    }
  }
  return null;
}
async function actorProfileFromPage(staffId, detailPath, fallbackName, fallbackAvatar) {
  if (!detailPath) return null;
  try {
    const response = await request(`${SITE}/actor/${detailPath}?id=${encodeURIComponent(staffId)}&page_from=starring_detail&type=${encodeURIComponent("/actor/detail")}`, {
      headers: { accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "accept-language": "en-GB,en-US;q=0.9,en;q=0.8", "user-agent": USER_AGENT, referer: `${SITE}/` }
    });
    if (!response.ok) return null;
    const html = await response.text();
    for (const block of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try {
        const person = findPerson(JSON.parse(block[1].trim()));
        if (!person) continue;
        const image3 = person.image && typeof person.image === "object" ? text(person.image.url) : text(person.image);
        return {
          staffId,
          name: text(person.name) || fallbackName,
          avatar: image3 || fallbackAvatar,
          description: text(person.description),
          types: [],
          birthDate: text(person.birthDate),
          detailPath
        };
      } catch {
      }
    }
  } catch {
  }
  return null;
}
async function actor(staffId, name = "", page = 1, perPage = 30, detailPath = "", avatar = "") {
  const [listData, relatedData, profile] = await Promise.all([
    bffGet("/wefeed-h5api-bff/staff/subject-list", { staffId, page, perPage }),
    page === 1 ? bffGet("/wefeed-h5api-bff/staff/staff-related", { staffId }).catch(() => ({})) : Promise.resolve({}),
    page === 1 ? actorProfileFromPage(staffId, detailPath, name, avatar) : Promise.resolve(null)
  ]);
  const pager = listData.pager && typeof listData.pager === "object" ? listData.pager : {};
  const titles = directTitles(Array.isArray(listData.items) ? listData.items : []);
  const relatedItems = Array.isArray(relatedData.items) ? relatedData.items : [];
  const related = relatedItems.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const parsed = parseActorProfile(item);
    return parsed.staffId && parsed.name ? [parsed] : [];
  });
  return {
    profile: profile ?? (name ? { staffId, name, avatar, description: "", types: [], birthDate: "", detailPath } : null),
    titles,
    titlesTotal: Number(pager.totalCount ?? titles.length),
    hasMoreTitles: pager.hasMore === true,
    related: related.filter((item) => item.staffId !== staffId)
  };
}
var lastGoodPlaybackHost = "";
async function probePlaybackHost(host, subjectId, resolvedPath, season, episode) {
  const pageUrl = withQuery(host, `/spa/videoPlayPage/movies/${resolvedPath}`, { id: subjectId, detailSe: season || void 0, detailEp: episode || void 0, lang: "en" });
  const probePath = async (path) => {
    try {
      const response = await request(withQuery(host, path, { subjectId, se: season, ep: episode, detailPath: resolvedPath, _: Date.now() }), { headers: { ...bffPlayHeaders(pageUrl, true), cookie: `uuid=${crypto.randomUUID()}` } }, 0, 6e3);
      if (!response.ok) return [];
      const data = unwrap(await jsonResponse(response, "Playback"), "Playback");
      return parseStreams(data);
    } catch {
      return [];
    }
  };
  const results = await Promise.all(PLAYBACK_PATHS.map(probePath));
  return results.find((list) => list.length > 0) ?? [];
}
async function probeAllHosts(subjectId, resolvedPath, season, episode) {
  const orderedHosts = lastGoodPlaybackHost && PLAYBACK_HOSTS.includes(lastGoodPlaybackHost) ? [lastGoodPlaybackHost, ...PLAYBACK_HOSTS.filter((host) => host !== lastGoodPlaybackHost)] : PLAYBACK_HOSTS;
  let streams = await probePlaybackHost(orderedHosts[0], subjectId, resolvedPath, season, episode);
  if (streams.length) {
    lastGoodPlaybackHost = orderedHosts[0];
    return streams;
  }
  if (orderedHosts.length > 1) {
    const probed = await Promise.all(orderedHosts.slice(1).map((host) => probePlaybackHost(host, subjectId, resolvedPath, season, episode)));
    const hit = probed.findIndex((list) => list.length > 0);
    if (hit >= 0) {
      lastGoodPlaybackHost = orderedHosts[hit + 1];
      return probed[hit];
    }
  }
  return [];
}
async function playback(subjectId, detailPath, season = 0, episode = 0) {
  let resolvedPath = detailPath;
  if (!resolvedPath) {
    const legacy = await legacyGet("/wefeed-h5-bff/web/subject/detail", { subjectId });
    const subject = legacy.subject && typeof legacy.subject === "object" ? legacy.subject : void 0;
    resolvedPath = text(subject?.detailPath);
  }
  let streams = [];
  if (season === 0 && episode > 0) {
    streams = await probeAllHosts(subjectId, resolvedPath, 0, 0);
    if (!streams.length) streams = await probeAllHosts(subjectId, resolvedPath, season, episode);
  } else {
    streams = await probeAllHosts(subjectId, resolvedPath, season, episode);
    if (!streams.length && (season > 0 || episode > 0)) {
      streams = await probeAllHosts(subjectId, resolvedPath, 0, 0);
    }
  }
  if (!streams.length) {
    for (const path of ["/wefeed-h5-bff/web/subject/play", "/wefeed-h5-bff/web/subject/download"]) {
      try {
        streams = parseStreams(await legacyGet(path, { subjectId, se: season, ep: episode, _: Date.now() }, `${API_BASE}/movies/${resolvedPath}`, true, 12e3));
        if (streams.length) break;
      } catch {
      }
    }
  }
  if (!streams.length) throw new Error("No video is available for this title.");
  const firstId = streams.find((stream) => stream.id)?.id;
  let subtitles = [];
  if (firstId) {
    try {
      subtitles = parseSubtitles(await bffGet("/wefeed-h5api-bff/subject/caption", { format: "MP4", id: firstId, subjectId, detailPath: resolvedPath }));
    } catch {
    }
  }
  return { streams, subtitles };
}

// ts-src/server/sports.ts
var sports_exports = {};
__export(sports_exports, {
  dayMatches: () => dayMatches,
  eventChannels: () => eventChannels,
  leagueMatches: () => leagueMatches,
  leagueStandings: () => leagueStandings,
  matchDetail: () => matchDetail,
  matchEvents: () => matchEvents,
  matchFlow: () => matchFlow,
  matchH2h: () => matchH2h,
  matchLineup: () => matchLineup,
  matchStats: () => matchStats,
  sportLeagues: () => sportLeagues,
  sportsEvents: () => sportsEvents,
  sportsHome: () => sportsHome
});
var import_node_crypto = __toESM(require("node:crypto"));
var API = "https://h5-sport-api.aoneroom.com";
var SITE2 = "https://goalnivo.com";
var BFF = "/wefeed-h5api-bff";
var STREAM_HOST = "https://hsueuekaiwhhe.shop/";
var USER_AGENT2 = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36";
var AES_KEY = Buffer.from("M8mkKlNL75K4nl15", "utf8");
var AES_IV = Buffer.from("kN7m5Kl1pN5nk4xK", "utf8");
var goalToken = "";
var goalTokenExpiresAt = 0;
function text2(value) {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}
function number(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
function epoch(value) {
  const parsed = number(value);
  return parsed > 0 && parsed < 1e11 ? parsed * 1e3 : parsed;
}
function query(path, params = {}) {
  const url = new URL(path, API);
  for (const [key, value] of Object.entries(params)) if (value !== void 0) url.searchParams.set(key, String(value));
  return url.toString();
}
async function request2(url, init = {}, attempts = 3, timeoutMs = 3e4) {
  let last;
  for (let attempt = 0; attempt <= attempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { ...init, signal: controller.signal });
      if (![408, 429, 500, 502, 503, 504].includes(response.status) || attempt === attempts) return response;
      await new Promise((resolve) => setTimeout(resolve, Math.min(2e3, 300 * 2 ** attempt)));
    } catch (error) {
      last = error;
      if (attempt === attempts) throw error;
    } finally {
      clearTimeout(timer);
    }
  }
  throw last instanceof Error ? last : new Error("Sports provider request failed");
}
async function bodyJson(response) {
  const body = await response.text();
  if (!response.ok) throw new Error(`Sports provider failed (HTTP ${response.status}).`);
  try {
    return JSON.parse(body);
  } catch {
    throw new Error("Sports provider returned an invalid response.");
  }
}
function unwrap2(payload) {
  if (Number(payload.code ?? -1) === 0) return payload.data ?? {};
  throw new Error(text2(payload.message) || "Sports provider request failed.");
}
function sportHeaders(token = "") {
  return { accept: "application/json", "accept-language": "en-GB,en-US;q=0.9,en;q=0.8", origin: SITE2, referer: `${SITE2}/`, "user-agent": USER_AGENT2, "x-client-info": JSON.stringify({ timezone: "Africa/Nairobi" }), "x-request-lang": "en", ...token ? { authorization: `Bearer ${token}` } : {} };
}
function tokenFromCookie(response) {
  const cookie = response.headers.get("set-cookie") ?? "";
  return cookie.match(/(?:^|[,;]\s*)token=([^;,]+)/)?.[1] ?? "";
}
function tokenExpiry(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    if (payload.exp) return payload.exp * 1e3;
  } catch {
  }
  return Date.now() + 36e5;
}
async function ensureGoalToken(force = false) {
  if (!force && goalToken && Date.now() < goalTokenExpiresAt - 3e5) return goalToken;
  const response = await request2(`${SITE2}/`, { headers: { accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "accept-language": "en-GB,en-US;q=0.9,en;q=0.8", "user-agent": USER_AGENT2, referer: `${SITE2}/` } });
  goalToken = tokenFromCookie(response);
  goalTokenExpiresAt = tokenExpiry(goalToken);
  return goalToken;
}
async function sportGet(path, params = {}) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const token = await ensureGoalToken(attempt === 1);
    const response = await request2(query(`${BFF}${path}`, params), { headers: sportHeaders(token) });
    if ((response.status === 401 || response.status === 403) && attempt < 2) continue;
    return unwrap2(await bodyJson(response));
  }
  throw new Error("Sports provider refused the request.");
}
function image(value, ...keys) {
  for (const key of keys) {
    const raw = value?.[key];
    const candidate = raw && typeof raw === "object" ? text2(raw.url) : text2(raw);
    if (candidate.startsWith("//")) return `https:${candidate}`;
    if (candidate.startsWith("http")) return candidate;
  }
  return "";
}
function team(value) {
  const item = value && typeof value === "object" ? value : {};
  return { id: text2(item.id), name: text2(item.name), abbreviation: text2(item.abbreviation), avatar: image(item, "avatar", "avator", "iconUrl"), score: text2(item.score) };
}
function clip(value) {
  const item = value && typeof value === "object" ? value : {};
  const url = text2(item.path);
  if (!url) return null;
  return { id: text2(item.id), title: text2(item.title), url, cover: image(item, "cover"), source: text2(item.source), matchId: text2(item.matchId), durationSec: number(item.duration) };
}
function clips(value) {
  return Array.isArray(value) ? value.map(clip).filter((item) => Boolean(item)) : [];
}
function sportChannel(value) {
  const item = value && typeof value === "object" ? value : {};
  const raw = text2(item.path) || text2(item.link);
  if (!raw || raw.includes("no_link")) return null;
  let url = raw.split("|", 1)[0].trim();
  let playable = false;
  try {
    const parsed = new URL(url);
    const nested = parsed.searchParams.get("url") || parsed.searchParams.get("playUrl") || parsed.searchParams.get("videoUrl") || parsed.searchParams.get("src");
    if (nested?.includes(".m3u8")) {
      url = nested.split("|", 1)[0].trim();
      playable = true;
    } else playable = parsed.pathname.endsWith(".m3u8") || parsed.pathname.endsWith(".mpd");
  } catch {
    playable = false;
  }
  if (!playable) return null;
  return {
    name: text2(item.title) || text2(item.name) || "Live stream",
    url: raw,
    scheme: text2(item.scheme),
    api: text2(item.api),
    tokenApi: text2(item.tokenApi),
    tag: text2(item.linkTag) || text2(item.tag),
    colorHex: text2(item.colorHex),
    drm: url.endsWith(".mpd"),
    alive: null
  };
}
function match(value) {
  const item = value && typeof value === "object" ? value : {};
  const id = text2(item.id);
  if (!id) return null;
  const startTime = epoch(item.startTime);
  let endTime = epoch(item.endTime);
  if (!endTime && startTime) endTime = startTime + 108e5;
  const channels2 = Array.isArray(item.playSource) ? item.playSource.map(sportChannel).filter((item2) => Boolean(item2)) : [];
  const status = text2(item.status);
  const statusLive = text2(item.statusLive);
  const ended = status === "MatchEnded" || endTime > 0 && Date.now() >= endTime;
  const live = !ended && (!startTime || Date.now() >= startTime) && (status === "MatchIng" || statusLive === "Living");
  return { id, status, statusLive, playType: text2(item.playType), playPath: text2(item.playPath), league: text2(item.league), leagueId: text2(item.leagueId), round: text2(item.matchRound), season: text2(item.season), result: text2(item.matchResult), startTime, endTime, team1: team(item.team1), team2: team(item.team2), channels: channels2, highlights: clips(item.highlights), replays: clips(item.replay), live, ended, hasLiveVideo: !ended && text2(item.playType) === "PlayTypeVideo" && (text2(item.playPath).includes(".m3u8") || channels2.length > 0) };
}
function restoreAlphabet(value) {
  const source = "fFgGjJkKaApPbBmMoOzZeEnNcCdDrRqQtTvVuUxXhHiIwWyYlLsS";
  const target = "aAbBcCdDeEfFgGhHiIjJkKlLmMnNoOpPqQrRsStTuUvVwWxXyYzZ";
  return [...value].map((char) => {
    const index = source.indexOf(char);
    return index >= 0 && index < 52 ? target[index] : char;
  }).join("");
}
function decodeFeed(value) {
  const trimmed = value.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) return trimmed;
  try {
    const decipher = import_node_crypto.default.createDecipheriv("aes-128-cbc", AES_KEY, AES_IV);
    return Buffer.concat([decipher.update(Buffer.from(restoreAlphabet(trimmed), "base64")), decipher.final()]).toString("utf8").trim();
  } catch {
    return trimmed;
  }
}
function parseEvent(value, index) {
  const wrapper = value && typeof value === "object" ? value : {};
  if (wrapper.visible === false) return null;
  let item = wrapper;
  const rawEvent = text2(wrapper.event);
  if (rawEvent.startsWith("{|")) {
    try {
      item = JSON.parse(`{${rawEvent.slice(2)}`);
    } catch {
    }
  } else if (rawEvent.startsWith("{")) {
    try {
      item = JSON.parse(rawEvent);
    } catch {
    }
  }
  const startMs = parseEventTime(text2(item.date), text2(item.time));
  const endMs = text2(item.end_date) && text2(item.end_time) ? parseEventTime(text2(item.end_date), text2(item.end_time)) : 0;
  const ended = endMs > 0 && Date.now() >= endMs;
  return { id: text2(item.id) || text2(item.eventId) || String(index), category: text2(item.category) || "Other", name: text2(item.eventName), teamA: text2(item.teamAName), teamB: text2(item.teamBName), teamAFlag: text2(item.teamAFlag), teamBFlag: text2(item.teamBFlag), logo: text2(item.eventLogo), date: text2(item.date), time: text2(item.time), endDate: text2(item.end_date), endTime: text2(item.end_time), links: text2(item.links), linkNames: Array.isArray(item.link_names) ? item.link_names.map(text2) : [], streamCount: 0, startMs, endMs, live: !ended && startMs > 0 && Date.now() >= startMs && (!endMs || Date.now() < endMs), ended };
}
function parseEventTime(date, time) {
  if (!date) return 0;
  const parsed = Date.parse(`${date} ${time || "23:59"} UTC`);
  return Number.isFinite(parsed) ? parsed : 0;
}
async function streamEvents() {
  const response = await request2(`${STREAM_HOST}events.txt`, { headers: { accept: "application/json, text/plain, */*", "user-agent": "Movie Room Android" } });
  const body = decodeFeed(await response.text());
  const parsed = JSON.parse(body);
  const list = Array.isArray(parsed) ? parsed : parsed && typeof parsed === "object" ? parsed.events ?? parsed.data ?? parsed.items ?? parsed.results : [];
  const events = Array.isArray(list) ? list.map(parseEvent).filter((item) => Boolean(item)) : [];
  await Promise.all(events.map(async (event) => {
    if (!event.links) return;
    try {
      const channels2 = await eventChannels(event.links, false);
      const playable = channels2.filter((channel) => !channel.drm);
      event.streamCount = playable.length;
      event.linkNames = playable.map((channel) => channel.name);
    } catch {
    }
  }));
  return events;
}
async function sportsHome() {
  const aggregate = await sportGet("/sport/aggregate-v2", { sportType: "football" });
  let highlights = clips(aggregate.highlightList);
  try {
    const banner = await sportGet("/sport/highlight-banner", { sportType: "football" });
    const seen = new Set(highlights.map((item) => item.id));
    highlights = [...highlights, ...clips(banner.bannerList).filter((item) => !seen.has(item.id))];
  } catch {
  }
  const matches = Array.isArray(aggregate.latestMatchList) ? aggregate.latestMatchList.map(match).filter((item) => Boolean(item)) : [];
  let events = [];
  try {
    events = await streamEvents();
  } catch {
  }
  return { events, matches, highlights, replays: clips(aggregate.replayList) };
}
async function sportsEvents() {
  try {
    return await streamEvents();
  } catch {
    return [];
  }
}
async function sportLeagues() {
  const data = await sportGet("/live/league-tab", { sportType: "football" });
  const list = Array.isArray(data.list) ? data.list : [];
  return list.map((value) => {
    const item = value;
    return { id: text2(item.id), name: text2(item.localName) || text2(item.name) || "All" };
  }).filter((item) => item.id);
}
async function dayMatches(startTime, endTime) {
  const data = await sportGet("/live/match-list-v3", { status: "0", matchType: "football", startTime, endTime });
  const list = Array.isArray(data.list) ? data.list : [];
  return list.flatMap((value) => {
    const group = value;
    const matches = (Array.isArray(group.matchList) ? group.matchList : []).map(match).filter((item) => Boolean(item));
    if (!matches.length) return [];
    return [{ league: text2(group.league) || matches[0].league, leagueId: matches[0].leagueId, matches }];
  });
}
async function leagueMatches(leagueId, page = 1, pageSize = 20) {
  const data = await sportGet("/live/match-list-web", { leagueId, pageSize, page });
  const matches = (Array.isArray(data.list) ? data.list : []).map(match).filter((item) => Boolean(item));
  return { hasMore: data.hasMore === true, matches };
}
async function matchDetail(matchId) {
  const data = await sportGet("/sport/detail-web", { matchId, notWithNews: "true", withMarketOdds: "false" });
  return match(data.match);
}
async function matchEvents(matchId) {
  const data = await sportGet("/live/match-events", { matchId });
  const list = Array.isArray(data.events) ? data.events : [];
  return list.map((value, index) => {
    const item = value;
    return {
      id: text2(item.id) || String(index),
      type: text2(item.eventType),
      period: text2(item.period),
      side: text2(item.teamSide),
      minute: text2(item.eventTime),
      playerName: text2(item.playerName),
      relatedPlayerName: text2(item.relatedPlayerName),
      homeScore: number(item.homeScore),
      awayScore: number(item.awayScore),
      reason: text2(item.reasonCode)
    };
  });
}
var STAT_LABELS = {
  STAT_TYPE_GOALS: "Goals",
  STAT_TYPE_PENALTY: "Penalties",
  STAT_TYPE_ASSISTS: "Assists",
  STAT_TYPE_SHOTS: "Shots",
  STAT_TYPE_SHOTS_ON_TARGET: "Shots on target",
  STAT_TYPE_SHOTS_OFF_TARGET: "Shots off target",
  STAT_TYPE_CORNERS: "Corners",
  STAT_TYPE_FOULS: "Fouls",
  STAT_TYPE_OFFSIDES: "Offsides",
  STAT_TYPE_YELLOW_CARDS: "Yellow cards",
  STAT_TYPE_RED_CARDS: "Red cards",
  STAT_TYPE_POSSESSION: "Possession",
  STAT_TYPE_BALL_POSSESSION: "Possession",
  STAT_TYPE_FREE_KICKS: "Free kicks",
  STAT_TYPE_THROW_INS: "Throw-ins",
  STAT_TYPE_GOAL_KICKS: "Goal kicks",
  STAT_TYPE_SAVES: "Saves",
  STAT_TYPE_PASSES: "Passes",
  STAT_TYPE_PASS_ACCURACY: "Pass accuracy",
  STAT_TYPE_TACKLES: "Tackles",
  STAT_TYPE_SUBSTITUTIONS: "Substitutions"
};
function statLabel(code) {
  if (STAT_LABELS[code]) return STAT_LABELS[code];
  return code.replace(/^STAT_TYPE_/, "").replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
}
function periodLabel(period) {
  if (period === "MATCH_PERIOD_FULL_TIME") return "Full time";
  if (period === "MATCH_PERIOD_FIRST_HALF") return "First half";
  if (period === "MATCH_PERIOD_SECOND_HALF") return "Second half";
  return period.replace(/^MATCH_PERIOD_/, "").replace(/_/g, " ");
}
async function matchStats(matchId) {
  const data = await sportGet("/live/match-stats", { matchId });
  const list = Array.isArray(data.periods) ? data.periods : [];
  return list.map((value) => {
    const period = value;
    const items = (Array.isArray(period.items) ? period.items : []).map((raw) => {
      const item = raw;
      const code = text2(item.statCode);
      const unit = text2(item.unit);
      const suffix = unit === "STAT_UNIT_PERCENT" ? "%" : "";
      return { code, label: statLabel(code), home: `${text2(item.homeValue)}${suffix}`, away: `${text2(item.awayValue)}${suffix}` };
    });
    return { period: text2(period.period), label: periodLabel(text2(period.period)), items };
  }).filter((period) => period.items.length > 0);
}
function lineupPlayers(value) {
  return (Array.isArray(value) ? value : []).map((raw) => {
    const item = raw;
    return {
      name: text2(item.name),
      shirtNumber: number(item.shirtNumber),
      position: text2(item.position),
      captain: item.captain === true,
      rating: text2(item.rating)
    };
  }).filter((player) => player.name);
}
function teamLineup(value) {
  if (!value || typeof value !== "object") return null;
  const item = value;
  const starters = lineupPlayers(item.starters ?? item.starting ?? item.lineup);
  if (!starters.length) return null;
  return {
    formation: text2(item.formation),
    color: text2(item.color),
    starters,
    substitutes: lineupPlayers(item.substitutes ?? item.subs ?? item.bench)
  };
}
async function matchLineup(matchId) {
  const data = await sportGet("/live/match-lineup", { matchId });
  return { status: text2(data.status), home: teamLineup(data.home), away: teamLineup(data.away) };
}
async function matchH2h(matchId) {
  const data = await sportGet("/live/match-h2h", { matchId });
  const list = Array.isArray(data.items) ? data.items : [];
  const groups = [];
  for (const value of list) {
    const section = value;
    const scope = text2(section.scope);
    const inner = Array.isArray(section.groups) ? section.groups : [];
    for (const rawGroup of inner) {
      const group = rawGroup;
      const stage = group.stage && typeof group.stage === "object" ? group.stage : {};
      const matches = (Array.isArray(group.matches) ? group.matches : []).map((raw) => {
        const item = raw;
        const home2 = item.home && typeof item.home === "object" ? item.home : {};
        const away = item.away && typeof item.away === "object" ? item.away : {};
        return {
          startTime: epoch(item.startTime),
          status: text2(item.statusCode) || text2(item.status),
          homeName: text2(home2.name),
          homeIcon: image(home2, "iconUrl", "avatar", "avator"),
          homeScore: text2(home2.score),
          awayName: text2(away.name),
          awayIcon: image(away, "iconUrl", "avatar", "avator"),
          awayScore: text2(away.score)
        };
      });
      if (matches.length) groups.push({ scope, stageName: text2(stage.name), matches });
    }
  }
  return groups;
}
async function matchFlow(matchId, lastSort = "") {
  const data = await sportGet("/live/match-flow", { id: matchId, lastSort, pageSize: 30 });
  const list = Array.isArray(data.list) ? data.list : [];
  return list.map((value, index) => {
    const item = value;
    return { id: text2(item.id) || String(index), content: text2(item.content), time: text2(item.flowTime), sort: text2(item.sort) };
  }).filter((item) => item.content);
}
async function leagueStandings(leagueId) {
  const data = await sportGet("/live/league-ranking-list", { leagueId });
  const list = Array.isArray(data.rankingList) ? data.rankingList : [];
  return list.map((value) => {
    const group = value;
    const rows = (Array.isArray(group.memberList) ? group.memberList : []).map((raw) => {
      const item = raw;
      return {
        rank: number(item.rank),
        teamName: text2(item.localTeamName) || text2(item.teamName),
        abbreviation: text2(item.abbreviation),
        avatar: image(item, "avator", "avatar", "iconUrl"),
        played: number(item.played),
        won: number(item.won),
        drawn: number(item.drawn),
        lost: number(item.losts ?? item.lost),
        goalsFor: number(item.goalsFor),
        goalsAgainst: number(item.goalsAgainst),
        goalDifference: number(item.goalDifference),
        points: number(item.points)
      };
    }).filter((row) => row.teamName);
    return { group: text2(group.localGroup) || text2(group.group) || "Table", rows };
  }).filter((group) => group.rows.length > 0);
}
var probeCache = /* @__PURE__ */ new Map();
async function probeChannel(channel) {
  const [url, ...suffixes] = channel.url.split("|");
  const cached = probeCache.get(url);
  if (cached && Date.now() - cached.at < 18e4) return cached.alive;
  const headers2 = { "user-agent": "Movie Room Android" };
  for (const suffix of suffixes) {
    const index = suffix.indexOf("=");
    if (index > 0) headers2[suffix.slice(0, index)] = suffix.slice(index + 1);
  }
  let alive = false;
  try {
    const response = await request2(url, { headers: headers2 }, 0, 4e3);
    if (response.ok) {
      const body = await response.text();
      alive = body.includes("#EXTM3U");
    }
  } catch {
    alive = false;
  }
  probeCache.set(url, { alive, at: Date.now() });
  return alive;
}
async function eventChannels(link, probe = true) {
  if (!link) return [];
  try {
    const url = link.startsWith("http") ? link : `${STREAM_HOST}${link.replace(/^\//, "")}`;
    const response = await request2(url, { headers: { accept: "application/json, text/plain, */*", "user-agent": "Movie Room Android" } });
    const body = JSON.parse(decodeFeed(await response.text()));
    const list = Array.isArray(body) ? body : body && typeof body === "object" ? body.links ?? body.data ?? body.items ?? body.results : [];
    const channels2 = Array.isArray(list) ? list.map(sportChannel).filter((item) => Boolean(item)) : [];
    if (probe) {
      await Promise.all(channels2.map(async (channel) => {
        if (!channel.drm) channel.alive = await probeChannel(channel);
      }));
      channels2.sort((a, b) => Number(b.alive === true) - Number(a.alive === true) || Number(a.drm) - Number(b.drm));
    }
    return channels2;
  } catch {
    return [];
  }
}

// ts-src/server/live-tv.ts
var live_tv_exports = {};
__export(live_tv_exports, {
  liveTv: () => liveTv
});
var channels = [
  { id: "akili-kids", name: "Akili Kids!", url: "https://m6.livecdn.io/akilikids.co.ke/akilikids.smil/playlist.m3u8", kind: "hls" },
  { id: "capuchin-tv", name: "Capuchin TV", url: "https://goliveafrica.media:9998/live/64227f58b8413/index.m3u8", kind: "hls" },
  { id: "family-tv", name: "Family TV", url: "https://207639.global.ssl.fastly.net/652949a03567cd3c766a21f0/live_6c33b9a069cf11eebe6363d9db657015/index.m3u8", kind: "hls" },
  { id: "inooro-tv", name: "Inooro TV", url: "https://live-onesignal.royalmedia.co.ke/live/T-MxRsFebq6zx7k2QFMbLw.m3u8", kind: "hls" },
  { id: "k24", name: "K24", url: "https://livecdn.premiumfree.tv/afxpstr/K24Backup/index.m3u8", kind: "hls" },
  { id: "morning-cloud-tv", name: "Morning Cloud TV", url: "https://livecdn.live247stream.com/mc/tv/playlist.m3u8", kind: "hls" },
  { id: "citizen-tv", name: "Citizen TV Kenya \xB7 YouTube", url: "https://www.youtube-nocookie.com/embed/gyp8Onb4vmk", kind: "youtube" },
  { id: "k24-youtube", name: "K24TV \xB7 YouTube", url: "https://www.youtube-nocookie.com/embed/uQMZvd00U4Y", kind: "youtube" },
  { id: "ktn-news", name: "KTN News Kenya \xB7 YouTube", url: "https://www.youtube-nocookie.com/embed/E7SkI8eoZNU", kind: "youtube" },
  { id: "ntv-kenya", name: "NTV Kenya \xB7 YouTube", url: "https://www.youtube-nocookie.com/embed/n65C6I_OYmc", kind: "youtube" },
  { id: "ramogi-tv", name: "Ramogi TV \xB7 YouTube", url: "https://www.youtube-nocookie.com/embed/QCjeln75wtI", kind: "youtube" }
];
function liveTv() {
  return { channels };
}

// ts-src/server/music.ts
var music_exports = {};
__export(music_exports, {
  search: () => search2
});
function text3(value) {
  return value == null ? "" : String(value).trim();
}
function image2(value) {
  const raw = value.cover ?? value.image ?? value.thumbnail;
  if (raw && typeof raw === "object") return text3(raw.url);
  return text3(raw);
}
function collect(value, output = [], seen = /* @__PURE__ */ new Set()) {
  if (Array.isArray(value)) {
    for (const item2 of value) collect(item2, output, seen);
    return output;
  }
  if (!value || typeof value !== "object") return output;
  const item = value;
  const id = text3(item.subjectId ?? item.id);
  const title = text3(item.title ?? item.name);
  if (id && title && !seen.has(id)) {
    seen.add(id);
    output.push({ id, title, cover: image2(item), detailPath: text3(item.detailPath), artist: text3(item.artist ?? item.author ?? item.singer), genre: Array.isArray(item.genre) ? item.genre.map(text3).join(", ") : text3(item.genre), country: text3(item.countryName ?? item.country), rating: text3(item.imdbRatingValue ?? item.rating ?? item.score), releaseDate: text3(item.releaseDate) });
    return output;
  }
  for (const child of Object.values(item)) collect(child, output, seen);
  return output;
}
async function search2(keyword = "Afrobeats", page = 1, perPage = 24) {
  const data = await bffPost("/wefeed-h5api-bff/subject/search", { keyword: keyword.trim() || "Afrobeats", page, perPage, subjectType: 6 });
  return collect(data);
}

// ts-src/server/news.ts
var news_exports = {};
__export(news_exports, {
  news: () => news
});
var BASE = "https://goalnivo.com";
function decode(value) {
  return value.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\\u0026/g, "&").trim();
}
async function news() {
  const response = await fetch(`${BASE}/news`, { headers: { referer: `${BASE}/`, "user-agent": "Mozilla/5.0" } });
  if (!response.ok) throw new Error(`News failed (HTTP ${response.status})`);
  const html = await response.text();
  const articles = [];
  const pattern = /<a[^>]+href="(\/news\/[^\"]+)"[^>]*>[\s\S]*?<strong[^>]*>([\s\S]*?)<\/strong>[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>[\s\S]*?<img[^>]+src="([^"]+)"/g;
  let match2;
  while ((match2 = pattern.exec(html)) && articles.length < 30) {
    const clean = (value) => decode(value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "));
    const href = decode(match2[1]);
    if (articles.some((item) => item.href === href)) continue;
    articles.push({ id: href, href: `${BASE}${href}`, title: clean(match2[2]), summary: clean(match2[3]), image: decode(match2[4]), reads: "", age: "Latest" });
  }
  return articles;
}

// ts-src/server/novels.ts
var novels_exports = {};
__export(novels_exports, {
  chapterContent: () => chapterContent,
  chapters: () => chapters,
  recommendations: () => recommendations,
  search: () => search3
});
var BASE2 = "https://novelhubapp.com";
var headers = { accept: "application/json", "x-client-info": JSON.stringify({ timezone: "Africa/Nairobi" }), referer: `${BASE2}/`, "user-agent": "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36" };
async function get(path) {
  const response = await fetch(`${BASE2}${path}`, { headers });
  if (!response.ok) throw new Error(`NovelHub failed (HTTP ${response.status})`);
  return response.json();
}
function text4(value) {
  return value == null ? "" : String(value).trim();
}
function cover(value) {
  if (value && typeof value === "object") return text4(value.url);
  return text4(value);
}
async function search3(keyword = "werewolf") {
  const payload = await get(`/wefeed-h5novel-bff/web/novel/search?page=1&perPage=40&keyword=${encodeURIComponent(keyword.trim() || "werewolf")}&lang=en`);
  const data = payload.data && typeof payload.data === "object" ? payload.data : {};
  const list = Array.isArray(data.list) ? data.list : [];
  return list.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item;
    return [{ id: text4(row.novelId ?? row.id), title: text4(row.title), cover: cover(row.cover), author: text4(row.author), description: text4(row.summary), score: text4(row.score), totalChapters: Number(row.totalChapters ?? 0), genres: Array.isArray(row.genres) ? row.genres.map(text4) : [], detailPath: text4(row.detailPath) }];
  });
}
async function chapters(novelId) {
  const payload = await get(`/wefeed-h5novel-bff/web/novel/chapter-list?novelId=${encodeURIComponent(novelId)}&order=ASC&lang=en`);
  const data = payload.data && typeof payload.data === "object" ? payload.data : {};
  const list = Array.isArray(data.chapterList) ? data.chapterList : [];
  return list.flatMap((item, index) => {
    if (!item || typeof item !== "object") return [];
    const row = item;
    return [{ id: text4(row.chapterId ?? row.id), number: index + 1, title: text4(row.title) || `Chapter ${index + 1}`, fileUrl: text4(row.fileUrl) }];
  });
}
async function chapterContent(fileUrl) {
  const response = await fetch(fileUrl, { headers: { ...headers, accept: "text/plain,text/html,*/*" } });
  if (!response.ok) throw new Error(`Chapter failed (HTTP ${response.status})`);
  return (await response.text()).replace(/\r/g, "").trim();
}
async function recommendations(novelId) {
  const payload = await get(`/wefeed-h5novel-bff/recommend/content-list?recFrom=2&novelId=${encodeURIComponent(novelId)}&page=1&perPage=12&lang=en`);
  const seen = /* @__PURE__ */ new Set();
  const output = [];
  const visit = (value) => {
    if (Array.isArray(value)) {
      for (const child of value) visit(child);
      return;
    }
    if (value && typeof value === "object") {
      const row = value;
      const id = text4(row.novelId ?? row.id);
      const title = text4(row.title);
      if (id && title && id !== novelId && !seen.has(id)) {
        seen.add(id);
        output.push({ id, title, cover: cover(row.cover), author: text4(row.author), description: text4(row.summary), score: text4(row.score), totalChapters: Number(row.totalChapters ?? 0), genres: Array.isArray(row.genres) ? row.genres.map(text4) : [], detailPath: text4(row.detailPath) });
        return;
      }
      for (const child of Object.values(row)) visit(child);
    }
  };
  visit(payload.data ?? payload);
  return output.slice(0, 12);
}

// ts-src/server/shorts.ts
var shorts_exports = {};
__export(shorts_exports, {
  categoryFilters: () => categoryFilters,
  categoryList: () => categoryList,
  shortEpisodes: () => shortEpisodes,
  shortInfo: () => shortInfo,
  shortsFeed: () => shortsFeed
});
var import_node_crypto2 = __toESM(require("node:crypto"));
var MOBILE_BASE = "https://api3.aoneroom.com";
var GATEWAY_SECRET = "76iRl07s0xSN9jqmEWAt79EBJZulIQIsV64FZr2O";
var SITE3 = "https://moviebox.ph";
var USER_AGENT3 = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36";
var APP_UID = import_node_crypto2.default.randomUUID();
function text5(value) {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}
function number2(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
function md5(value) {
  return import_node_crypto2.default.createHash("md5").update(value, "utf8").digest("hex");
}
function imageUrl2(value, ...keys) {
  for (const key of keys) {
    const raw = value[key];
    const candidate = raw && typeof raw === "object" ? text5(raw.url) : text5(raw);
    if (candidate.startsWith("//")) return `https:${candidate}`;
    if (candidate.startsWith("http")) return candidate;
  }
  return "";
}
function canonicalPath(url) {
  const params = [...url.searchParams.entries()].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  return url.pathname + (params.length ? `?${params.map(([key, value]) => `${key}=${value}`).join("&")}` : "");
}
function gatewaySignature(method, url, body) {
  const timestamp = Date.now();
  const lines = [
    method.toUpperCase(),
    "application/json",
    body ? "application/json; charset=utf-8" : "",
    body ? String(Buffer.byteLength(body)) : "",
    String(timestamp),
    body ? md5(body) : "",
    canonicalPath(url)
  ];
  const mac = import_node_crypto2.default.createHmac("md5", Buffer.from(GATEWAY_SECRET, "base64")).update(lines.join("\n"), "utf8").digest("base64");
  return `${timestamp}|2|${mac}`;
}
function mobileHeaders(method, url, body) {
  const timestamp = String(Date.now());
  return {
    accept: "application/json",
    "accept-language": "en-GB,en-US;q=0.9,en;q=0.8",
    "x-client-info": JSON.stringify({ timezone: "Africa/Nairobi" }),
    "x-request-lang": "en",
    "x-no-high-risk-restrict": "0",
    "x-vip-restrict": "1",
    "x-u-aid": APP_UID,
    referer: `${SITE3}/`,
    origin: SITE3,
    "user-agent": USER_AGENT3,
    "x-client-token": `${timestamp},${md5([...timestamp].reverse().join(""))}`,
    "x-tr-signature": gatewaySignature(method, url, body),
    ...body ? { "content-type": "application/json; charset=utf-8" } : {}
  };
}
async function mobileCall(method, path, params = {}, body = null) {
  const url = new URL(path, MOBILE_BASE);
  url.searchParams.set("host", "moviebox.ph");
  for (const [key, value] of Object.entries(params)) if (value !== void 0) url.searchParams.set(key, String(value));
  const bodyText = body ? JSON.stringify(body) : null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3e4);
  try {
    const response = await fetch(url, { method, headers: mobileHeaders(method, url, bodyText), body: bodyText ?? void 0, signal: controller.signal });
    if (response.status === 403) return null;
    if (!response.ok) throw new Error(`Mobile provider failed (HTTP ${response.status}).`);
    const payload = await response.json();
    if (Number(payload.code ?? -1) !== 0) return null;
    return payload.data ?? {};
  } finally {
    clearTimeout(timer);
  }
}
function parseShort(value) {
  const subject = value.subject && typeof value.subject === "object" ? value.subject : value;
  const id = text5(subject.subjectId) || text5(value.subjectId) || text5(subject.id) || text5(value.id);
  const title = text5(subject.title) || text5(value.title);
  if (!id || !title) return null;
  const tags = Array.isArray(subject.tags) ? subject.tags.map(text5).filter(Boolean) : Array.isArray(subject.genre) ? genreList(subject.genre) : genreList(subject.genre);
  return {
    id,
    title,
    cover: imageUrl2(subject, "cover", "poster", "thumbnail") || imageUrl2(value, "cover", "poster"),
    description: text5(subject.description) || text5(value.description),
    episodesTotal: number2(subject.episodeCount ?? subject.totalEpisode ?? subject.episodes ?? value.episodeCount),
    score: text5(subject.imdbRatingValue ?? subject.score ?? value.imdbRatingValue),
    tags
  };
}
function genreList(value) {
  if (Array.isArray(value)) return value.map(text5).filter(Boolean);
  return text5(value).split(/[|,]/).map((item) => item.trim()).filter(Boolean);
}
function collectShorts(data) {
  if (!data) return [];
  const seen = /* @__PURE__ */ new Set();
  const output = [];
  const visit = (value) => {
    if (Array.isArray(value)) {
      for (const child of value) visit(child);
      return;
    }
    if (value && typeof value === "object") {
      const record = value;
      const parsed = parseShort(record);
      if (parsed && !seen.has(parsed.id)) {
        seen.add(parsed.id);
        output.push(parsed);
        return;
      }
      for (const child of Object.values(record)) visit(child);
    }
  };
  visit(data.items ?? data.list ?? data);
  return output;
}
async function shortsFeed(kind, page = 1, perPage = 8) {
  if (kind === "latest") {
    return collectShorts(await mobileCall("GET", "/wefeed-mobile-bff/shorts/new-release", { page, perPage }));
  }
  return collectShorts(await mobileCall("POST", "/wefeed-mobile-bff/shorts/most-trending", {}, { page: String(page), perPage, sessionId: "", deepLink: "", latest_events: [] }));
}
async function shortInfo(subjectId) {
  const data = await mobileCall("GET", "/wefeed-mobile-bff/shorts/get-info", { subjectId });
  const [first] = collectShorts(data);
  return first ?? null;
}
async function shortEpisodes(subjectId, start = 0, end = 100) {
  const data = await mobileCall("GET", "/wefeed-mobile-bff/shorts/mini-list", { subjectId, startPosition: start, endPosition: end, pagerMode: "1" });
  if (!data) return [];
  const output = [];
  const seen = /* @__PURE__ */ new Set();
  const visit = (value) => {
    if (Array.isArray(value)) {
      for (const child of value) visit(child);
      return;
    }
    if (value && typeof value === "object") {
      const item = value;
      const number_ = number2(item.ep ?? item.episode ?? item.number);
      const id = text5(item.miniId) || text5(item.id) || text5(item.videoId);
      const videoUrl = text5(item.videoUrl) || text5(item.url);
      if (number_ > 0 && (id || videoUrl)) {
        const epSubjectId = text5(item.subjectId) || text5(item.subjectID) || subjectId;
        const key = `${epSubjectId}:${number2(item.se ?? item.season) || 1}:${number_}:${id}`;
        if (!seen.has(key)) {
          seen.add(key);
          output.push({
            id: id || `${epSubjectId}-${number_}`,
            subjectId: epSubjectId,
            season: number2(item.se ?? item.season) || 1,
            number: number_,
            title: text5(item.title) || `Episode ${number_}`,
            cover: imageUrl2(item, "thumbnail", "cover", "image", "firstFrame"),
            videoUrl
          });
        }
        return;
      }
      for (const child of Object.values(item)) visit(child);
    }
  };
  visit(data);
  return output.sort((a, b) => a.season - b.season || a.number - b.number);
}
async function categoryFilters(tabId = 0) {
  const data = await mobileCall("GET", "/wefeed-mobile-bff/subject-api/filter-items", { tabId });
  if (!data) return { channelId: 0, items: [] };
  const typeList = Array.isArray(data.typeList) ? data.typeList : [];
  const items = [];
  let channelId = 0;
  for (const raw of typeList) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw;
    if (!channelId) channelId = number2(item.channelId);
    const name = text5(item.name) || text5(item.title);
    const id = number2(item.id ?? item.channelId);
    if (name) items.push({ id, name });
  }
  return { channelId, items };
}
async function categoryList(tabId = 0, page = 1, perPage = 12) {
  const { channelId } = await categoryFilters(tabId);
  if (!channelId) return { items: [], hasMore: false, page, totalCount: 0 };
  const data = await mobileCall("POST", "/wefeed-mobile-bff/subject-api/list", {}, { page, perPage, channelId: String(channelId) });
  if (!data) return { items: [], hasMore: false, page, totalCount: 0 };
  const pager = data.pager && typeof data.pager === "object" ? data.pager : {};
  const items = [];
  const seen = /* @__PURE__ */ new Set();
  const visit = (value) => {
    if (Array.isArray(value)) {
      for (const child of value) visit(child);
      return;
    }
    if (value && typeof value === "object") {
      const record = value;
      const subject = record.subject && typeof record.subject === "object" ? record.subject : record;
      const id = text5(subject.subjectId) || text5(record.subjectId);
      const title = text5(subject.title);
      if (id && title && !seen.has(id)) {
        seen.add(id);
        const subjectType = text5(subject.subjectType);
        items.push({
          id,
          title,
          cover: imageUrl2(subject, "cover", "poster", "thumbnail"),
          backdrop: imageUrl2(subject, "stills", "backdrop"),
          year: text5(subject.releaseDate).slice(0, 4),
          rating: text5(subject.imdbRatingValue),
          description: text5(subject.description),
          genre: genreList(subject.genre).join(", "),
          isSeries: subjectType === "2" || subjectType === "7",
          hasResource: subject.hasResource !== false
        });
        return;
      }
      for (const child of Object.values(record)) visit(child);
    }
  };
  visit(data.items ?? data.list ?? data);
  return { items, hasMore: pager.hasMore === true, page: number2(pager.page) || page, totalCount: number2(pager.totalCount) };
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  livetv,
  moviebox,
  music,
  news,
  novels,
  shorts,
  sports
});
