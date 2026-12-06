/* АгроДрон "Таних систем"-ийн мэдлэгийн сан.
   Номоос оруулсан гурван лавлахыг (хог ургамал, хортон шавж, өвчин) нэг жагсаалт болгож,
   ID оноодог. AI зураг дээрх олдворыг эдгээр ID-тай тааруулж, апп тэмцэх/эмчлэх аргыг
   AI-ийн санаанаас биш, энэ сангаас харуулна. */
import { WEED_DB, CONTROL_GUIDE, isGrassWeed, isParasiticWeed } from "./data/weedData.js";
import { PEST_DB } from "./data/pestData.js";
import { DISEASE_DB } from "./data/diseaseData.js";

export const CROP_NAME = { buudai: "Улаан буудай", raps: "Рапс" };

/* Ангилал бүр өөрийн өнгөний бүлэгтэй: ногоон = тарьмал, шар/улбар = хог ургамал,
   улаан/ягаан = хортон шавж, нил/цэнхэр = өвчин. Бүлэг доторх өнгөнүүд нь нэг зураг
   дээрх өөр өөр зүйлийг ялгана (зураг дээр тод харагдах өнгөнүүд). */
export const KINDS = ["crop", "weed", "pest", "disease"];
export const KIND = {
  crop:    { label: "Тарьмал",     colors: ["#4ADE80", "#A7F3D0", "#16A34A"] },
  weed:    { label: "Хог ургамал", colors: ["#FFE600", "#FF9500", "#FFF3A0", "#FF6A00", "#FFC400", "#D4A017"] },
  pest:    { label: "Хортон шавж", colors: ["#FF3B30", "#FF2D95", "#FF9AA8", "#C81E4A", "#FF6B5E", "#FF5CA8"] },
  disease: { label: "Өвчин",       colors: ["#A78BFA", "#38BDF8", "#7C4DFF", "#22D3EE", "#818CF8", "#D8B4FE"] },
};

export const SEVERITY = {
  low:      { label: "Бага", rank: 1 },
  medium:   { label: "Дунд", rank: 2 },
  high:     { label: "Их",   rank: 3 },
  critical: { label: "Маш их", rank: 4 },
};

const DISEASE_TYPE = { fungal: "Мөөгөнцрийн өвчин", bacterial: "Бактерийн өвчин", viral: "Вирус · фитоплазмын өвчин" };

/* Нэгдсэн жагсаалт: W1.. хог ургамал, P1.. хортон шавж, D1.. өвчин */
export const KB = [
  ...WEED_DB.map((w, i) => ({
    id: "W" + (i + 1), kind: "weed", name: w.name, latin: w.latin,
    tag: [w.family, w.lifecycle].filter(Boolean).join(" · "), data: w,
  })),
  ...PEST_DB.map((p, i) => ({
    id: "P" + (i + 1), kind: "pest", name: p.name, latin: p.latin,
    tag: [p.order, p.host].filter(Boolean).join(" · "), data: p,
  })),
  ...Object.entries(DISEASE_DB).flatMap(([crop, list]) => list.map((d) => ({ crop, d })))
    .map(({ crop, d }, i) => ({
      id: "D" + (i + 1), kind: "disease", name: d.name, latin: d.pathogen, crop,
      tag: [CROP_NAME[crop], DISEASE_TYPE[d.type]].filter(Boolean).join(" · "), data: d,
    })),
];
export const KB_BY_ID = Object.fromEntries(KB.map((e) => [e.id, e]));
export const KB_COUNT = {
  weed: WEED_DB.length, pest: PEST_DB.length,
  disease: KB.filter((e) => e.kind === "disease").length,
};

/* AI-д өгөх товч жагсаалт (ID — монгол нэр — латин нэр) */
export function kbPromptList() {
  const line = (e) => {
    const extra = e.kind === "pest" ? ` [${e.data.host}]` : e.kind === "disease" ? ` [${CROP_NAME[e.crop]}]` : "";
    return `${e.id} ${e.name} — ${e.latin}${extra}`;
  };
  const of = (kind) => KB.filter((e) => e.kind === kind).map(line).join("\n");
  return `ХОГ УРГАМАЛ:\n${of("weed")}\n\nХОРТОН ШАВЖ:\n${of("pest")}\n\nӨВЧИН:\n${of("disease")}`;
}

/* Хог ургамлын хэв шинж: үет / өргөн навчит / шимэгч */
export function weedType(w) {
  if (isParasiticWeed(w.family)) return "parasitic";
  return isGrassWeed(w.family) ? "grass" : "broadleaf";
}
export const WEED_TYPE_LABEL = {
  grass: "Үет (нарийн навчит)", broadleaf: "Хос үрийн талт (өргөн навчит)", parasitic: "Шимэгч ургамал",
};

/* Нэг олдворын устгах/эмчлэх арга — номын сангаас. cropKey: "buudai" | "raps" | бусад (тодорхойгүй).
   Буцаах нь: [{ label, text }] */
export function controlFor(entry, cropKey) {
  if (!entry) return [];
  const d = entry.data;

  if (entry.kind === "pest") {
    return [
      { label: "Гэмтээх байдал", text: d.damage },
      { label: "Устгах арга", text: d.control },
    ];
  }

  if (entry.kind === "disease") {
    return [
      { label: "Шинж тэмдэг", text: d.symptoms },
      { label: "Эмчлэх арга", text: d.treatment },
    ];
  }

  if (entry.kind === "weed") {
    const type = weedType(d);
    const out = [];
    if (type === "parasitic") {
      out.push({ label: "Шимэгч хог ургамал",
        text: "Сонгомол гербицид үйлчилдэггүй. Халдвартай хэсгийг үрлэхээс нь өмнө хадаж устгах, " +
          "цэвэр үр хэрэглэх, эзэн биш таримлаар сэлгээ хийх." });
    } else {
      // Таримал тодорхой бол тэр талбайн заавар, үгүй бол буудай + рапс хоёуланг
      const guides = cropKey === "raps" ? [CONTROL_GUIDE.rapeseed]
        : cropKey === "buudai" ? [CONTROL_GUIDE.grain]
        : [CONTROL_GUIDE.grain, CONTROL_GUIDE.rapeseed];
      for (const g of guides) out.push({ label: g.label, text: type === "grass" ? g.grass : g.broadleaf });
    }
    const perennial = /Олон наст/.test(d.lifecycle || "");
    out.push({
      label: perennial ? "Уринш (олон наст хог ургамалд гол арга)" : CONTROL_GUIDE.fallow.label,
      text: CONTROL_GUIDE.fallow.all,
    });
    out.push({ label: CONTROL_GUIDE.general.label, text: CONTROL_GUIDE.general.text });
    return out;
  }
  return [];
}
