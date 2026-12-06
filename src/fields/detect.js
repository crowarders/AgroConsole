/* Талбайн хүрээ илрүүлэх.
   Эх зураг: Esri World Imagery (үнэгүй, түлхүүргүй) — Угтаалын том тэгш өнцөгт
   талбайнууд 10 м-ийн Sentinel-2-оос илүү хурц хилтэй харагддаг.
   Арга: RGB ирмэг (градиент) → завсар хаах → холбоос бүрэлдэхүүн →
   тэгш өнцөгтийн шүүлт → хялбарчилсан олон өнцөгт.
   Угтаал дээр (≈5 м/пиксел) 30–400 га хэмжээтэй хэд хэдэн блок гаргахаар
   тохируулсан. Ижил өнгөтэй зэргэлдээ талбай нийлж, үүл хүрээг тасалж болно. */

import { ringAreaHa, ringCentroid, douglasPeucker } from "./geom.js";

const SIGMA = 1.0;
const EDGE_PCT = 88;
const DILATE = 3;
const MIN_HA = 30;
const MAX_HA = 480;
const RECT_MIN = 0.42;
const ASPECT_MAX = 4.6;
const BORDER_MAX = 0.05;
const HOLE_MAX_HA = 12;

function blurChannel(src, w, h, sigma) {
  const rad = Math.max(1, Math.ceil(sigma * 2));
  const k = new Float64Array(rad * 2 + 1);
  let sum = 0;
  for (let i = -rad; i <= rad; i++) {
    const v = Math.exp(-(i * i) / (2 * sigma * sigma));
    k[i + rad] = v;
    sum += v;
  }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let i = -rad; i <= rad; i++) {
        const xx = x + i < 0 ? 0 : x + i >= w ? w - 1 : x + i;
        s += src[row + xx] * k[i + rad];
      }
      tmp[row + x] = s;
    }
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      let s = 0;
      for (let i = -rad; i <= rad; i++) {
        const yy = y + i < 0 ? 0 : y + i >= h ? h - 1 : y + i;
        s += tmp[yy * w + x] * k[i + rad];
      }
      out[y * w + x] = s;
    }
  }
  return out;
}

function gradMag(a, w, h) {
  const m = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const ym = (y > 0 ? y - 1 : 0) * w;
    const yp = (y + 1 < h ? y + 1 : y) * w;
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x + 1 < w ? x + 1 : x;
      const gx = (a[row + xp] - a[row + xm]) * 0.5;
      const gy = (a[yp + x] - a[ym + x]) * 0.5;
      m[row + x] = Math.hypot(gx, gy);
    }
  }
  return m;
}

function percentile(arr, p) {
  let max = 0;
  for (let i = 0; i < arr.length; i++) if (arr[i] > max) max = arr[i];
  if (max <= 0) return 0;
  const bins = 2048;
  const hist = new Uint32Array(bins);
  const scale = (bins - 1) / max;
  for (let i = 0; i < arr.length; i++) {
    let b = (arr[i] * scale) | 0;
    if (b >= bins) b = bins - 1;
    hist[b]++;
  }
  const target = (arr.length * p) / 100;
  let acc = 0;
  for (let b = 0; b < bins; b++) {
    acc += hist[b];
    if (acc >= target) return b / scale;
  }
  return max;
}

function dilate4(bin, w, h, iters) {
  let cur = bin;
  const n = w * h;
  for (let t = 0; t < iters; t++) {
    const nxt = new Uint8Array(n);
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const i = row + x;
        if (
          cur[i] ||
          (x > 0 && cur[i - 1]) ||
          (x + 1 < w && cur[i + 1]) ||
          (y > 0 && cur[i - w]) ||
          (y + 1 < h && cur[i + w])
        ) nxt[i] = 1;
      }
    }
    cur = nxt;
  }
  return cur;
}

