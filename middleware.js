/* Edge Middleware — АгроКонсолыг зөвхөн идэвхтэй VIP гишүүдэд нээнэ.
   PlantAI-аас гарсан богино хугацаат handoff токеныг (?t=) шалгаж,
   өөрийн 24 цагийн session cookie тавина. JWT_SECRET нь PlantAI төсөлтэй
   ИЖИЛ байх ёстой (хоёр талд адилхан env var тохируулна). */

export const config = { matcher: ["/((?!assets/).*)"] };

const COOKIE_NAME = "ac_session";
const COOKIE_MAX_AGE = 24 * 3600; // 24 цаг — VIP төлөв ахин баталгаажихыг шаардана
const PLANTAI_URL = "https://plant-ai-five.vercel.app";

const enc = new TextEncoder();
function b64url(bytes) {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64urlToBytes(str) {
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
async function hmacKey(secret) {
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
async function signJWT(payload, secret, expiresInSec) {
  const header = { alg: "HS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, iat: now, exp: now + expiresInSec };
  const data = b64url(enc.encode(JSON.stringify(header))) + "." + b64url(enc.encode(JSON.stringify(body)));
  const key = await hmacKey(secret);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return data + "." + b64url(new Uint8Array(sig));
}
async function verifyJWT(token, secret) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [h, p, s] = parts;
  try {
    const key = await hmacKey(secret);
    const ok = await crypto.subtle.verify("HMAC", key, b64urlToBytes(s), enc.encode(h + "." + p));
    if (!ok) return null;
    const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(p)));
    if (typeof payload.exp === "number" && Math.floor(Date.now() / 1000) >= payload.exp) return null;
    return payload;
  } catch (e) {
    return null;
  }
}
function parseCookies(header) {
  const out = {};
  (header || "").split(";").forEach((p) => {
    const i = p.indexOf("=");
    if (i < 0) return;
    out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}

const GATE_HTML = `<!doctype html><html lang="mn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>АгроКонсол — VIP гишүүд</title>
<meta name="theme-color" content="#163229" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="apple-mobile-web-app-title" content="АгроКонсол" />
  <link rel="manifest" href="/assets/agroconsole-app/manifest.webmanifest" />
  <link rel="apple-touch-icon" sizes="180x180" href="/assets/agroconsole-app/icon-180.png" />
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#11140D;color:#E9EDE2;font-family:'IBM Plex Sans',system-ui,-apple-system,sans-serif;padding:20px}
.card{max-width:400px;background:#191F15;border:1px solid #303B27;border-radius:16px;padding:32px;text-align:center}
h1{font-size:19px;margin:0 0 10px;color:#E3AE49;font-weight:700}
p{font-size:13.5px;color:#A9B39B;line-height:1.6;margin:0 0 22px}
a{display:inline-block;background:#5FB088;color:#0d130e;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:10px;font-size:14px}
</style></head><body>
<div class="card">
<div style="font-size:40px;margin-bottom:10px">🔒</div>
<h1>Зөвхөн VIP гишүүдэд зориулагдсан</h1>
<p>АгроКонсол-г ашиглахын тулд PlantAI дээр нэвтэрч, идэвхтэй VIP гишүүнчлэлтэй байх шаардлагатай.</p>
<a href="${PLANTAI_URL}">PlantAI руу очих</a>
</div>
</body></html>`;

export default async function middleware(req) {
  const secret = process.env.JWT_SECRET;
  const url = new URL(req.url);
  const isApi = url.pathname.startsWith("/api/");

  if (!secret) {
    return isApi
      ? new Response(JSON.stringify({ error: "Сервер тохиргоо дутуу" }), { status: 500, headers: { "content-type": "application/json" } })
      : new Response("Сервер тохиргоо дутуу (JWT_SECRET)", { status: 500 });
  }

  const cookies = parseCookies(req.headers.get("cookie"));
  const sessionPayload = await verifyJWT(cookies[COOKIE_NAME], secret);
  if (sessionPayload?.vip) return; // хүчинтэй session — үргэлжлүүлнэ

  // Cookie алга/хүчингүй — PlantAI-аас ирсэн богино хугацаат handoff токеныг шалгана
  const tParam = url.searchParams.get("t");
  if (tParam) {
    const handoff = await verifyJWT(tParam, secret);
    if (handoff?.vip && handoff?.email) {
      const ownToken = await signJWT({ email: handoff.email, vip: true }, secret, COOKIE_MAX_AGE);
      const clean = new URL(url);
      clean.searchParams.delete("t");
      const setCookie = COOKIE_NAME + "=" + encodeURIComponent(ownToken) +
        "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + COOKIE_MAX_AGE;
      return new Response(null, { status: 302, headers: { Location: clean.toString(), "Set-Cookie": setCookie } });
    }
  }

  return isApi
    ? new Response(JSON.stringify({ error: "VIP эрх шаардлагатай" }), { status: 401, headers: { "content-type": "application/json" } })
    : new Response(GATE_HTML, { status: 403, headers: { "content-type": "text/html; charset=utf-8" } });
}
