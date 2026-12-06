/* Дроны зургийн газарзүйн туслах функцууд: JPEG-ээс GPS/EXIF задлах,
   хамгийн ойрын талбайг олох. АгроДрон (NDVI) болон Таних систем хоёулаа ашиглана. */

/* --- JPEG-ээс GPS/EXIF метадата задлах (гуравдагч сангүй, цэвэр JS) --- */
export function readExifGPS(buf) {
  try {
    const dv = new DataView(buf);
    if (dv.getUint16(0) !== 0xffd8) return null; // JPEG биш
    let off = 2;
    while (off < dv.byteLength) {
      if (dv.getUint16(off) === 0xffe1) { // APP1 (Exif)
        const app1 = off + 4;
        if (dv.getUint32(app1) !== 0x45786966) return null; // "Exif"
        return parseTiff(dv, app1 + 6);
      }
      if ((dv.getUint16(off) & 0xff00) !== 0xff00) break;
      off += 2 + dv.getUint16(off + 2);
    }
  } catch (e) { /* алдаа — GPS алга */ }
  return null;
}

function parseTiff(dv, base) {
  const le = dv.getUint16(base) === 0x4949; // "II" бол little-endian
  const u16 = (o) => dv.getUint16(base + o, le);
  const u32 = (o) => dv.getUint32(base + o, le);
  const ifd0 = u32(4);
  let gpsPtr = 0, dateTime = "";
  const n0 = u16(ifd0);
  for (let i = 0; i < n0; i++) {
    const e = ifd0 + 2 + i * 12;
    const tag = u16(e);
    if (tag === 0x8825) gpsPtr = u32(e + 8);          // GPS IFD заагч
    if (tag === 0x0132) dateTime = readAscii(dv, base, u32(e + 8), le); // огноо
  }
  if (!gpsPtr) return dateTime ? { dateTime } : null;

  const nG = u16(gpsPtr);
  let latRef = "N", lngRef = "E", lat = null, lng = null;
  const rational3 = (o) => [readRat(dv, base, o, le), readRat(dv, base, o + 8, le), readRat(dv, base, o + 16, le)];
  for (let i = 0; i < nG; i++) {
    const e = gpsPtr + 2 + i * 12;
    const tag = u16(e), valOff = u32(e + 8);
    if (tag === 0x0001) latRef = String.fromCharCode(dv.getUint8(base + e + 8));
    if (tag === 0x0003) lngRef = String.fromCharCode(dv.getUint8(base + e + 8));
    if (tag === 0x0002) lat = dms(rational3(valOff));
    if (tag === 0x0004) lng = dms(rational3(valOff));
  }
  if (lat == null || lng == null) return dateTime ? { dateTime } : null;
  if (latRef === "S") lat = -lat;
  if (lngRef === "W") lng = -lng;
  return { lat, lng, dateTime };
}

const readRat = (dv, base, o, le) => {
  const num = dv.getUint32(base + o, le), den = dv.getUint32(base + o + 4, le);
  return den ? num / den : 0;
};
const dms = ([d, m, s]) => d + m / 60 + s / 3600;
function readAscii(dv, base, off, le) {
  let s = "";
  for (let i = 0; i < 20; i++) {
    const c = dv.getUint8(base + off + i);
    if (!c) break; s += String.fromCharCode(c);
  }
  return s;
}

/* --- Хамгийн ойрын талбайг GPS-ээр олох (км) --- */
export function nearestField(lat, lng, fields) {
  let best = null, bd = Infinity;
  for (const f of fields) {
    const dx = (f.lat - lat) * 111;
    const dy = (f.lng - lng) * 111 * Math.cos((lat * Math.PI) / 180);
    const d = Math.hypot(dx, dy);
    if (d < bd) { bd = d; best = f; }
  }
  return { field: best, km: bd };
}
