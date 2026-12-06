/* Per-field NDVI from Sentinel-2 L2A via Microsoft Planetary Computer.
   Keyless: STAC search plus the data API bbox endpoint. No API key.
   The data API reprojects a WGS84 window and evaluates
   (B08-B04)/(B08+B04), so this function never reads a UTM COG itself.
   SCL on the same grid drops cloud, shadow, cirrus, and snow. */

import { PNG } from "pngjs";
import {
  ringKey, paddedBounds, gridSize, clearFraction, analyzeFieldNdvi, CLEAR_MIN,
} from "../src/fields/ndvi.js";
import { ringAreaHa, ringCentroid } from "../src/fields/geom.js";

const STAC = "https://planetarycomputer.microsoft.com/api/stac/v1/search";
const DATA = "https://planetarycomputer.microsoft.com/api/data/v1/item/bbox";
const UA = "AgroConsole/1.0 (ndvi)";

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function seasonRange(now) {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() + 1;
  const year = m >= 6 ? y : y - 1;
  const start = `${year}-06-01T00:00:00Z`;
  const seasonEnd = new Date(`${year}-08-31T23:59:59Z`);
  const end = seasonEnd.getTime() > now.getTime()
    ? now.toISOString().slice(0, 10) + "T23:59:59Z"
    : `${year}-08-31T23:59:59Z`;
  return { year, start, end };
}

function parseWhen(date, now) {
  const season = seasonRange(now);
  if (!date) return { mode: "auto", ...season };
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { error: "Огноо буруу байна. Жил-сар-өдөр гэж оруулна уу." };
  }
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return { error: "Огноо буруу байна." };
  }
  if (m < 6 || m > 8) {
    return { error: "Энэ сард талбай цастай байж болно. 6–8 сарын огноо сонгоно уу." };
  }
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  if (dt.getTime() > today) return { error: "Ирээдүйн огноо байна." };
  const start = new Date(dt.getTime() - 3 * 86400000).toISOString().slice(0, 10) + "T00:00:00Z";
  const endMs = Math.min(dt.getTime() + 3 * 86400000, today);
  const end = new Date(endMs).toISOString().slice(0, 10) + "T23:59:59Z";
  return { mode: "date", date, start, end, target: date, year: season.year };
}

function validateRing(ring) {
  if (!Array.isArray(ring) || ring.length < 3 || ring.length > 500) {
    return "Талбайн хүрээ дутуу эсвэл хэт олон оройтой байна.";
  }
  for (const p of ring) {
    if (!Array.isArray(p) || p.length < 2) return "Талбайн хүрээ буруу байна.";
    const lng = num(p[0]), lat = num(p[1]);
    if (lng == null || lat == null || lat < -85 || lat > 85 || lng < -180 || lng > 180) {
      return "Талбайн хүрээ буруу байна.";
    }
  }
  const ha = ringAreaHa(ring);
  if (!(ha >= 0.2 && ha <= 2500)) return "Талбайн хэмжээ NDVI-д тохирохгүй байна (0.2–2500 га).";
  const b = paddedBounds(ring, 0);
  const mid = ((b.south + b.north) / 2) * Math.PI / 180;
  const wM = (b.east - b.west) * 111320 * Math.cos(mid);
  const hM = (b.north - b.south) * 110540;
  if (wM > 12000 || hM > 12000) return "Талбай хэт том байна. Нэг талбайгаар нь авна уу.";
  return null;
}

function parseNpy(buf) {
  if (!buf || buf.length < 16 || buf[0] !== 0x93 || buf.toString("latin1", 1, 6) !== "NUMPY") {
    const text = buf ? buf.toString("utf8", 0, 120).replace(/\s+/g, " ") : "";
    throw new Error("Зургийн хариу буруу" + (text ? ": " + text : ""));
  }
  const ver = buf[6];
  const headerLen = ver === 1 ? buf.readUInt16LE(8) : buf.readUInt32LE(8);
  const start = ver === 1 ? 10 : 12;
  const header = buf.toString("latin1", start, start + headerLen);
  if (/fortran_order':\s*True/.test(header)) throw new Error("Зургийн дараалал танигдсангүй.");
  const descr = /'descr':\s*'([^']+)'/.exec(header);
  const shapeM = /'shape':\s*\(([^)]*)\)/.exec(header);
  if (!descr || !shapeM) throw new Error("Зургийн толгой танигдсангүй.");
  const shape = shapeM[1].split(",").map((s) => s.trim()).filter(Boolean).map(Number);
  let bands = 1, height, width;
  if (shape.length === 3) { bands = shape[0]; height = shape[1]; width = shape[2]; }
  else if (shape.length === 2) { height = shape[0]; width = shape[1]; }
  else throw new Error("Зургийн хэмжээ танигдсангүй.");
  const offset = start + headerLen;
  const planes = [];
  const kind = descr[1];
  for (let b = 0; b < bands; b++) {
    const cells = height * width;
    if (kind === "<f8") {
      const arr = new Float64Array(cells);
      for (let i = 0; i < cells; i++) arr[i] = buf.readDoubleLE(offset + (b * cells + i) * 8);
      planes.push(arr);
    } else if (kind === "<f4") {
      const arr = new Float64Array(cells);
      for (let i = 0; i < cells; i++) arr[i] = buf.readFloatLE(offset + (b * cells + i) * 4);
      planes.push(arr);
    } else if (kind === "|u1" || kind === "<u1") {
      planes.push(buf.subarray(offset + b * cells, offset + (b + 1) * cells));
    } else {
      throw new Error("Зургийн төрөл танигдсангүй.");
    }
  }
  return { width, height, band: planes[0] };
}

