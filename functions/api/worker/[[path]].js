const ALLOWED_ORIGIN = "https://bardy.pages.dev";
const ALLOWED_PATHS = new Set(["all", "web", "answers", "images", "videos", "news", "info", "events", "app/weather", "app/currencies", "app/prayer"]);
const MAX_QUERY_LENGTH = 500;
const MAX_PAGE = 100;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 60;
const requestCounts = new Map();
// Content filter. Terms are stored as one-way hashes of normalized whole words,
// so no listed term appears in this source. Matching is by whole word (not by
// substring), which avoids blocking innocent words such as city names.
const BLOCKED_HASHES = new Set([
  5912217812722458,
  6927323646146917,
  7627963825474724,
  4232131832333282,
  1397377425412071,
  798722756869965,
  6682571654302442,
  6176381438557104,
  919852066747451,
  5414484210100348,
  4120570015926373,
  3938996052474350,
  1663239089952460,
  5171047038256182,
  1802994843469075,
  7207919243553637,
  3472689217863387,
  3583076378290377,
  5729062255510931,
  1675770691794397,
  8620720931496316,
  2065073022299207,
  1923143487551965,
]);
const ARABIC_PREFIXES = ["وال", "بال", "كال", "فال", "لل", "ال", "و", "ب", "ل", "ف", "ك"];

function normalizeText(value) {
  return String(value)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه");
}

// cyrb53: small, fast 53-bit string hash.
function hashWord(word) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < word.length; i++) {
    const ch = word.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

function wordForms(word) {
  const forms = [word];
  for (const prefix of ARABIC_PREFIXES) {
    if (word.startsWith(prefix) && word.length - prefix.length >= 2) forms.push(word.slice(prefix.length));
  }
  if (/^[a-z]{4,}s$/.test(word)) forms.push(word.slice(0, -1));
  return forms;
}

function collectText(value, out = [], depth = 0) {
  if (typeof value === "string") out.push(value);
  else if (depth < 6 && value && typeof value === "object") {
    for (const item of Object.values(value)) collectText(item, out, depth + 1);
  }
  return out;
}

function isAllowedOrigin(request, origin) {
  if (!origin) return false;
  return origin === ALLOWED_ORIGIN || origin === new URL(request.url).origin;
}

function headers(request, extra = {}) {
  const origin = request.headers.get("Origin");
  const result = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    ...extra,
  };
  if (isAllowedOrigin(request, origin)) {
    result["Access-Control-Allow-Origin"] = origin;
    result.Vary = "Origin";
  }
  return result;
}

export function isFrontendRequest(request) {
  const origin = request.headers.get("Origin");
  const referer = request.headers.get("Referer") || "";
  const fetchSite = request.headers.get("Sec-Fetch-Site") || "";
  if (isAllowedOrigin(request, origin)) return true;
  const ownOrigin = new URL(request.url).origin;
  const refererOk = referer.startsWith(`${ALLOWED_ORIGIN}/`) || referer.startsWith(`${ownOrigin}/`);
  return !origin && refererOk && (!fetchSite || fetchSite === "same-origin");
}

export function json(request, value, status = 200, extra = {}) {
  return new Response(JSON.stringify(value), {
    status,
    headers: headers(request, extra),
  });
}

function clientKey(request) {
  return request.headers.get("CF-Connecting-IP") || "anonymous";
}

export function isRateLimited(request) {
  const now = Date.now();
  if (requestCounts.size > 5000) {
    for (const [key, value] of requestCounts) {
      if (now - value.startedAt >= RATE_LIMIT_WINDOW_MS) requestCounts.delete(key);
    }
  }
  const key = clientKey(request);
  const current = requestCounts.get(key);
  if (!current || now - current.startedAt >= RATE_LIMIT_WINDOW_MS) {
    requestCounts.set(key, { startedAt: now, count: 1 });
    return false;
  }
  current.count += 1;
  return current.count > RATE_LIMIT_MAX;
}

function isBlocked(value) {
  const words = normalizeText(collectText(value).join(" "))
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    const forms = wordForms(words[i]);
    if (forms.some((form) => BLOCKED_HASHES.has(hashWord(form)))) return true;
    if (i + 1 < words.length && forms.some((form) => BLOCKED_HASHES.has(hashWord(`${form} ${words[i + 1]}`)))) return true;
  }
  return false;
}

