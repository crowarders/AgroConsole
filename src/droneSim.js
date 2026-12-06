/* "Туршилтын дроны зураг" — жинхэнэ дрон байхгүй үед NDVI/GPS-ийн урсгалыг шалгах хуурамч өгөгдөл.
   Canvas дээр буудайн мөр зурж, EXIF-д GPS + огноо бичсэн JPEG үүсгэнэ. Зураг бүр дээр
   "ТУРШИЛТ · ХУУРАМЧ" гэсэн бичиг шатаасан тул гадагш гарсан ч жинхэнэ гэж андуурагдахгүй.
   Бодит шинжилгээ биш — зөвхөн апп-ыг турших зорилготой. */

const W = 640, H = 480, BAND = 26;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* EXIF APP1 сегмент (big-endian): IFD0{DateTime, GPS заагч} + GPS IFD{N/E, өргөрөг, уртраг} */
function exifSegment(lat, lng, date) {
  const b = new Uint8Array(160);
  const dv = new DataView(b.buffer);
  const u16 = (o, v) => dv.setUint16(o, v);
  const u32 = (o, v) => dv.setUint32(o, v);
  const ascii = (o, s) => { for (let i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i); };
  const entry = (o, tag, type, count) => { u16(o, tag); u16(o + 2, type); u32(o + 4, count); };

  ascii(0, "MM"); u16(2, 0x002a); u32(4, 8);                 // TIFF толгой
  u16(8, 2);                                                  // IFD0: 2 бичлэг
  entry(10, 0x0132, 2, 20); u32(18, 38);                      //   DateTime → 38
  entry(22, 0x8825, 4, 1);  u32(30, 58);                      //   GPS IFD → 58
  u32(34, 0);
  ascii(38, date);                                            // "YYYY:MM:DD HH:MM:SS\0"
  u16(58, 4);                                                 // GPS IFD: 4 бичлэг
  entry(60, 0x0001, 2, 2); ascii(68, lat >= 0 ? "N" : "S");
  entry(72, 0x0002, 5, 3); u32(80, 112);
  entry(84, 0x0003, 2, 2); ascii(92, lng >= 0 ? "E" : "W");
  entry(96, 0x0004, 5, 3); u32(104, 136);
  u32(108, 0);
  const dms = (o, deg) => {
    const a = Math.abs(deg), d = Math.floor(a), m = Math.floor((a - d) * 60);
    const s = Math.round(((a - d) * 60 - m) * 60 * 100);
    u32(o, d); u32(o + 4, 1); u32(o + 8, m); u32(o + 12, 1); u32(o + 16, s); u32(o + 20, 100);
  };
  dms(112, lat); dms(136, lng);

  const seg = new Uint8Array(2 + 2 + 6 + b.length);
  seg[0] = 0xff; seg[1] = 0xe1;
  new DataView(seg.buffer).setUint16(2, 2 + 6 + b.length);
  "Exif\0\0".split("").forEach((c, i) => { seg[4 + i] = c.charCodeAt(0); });
  seg.set(b, 10);
  return seg;
}

const pad = (n) => String(n).padStart(2, "0");
const exifDate = (d) =>
  `${d.getFullYear()}:${pad(d.getMonth() + 1)}:${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}\0`;

/* Зорилтот VARI-д таарах ногоон сувгийг бодно: (g-r)/(g+r-b)=v */
function cropCanvas(targetNdvi, seed) {
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const c = cv.getContext("2d");
  // Мөрийн завсар хөрс (~20%), доод тэмдэг (~5%) нь индексийг доош татдаг тул мөрийн өнгийг нөхөж тооцно
  const vTarget = clamp((targetNdvi - 0.38) / 0.9, -0.12, 0.5);
  const SOIL_V = -0.215, COVER = 0.8, KEEP = 1 - BAND / H;
  const v = clamp((vTarget / KEEP - (1 - COVER) * SOIL_V) / COVER, -0.3, 0.67);
  const R = 60, B = 30;
  const G = clamp((R + v * (R - B)) / (1 - v), 40, 250);
  let a = seed | 0;
  const rnd = () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  c.fillStyle = "#6b4f38"; c.fillRect(0, 0, W, H);
  for (let x = 14; x < W; x += 22) {
    for (let y = 0; y < H; y += 4) {
      const j = (rnd() - 0.5) * 26;
      c.fillStyle = `rgb(${clamp(R + j, 0, 255) | 0},${clamp(G + j * 1.2, 0, 255) | 0},${clamp(B + j * 0.6, 0, 255) | 0})`;
      c.fillRect(x - 8 + (rnd() - 0.5) * 2, y, 16 + rnd() * 3, 5);
    }
  }
  // "ТУРШИЛТ" тэмдэг — зураг дээр шатаасан
  c.fillStyle = "rgb(40,40,40)"; c.fillRect(0, H - BAND, W, BAND);
  c.fillStyle = "#fff"; c.font = "bold 14px system-ui, sans-serif"; c.textBaseline = "middle";
  c.fillText("ТУРШИЛТ · ХУУРАМЧ ӨГӨГДӨЛ — бодит дроны зураг биш", 10, H - BAND / 2);
  return cv;
}

const toBlob = (cv) => new Promise((res) => cv.toBlob(res, "image/jpeg", 0.85));

/* n ширхэг хуурамч дроны зураг: талбайн ойролцоо GPS, санамсаргүй эрүүл байдал.
   Сүүлийн зураг GPS-гүй — гар оноолтыг шалгахад. */
export async function makeSimPhotos(fields, n = 8) {
  const out = [];
  const base = Date.now();
  for (let i = 0; i < n; i++) {
    const f = fields[Math.floor(Math.random() * fields.length)];
    const target = clamp((f.ndvi ?? 0.6) + (Math.random() - 0.5) * 0.36, 0.36, 0.82);
    const cv = cropCanvas(target, base + i * 97);
    const blob = await toBlob(cv);
    let bytes = new Uint8Array(await blob.arrayBuffer());
    if (i < n - 1) {
      const lat = f.lat + (Math.random() - 0.5) * 0.008;
      const lng = f.lng + (Math.random() - 0.5) * 0.008;
      const seg = exifSegment(lat, lng, exifDate(new Date(base - i * 60000)));
      const merged = new Uint8Array(bytes.length + seg.length);
      merged.set(bytes.subarray(0, 2), 0); merged.set(seg, 2); merged.set(bytes.subarray(2), 2 + seg.length);
      bytes = merged;
    }
    out.push(new File([bytes], `ТУРШИЛТ_DJI_${String(i + 1).padStart(4, "0")}.jpg`, { type: "image/jpeg" }));
  }
  return out;
}
