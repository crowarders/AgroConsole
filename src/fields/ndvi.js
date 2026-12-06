/* Per-field Sentinel-2 NDVI and anomaly zones.

   NDVI = (B08 − B04) / (B08 + B04) on L2A reflectance. The 10000 scale
   cancels, so the raw digital numbers are fine.

   A pixel counts only when its center is inside the field (after dropping
   a 1-pixel edge) and the SCL class is vegetation (4), bare soil (5), or
   unclassified (7). Cloud, shadow, cirrus, snow, water, and no-data are out.

   An anomaly pixel is at least NDVI_GAP below *this field's* median.
   Touching anomaly pixels (4-connected) become a zone. Zones smaller than
   MIN_ZONE_HA are dropped. Listed hectares are the pixel count, not the
   simplified outline drawn on the map. */

import { douglasPeucker } from "./geom.js";

export const NDVI_GAP = 0.15;
export const MIN_ZONE_HA = 0.4;
export const CLEAR_MIN = 0.7;
export const SCL_CLEAR = new Set([4, 5, 7]);

const DX = [1, 1, 0, -1, -1, -1, 0, 1];
const DY = [0, 1, 1, 1, 0, -1, -1, -1];

export function ringKey(ring) {
  let s = "";
  for (let i = 0; i < ring.length; i++) {
    s += ring[i][0].toFixed(5) + "," + ring[i][1].toFixed(5) + ";";
  }
  return s;
}

export function obsMatches(obs, ring) {
  return !!(obs && obs.ringKey && ring && obs.ringKey === ringKey(ring));
}

export function pointInRing(lng, lat, ring) {
  let inside = false;
  const n = ring.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    if ((yi > lat) !== (yj > lat)
      && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function paddedBounds(ring, padM = 30) {
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  for (const [lng, lat] of ring) {
    if (lng < west) west = lng;
    if (lng > east) east = lng;
    if (lat < south) south = lat;
    if (lat > north) north = lat;
  }
  const mid = ((south + north) / 2) * Math.PI / 180;
  const dLat = padM / 110540;
  const dLng = padM / (111320 * Math.cos(mid));
  return { west: west - dLng, south: south - dLat, east: east + dLng, north: north + dLat };
}

export function gridSize(bounds, meters = 10, maxSide = 512) {
  const mid = ((bounds.south + bounds.north) / 2) * Math.PI / 180;
  const wM = (bounds.east - bounds.west) * 111320 * Math.cos(mid);
  const hM = (bounds.north - bounds.south) * 110540;
  let width = Math.max(8, Math.round(wM / meters));
  let height = Math.max(8, Math.round(hM / meters));
  const scale = Math.min(1, maxSide / Math.max(width, height));
  width = Math.max(8, Math.round(width * scale));
  height = Math.max(8, Math.round(height * scale));
  return {
    width, height,
    metersX: wM / width,
    metersY: hM / height,
    haPer: (wM / width) * (hM / height) / 10000,
  };
}

function buildMask(ring, width, height, bounds) {
  const n = width * height;
  const inside = new Uint8Array(n);
  for (let y = 0; y < height; y++) {
    const lat = bounds.north - ((y + 0.5) / height) * (bounds.north - bounds.south);
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const lng = bounds.west + ((x + 0.5) / width) * (bounds.east - bounds.west);
      if (pointInRing(lng, lat, ring)) inside[row + x] = 1;
    }
  }
  const eroded = new Uint8Array(n);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      if (inside[i] && inside[i - 1] && inside[i + 1] && inside[i - width] && inside[i + width]) {
        eroded[i] = 1;
      }
    }
  }
  let erodedCount = 0;
  let insideCount = 0;
  for (let i = 0; i < n; i++) {
    if (inside[i]) insideCount++;
    if (eroded[i]) erodedCount++;
  }
  // A narrow field would disappear if the 10 m edge were removed.
  const used = erodedCount >= 40 ? eroded : inside;
  const usedCount = erodedCount >= 40 ? erodedCount : insideCount;
  return { used, usedCount, insideCount, eroded: erodedCount >= 40 };
}