function filterPayload(value) {
  if (Array.isArray(value)) return value.filter((item) => !isBlocked(item)).map(filterPayload);
  if (!value || typeof value !== "object") return value;
  const result = { ...value };
  for (const key of ["items", "results", "articles", "answers", "news", "data", "upcoming", "past"]) {
    if (Array.isArray(result[key])) result[key] = filterPayload(result[key]);
    else if (result[key] && typeof result[key] === "object") result[key] = filterPayload(result[key]);
  }
  if (isBlocked(result.answer) || isBlocked(result.text) || isBlocked(result.title) || isBlocked(result.snippet)) {
    for (const field of ["answer", "text", "description", "title", "snippet", "summary", "content"]) {
      if (field in result) result[field] = "";
    }
  }
  return result;
}

function validateQuery(url, path) {
  if (path.startsWith("app/")) {
    const service = path.slice(4);
    if (service === "weather") {
      const city = (url.searchParams.get("city") || "").trim();
      if (!city) return "A city is required";
      if (city.length > 200) return "City name is too long";
      return { service, city };
    }
    if (service === "currencies") {
      const base = (url.searchParams.get("base") || "").trim();
      const quotes = (url.searchParams.get("quotes") || "").trim();
      if (base.length > 20 || quotes.length > 200) return "Currency parameters are too long";
      if (base && !/^[A-Za-z0-9]+$/.test(base)) return "Invalid base currency";
      if (quotes && !/^[A-Za-z0-9,\s]+$/.test(quotes)) return "Invalid quote currencies";
      return { service, base, quotes };
    }
    if (service === "prayer") {
      const city = (url.searchParams.get("city") || "").trim();
      const lat = (url.searchParams.get("lat") || "").trim();
      const lng = (url.searchParams.get("lng") || "").trim();
      if (city.length > 200 || lat.length > 32 || lng.length > 32) return "Prayer parameters are too long";
      if (lat) {
        const nLat = Number(lat);
        if (!Number.isFinite(nLat) || nLat < -90 || nLat > 90) return "Invalid latitude";
      }
      if (lng) {
        const nLng = Number(lng);
        if (!Number.isFinite(nLng) || nLng < -180 || nLng > 180) return "Invalid longitude";
      }
      return { service, city, lat, lng };
    }
  }
  const query = (url.searchParams.get("q") || "").trim();
  if (query.length > MAX_QUERY_LENGTH) return "Query is too long";
  if (!query && !["news", "events"].includes(path)) return "A search query is required";
  const page = Math.min(
    MAX_PAGE,
    Math.max(1, Number.parseInt(url.searchParams.get("page") || "1", 10) || 1),
  );
  return { query, page };
}

export async function onRequestOptions({ request }) {
  if (!isFrontendRequest(request)) return json(request, { success: false, error: "Frontend origin required" }, 403);
  return new Response(null, {
    status: 204,
    headers: headers(request, {
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    }),
  });
}

