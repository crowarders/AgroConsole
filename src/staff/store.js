/* ═══════════════════════  АЖИЛЧИД · САНХҮҮ — өгөгдлийн давхарга  ═══════════════════════
   Бүх өгөгдөл хөтчийн localStorage-д (`agroconsole.staff.v1`) нэг JSON объект болж хадгалагдана.
   Цалин, урьдчилгаа, татварын төлөлт нь санхүүгийн бүртгэлд (ledger) автоматаар гарна —
   тиймээс тэдгээрийг гүйлгээ болгож давхар бүртгэдэггүй.

   state = {
     v, workers:[{id,name,role,payType,rate,pieceUnit,insured,phone,startDate,active}],
     att:   { "YYYY-MM-DD": { [workerId]: { h, note } } },        // ажилласан цаг
     work:  [{id,date,workerId,qty,unit,rate,note}],                // гүйцэтгэл (га, тн ...)
     money: [{id,date,workerId,kind:"advance"|"bonus"|"deduct",amount,note}],
     txns:  [{id,date,type:"in"|"out",cat,amount,note,field}],     // фермийн орлого/зардал
     pay:   { "YYYY-MM": { paid:{[workerId]:[{id,date,amount}]}, tax:[{id,date,amount}] } },
     settings, demo
   } */

export const STAFF_KEY = "agroconsole.staff.v1";

export const ROLES = ["Тракторчин", "Комбайнчин", "Жолооч", "Механик", "Туслах ажилчин",
  "Харуул", "Тогооч", "Агроном", "Нярав", "Менежер"];

export const PAY_TYPES = {
  monthly: { label: "Сарын цалин", unit: "₮/сар" },
  daily:   { label: "Өдрийн хөлс", unit: "₮/өдөр" },
  hourly:  { label: "Цагийн хөлс", unit: "₮/цаг" },
  piece:   { label: "Гүйцэтгэлээр", unit: "₮/нэгж" },
};

export const MONEY_KINDS = {
  advance: { label: "Урьдчилгаа (авсан мөнгө)", short: "Урьдчилгаа" },
  bonus:   { label: "Урамшуулал / нэмэгдэл", short: "Урамшуулал" },
  deduct:  { label: "Суутгал (хоол, торгууль г.м.)", short: "Суутгал" },
};

export const CATS = {
  in: ["Ургац борлуулалт", "Төрийн урамшуулал, татаас", "Техник түрээс, үйлчилгээ",
    "Зээл, санхүүжилт", "Бусад орлого"],
  out: ["Шатахуун, тос", "Үр", "Бордоо", "Ургамал хамгаалал", "Техник засвар, сэлбэг",
    "Түр ажилчдын хөлс", "Хоол хүнс", "Тээвэр, ачилт", "Хатаалт, агуулах", "Газрын төлбөр, түрээс",
    "Цахилгаан, ус, түлш", "Даатгал", "Зээлийн төлбөр, хүү", "Татвар, НДШ", "Бусад зардал"],
};
// Автоматаар үүсэх бичлэгийн ангилал
export const AUTO_CATS = { adv: "Цалин · урьдчилгаа", pay: "Цалин", tax: "Татвар, НДШ" };

export const DEFAULT_SETTINGS = {
  stdHours: 8,       // өдрийн хэвийн ажлын цаг
  otEnabled: true,   // илүү цагийг нэмэгдэлтэй тооцох
  otMult: 1.5,       // илүү цагийн итгэлцүүр
  weekDays: 5,       // сарын нормыг автоматаар тооцоход долоо хоногийн ажлын өдөр (5 эсвэл 6)
  normDays: 0,       // 0 = автомат, эсвэл тогтмол өдрийн тоо
  ndshEmp: 11.5,     // НДШ — ажилтан, %
  ndshEr: 12.5,      // НДШ — ажил олгогч, %
  pit: 10,           // ХХОАТ, %
  pitCredit: true,   // ХХОАТ-ын сарын хөнгөлөлт
};

export const emptyState = () => ({
  v: 1, workers: [], att: {}, work: [], money: [], txns: [], pay: {},
  settings: { ...DEFAULT_SETTINGS }, demo: false,
});