function quantile(sorted, p) {
  if (!sorted.length) return null;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))));
  return sorted[i];
}

export function clearFraction({ scl, width, height, bounds, ring }) {
  const { used, usedCount } = buildMask(ring, width, height, bounds);
  let clear = 0;
  for (let i = 0; i < used.length; i++) {
    if (used[i] && SCL_CLEAR.has(scl[i] | 0)) clear++;
  }
  return { usedCount, clearPct: usedCount ? clear / usedCount : 0 };
}

function pxCenter(x, y, width, height, bounds) {
  const lng = bounds.west + ((x + 0.5) / width) * (bounds.east - bounds.west);
  const lat = bounds.north - ((y + 0.5) / height) * (bounds.north - bounds.south);
  return [lng, lat];
}

function traceMask(mask, w, h) {
  let sx = -1, sy = -1;
  for (let y = 0; y < h && sx < 0; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) if (mask[row + x]) { sx = x; sy = y; break; }
  }
  if (sx < 0) return [];
  let x = sx, y = sy;
  let bx = sx - 1, by = sy;
  const pts = [];
  const limit = Math.min(w * h, 200000);
  for (let step = 0; step < limit; step++) {
    pts.push([x, y]);
    let bdir = 0;
    for (let d = 0; d < 8; d++) {
      if (x + DX[d] === bx && y + DY[d] === by) { bdir = d; break; }
    }
    let found = false;
    for (let k = 1; k <= 8; k++) {
      const d = (bdir + k) % 8;
      const tx = x + DX[d], ty = y + DY[d];
      if (tx >= 0 && ty >= 0 && tx < w && ty < h && mask[ty * w + tx]) {
        const pd = (d + 7) % 8;
        bx = x + DX[pd];
        by = y + DY[pd];
        x = tx;
        y = ty;
        found = true;
        break;
      }
    }
    if (!found) break;
    if (x === sx && y === sy) break;
  }
  return pts;
}

function rectangle(pixels, width, height, bounds) {
  let minX = width, minY = height, maxX = 0, maxY = 0;
  for (const [x, y] of pixels) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return [
    pxCenter(minX, minY, width, height, bounds),
    pxCenter(maxX, minY, width, height, bounds),
    pxCenter(maxX, maxY, width, height, bounds),
    pxCenter(minX, maxY, width, height, bounds),
  ];
}

function outline(pixels, width, height, bounds) {
  const mask = new Uint8Array(width * height);
  for (const [x, y] of pixels) mask[y * width + x] = 1;
  let pts = traceMask(mask, width, height);
  if (pts.length < 8) return rectangle(pixels, width, height, bounds);
  const step = Math.max(1, Math.floor(pts.length / 360));
  const sampled = [];
  for (let i = 0; i < pts.length; i += step) sampled.push(pts[i]);
  // Keep the contour open. A repeated start point makes the chord length
  // zero, and Douglas–Peucker then drops every bend.
  let simp = douglasPeucker(sampled, 1.8);
  if (simp.length > 1) {
    const a = simp[0], b = simp[simp.length - 1];
    if (a[0] === b[0] && a[1] === b[1]) simp = simp.slice(0, -1);
  }
  if (simp.length < 4) return rectangle(pixels, width, height, bounds);
  return simp.map(([x, y]) => pxCenter(x, y, width, height, bounds));
}

function ndviRgb(v) {
  const stops = [
    [0.05, 140, 74, 47],
    [0.25, 227, 174, 73],
    [0.45, 123, 138, 42],
    [0.70, 29, 107, 58],
  ];
  if (v <= stops[0][0]) return [stops[0][1], stops[0][2], stops[0][3]];
  const last = stops[stops.length - 1];
  if (v >= last[0]) return [last[1], last[2], last[3]];
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i], b = stops[i + 1];
    if (v <= b[0]) {
      const t = (v - a[0]) / (b[0] - a[0]);
      return [
        Math.round(a[1] + (b[1] - a[1]) * t),
        Math.round(a[2] + (b[2] - a[2]) * t),
        Math.round(a[3] + (b[3] - a[3]) * t),
      ];
    }
  }
  return [last[1], last[2], last[3]];
}

