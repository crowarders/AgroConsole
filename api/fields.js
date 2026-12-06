/* Талбайн хүрээ: Esri World Imagery (түлхүүргүй) зургийг татаж, ирмэгээр талбайг ялгана.
   Vercel serverless. Нууц түлхүүр хэрэггүй. */

import { PNG } from "pngjs";
import { detectFields, growField } from "../src/fields/detect.js";

const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export";

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function bboxError(west, south, east, north) {
  if ([west, south, east, north].some((v) => v == null)) return "Газрын зургийн хүрээ дутуу байна.";
  if (!(east > west && north > south)) return "Газрын зургийн хүрээ буруу байна.";
  if (south < -85 || north > 85 || west < -180 || east > 180) return "Газрын зургийн хүрээ буруу байна.";
  const mid = ((south + north) / 2) * Math.PI / 180;
  const widthM = (east - west) * 111320 * Math.cos(mid);
  const heightM = (north - south) * 110540;
  if (widthM > 18000 || heightM > 16000) {
    return "Хэт холхон байна. Талбайнууд тод харагдахаар ойртуулна уу — ойролцоогоор 4–8 км өргөн.";
  }
  if (widthM < 700 || heightM < 500) {
    return "Хэт ойрхон байна. Хэд хэдэн талбай багтахаар бага зэрэг холдуулна уу.";
  }
  return null;
}

function exportSize(west, south, east, north) {
  const mid = ((south + north) / 2) * Math.PI / 180;
  const widthM = (east - west) * 111320 * Math.cos(mid);
  const heightM = (north - south) * 110540;
  const target = 5.2; // метр/пиксел — Угтаалын том блокуудын хил харагдах нягт
  let W = Math.round(widthM / target);
  let H = Math.round(heightM / target);
  const maxSide = 1100;
  const scale = Math.min(1, maxSide / Math.max(W, H));
  W = Math.max(80, Math.round(W * scale));
  H = Math.max(80, Math.round(H * scale));
  return { W, H, mpp: widthM / W };
}

async function fetchImagery(west, south, east, north) {
  const { W, H, mpp } = exportSize(west, south, east, north);
  const url = `${ESRI}?bbox=${west},${south},${east},${north}&bboxSR=4326&imageSR=4326&size=${W},${H}&format=png&f=image`;
  const res = await fetch(url, {
    headers: { "User-Agent": "AgroConsole/1.0 (field-boundaries)" },
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error("Хиймэл дагуулын зураг татаж чадсангүй (" + res.status + ").");
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 8 || buf[0] !== 0x89) throw new Error("Зургийн хариу PNG биш байна.");
  const png = PNG.sync.read(buf);
  if (png.data.length !== png.width * png.height * 4) {
    throw new Error("Зургийн өнгөний горимыг задлаж чадсангүй.");
  }
  return { rgba: png.data, width: png.width, height: png.height, mpp };
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Зөвхөн POST." });

  try {
    const body = req.body || {};
    const west = num(body.west), south = num(body.south), east = num(body.east), north = num(body.north);
    const err = bboxError(west, south, east, north);
    if (err) return res.status(400).json({ error: err });

    const img = await fetchImagery(west, south, east, north);
    const bbox = [west, south, east, north];
    const mode = body.mode === "grow" ? "grow" : "auto";
    let fields;
    if (mode === "grow") {
      const lng = num(body.lng), lat = num(body.lat);
      if (lng == null || lat == null) return res.status(400).json({ error: "Товшилтын координат дутуу." });
      const one = growField(img.rgba, img.width, img.height, bbox, lng, lat);
      fields = one ? [one] : [];
    } else {
      fields = detectFields(img.rgba, img.width, img.height, bbox);
    }

    res.status(200).json({
      fields,
      bbox,
      metersPerPixel: Math.round(img.mpp * 10) / 10,
      source: "Esri World Imagery",
      attribution: "Esri, Maxar, Earthstar Geographics",
      note: fields.length
        ? "Хүрээ нь ойролцоо. Ижил өнгөтэй зэргэлдээ талбай нийлж, үүл хүрээг хазаж болно — нэрлэж, оройг нь чирж засна уу."
        : "Энэ хүрээнээс талбай олдсонгүй. Ойртуулж дахин илрүүлэх, талбай дээр товшоод нэмэх, эсвэл гараар зурна уу.",
    });
  } catch (e) {
    const msg = e && e.name === "TimeoutError"
      ? "Зураг удаан ирлээ. Бага хүрээгээр дахин оролдоно уу."
      : (e.message || "Талбай илрүүлэхэд алдаа гарлаа.");
    res.status(502).json({ error: msg });
  }
}
