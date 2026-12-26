import { isFrontendRequest, isRateLimited, json } from "./worker/[[path]].js";

// سعر أونصة الذهب العالمي بالدولار (بدون مفتاح API)
const UPSTREAM = "https://api.gold-api.com/price/XAU";

export async function onRequestOptions({ request }) {
  if (!isFrontendRequest(request)) return json(request, { success: false, error: "Frontend origin required" }, 403);
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}

export async function onRequestGet({ request }) {
  if (!isFrontendRequest(request)) return json(request, { success: false, error: "Frontend origin required" }, 403);
  if (isRateLimited(request)) {
    return json(request, { success: false, error: "Too many requests" }, 429, { "Retry-After": "60" });
  }
  try {
    const res = await fetch(UPSTREAM, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
      cf: { cacheTtl: 60, cacheEverything: true },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const usdPerOunce = Number(data.price);
    if (!(usdPerOunce > 0 && Number.isFinite(usdPerOunce))) throw new Error("bad payload");
    return json(
      request,
      { success: true, usdPerOunce, updatedAt: data.updatedAt || null, source: "gold-api.com" },
      200,
      { "Cache-Control": "public, max-age=60, s-maxage=60", "Referrer-Policy": "strict-origin-when-cross-origin" },
    );
  } catch {
    return json(request, { success: false, error: "Gold price unavailable" }, 502, { "Cache-Control": "no-store" });
  }
}

export async function onRequest({ request }) {
  return json(request, { success: false, error: "Method not allowed" }, 405, { Allow: "GET, OPTIONS" });
}