/** ndvi: Float64Array, scl: array of class ids. Both row-major, row 0 = north. */
export function analyzeFieldNdvi({ ndvi, scl, width, height, bounds, ring }) {
  const { used, usedCount, insideCount, eroded } = buildMask(ring, width, height, bounds);
  if (!usedCount) return { status: "empty" };

  let clear = 0;
  const valid = new Uint8Array(width * height);
  const values = [];
  for (let i = 0; i < used.length; i++) {
    if (!used[i]) continue;
    const klass = scl[i] | 0;
    if (!SCL_CLEAR.has(klass)) continue;
    clear++;
    const v = ndvi[i];
    if (v == null || !Number.isFinite(v) || v < -0.2 || v > 1) continue;
    valid[i] = 1;
    values.push(v);
  }
  const clearPct = clear / usedCount;
  if (clearPct < CLEAR_MIN) return { status: "cloudy", clearPct, usedCount, insideCount };
  if (values.length < 30) return { status: "few", clearPct, usedCount, validCount: values.length };

  values.sort((a, b) => a - b);
  let sum = 0;
  for (const v of values) sum += v;
  const mean = sum / values.length;
  const median = quantile(values, 0.5);
  const p10 = quantile(values, 0.1);
  const p90 = quantile(values, 0.9);
  const threshold = median - NDVI_GAP;

  const haPer = ((bounds.east - bounds.west) * 111320 * Math.cos(((bounds.south + bounds.north) / 2) * Math.PI / 180) / width)
    * ((bounds.north - bounds.south) * 110540 / height) / 10000;

  const anom = new Uint8Array(width * height);
  for (let i = 0; i < valid.length; i++) {
    if (valid[i] && ndvi[i] <= threshold) anom[i] = 1;
  }

  const seen = new Uint8Array(width * height);
  const zones = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const start = y * width + x;
      if (!anom[start] || seen[start]) continue;
      const qx = [x], qy = [y];
      seen[start] = 1;
      const pix = [];
      for (let q = 0; q < qx.length; q++) {
        const cx = qx[q], cy = qy[q];
        pix.push([cx, cy]);
        for (let k = 0; k < 4; k++) {
          const xx = cx + (k === 0 ? 1 : k === 1 ? -1 : 0);
          const yy = cy + (k === 2 ? 1 : k === 3 ? -1 : 0);
          if (xx < 0 || yy < 0 || xx >= width || yy >= height) continue;
          const j = yy * width + xx;
          if (seen[j] || !anom[j]) continue;
          seen[j] = 1;
          qx.push(xx);
          qy.push(yy);
        }
      }
      const ha = pix.length * haPer;
      if (ha < MIN_ZONE_HA) continue;
      let zsum = 0;
      for (const [px, py] of pix) zsum += ndvi[py * width + px];
      zones.push({
        ha,
        mean: zsum / pix.length,
        ring: outline(pix, width, height, bounds),
      });
    }
  }
  zones.sort((a, b) => b.ha - a.ha);
  const kept = zones.slice(0, 12).map((z, i) => ({
    id: i + 1,
    ha: Math.round(z.ha * 100) / 100,
    mean: Math.round(z.mean * 10000) / 10000,
    ring: z.ring,
  }));

  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < valid.length; i++) {
    if (!valid[i]) continue;
    const [r, g, b] = ndviRgb(ndvi[i]);
    const o = i * 4;
    rgba[o] = r;
    rgba[o + 1] = g;
    rgba[o + 2] = b;
    rgba[o + 3] = 210;
  }

  const metersPerPixel = Math.sqrt(haPer * 10000);
  return {
    status: "ok",
    mean: Math.round(mean * 10000) / 10000,
    p10: Math.round(p10 * 10000) / 10000,
    p90: Math.round(p90 * 10000) / 10000,
    median: Math.round(median * 10000) / 10000,
    threshold: Math.round(threshold * 10000) / 10000,
    validCount: values.length,
    insideCount,
    clearPct: Math.round(clearPct * 1000) / 1000,
    eroded,
    metersPerPixel: Math.round(metersPerPixel * 10) / 10,
    zones: kept,
    rgba,
  };
}