/** 4-холбоос. bin нь 0/1. */
function label4(bin, w, h) {
  const n = w * h;
  const lab = new Int32Array(n);
  const parent = [0];
  const find = (x) => {
    let r = x;
    while (parent[r] !== r) r = parent[r];
    while (parent[x] !== x) { const nx = parent[x]; parent[x] = r; x = nx; }
    return r;
  };
  let next = 1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!bin[i]) continue;
      const left = x > 0 && bin[i - 1] ? lab[i - 1] : 0;
      const up = y > 0 && bin[i - w] ? lab[i - w] : 0;
      if (!left && !up) {
        parent[next] = next;
        lab[i] = next++;
      } else if (left && up && left !== up) {
        lab[i] = left;
        const a = find(left), b = find(up);
        if (a !== b) parent[b] = a;
      } else {
        lab[i] = left || up;
      }
    }
  }
  const map = new Int32Array(next);
  const counts = [0];
  let nid = 0;
  for (let i = 0; i < n; i++) {
    if (!lab[i]) continue;
    const r = find(lab[i]);
    if (!map[r]) {
      map[r] = ++nid;
      counts[nid] = 0;
    }
    lab[i] = map[r];
    counts[lab[i]]++;
  }
  return { lab, counts, n: nid };
}

const DX = [1, 1, 0, -1, -1, -1, 0, 1];
const DY = [0, 1, 1, 1, 0, -1, -1, -1];

function traceOuter(lab, w, h, id) {
  let sx = -1, sy = -1;
  for (let y = 0; y < h && sx < 0; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) if (lab[row + x] === id) { sx = x; sy = y; break; }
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
      if (tx >= 0 && ty >= 0 && tx < w && ty < h && lab[ty * w + tx] === id) {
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

function prepare(rgba, w, h) {
  const N = w * h;
  const r = new Float32Array(N), g = new Float32Array(N), b = new Float32Array(N);
  for (let i = 0, p = 0; i < N; i++, p += 4) {
    r[i] = rgba[p];
    g[i] = rgba[p + 1];
    b[i] = rgba[p + 2];
  }
  const rb = blurChannel(r, w, h, SIGMA);
  const gb = blurChannel(g, w, h, SIGMA);
  const bb = blurChannel(b, w, h, SIGMA);
  const er = gradMag(rb, w, h), eg = gradMag(gb, w, h), eb = gradMag(bb, w, h);
  const edge = new Float32Array(N);
  for (let i = 0; i < N; i++) edge[i] = er[i] + eg[i] + eb[i];
  return { rb, gb, bb, edge };
}

function regionsFromEdge(edge, w, h, dilateIters) {
  const thr = percentile(edge, EDGE_PCT);
  const N = w * h;
  const strong = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (edge[i] > thr) strong[i] = 1;
  const wall = dilate4(strong, w, h, dilateIters);
  const reg = new Uint8Array(N);
  for (let i = 0; i < N; i++) reg[i] = wall[i] ? 0 : 1;
  return { reg, wall, thr };
}

function fillSmallHoles(reg, w, h, haPer) {
  const N = w * h;
  const inv = new Uint8Array(N);
  for (let i = 0; i < N; i++) inv[i] = reg[i] ? 0 : 1;
  const { lab, counts, n } = label4(inv, w, h);
  const maxPx = HOLE_MAX_HA / haPer;
  for (let id = 1; id <= n; id++) {
    if (counts[id] > maxPx) continue;
    let touches = false;
    for (let x = 0; x < w && !touches; x++) {
      if (lab[x] === id || lab[(h - 1) * w + x] === id) touches = true;
    }
    for (let y = 0; y < h && !touches; y++) {
      if (lab[y * w] === id || lab[y * w + (w - 1)] === id) touches = true;
    }
    if (touches) continue;
    for (let i = 0; i < N; i++) if (lab[i] === id) reg[i] = 1;
  }
  return reg;
}

function pxToLngLat(x, y, w, h, bbox) {
  const [west, south, east, north] = bbox;
  const lng = west + ((x + 0.5) / w) * (east - west);
  const lat = north - ((y + 0.5) / h) * (north - south);
  return [lng, lat];
}

function componentStats(lab, w, h, id, count) {
  let minX = w, minY = h, maxX = 0, maxY = 0;
  let sx = 0, sy = 0, border = 0;
  // moments for PCA via covariance — one pass of sums, second of pixels is ok
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (lab[row + x] !== id) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      sx += x; sy += y;
      if (x <= 1 || y <= 1 || x >= w - 2 || y >= h - 2) border++;
    }
  }
  const cx = sx / count, cy = sy / count;
  let sxx = 0, syy = 0, sxy = 0;
  for (let y = minY; y <= maxY; y++) {
    const row = y * w;
    for (let x = minX; x <= maxX; x++) {
      if (lab[row + x] !== id) continue;
      const dx = x - cx, dy = y - cy;
      sxx += dx * dx; syy += dy * dy; sxy += dx * dy;
    }
  }
  sxx /= count; syy /= count; sxy /= count;
  // eigenvectors of 2x2 covariance
  const tr = sxx + syy;
  const det = sxx * syy - sxy * sxy;
  const disc = Math.max(0, (tr * tr) / 4 - det);
  const l1 = tr / 2 + Math.sqrt(disc);
  const l2 = tr / 2 - Math.sqrt(disc);
  let vx, vy;
  if (Math.abs(sxy) > 1e-8) { vx = l1 - syy; vy = sxy; }
  else if (sxx >= syy) { vx = 1; vy = 0; }
  else { vx = 0; vy = 1; }
  const vlen = Math.hypot(vx, vy) || 1;
  vx /= vlen; vy /= vlen;
  const ux = -vy, uy = vx;
  let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
  for (let y = minY; y <= maxY; y++) {
    const row = y * w;
    for (let x = minX; x <= maxX; x++) {
      if (lab[row + x] !== id) continue;
      const dx = x - cx, dy = y - cy;
      const a = dx * vx + dy * vy;
      const b = dx * ux + dy * uy;
      if (a < minA) minA = a;
      if (a > maxA) maxA = a;
      if (b < minB) minB = b;
      if (b > maxB) maxB = b;
    }
  }
  const spanA = Math.max(1, maxA - minA);
  const spanB = Math.max(1, maxB - minB);
  const rect = count / (spanA * spanB);
  const aspect = Math.max(spanA, spanB) / Math.min(spanA, spanB);
  return { rect, aspect, border: border / count, cx, cy, l1, l2 };
}