async function fetchGrid(item, bounds, width, height, kind) {
  const bbox = `${bounds.west},${bounds.south},${bounds.east},${bounds.north}`;
  const params = new URLSearchParams();
  params.set("collection", "sentinel-2-l2a");
  params.set("item", item);
  params.set("coord_crs", "epsg:4326");
  params.set("dst_crs", "epsg:4326");
  params.set("return_mask", "false");
  if (kind === "ndvi") {
    params.append("assets", "B04");
    params.append("assets", "B08");
    params.set("asset_as_band", "true");
    params.set("expression", "(B08-B04)/(B08+B04)");
    params.set("resampling", "bilinear");
  } else {
    params.set("assets", "SCL");
    params.set("resampling", "nearest");
  }
  const url = `${DATA}/${bbox}/${width}x${height}.npy?${params}`;
  const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(25000) });
  if (!res.ok) throw new Error("Sentinel-2 зураг татаж чадсангүй (" + res.status + ").");
  const buf = Buffer.from(await res.arrayBuffer());
  const grid = parseNpy(buf);
  if (grid.width !== width || grid.height !== height) {
    throw new Error("Зургийн хэмжээ хүлээгээгүй байна.");
  }
  return grid.band;
}

async function searchScenes(bounds, start, end, center) {
  const body = {
    collections: ["sentinel-2-l2a"],
    bbox: [bounds.west, bounds.south, bounds.east, bounds.north],
    datetime: `${start}/${end}`,
    limit: 60,
    query: { "eo:cloud_cover": { lt: 70 } },
    sortby: [{ field: "properties.datetime", direction: "desc" }],
  };
  const res = await fetch(STAC, {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": UA },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error("Хиймэл дагуулын каталогт холбогдож чадсангүй (" + res.status + ").");
  const data = await res.json();
  const c = center;
  const byDate = new Map();
  for (const item of data.features || []) {
    const box = item.bbox;
    if (!box || c.lng < box[0] || c.lng > box[2] || c.lat < box[1] || c.lat > box[3]) continue;
    const dt = item.properties && item.properties.datetime;
    if (!dt) continue;
    const date = dt.slice(0, 10);
    const cloud = Number(item.properties["eo:cloud_cover"]);
    const prev = byDate.get(date);
    if (!prev || (Number.isFinite(cloud) && cloud < prev.cloud)) {
      byDate.set(date, { id: item.id, date, cloud: Number.isFinite(cloud) ? cloud : null });
    }
  }
  return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
}

function pngDataUrl(rgba, width, height) {
  const png = new PNG({ width, height });
  png.data.set(rgba);
  const buf = PNG.sync.write(png);
  return "data:image/png;base64," + buf.toString("base64");
}

function fail(status, error, extra) {
  return { ok: false, status, error, ...extra };
}

export async function computeFieldNdvi({ ring, date, now = new Date() }) {
  const ringErr = validateRing(ring);
  if (ringErr) return fail(400, ringErr);
  const when = parseWhen(date, now);
  if (when.error) return fail(400, when.error);

  const bounds = paddedBounds(ring, 30);
  const grid = gridSize(bounds, 10, 512);
  const center = ringCentroid(ring);
  let scenes;
  try {
    scenes = await searchScenes(bounds, when.start, when.end, center);
  } catch (e) {
    return fail(502, e.message || "Каталогт холбогдож чадсангүй.");
  }
  if (when.mode === "date") {
    scenes = scenes.filter((s) => Math.abs(Date.parse(s.date + "T00:00:00Z") - Date.parse(when.target + "T00:00:00Z")) <= 3 * 86400000);
  } else {
    scenes = scenes.slice(0, 10);
  }
  if (!scenes.length) {
    return fail(404, when.mode === "date"
      ? "Энэ өдрийн орчимд Sentinel-2 зураг олдсонгүй. Өөр огноо сонгох, эсвэл огноог хоосон үлдээнэ үү."
      : `${when.year} оны 6–8 сард энэ талбайн Sentinel-2 зураг олдсонгүй.`);
  }

  let bestFail = null;
  const ready = [];
  for (const scene of scenes) {
    let scl;
    try {
      scl = await fetchGrid(scene.id, bounds, grid.width, grid.height, "scl");
    } catch (e) {
      bestFail = bestFail || { ...scene, why: e.message };
      continue;
    }
    const frac = clearFraction({ scl, width: grid.width, height: grid.height, bounds, ring });
    if (frac.clearPct < CLEAR_MIN || frac.usedCount < 30) {
      if (!bestFail || frac.clearPct > bestFail.clearPct) bestFail = { ...scene, ...frac };
      continue;
    }
    let ndvi;
    try {
      ndvi = await fetchGrid(scene.id, bounds, grid.width, grid.height, "ndvi");
    } catch (e) {
      bestFail = bestFail || { ...scene, why: e.message };
      continue;
    }
    const analyzed = analyzeFieldNdvi({
      ndvi, scl, width: grid.width, height: grid.height, bounds, ring,
    });
    if (analyzed.status !== "ok") {
      if (!bestFail || (analyzed.clearPct || 0) > (bestFail.clearPct || 0)) {
        bestFail = { ...scene, clearPct: analyzed.clearPct || 0 };
      }
      continue;
    }
    const hit = { scene, analyzed };
    if (when.mode === "auto") {
      ready.push(hit);
      break;
    }
    ready.push(hit);
  }

  if (!ready.length) {
    const pct = bestFail && bestFail.clearPct != null ? Math.round(bestFail.clearPct * 100) : null;
    const whenTxt = bestFail && bestFail.date ? `${bestFail.date} өдөр ` : "";
    const pctTxt = pct != null ? ` Цэвэр пиксел ${pct}%.` : "";
    return fail(404, when.mode === "date"
      ? `${whenTxt}талбай дээр үүл, сүүдэр эсвэл цас их байна.${pctTxt} Өөр огноо сонгох, эсвэл огноог хоосон үлдээнэ үү.`
      : `${when.year} оны 6–8 сард үүл багатай зураг олдсонгүй.${pctTxt}`);
  }

  let hit = ready[0];
  if (when.mode === "date" && ready.length > 1) {
    const target = Date.parse(when.target + "T00:00:00Z");
    ready.sort((a, b) => Math.abs(Date.parse(a.scene.date + "T00:00:00Z") - target)
      - Math.abs(Date.parse(b.scene.date + "T00:00:00Z") - target));
    hit = ready[0];
  }
  const a = hit.analyzed;
  return {
    ok: true,
    source: "sentinel-2-l2a",
    provider: "Microsoft Planetary Computer",
    attribution: "Copernicus Sentinel-2 L2A · Microsoft Planetary Computer",
    scene: hit.scene.id,
    date: hit.scene.date,
    cloud: hit.scene.cloud == null ? null : Math.round(hit.scene.cloud * 10) / 10,
    mean: a.mean,
    p10: a.p10,
    p90: a.p90,
    median: a.median,
    threshold: a.threshold,
    validCount: a.validCount,
    clearPct: a.clearPct,
    metersPerPixel: a.metersPerPixel,
    ringKey: ringKey(ring),
    bounds: { west: bounds.west, south: bounds.south, east: bounds.east, north: bounds.north },
    width: grid.width,
    height: grid.height,
    png: pngDataUrl(a.rgba, grid.width, grid.height),
    zones: a.zones,
  };
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Зөвхөн POST." });

  try {
    const body = req.body || {};
    const date = typeof body.date === "string" && body.date.trim() ? body.date.trim() : "";
    const result = await computeFieldNdvi({ ring: body.ring, date, now: new Date() });
    if (!result.ok) return res.status(result.status || 502).json({ error: result.error });
    const { ok, ...payload } = result;
    return res.status(200).json(payload);
  } catch (e) {
    const msg = e && e.name === "TimeoutError"
      ? "Хиймэл дагуулын зураг удаан ирлээ. Дахин оролдоно уу."
      : (e.message || "NDVI тооцоолоход алдаа гарлаа.");
    return res.status(502).json({ error: msg });
  }
}
