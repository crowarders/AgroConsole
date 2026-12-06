/* АгроДрон "Таних систем"-ийн шинжилгээний хэсэг:
   1) зургийг бэлтгэх (жижигрүүлэх) + өнгөний мэдрэгч (хөтөч дээр, AI-гүй)
   2) Claude-ийн зураг таних API-аар тарьмал / хог ургамал / хортон шавж / өвчнийг
      байршилтай нь (хүрээ) тодорхойлох
   3) AI-ийн хариуг шалгаж, мэдлэгийн сантай холбох */
import { KB_BY_ID, KIND, kbPromptList, CROP_NAME } from "./scoutKB.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ───────────── 1. Зураг бэлтгэх ───────────── */
const MAX_EDGE = 2000;           // AI руу илгээх зургийн урт тал (px)
const MAX_DATAURL = 3_400_000;   // Vercel функцийн 4.5MB хязгаарт багтаах

export async function prepareImage(source) {
  // source: File/Blob эсвэл бэлэн canvas (жишээ зураг)
  let cv;
  if (source instanceof HTMLCanvasElement) {
    cv = source;
  } else {
    const bmp = await createImageBitmap(source);
    const k = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
    cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(bmp.width * k));
    cv.height = Math.max(1, Math.round(bmp.height * k));
    cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
  }
  let url = cv.toDataURL("image/jpeg", 0.86);
  if (url.length > MAX_DATAURL) url = cv.toDataURL("image/jpeg", 0.7);
  return { url, w: cv.width, h: cv.height, sense: senseColors(cv) };
}

/* ───────────── Өнгөний мэдрэгч (AI-гүй) ─────────────
   Пиксел бүрийг өнгөний өнцгөөр (hue) нь ангилж ногоон бүрхэвч, шарлалт, хөрсний
   эзлэх хувийг гаргана. Зүйл таньдаггүй — зөвхөн өнгө. */
export const SENSE = {
  green:  { label: "Ногоон бүрхэвч",          color: "#22C55E", rgb: [34, 197, 94] },
  pale:   { label: "Шаравтар ногоон (сул)",   color: "#BEF264", rgb: [190, 242, 100] },
  yellow: { label: "Шарласан / шар цэцэг",    color: "#FACC15", rgb: [250, 204, 21] },
  brown:  { label: "Хөрс · хатсан эд",        color: "#B45309", rgb: [180, 83, 9] },
  other:  { label: "Бусад (сүүдэр, сүрэл)",   color: "#9CA3AF", rgb: null },
};
export const SENSE_KEYS = ["green", "pale", "yellow", "brown", "other"];

