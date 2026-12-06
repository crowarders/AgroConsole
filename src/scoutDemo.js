/* "Жишээ зураг" — AI-гүйгээр таних системийн дэлгэцийг үзүүлэх зохиомол дүр зураг.
   Canvas дээр буудайн мөр, хог ургамлын толбо, өвчний голомт, царцаа зурж, тэдгээрийн
   байршилд таарсан бэлэн үр дүнг буцаана. Бодит шинжилгээ биш — дэлгэц дээр "ЖИШЭЭ" гэж тэмдэглэнэ. */
import { KB } from "./scoutKB.js";

// Тогтмол үр дүн гаргах санамсаргүй тоо (зураг бүр адил гарна)
function rng(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeDemoScene() {
  const W = 1200, H = 800, r = rng(7);
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const c = cv.getContext("2d");
  const rgb = (R, G, B) => `rgb(${R | 0},${G | 0},${B | 0})`;

  // хөрс
  c.fillStyle = "#6A4E38"; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 9000; i++) {
    c.fillStyle = r() > 0.5 ? "rgba(40,26,16,.25)" : "rgba(150,115,85,.22)";
    c.fillRect(r() * W, r() * H, 2 + r() * 3, 2 + r() * 3);
  }
  // буудайн мөр; төв хэсэгт зэвэн улбар өвчний голомт
  for (let x = 20; x < W; x += 38) {
    for (let y = 0; y < H; y += 5) {
      const sick = x > 470 && x < 700 && y > 430 && y < 650 && r() < 0.7;
      c.fillStyle = sick ? rgb(190 + r() * 40, 110 + r() * 40, 30 + r() * 20) : rgb(40 + r() * 30, 110 + r() * 70, 45 + r() * 25);
      const w = 12 + r() * 8;
      c.fillRect(x - w / 2 + (r() - 0.5) * 4, y, w, 6);
    }
  }
  // өргөн навчит хог ургамал — мөр хоорондын бөөрөнхий толбо
  for (let i = 0; i < 60; i++) {
    c.fillStyle = rgb(150 + r() * 30, 205 + r() * 30, 95 + r() * 30);
    c.beginPath(); c.arc(720 + r() * 270, 110 + r() * 260, 9 + r() * 13, 0, 7); c.fill();
  }
  // үет хог ургамал — нарийн цайвар навч
  c.lineWidth = 2;
  for (let i = 0; i < 260; i++) {
    const x = 140 + r() * 290, y = 470 + r() * 250;
    c.strokeStyle = rgb(175 + r() * 30, 215 + r() * 25, 120 + r() * 30);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 14, y - 14 - r() * 16); c.stroke();
  }
  // царцаа — жижиг бараан зууван
  c.fillStyle = "#2B2116";
  for (let i = 0; i < 26; i++) {
    c.beginPath(); c.ellipse(850 + r() * 260, 520 + r() * 210, 7, 3.5, r() * 3, 0, 7); c.fill();
  }
  return cv;
}

const refOf = (latinStart) => KB.find((e) => e.latin.startsWith(latinStart))?.id || "";

/* AI-ийн хариутай ижил хэлбэртэй бэлэн үр дүн (normalizeResult-ээр дамжина) */
export function demoRawResult() {
  return {
    scene: "aerial",
    crop: { key: "buudai", name: "Улаан буудай", stage: "Бутлах", confidence: 90 },
    weed_cover: 14,
    health: 68,
    summary: "Зохиомол жишээ: мөрөөр тарьсан буудайн талбай. Баруун дээд хэсэгт өргөн навчит, зүүн доод хэсэгт үет " +
      "хог ургамлын толбо, төв хэсэгт зэвний шинжтэй голомт, баруун доод хэсэгт царцааны бөөгнөрөл тэмдэглэгдсэн.",
    findings: [
      { kind: "crop", ref: "", name: "Улаан буудай", latin: "Triticum aestivum", confidence: 90, severity: "low",
        evidence: "Жигд зайтай, нарийн навчтай ногоон мөрүүд.", action: "",
        boxes: [{ x1: 20, y1: 60, x2: 330, y2: 420 }] },
      { kind: "weed", ref: refOf("Chenopodium album"), name: "Цагаан лууль", latin: "Chenopodium album", confidence: 78,
        severity: "medium", evidence: "Мөр хооронд цайвар ногоон, бөөрөнхий өргөн навчит бөөгнөрөл.",
        action: "Буудайн бутлалтын үед өргөн навчит хог ургамлын гербицидээр толбоор нь шүрших.",
        boxes: [{ x1: 590, y1: 120, x2: 840, y2: 480 }] },
      { kind: "weed", ref: refOf("Avena fatua"), name: "Хонгио хошуу будаа", latin: "Avena fatua", confidence: 64,
        severity: "medium", evidence: "Тарьмлаас цайвар, нарийн урт навчтай үет ургамлын шигүү толбо.",
        action: "Үет хог ургамлын гербицидийг 2–4 навчтай үед нь хэрэглэх.",
        boxes: [{ x1: 105, y1: 540, x2: 370, y2: 910 }] },
      { kind: "pest", ref: refOf("Calliptomus"), name: "Царцаа", latin: "Acrididae", confidence: 58, severity: "medium",
        evidence: "Навчин дээр жижиг бараан зууван биетэй шавжийн бөөгнөрөл.",
        action: "1 м²-д ногдох тоог тоолж, босго давсан бол талбайн захаас эхлэн инсектицидээр шүрших.",
        boxes: [{ x1: 700, y1: 640, x2: 935, y2: 920 }] },
      { kind: "disease", ref: refOf("Puccinia triticina"), name: "Навчин зэв", latin: "Puccinia triticina", confidence: 71,
        severity: "high", evidence: "Мөрийн дагуу зэвэн улбар өнгийн жигд бус голомт.",
        action: "Голомтыг газар дээр нь шалгаж баталгаажуулаад триазолын бүлгийн фунгицид шүрших.",
        boxes: [{ x1: 385, y1: 530, x2: 590, y2: 820 }] },
    ],
    plan: [
      "Зэвний голомтыг газар дээр нь шалгаж, батлагдвал тугийн навчийг хамгаалах фунгицидийг эхэлж шүршинэ.",
      "Хог ургамлын хоёр толбыг салхи сул өдөр толбоор нь шүршинэ (өргөн навчит, үет тус тусын гербицид).",
      "Царцааны нягтшилыг 1 м² талбайд тоолж босготой харьцуулна.",
      "7–10 хоногийн дараа дахин дроноор зураг авч үр дүнг харьцуулна.",
    ],
  };
}
