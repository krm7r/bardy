// سعر أونصة الذهب العالمي بالدولار (بدون مفتاح API)
const UPSTREAM = "https://api.gold-api.com/price/XAU";

export async function onRequestGet() {
  try {
    const res = await fetch(UPSTREAM, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
      cf: { cacheTtl: 60, cacheEverything: true },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const usdPerOunce = Number(data.price);
    if (!(usdPerOunce > 0)) throw new Error("bad payload");
    return Response.json({ success: true, usdPerOunce, updatedAt: data.updatedAt || null, source: "gold-api.com" });
  } catch {
    return Response.json({ success: false, error: "Gold price unavailable" }, { status: 502 });
  }
}