function classifyPixel(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (mx < 38 || d / mx < 0.12) return "other";      // сүүдэр эсвэл саарал/цагаан
  let h;
  if (mx === r) h = ((g - b) / d) % 6;
  else if (mx === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60; if (h < 0) h += 360;
  if (h >= 78 && h <= 170) return "green";
  if (h >= 58 && h < 78) return "pale";
  if (h >= 40 && h < 58) return d / mx > 0.42 && mx > 120 ? "yellow" : "brown";
  if (h >= 8 && h < 40) return "brown";
  return "other";
}

export function senseColors(src) {
  const W = 200, H = Math.max(1, Math.round((src.height / src.width) * W));
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(src, 0, 0, W, H);
  const im = ctx.getImageData(0, 0, W, H), px = im.data;
  const n = { green: 0, pale: 0, yellow: 0, brown: 0, other: 0 };
  for (let i = 0; i < px.length; i += 4) {
    const cls = classifyPixel(px[i], px[i + 1], px[i + 2]);
    n[cls]++;
    const c = SENSE[cls].rgb;
    if (c) { px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 165; }
    else px[i + 3] = 0;
  }
  ctx.putImageData(im, 0, 0);
  const total = W * H, pct = {};
  for (const k of SENSE_KEYS) pct[k] = (n[k] / total) * 100;
  return { pct, overlay: cv.toDataURL("image/png") };
}

/* ───────────── 2. AI шинжилгээ ───────────── */
const SCOUT_MODEL = "claude-opus-5-5";

const SYSTEM_PROMPT = `Чи Монголын тариалангийн бүсэд (Сэлэнгэ, Дархан-Уул, Төв — хуурай хээр, зусах улаан буудай, рапс) ажилладаг ургамал хамгааллын агрономич. Фермерийн дрон эсвэл гар утсаар авсан талбайн зургийг шинжилж, зураг дээр харагдаж буй зүйлийг дөрвөн ангиллаар ялгана:
- crop: тарьсан таримал (ямар таримал болох, ургалтын үе шат)
- weed: хог ургамал, зүйл тус бүрээр
- pest: хортон шавж өөрөө эсвэл түүний гэмтлийн ул мөр
- disease: ургамлын өвчний шинж тэмдэг

Апп таны үр дүнг зураг дээр өнгөт хүрээгээр давхарлан харуулж, фермер түүгээр шүрших, эмчлэх шийдвэр гаргана. Буруу оношоор шаардлагагүй хор цацах нь фермерт хамгийн үнэтэй алдаа тул зөвхөн зураг дээр бодитоор харагдаж байгаа зүйлийг мэдээл. Эргэлзэж байвал confidence-ийг бага тавьж, evidence-д яг юу харснаа бич. Юу ч илрээгүй ангиллыг орхи — findings хоосон байж болно. Өндрөөс авсан зурагт зүйлийн түвшинд таних боломжгүй бол "Өргөн навчит хог ургамал", "Үет хог ургамал" гэх мэт бүлгийн түвшинд нэрлэ.

ЛАВЛАХ САН. Доорх жагсаалтад Монголд тархсан хог ургамал, хортон шавж, өвчин ID-тайгаа байна. Олдвор жагсаалтын аль нэгтэй таарвал ref талбарт тэр ID-г яг хэвээр нь бич (ж: "W5") — апп тэмцэх аргыг номын сангаас харуулна. Жагсаалтад байхгүй бол ref-ийг хоосон "" үлдээж, name, latin-д өөрийн тодорхойлолтыг бич.

ТАЛБАРУУД
- scene: aerial (дроноор дээрээс), closeup (ойрын зураг), unclear.
- crop: key нь buudai, raps, other (өөр таримал), none (таримал харагдахгүй) -ийн нэг; name — тарьмлын нэр; stage — ургалтын үе шат; confidence 0–100.
- findings: зүйл бүрт нэг бичлэг. Тарьмлыг ч гэсэн kind="crop" бичлэгээр, төлөөлөх 1–3 хүрээтэй оруул.
- boxes: олдвор харагдаж буй хэсгүүд. Координат нь зургийн өргөн, өндрийг тус бүр 0–1000 гэж үзсэн хуваарь (x1,y1 — зүүн дээд, x2,y2 — баруун доод булан). Тархмал олдворт хамгийн тод 1–6 хэсгийг тэмдэглэ.
- confidence: 0–100.
- severity: low, medium, high — ургацад учруулах эрсдэл.
- evidence: ямар шинжээр таньсан (навчны хэлбэр, өнгө, толбо, биеийн хэлбэр), нэг өгүүлбэр.
- action: энэ олдворт одоо юу хийх вэ, 1–2 өгүүлбэр. Химийн бэлдмэлийг үйлчлэгч бодисоор нь нэрлэ; тунг бичихгүй, шошгын заавраар баримтлахыг сануул.
- weed_cover: хөрсний гадаргын хэдэн хувийг хог ургамал эзэлж буй тооцоо, 0–100; тооцох боломжгүй бол -1.
- health: тарьмлын ерөнхий эрүүл байдал, 0–100; таримал харагдахгүй бол -1.
- summary: 2–3 өгүүлбэрийн дүгнэлт.
- plan: эрэмбэлсэн 2–5 алхам — юуг, хэзээ, ямар нөхцөлд хийх.

Бүх текстийг монгол хэлээр, кирилл үсгээр бич.

${kbPromptList()}`;

const BOX_SCHEMA = {
  type: "object", additionalProperties: false,
  required: ["x1", "y1", "x2", "y2"],
  properties: { x1: { type: "integer" }, y1: { type: "integer" }, x2: { type: "integer" }, y2: { type: "integer" } },
};
const SCOUT_SCHEMA = {
  type: "object", additionalProperties: false,
  required: ["scene", "crop", "weed_cover", "health", "summary", "findings", "plan"],
  properties: {
    scene: { type: "string", enum: ["aerial", "closeup", "unclear"] },
    crop: {
      type: "object", additionalProperties: false,
      required: ["key", "name", "stage", "confidence"],
      properties: {
        key: { type: "string", enum: ["buudai", "raps", "other", "none"] },
        name: { type: "string" }, stage: { type: "string" }, confidence: { type: "integer" },
      },
    },
    weed_cover: { type: "integer" },
    health: { type: "integer" },
    summary: { type: "string" },
    findings: {
      type: "array",
      items: {
        type: "object", additionalProperties: false,
        required: ["kind", "ref", "name", "latin", "confidence", "severity", "evidence", "action", "boxes"],
        properties: {
          kind: { type: "string", enum: ["crop", "weed", "pest", "disease"] },
          ref: { type: "string" }, name: { type: "string" }, latin: { type: "string" },
          confidence: { type: "integer" },
          severity: { type: "string", enum: ["low", "medium", "high"] },
          evidence: { type: "string" }, action: { type: "string" },
          boxes: { type: "array", items: BOX_SCHEMA },
        },
      },
    },
    plan: { type: "array", items: { type: "string" } },
  },
};

function contextText({ field, date, gps }) {
  const lines = ["Энэ зургийг шинжил."];
  if (field) {
    lines.push(`Талбай: ${field.id} (${field.ha} га). Бүртгэлээр тарьсан таримал: ${CROP_NAME[field.crop] || field.crop}, ` +
      `тарьсан огноо (сар-өдөр): ${field.sown}. Зураг дээрх таримал үүнтэй таарч буй эсэхийг шалга.`);
  } else {
    lines.push("Талбайн бүртгэлийн мэдээлэл өгөгдөөгүй — тарьмлыг зургаас тодорхойл.");
  }
  if (date) lines.push(`Зураг авсан огноо (EXIF): ${date}.`);
  if (gps) lines.push(`Байршил: ${gps.lat.toFixed(4)}, ${gps.lng.toFixed(4)}.`);
  return lines.join("\n");
}

/* /api/chat проксигоор Claude руу илгээнэ. Алдааг хэрэглэгчид ойлгомжтой Error болгож шидэнэ. */
export async function analyzeImage({ dataUrl, field, date, gps }) {
  const body = {
    model: SCOUT_MODEL,
    max_tokens: 16000,
    // Татгалзсан (аюулгүй байдлын шүүлтүүрийн буруу дохио) хүсэлтийг сервер талд өөр загвараар давтана
    fallbacks: "default",
    system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
    output_config: { effort: "low", format: { type: "json_schema", schema: SCOUT_SCHEMA } },
    messages: [{
      role: "user",
      content: [
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: dataUrl.split(",")[1] } },
        { type: "text", text: contextText({ field, date, gps }) },
      ],
    }],
  };

  let res;
  try {
    res = await fetch("/api/chat", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
  } catch (e) {
    throw new Error("Сүлжээний алдаа — интернэт холболтоо шалгаад дахин оролдоно уу.");
  }

  let data = null;
  try { data = await res.json(); } catch (e) { /* JSON биш хариу (ж: /api/chat байхгүй) */ }
  if (!data) {
    throw new Error(res.status === 404
      ? "AI сервер (/api/chat) олдсонгүй."
      : res.status === 504 ? "AI хариулах хугацаа хэтэрлээ. Дахин оролдоно уу."
      : `AI серверийн алдаа (${res.status}).`);
  }
  if (!res.ok || data.error) {
    const msg = typeof data.error === "string" ? data.error : data.error?.message;
    if (res.status === 401) throw new Error("VIP эрх шаардлагатай — PlantAI-аар дахин нэвтэрнэ үү.");
    if (res.status === 429) throw new Error("AI түр ачаалалтай байна. Хэдэн секундийн дараа дахин оролдоно уу.");
    throw new Error(msg || `AI серверийн алдаа (${res.status}).`);
  }
  if (data.stop_reason === "refusal") throw new Error("AI энэ зургийг шинжлэхээс татгалзлаа. Өөр зураг оруулж үзнэ үү.");
  if (data.stop_reason === "max_tokens") throw new Error("AI-ийн хариу дутуу тасарлаа. Дахин оролдоно уу.");

  const text = (data.content || []).find((b) => b.type === "text")?.text;
  let raw;
  try { raw = JSON.parse(text); } catch (e) { throw new Error("AI-ийн хариуг уншиж чадсангүй. Дахин оролдоно уу."); }
  return normalizeResult(raw);
}