function polygonize(lab, w, h, id, bbox, maskHa) {
  const raw = traceOuter(lab, w, h, id);
  if (raw.length < 12) return null;
  const step = Math.max(1, Math.floor(raw.length / 380));
  const pts = [];
  for (let i = 0; i < raw.length; i += step) pts.push(raw[i]);
  // ~15–25 пиксел (5 м/px дээр 80–130 м): шороон замын жижиг хазалтыг тэгшлээд
  // талбайн бодит булангуудыг үлдээнэ, засварлахад цөөн орой гарна.
  const eps = Math.min(36, Math.max(22, Math.sqrt(raw.length) * 0.7));
  let simp = douglasPeucker(pts, eps);
  if (simp.length > 2) {
    const a = simp[0], b = simp[simp.length - 1];
    if (a[0] === b[0] && a[1] === b[1]) simp = simp.slice(0, -1);
  }
  if (simp.length < 4) return null;
  const ring = simp.map(([x, y]) => pxToLngLat(x, y, w, h, bbox));
  let ha = ringAreaHa(ring);
  if (!(ha > maskHa * 0.55 && ha < maskHa * 1.4)) ha = maskHa;
  if (ha < MIN_HA * 0.8 || ha > MAX_HA * 1.15) return null;
  const c = ringCentroid(ring);
  return {
    ring,
    ha: Math.round(ha * 10) / 10,
    lat: c.lat,
    lng: c.lng,
    verts: ring.length,
  };
}

/**
 * rgba: Uint8Array/Buffer length w*h*4
 * bbox: [west, south, east, north] градусаар, зураг дээр шугаман
 */
export function detectFields(rgba, w, h, bbox) {
  const [west, south, east, north] = bbox;
  const midLat = (south + north) / 2;
  const mx = ((east - west) * 111320 * Math.cos((midLat * Math.PI) / 180)) / w;
  const my = ((north - south) * 110540) / h;
  const haPer = (mx * my) / 10000;
  const { edge } = prepare(rgba, w, h);
  let { reg } = regionsFromEdge(edge, w, h, DILATE);
  reg = fillSmallHoles(reg, w, h, haPer);
  const { lab, counts, n } = label4(reg, w, h);
  const fields = [];
  for (let id = 1; id <= n; id++) {
    const count = counts[id];
    const maskHa = count * haPer;
    if (maskHa < MIN_HA || maskHa > MAX_HA) continue;
    const st = componentStats(lab, w, h, id, count);
    if (st.border > BORDER_MAX) continue;
    if (st.rect < RECT_MIN || st.aspect > ASPECT_MAX) continue;
    const poly = polygonize(lab, w, h, id, bbox, maskHa);
    if (!poly) continue;
    fields.push(poly);
  }
  fields.sort((a, b) => b.ha - a.ha);
  return fields.slice(0, 40);
}

