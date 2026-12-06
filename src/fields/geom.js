/* Газарзүйн олон өнцөгт: талбай (га), төв, хялбарчлал, хуваах, нэгтгэх.
   Талбайн хил илрүүлэлт болон газрын зургийн засвар хоёулаа эндээс авна. */

import polygonClipping from "polygon-clipping";

const R = 6378137;

/** ring: [lng, lat][], хаагдаагүй. Буцаах утга нь га (геодезийн ойролцоо). */
export function ringAreaHa(ring) {
  if (!ring || ring.length < 3) return 0;
  let total = 0;
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const [lon1, lat1] = ring[i];
    const [lon2, lat2] = ring[(i + 1) % n];
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const λ1 = (lon1 * Math.PI) / 180;
    const λ2 = (lon2 * Math.PI) / 180;
    total += (λ2 - λ1) * (2 + Math.sin(φ1) + Math.sin(φ2));
  }
  return Math.abs((total * R * R) / 2) / 10000;
}

export function ringCentroid(ring) {
  let lng = 0, lat = 0;
  for (const p of ring) { lng += p[0]; lat += p[1]; }
  const n = ring.length || 1;
  return { lng: lng / n, lat: lat / n };
}

export function ringBounds(ring) {
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  for (const [lng, lat] of ring) {
    if (lng < west) west = lng;
    if (lng > east) east = lng;
    if (lat < south) south = lat;
    if (lat > north) north = lat;
  }
  return { west, south, east, north };
}

/** Douglas–Peucker. points: [x,y][], eps пиксел эсвэл градусаар. */
export function douglasPeucker(points, eps) {
  if (!points || points.length < 4) return points ? points.slice() : [];
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [x1, y1] = points[a];
    const [x2, y2] = points[b];
    const dx = x2 - x1, dy = y2 - y1;
    const den = Math.hypot(dx, dy) || 1;
    let best = 0, bi = -1;
    for (let j = a + 1; j < b; j++) {
      const [x, y] = points[j];
      const dist = Math.abs(dy * x - dx * y + x2 * y1 - y2 * x1) / den;
      if (dist > best) { best = dist; bi = j; }
    }
    if (bi >= 0 && best > eps) {
      keep[bi] = 1;
      stack.push([a, bi], [bi, b]);
    }
  }
  const out = [];
  for (let i = 0; i < points.length; i++) if (keep[i]) out.push(points[i]);
  return out;
}

function cross(ax, ay, bx, by) { return ax * by - ay * bx; }

function segmentHit(p, p2, q, q2) {
  const rx = p2[0] - p[0], ry = p2[1] - p[1];
  const sx = q2[0] - q[0], sy = q2[1] - q[1];
  const denom = cross(rx, ry, sx, sy);
  if (Math.abs(denom) < 1e-14) return null;
  const qpx = q[0] - p[0], qpy = q[1] - p[1];
  const t = cross(qpx, qpy, sx, sy) / denom;
  const u = cross(qpx, qpy, rx, ry) / denom;
  if (t <= 1e-6 || t >= 1 - 1e-6 || u <= 1e-6 || u >= 1 - 1e-6) return null;
  return { t, u, pt: [p[0] + t * rx, p[1] + t * ry] };
}

function walk(ring, from, to) {
  const n = ring.length;
  const out = [from.pt];
  let i = (from.i + 1) % n;
  let guard = 0;
  while (guard++ <= n + 2) {
    out.push(ring[i]);
    if (i === to.i) break;
    i = (i + 1) % n;
  }
  out.push(to.pt);
  return out;
}

function cleanRing(ring) {
  const out = [];
  for (const p of ring) {
    const prev = out[out.length - 1];
    if (prev && Math.hypot(prev[0] - p[0], prev[1] - p[1]) < 1e-10) continue;
    out.push(p);
  }
  if (out.length > 2) {
    const a = out[0], b = out[out.length - 1];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-10) out.pop();
  }
  return out.length >= 3 ? out : null;
}

/** Нэг шулуун (a→b) олон өнцөгтийг хоёр хэсэгт хуваана. Хоёр огтлолцол хэрэгтэй. */
export function splitRing(ring, a, b) {
  if (!ring || ring.length < 4) return null;
  const n = ring.length;
  const hits = [];
  for (let i = 0; i < n; i++) {
    const hit = segmentHit(ring[i], ring[(i + 1) % n], a, b);
    if (!hit) continue;
    if (hits.some((h) => Math.hypot(h.pt[0] - hit.pt[0], h.pt[1] - hit.pt[1]) < 1e-8)) continue;
    hits.push({ i, ...hit });
  }
  if (hits.length < 2) return null;
  hits.sort((p, q) => p.u - q.u);
  const h1 = hits[0], h2 = hits[1];
  if (h1.i === h2.i) return null;
  const r1 = cleanRing(walk(ring, h1, h2));
  const r2 = cleanRing(walk(ring, h2, h1));
  if (!r1 || !r2) return null;
  if (ringAreaHa(r1) < 1 || ringAreaHa(r2) < 1) return null;
  return [r1, r2];
}

/** Хоёр олон өнцөгтийг нэгтгэнэ. Залгаагүй бол null. */
export function mergeRings(a, b) {
  if (!a || !b || a.length < 3 || b.length < 3) return null;
  const A = [[...a, a[0]]];
  const B = [[...b, b[0]]];
  let u;
  try { u = polygonClipping.union(A, B); }
  catch (e) { return null; }
  if (!u || u.length !== 1 || !u[0] || !u[0][0] || u[0].length !== 1) return null;
  const outer = u[0][0];
  const ring = cleanRing(outer);
  return ring && ring.length >= 3 ? ring : null;
}