/* ───────────── 3. Хариуг шалгаж цэгцлэх ───────────── */
const int = (v, a, b, dflt) => (Number.isFinite(Number(v)) ? clamp(Math.round(Number(v)), a, b) : dflt);
const str = (v) => (typeof v === "string" ? v.trim() : "");

export function normalizeResult(raw) {
  const perKind = { crop: 0, weed: 0, pest: 0, disease: 0 };
  const classes = [];
  for (const f of Array.isArray(raw?.findings) ? raw.findings.slice(0, 16) : []) {
    const kind = f?.kind;
    if (!KIND[kind]) continue;
    // ref нь ангилалтайгаа таарсан сангийн ID байвал л хүлээн авна
    const hit = KB_BY_ID[str(f.ref).toUpperCase()];
    const entry = hit && hit.kind === kind ? hit : null;
    const boxes = (Array.isArray(f.boxes) ? f.boxes.slice(0, 8) : []).map((b) => {
      const xa = int(b?.x1, 0, 1000, 0), xb = int(b?.x2, 0, 1000, 0);
      const ya = int(b?.y1, 0, 1000, 0), yb = int(b?.y2, 0, 1000, 0);
      return { x1: Math.min(xa, xb), y1: Math.min(ya, yb), x2: Math.max(xa, xb), y2: Math.max(ya, yb) };
    }).filter((b) => b.x2 - b.x1 >= 4 && b.y2 - b.y1 >= 4);
    const palette = KIND[kind].colors;
    classes.push({
      n: classes.length + 1, kind, entry,
      name: entry?.name || str(f.name) || "Тодорхойгүй",
      latin: entry?.latin || str(f.latin),
      confidence: int(f.confidence, 0, 100, 0),
      severity: ["low", "medium", "high"].includes(f.severity) ? f.severity : "low",
      evidence: str(f.evidence), action: str(f.action), boxes,
      color: palette[perKind[kind]++ % palette.length],
    });
  }
  const cropKey = ["buudai", "raps", "other", "none"].includes(raw?.crop?.key) ? raw.crop.key : "none";
  return {
    scene: ["aerial", "closeup"].includes(raw?.scene) ? raw.scene : "unclear",
    crop: {
      key: cropKey,
      name: str(raw?.crop?.name) || CROP_NAME[cropKey] || "",
      stage: str(raw?.crop?.stage),
      confidence: int(raw?.crop?.confidence, 0, 100, 0),
    },
    weedCover: int(raw?.weed_cover, -1, 100, -1),
    health: int(raw?.health, -1, 100, -1),
    summary: str(raw?.summary),
    plan: (Array.isArray(raw?.plan) ? raw.plan : []).map(str).filter(Boolean).slice(0, 6),
    classes,
  };
}