export async function onRequestGet({ request, env, params }) {
  if (!isFrontendRequest(request)) return json(request, { success: false, error: "Frontend origin required" }, 403);
  if (isRateLimited(request)) {
    return json(request, { success: false, error: "Too many requests" }, 429, { "Retry-After": "60" });
  }

  const url = new URL(request.url);
  const path = Array.isArray(params?.path) ? params.path.join("/").toLowerCase() : String(params?.path || "").toLowerCase();
  if (!ALLOWED_PATHS.has(path)) {
    return json(request, { success: false, error: "Invalid API path" }, 404);
  }

  const input = validateQuery(url, path);
  if (typeof input === "string") return json(request, { success: false, error: input }, 400);
  if (path.startsWith("app/")) {
    if (isBlocked(input)) return json(request, { success: false, error: "Request blocked" }, 400);
  } else if (isBlocked(input.query)) {
    return json(request, { success: true, type: path, query: input.query, page: input.page, page_size: 0, count: 0, has_more: false, items: [] });
  }
  if (!env.LEEG_URL) {
    return json(request, { success: false, error: "Search service is not configured" }, 503);
  }

  const upstream = new URL(env.LEEG_URL);
  // Accept the Worker root or an endpoint URL without creating paths such as
  // /search/web when LEEG_URL was configured with /search by mistake.
  const configuredPath = upstream.pathname.replace(/\/+$/, "");
  const basePath = configuredPath.replace(
    /\/(?:search|all|web|answers|info|images|videos|news|events|app\/(?:weather|currencies|prayer))$/i,
    "",
  );
  upstream.pathname = `${basePath}/${path}`;
  if (path.startsWith("app/")) {
    if (input.service === "weather") upstream.searchParams.set("city", input.city);
    if (input.service === "currencies") {
      if (input.base) upstream.searchParams.set("base", input.base);
      if (input.quotes) upstream.searchParams.set("quotes", input.quotes);
    }
    if (input.service === "prayer") {
      if (input.city) upstream.searchParams.set("city", input.city);
      if (input.lat) upstream.searchParams.set("lat", input.lat);
      if (input.lng) upstream.searchParams.set("lng", input.lng);
    }
  } else {
    upstream.searchParams.set("q", input.query);
    upstream.searchParams.set("page", String(input.page));
    const safeVal = (url.searchParams.get("safesearch") || "").trim().toLowerCase();
    if (["strict", "moderate", "none"].includes(safeVal)) upstream.searchParams.set("safesearch", safeVal);
  }
  if (path === "news") {
    const pageSize = Number.parseInt(url.searchParams.get("page_size") || "", 10);
    if (Number.isFinite(pageSize) && pageSize > 0) upstream.searchParams.set("page_size", String(Math.min(50, pageSize)));
    for (const key of ["category", "source"]) {
      const value = (url.searchParams.get(key) || "").replace(/[\u0000-\u001F\u007F]/g, "").trim();
      if (value && value.length <= 100) upstream.searchParams.set(key, value);
    }
  }

  const edgeCache = typeof caches !== "undefined" ? caches.default : null;
  const staleKey = new Request(`https://stale.bardy.invalid/${encodeURIComponent(upstream.pathname + upstream.search)}`);

  // Two attempts with a timeout. Failures are never cached at the edge (cacheTtlByStatus), so one bad
  // answer from the search service can't keep "load failed" on screen for five minutes.
  let response = null;
  let body = "";
  let lastError = null;
  for (let attempt = 0; attempt < 2 && !(response && response.ok); attempt += 1) {
    try {
      response = await fetch(upstream, {
        method: "GET",
        headers: { Accept: "application/json", ...(env.LEEG_KEY ? { "X-Bardy-Key": env.LEEG_KEY } : {}) },
        cf: { cacheTtl: 300, cacheTtlByStatus: { "200-299": 300, "400-599": 0 } },
        signal: AbortSignal.timeout(attempt === 0 ? 9000 : 12000),
      });
      body = await response.text();
    } catch (error) {
      lastError = error;
      response = null;
    }
  }

  if (response && response.ok) {
    let filtered = null;
    let output = null;
    try {
      filtered = filterPayload(JSON.parse(body));
      output = JSON.stringify(filtered);
    } catch {
      filtered = null;
      output = null;
    }
    if (output) {
      const ok = new Response(output, {
        status: response.status,
        headers: headers(request, { "Cache-Control": "public, max-age=300, s-maxage=300" }),
      });
      if (edgeCache && filtered?.success !== false) {
        // keep the last good copy for an hour, to use if the search service is down later
        const copy = new Response(output, { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" } });
        try { await edgeCache.put(staleKey, copy); } catch { /* ignore */ }
      }
      return ok;
    }
  }

  if (edgeCache) {
    try {
      const stale = await edgeCache.match(staleKey);
      if (stale) {
        return new Response(await stale.text(), {
          status: 200,
          headers: headers(request, { "Cache-Control": "no-store", "X-Bardy-Stale": "1" }),
        });
      }
    } catch { /* ignore */ }
  }
  console.error("worker_proxy_error", lastError instanceof Error ? lastError.message : `status ${response ? response.status : "none"}`);
  return json(request, { success: false, error: "Search service is temporarily unavailable" }, 502);
}

export async function onRequest({ request }) {
  return json(request, { success: false, error: "Method not allowed" }, 405, {
    Allow: "GET, OPTIONS",
  });
}