/** Нэг товшилтоос өнгөөр бүс өсгөж нэг талбай гаргана. */
export function growField(rgba, w, h, bbox, lng, lat) {
  const [west, south, east, north] = bbox;
  const midLat = (south + north) / 2;
  const mx = ((east - west) * 111320 * Math.cos((midLat * Math.PI) / 180)) / w;
  const my = ((north - south) * 110540) / h;
  const haPer = (mx * my) / 10000;
  let sx = Math.round(((lng - west) / (east - west)) * w);
  let sy = Math.round(((north - lat) / (north - south)) * h);
  sx = Math.max(0, Math.min(w - 1, sx));
  sy = Math.max(0, Math.min(h - 1, sy));

  const { rb, gb, bb, edge } = prepare(rgba, w, h);
  // Автомат илрүүлэлттэй адил зузаан хана — сул хилээр хөрш талбай руу гоожихгүй.
  const { wall } = regionsFromEdge(edge, w, h, DILATE);

  const N = w * h;
  // хэрэв товшсон цэг ирмэг дээр бол ойрын чөлөөт пиксел
  if (wall[sy * w + sx]) {
    let found = false;
    for (let rad = 1; rad <= 8 && !found; rad++) {
      for (let dy = -rad; dy <= rad && !found; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          const x = sx + dx, y = sy + dy;
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          if (!wall[y * w + x]) { sx = x; sy = y; found = true; break; }
        }
      }
    }
  }

  const seed = sy * w + sx;
  const sr = rb[seed], sg = gb[seed], sb = bb[seed];
  const maxPx = Math.floor(600 / haPer);

  function flood(tol) {
    const seen = new Uint8Array(N);
    const qx = new Int32Array(N);
    const qy = new Int32Array(N);
    let qs = 0, qe = 0;
    qx[qe] = sx; qy[qe] = sy; qe++;
    seen[seed] = 1;
    let count = 0;
    while (qs < qe && count < maxPx) {
      const x = qx[qs], y = qy[qs]; qs++;
      const i = y * w + x;
      if (wall[i]) continue;
      const dr = rb[i] - sr, dg = gb[i] - sg, db = bb[i] - sb;
      if (dr * dr + dg * dg + db * db > tol * tol) continue;
      seen[i] = 2;
      count++;
      if (x > 0 && !seen[i - 1]) { seen[i - 1] = 1; qx[qe] = x - 1; qy[qe] = y; qe++; }
      if (x + 1 < w && !seen[i + 1]) { seen[i + 1] = 1; qx[qe] = x + 1; qy[qe] = y; qe++; }
      if (y > 0 && !seen[i - w]) { seen[i - w] = 1; qx[qe] = x; qy[qe] = y - 1; qe++; }
      if (y + 1 < h && !seen[i + w]) { seen[i + w] = 1; qx[qe] = x; qy[qe] = y + 1; qe++; }
    }
    return { seen, count };
  }

  let { seen, count } = flood(28);
  if (count * haPer < 8) ({ seen, count } = flood(42));
  const maskHa = count * haPer;
  if (maskHa < 8) return null;

  const mask = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (seen[i] === 2) mask[i] = 1;
  const { lab, counts } = label4(mask, w, h);
  let best = 0, bestC = 0;
  for (let id = 1; id < counts.length; id++) if (counts[id] > bestC) { bestC = counts[id]; best = id; }
  if (!best) return null;
  const poly = polygonize(lab, w, h, best, bbox, bestC * haPer);
  if (poly) return poly;
  // шүүлтэнд унасан ч хэрэглэгч заасан тул хүрээг буцаана
  const raw = traceOuter(lab, w, h, best);
  if (raw.length < 8) return null;
  const step = Math.max(1, Math.floor(raw.length / 300));
  const pts = [];
  for (let i = 0; i < raw.length; i += step) pts.push(raw[i]);
  let simp = douglasPeucker(pts, 18);
  if (simp.length < 4) return null;
  const ring = simp.map(([x, y]) => pxToLngLat(x, y, w, h, bbox));
  const c = ringCentroid(ring);
  const ha = ringAreaHa(ring);
  return { ring, ha: Math.round((ha > 1 ? ha : maskHa) * 10) / 10, lat: c.lat, lng: c.lng, verts: ring.length };
}

export const DETECT_PARAMS = { sigma: SIGMA, edgePercentile: EDGE_PCT, dilate: DILATE, minHa: MIN_HA, maxHa: MAX_HA };