/* ─────────────  Огноо — ОРОН НУТГИЙН цагаар (toISOString нь UTC тул UTC+8-д өдөр гулсна)  ───────────── */
const p2 = (n) => String(n).padStart(2, "0");
export const ymd = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const parseYmd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const curYm = () => ymd().slice(0, 7);
export const isYmd = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(parseYmd(s)) === s;
export const isYm = (s) => typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
export const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
export function monthDates(ym) {
  const [y, m] = ym.split("-").map(Number);
  const n = new Date(y, m, 0).getDate();
  return Array.from({ length: n }, (_, i) => `${ym}-${p2(i + 1)}`);
}
export const lastDay = (ym) => monthDates(ym).slice(-1)[0];
export function shiftYm(ym, k) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + k, 1);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`;
}
export const WD = ["Ня", "Да", "Мя", "Лх", "Пү", "Ба", "Бя"];
export const WD_FULL = ["Ням", "Даваа", "Мягмар", "Лхагва", "Пүрэв", "Баасан", "Бямба"];
export const ymLabel = (ym) => { const [y, m] = ym.split("-"); return `${y} оны ${Number(m)}-р сар`; };

export const newId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export function nextWorkerId(workers) {
  const max = workers.reduce((a, w) => Math.max(a, Number(String(w.id).replace(/\D/g, "")) || 0), 0);
  return "w" + (max + 1);
}

/* ─────────────  Хадгалах / сэргээх  ───────────── */
export function normalize(raw) {
  const s = emptyState();
  if (!raw || typeof raw !== "object") return s;
  for (const k of ["workers", "work", "money", "txns"]) if (Array.isArray(raw[k])) s[k] = raw[k];
  for (const k of ["att", "pay"]) if (raw[k] && typeof raw[k] === "object") s[k] = raw[k];
  s.settings = { ...DEFAULT_SETTINGS, ...(raw.settings || {}) };
  s.demo = !!raw.demo;
  return s;
}
export function loadStaff() {
  try { return normalize(JSON.parse(localStorage.getItem(STAFF_KEY) || "null")); }
  catch (e) { return emptyState(); }
}
export function saveStaff(s) {
  try { localStorage.setItem(STAFF_KEY, JSON.stringify(s)); return true; }
  catch (e) { return false; }
}

/* ─────────────  Санхүүгийн нэгдсэн бүртгэл (гар бичлэг + автомат)  ───────────── */
export function ledger(s) {
  const name = (id) => s.workers.find((w) => w.id === id)?.name || id;
  const out = s.txns.map((x) => ({ ...x, auto: null }));
  for (const m of s.money) {
    if (m.kind !== "advance") continue;
    out.push({ id: m.id, date: m.date, type: "out", cat: AUTO_CATS.adv, amount: m.amount,
      note: `${name(m.workerId)}${m.note ? " — " + m.note : ""}`, auto: "money", workerId: m.workerId });
  }
  for (const [ym, p] of Object.entries(s.pay)) {
    for (const [wid, list] of Object.entries(p.paid || {})) {
      for (const x of list) out.push({ id: x.id, date: x.date, type: "out", cat: AUTO_CATS.pay, amount: x.amount,
        note: `${name(wid)} — ${ym} сарын цалин`, auto: "pay", workerId: wid, ym });
    }
    for (const x of p.tax || []) out.push({ id: x.id, date: x.date, type: "out", cat: AUTO_CATS.tax,
      amount: x.amount, note: `${ym} сарын НДШ, ХХОАТ`, auto: "tax", ym });
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

/* ─────────────  CSV / файл татах  ───────────── */
export function downloadFile(name, text, type = "text/csv;charset=utf-8") {
  const blob = new Blob([type.startsWith("text/csv") ? "﻿" + text : text], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export const toCSV = (rows) => rows.map((r) => r.map((c) => {
  const v = c == null ? "" : String(c);
  return /[",\n;]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}).join(",")).join("\r\n");

/* ─────────────  ЖИШЭЭ ӨГӨГДӨЛ — 2000 га орчим фермийн хураалтын улирал → өвөл  ───────────── */
function rng(seed) { let x = seed; return () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648); }

export function makeDemo(todayStr = ymd()) {
  const r = rng(20261126);
  const s = emptyState();
  s.demo = true;
  const W = (id, name, role, payType, rate, extra = {}) =>
    ({ id, name, role, payType, rate, pieceUnit: "", insured: false, phone: "", startDate: "", active: true, ...extra });
  s.workers = [
    W("w1", "Батбаяр", "Комбайнчин", "piece", 8000, { pieceUnit: "га", phone: "9911-2233" }),
    W("w2", "Ганзориг", "Тракторчин", "daily", 90000, { phone: "8805-4411" }),
    W("w3", "Эрдэнэбат", "Жолооч", "daily", 80000),
    W("w4", "Мөнхбат", "Механик", "monthly", 2200000, { insured: true }),
    W("w5", "Сарантуяа", "Тогооч", "monthly", 1300000, { insured: true }),
    W("w6", "Тэмүүлэн", "Туслах ажилчин", "hourly", 9000),
    W("w7", "Дорж", "Харуул", "monthly", 1000000, { insured: true }),
    W("w8", "Оюунчимэг", "Агроном", "monthly", 2800000, { insured: true }),
    W("w9", "Болд", "Тракторчин", "daily", 90000, { active: false }),
  ];
  const ym0 = shiftYm(todayStr.slice(0, 7), -2);          // 2 сарын өмнөөс эхэлнэ
  const start = `${ym0}-01`;
  const harvestEnd = lastDay(shiftYm(ym0, 1));            // эхний 2 сар — хураалт
  const seasonal = new Set(["w1", "w2", "w3", "w6", "w9"]);
  for (let d = start; d <= todayStr; d = addDays(d, 1)) {
    const wd = parseYmd(d).getDay();
    const harvest = d <= harvestEnd;
    for (const w of s.workers) {
      if (!harvest && seasonal.has(w.id) && w.id !== "w2") continue;   // өвөл түр ажилчид завсарлана
      if (w.id === "w9" && !harvest) continue;
      let h;
      if (harvest) {
        if (wd === 0 && r() < 0.6) continue;                           // хураалтад ням гаригт ч ажилладаг
        h = w.id === "w7" ? 12 : seasonal.has(w.id) ? 10 + Math.round(r() * 3) : 9 + Math.round(r() * 2);
        if (r() < 0.04) continue;                                      // өвчтэй/чөлөө
      } else {
        if (wd === 0 || (wd === 6 && w.id !== "w7")) continue;
        h = w.id === "w7" ? 12 : 8;
        if (r() < 0.05) continue;
      }
      (s.att[d] ||= {})[w.id] = { h };
    }
    if (harvest && wd !== 0 && r() < 0.85) {
      s.work.push({ id: newId("p"), date: d, workerId: "w1", qty: Math.round(28 + r() * 22), unit: "га", rate: null,
        note: "Хураалт" });
    }
  }
  const M = (k, day) => `${shiftYm(ym0, k)}-${p2(day)}`;
  const adv = [["w2", 0, 10, 300000], ["w3", 0, 12, 200000], ["w6", 0, 15, 150000], ["w1", 0, 20, 500000],
    ["w2", 1, 8, 250000], ["w1", 1, 14, 800000], ["w9", 1, 18, 200000], ["w5", 1, 20, 300000],
    ["w4", 2, 10, 400000], ["w2", 2, 12, 150000], ["w7", 2, 15, 100000]];
  for (const [wid, k, day, amount] of adv) {
    const date = M(k, day);
    if (date < todayStr) s.money.push({ id: newId("m"), date, workerId: wid, kind: "advance", amount, note: "" });
  }
  s.money.push({ id: newId("m"), date: M(1, 28), workerId: "w1", kind: "bonus", amount: 600000, note: "Хураалтыг хугацаанд дуусгасан" });
  s.money.push({ id: newId("m"), date: M(1, 28), workerId: "w2", kind: "bonus", amount: 300000, note: "Хураалтын урамшуулал" });
  s.money.push({ id: newId("m"), date: M(0, 30), workerId: "w6", kind: "deduct", amount: 45000, note: "Хоолны мөнгө" });

  const T = (k, day, type, cat, amount, note, field = "") => {
    const date = M(k, day);
    if (date < todayStr) s.txns.push({ id: newId("t"), date, type, cat, amount, note, field });
  };
  T(0, 3, "out", "Шатахуун, тос", 38500000, "Дизель 14 тн");
  T(0, 5, "out", "Техник засвар, сэлбэг", 12800000, "Комбайны хадуур, бүс");
  T(0, 9, "out", "Хоол хүнс", 5600000, "Хураалтын хоол");
  T(0, 18, "out", "Шатахуун, тос", 21000000, "Дизель 7.5 тн");
  T(0, 22, "in", "Ургац борлуулалт", 312000000, "Улаан буудай 400 тн × 780,000₮");
  T(0, 25, "out", "Тээвэр, ачилт", 14500000, "Элеватор хүртэл тээвэр");
  T(0, 27, "out", "Хатаалт, агуулах", 9200000, "Үр тариа хатаалт");
  T(1, 2, "out", "Шатахуун, тос", 33000000, "Дизель 12 тн");
  T(1, 6, "in", "Ургац борлуулалт", 271250000, "Рапс 175 тн × 1,550,000₮");
  T(1, 11, "out", "Тээвэр, ачилт", 18600000, "Рапсын тээвэр");
  T(1, 15, "in", "Ургац борлуулалт", 474000000, "Улаан буудай 600 тн × 790,000₮");
  T(1, 19, "out", "Хоол хүнс", 6100000, "Хураалтын хоол");
  T(1, 24, "in", "Төрийн урамшуулал, татаас", 30000000, "Улаан буудайн урамшуулал");
  T(1, 26, "out", "Газрын төлбөр, түрээс", 16000000, "Газрын төлбөр (жилийн)");
  T(1, 29, "out", "Даатгал", 7500000, "Техникийн даатгал");
  T(2, 4, "out", "Техник засвар, сэлбэг", 24300000, "Өвлийн засвар — трактор К-744");
  T(2, 8, "out", "Цахилгаан, ус, түлш", 3400000, "Агуулах, байрны халаалт");
  T(2, 12, "in", "Техник түрээс, үйлчилгээ", 8500000, "Хөрш фермд тээврийн үйлчилгээ");
  T(2, 16, "out", "Зээлийн төлбөр, хүү", 45000000, "Тариалангийн зээлийн төлбөр");
  T(2, 20, "out", "Үр", 28000000, "Ирэх оны үрийн нөөц 35 тн");

  // Эхний 2 сарын цалинг олгосон, татварыг төлсөн гэж тэмдэглэнэ (calc.js-ээс хамааралгүйн тулд дараа нь)
  return s;
}
