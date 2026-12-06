/* ═══════════════════════  АГРО ЦАГ АГААРЫН ТООЦООЛЛЫН ЦӨМ  ═══════════════════════
   React-гүй цэвэр функцууд. Open-Meteo-ийн цагийн/өдрийн мэдээнээс:
   шүршилтийн цонх (ΔT, инверси), өвчний эрсдэлийн загвар, мөндөр/хяруу/халуун,
   талбайн ажлын тохиромж, дулааны нийлбэр (GDD) ба 10 жилийн уур амьсгалыг тооцно.
   Бүх босго нь агрономийн ерөнхий эх сурвалжид суурилсан ОЙРОЛЦОО утга. */

const sum = (arr, f) => arr.reduce((s, x) => s + (f ? f(x) : x), 0);
const vals = (arr, f) => arr.map(f).filter((v) => v != null && !Number.isNaN(v));
const minOf = (arr, f) => { const v = vals(arr, f); return v.length ? Math.min(...v) : null; };
const maxOf = (arr, f) => { const v = vals(arr, f); return v.length ? Math.max(...v) : null; };
const avgOf = (arr, f) => { const v = vals(arr, f); return v.length ? sum(v) / v.length : null; };
const r1 = (v) => (v == null ? "—" : (Math.round(v * 10) / 10).toString());

/* ─────────────  Физик  ───────────── */

// Нойтон термометрийн температур (Stull 2011) — RH 5–99%, T −20…50°C-д хүчинтэй
export function wetBulb(T, RH) {
  const rh = Math.min(99, Math.max(5, RH));
  return T * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) + Math.atan(T + rh) - Math.atan(rh - 1.676331)
    + 0.00391838 * Math.pow(rh, 1.5) * Math.atan(0.023101 * rh) - 4.686035;
}
// ΔT = хуурай − нойтон термометр: шүршилтийн дуслын ууршилтын үзүүлэлт (2–8 хамгийн тохиромжтой)
export const deltaT = (T, RH) => Math.max(0, T - wetBulb(T, RH));

export const gddOf = (tmax, tmin, base) => Math.max(0, (tmax + tmin) / 2 - base);

const DIRS = ["Х", "ЗХ", "З", "ЗӨ", "Ө", "БӨ", "Б", "БХ"]; // хойд, зүүн хойд, зүүн ... баруун хойд
export const windDir = (deg) => (deg == null ? "—" : DIRS[Math.round(deg / 45) % 8]);

/* ─────────────  Огноо (бүх огноо "YYYY-MM-DD" мөрөөр, орон нутгийн цагаар)  ───────────── */
const WEEKDAY = ["Ням", "Дав", "Мяг", "Лха", "Пүр", "Баа", "Бям"];
export function dateObj(iso) { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); }
export function isoOf(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
export function addDaysIso(iso, n) { const d = dateObj(iso); d.setDate(d.getDate() + n); return isoOf(d); }
export function daysBetween(a, b) { return Math.round((dateObj(b) - dateObj(a)) / 86400000); }
export function shortDate(iso) { const d = dateObj(iso); return (d.getMonth() + 1) + "/" + d.getDate(); }
export function dayName(iso, todayIso) {
  if (iso === todayIso) return "Өнөөдөр";
  if (iso === addDaysIso(todayIso, 1)) return "Маргааш";
  return WEEKDAY[dateObj(iso).getDay()];
}
// "MM-DD" ↔ жилийн өдөр (үсрэлтгүй 2001 оноор — олон жилийг дундажлахад)
export function mdToDoy(md) { const [m, d] = md.split("-").map(Number); return Math.round((Date.UTC(2001, m - 1, d) - Date.UTC(2001, 0, 1)) / 86400000); }
export function doyToMd(doy) { const d = new Date(Date.UTC(2001, 0, 1) + Math.round(doy) * 86400000); return String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0"); }
export const mdLabel = (md) => (md ? Number(md.slice(0, 2)) + "/" + Number(md.slice(3)) : "—");
const inWindow = (md, [a, b]) => md >= a && md <= b;

/* ─────────────  WMO код  ───────────── */
const WMO = {
  0: ["Цэлмэг", "☀️"], 1: ["Багавтар үүлтэй", "🌤️"], 2: ["Үүлшинэ", "⛅"], 3: ["Бүрхэг", "☁️"],
  45: ["Манан", "🌫️"], 48: ["Хярууны манан", "🌫️"],
  51: ["Шиврээ бороо", "🌦️"], 53: ["Шиврээ бороо", "🌦️"], 55: ["Их шиврээ", "🌧️"],
  56: ["Хөлдөх шиврээ", "🌧️"], 57: ["Хөлдөх шиврээ", "🌧️"],
  61: ["Бага бороо", "🌦️"], 63: ["Бороо", "🌧️"], 65: ["Их бороо", "🌧️"],
  66: ["Хүйтэн бороо", "🌧️"], 67: ["Их хүйтэн бороо", "🌧️"],
  71: ["Бага цас", "🌨️"], 73: ["Цас", "🌨️"], 75: ["Их цас", "❄️"], 77: ["Цасан ширхэг", "🌨️"],
  80: ["Аадар бороо", "🌦️"], 81: ["Аадар бороо", "🌧️"], 82: ["Хүчтэй аадар", "⛈️"],
  85: ["Цасан аадар", "🌨️"], 86: ["Их цасан аадар", "❄️"],
  95: ["Аянга цахилгаан", "⛈️"], 96: ["Мөндөртэй аянга", "⛈️"], 99: ["Хүчтэй мөндөр", "⛈️"],
};
export const wmo = (code) => WMO[code] || ["—", "🌡️"];

/* ─────────────  Open-Meteo хариуг мөр болгох  ───────────── */
export const FC_CURRENT = [
  "temperature_2m", "relative_humidity_2m", "apparent_temperature", "dew_point_2m", "precipitation",
  "weather_code", "cloud_cover", "pressure_msl", "wind_speed_10m", "wind_direction_10m", "wind_gusts_10m", "is_day",
].join(",");
export const FC_HOURLY = [
  "temperature_2m", "relative_humidity_2m", "dew_point_2m", "precipitation", "precipitation_probability",
  "weather_code", "cloud_cover", "wind_speed_10m", "wind_gusts_10m", "wind_direction_10m", "temperature_80m",
  "soil_temperature_0cm", "soil_temperature_6cm", "soil_temperature_18cm", "soil_temperature_54cm",
  "cape", "lifted_index", "et0_fao_evapotranspiration", "snow_depth", "is_day",
].join(",");
export const FC_DAILY = [
  "weather_code", "temperature_2m_max", "temperature_2m_min", "precipitation_sum", "precipitation_hours",
  "precipitation_probability_max", "snowfall_sum", "wind_speed_10m_max", "wind_gusts_10m_max",
  "wind_direction_10m_dominant", "et0_fao_evapotranspiration", "sunshine_duration", "daylight_duration",
  "uv_index_max", "shortwave_radiation_sum", "sunrise", "sunset",
].join(",");

export function buildHours(fc) {
  const H = fc.hourly;
  const g = (k, i) => (H[k] ? H[k][i] : null);
  return H.time.map((time, i) => {
    const t = g("temperature_2m", i), rh = g("relative_humidity_2m", i);
    return {
      time, date: time.slice(0, 10), hour: Number(time.slice(11, 13)),
      t, rh, td: g("dew_point_2m", i), p: g("precipitation", i) ?? 0, pp: g("precipitation_probability", i),
      code: g("weather_code", i), cloud: g("cloud_cover", i),
      ws: g("wind_speed_10m", i) ?? 0, wg: g("wind_gusts_10m", i) ?? 0, wd: g("wind_direction_10m", i),
      t80: g("temperature_80m", i), st0: g("soil_temperature_0cm", i), st6: g("soil_temperature_6cm", i),
      st18: g("soil_temperature_18cm", i), st54: g("soil_temperature_54cm", i),
      cape: g("cape", i) ?? 0, li: g("lifted_index", i), et0: g("et0_fao_evapotranspiration", i) ?? 0,
      snowD: g("snow_depth", i) ?? 0, isDay: g("is_day", i) === 1,
      dT: t != null && rh != null ? deltaT(t, rh) : null,
    };
  }).filter((h) => h.t != null && h.rh != null);
}

export function buildDays(fc, hours) {
  const D = fc.daily;
  const g = (k, i) => (D[k] ? D[k][i] : null);
  const byDate = {};
  hours.forEach((h) => { (byDate[h.date] = byDate[h.date] || []).push(h); });
  return D.time.map((date, i) => {
    const hs = byDate[date] || [];
    const tmax = g("temperature_2m_max", i), tmin = g("temperature_2m_min", i);
    const mid = hs.filter((h) => h.hour >= 10 && h.hour <= 18);
    return {
      date, hours: hs, code: g("weather_code", i), tmax, tmin, tmean: tmax != null ? (tmax + tmin) / 2 : null,
      p: g("precipitation_sum", i) ?? 0, ph: g("precipitation_hours", i) ?? 0, pp: g("precipitation_probability_max", i),
      snow: g("snowfall_sum", i) ?? 0, ws: g("wind_speed_10m_max", i) ?? 0, wg: g("wind_gusts_10m_max", i) ?? 0,
      wd: g("wind_direction_10m_dominant", i), et0: g("et0_fao_evapotranspiration", i) ?? 0,
      sun: (g("sunshine_duration", i) ?? 0) / 3600, dayl: (g("daylight_duration", i) ?? 0) / 3600,
      uv: g("uv_index_max", i), rad: g("shortwave_radiation_sum", i),
      sunrise: (g("sunrise", i) || "").slice(11, 16), sunset: (g("sunset", i) || "").slice(11, 16),
      st6: avgOf(hs, (h) => h.st6), st0min: minOf(hs, (h) => h.st0), rhMin: minOf(mid.length ? mid : hs, (h) => h.rh),
      capeMax: maxOf(hs, (h) => h.cape), liMin: minOf(hs, (h) => h.li), pMaxH: maxOf(hs, (h) => h.p) ?? 0,
      frostHours: hs.filter((h) => h.t <= 0).length, snowDepth: maxOf(hs, (h) => h.snowD) ?? 0,
      codes: new Set(hs.map((h) => h.code)),
    };
  }).filter((d) => d.tmax != null && d.tmin != null);
}

/* ─────────────  Шүршилтийн цонх  ─────────────
   Цаг бүрийг 2 = тохиромжтой, 1 = болгоомжтой, 0 = тохиромжгүй гэж үнэлнэ.
   Шалгуур: тунадас (одоо + ирэх 3 цаг), салхи 1–5 м/с, температур 8–27°C,
   ΔT 2–8, температурын инверси (80 м > 2 м), шөнө. */
export function rateSprayHours(hours) {
  return hours.map((h, i) => {
    const ahead = hours.slice(i, i + 4);
    const rainAhead = sum(ahead, (x) => x.p);
    const ppAhead = Math.max(0, ...ahead.map((x) => x.pp ?? 0));
    let lvl = 2;
    const why = [];
    const down = (l, r) => { lvl = Math.min(lvl, l); why.push(r); };
    if (h.p >= 0.2) down(0, "Тунадас орж байна");
    else if (rainAhead >= 0.5 || ppAhead >= 60) down(0, "3 цагийн дотор тунадас");
    else if (ppAhead >= 35) down(1, "Тунадасны магадлал " + ppAhead + "%");
    if (h.ws > 7 || h.wg >= 11) down(0, "Хүчтэй салхи " + r1(h.ws) + " м/с (шуурга " + r1(h.wg) + ")");
    else if (h.ws > 5) down(1, "Салхи " + r1(h.ws) + " м/с — хий зөөгдөнө");
    else if (h.ws < 1) down(1, "Хэт намуун (<1 м/с) — дусал агаарт тогтоно");
    if (h.t < 3) down(0, "Хэт хүйтэн " + r1(h.t) + "° — бэлдмэл үйлчлэхгүй");
    else if (h.t > 30) down(0, "Хэт халуун " + r1(h.t) + "° — ууршилт, түлэгдэл");
    else if (h.t < 8) down(1, "Сэрүүн " + r1(h.t) + "° — гербицидийн үйлчлэл суларна");
    else if (h.t > 27) down(1, "Халуун " + r1(h.t) + "°");
    if (h.dT != null) {
      if (h.dT > 10) down(0, "ΔT " + r1(h.dT) + " — дусал хэт хурдан ууршина");
      else if (h.dT > 8) down(1, "ΔT " + r1(h.dT) + " — бүдүүн дусал хэрэглэ");
      else if (h.dT < 2) down(1, "ΔT " + r1(h.dT) + " — хэт чийглэг, урсаж гоожно");
    }
    if (h.t80 != null && h.ws < 3) {
      const inv = h.t80 - h.t;
      if (inv >= 2) down(0, "Хүчтэй инверси (+" + r1(inv) + "°) — хий хөрш талбай руу зөөгдөнө");
      else if (inv >= 1) down(1, "Инверси (+" + r1(inv) + "°)");
    }
    if (!h.isDay) down(1, "Шөнө — инверсийн эрсдэлтэй");
    return { ...h, spray: lvl, sprayWhy: why };
  });
}

// Өдрийн шүршилтийн хураангуй: тохиромжтой цагийн тоо, хамгийн урт тасралтгүй цонх
export function sprayWindows(dayHours) {
  let best = null, run = null;
  dayHours.forEach((h) => {
    if (h.spray === 2) {
      run = run ? { ...run, end: h.hour } : { start: h.hour, end: h.hour };
      if (!best || run.end - run.start > best.end - best.start) best = { ...run };
    } else run = null;
  });
  return {
    good: dayHours.filter((h) => h.spray === 2).length,
    ok: dayHours.filter((h) => h.spray >= 1).length,
    best: best ? { ...best, label: String(best.start).padStart(2, "0") + ":00–" + String(best.end + 1).padStart(2, "0") + ":00" } : null,
  };
}

/* ─────────────  Үе шат (дулааны нийлбэрээр)  ─────────────
   Буудай: суурь 0°C, рапс: суурь 5°C. Бодит босгыг calibrateThermal() нь тухайн
   байршлын 10 жилийн архиваас АгроКонсолын хуанлийн үе шат (App.jsx GROWTH)-тай
   тааруулж тооцно — дулаан жил үе шат түрүүлж, хүйтэн жил хоцорно.
   Доорх тогтмол утга нь архивгүй үеийн нөөц (ойролцоо). calDays = хуанлийн хураалтын хоног. */
export const THERMAL = {
  buudai: { base: 0, maturity: 1690, calDays: 108, stages: [
    { key: "germ", label: "Соёолол", gdd: 0 }, { key: "leaf", label: "Ургах/Навчлах", gdd: 120 },
    { key: "till", label: "Бутлах", gdd: 300 }, { key: "stem", label: "Иш сунах", gdd: 480 },
    { key: "head", label: "Түрүүлэх", gdd: 740 }, { key: "flow", label: "Цэцэглэх", gdd: 1000 },
    { key: "fill", label: "Дүүрэх", gdd: 1180 }, { key: "ripe", label: "Боловсрох", gdd: 1470 },
  ] },
  raps: { base: 5, maturity: 1080, calDays: 102, stages: [
    { key: "germ", label: "Соёолол", gdd: 0 }, { key: "leaf", label: "Розетка", gdd: 50 },
    { key: "stem", label: "Ишлэх", gdd: 130 }, { key: "bud", label: "Дэлбээлэх", gdd: 300 },
    { key: "flow", label: "Цэцэглэх", gdd: 425 }, { key: "pod", label: "Буурцаглах", gdd: 650 },
    { key: "ripe", label: "Боловсрох", gdd: 950 },
  ] },
};
// th: THERMAL[crop] эсвэл calibrateThermal()-ийн үр дүн
export function thermalStage(th, gdd) {
  if (gdd >= th.maturity) return { idx: th.stages.length, key: "done", label: "Боловсорсон", pct: 100 };
  let idx = 0;
  th.stages.forEach((s, i) => { if (gdd >= s.gdd) idx = i; });
  return { idx, key: th.stages[idx].key, label: th.stages[idx].label, pct: Math.min(100, (gdd / th.maturity) * 100) };
}

/* ─────────────  Хяруу · Мөндөр · Халуун  ───────────── */

// Үе шат тус бүрийн ургамал гэмтэх эгзэгтэй температур (2 м, °C, ~10% гэмтэл).
// Эх сурвалж: K-State хаврын хярууны гэмтэл, Canola Council of Canada (ойролцоо).
export const FROST_CRIT = {
  buudai: { germ: -6, leaf: -7, till: -7, stem: -4, head: -2, flow: -1.5, fill: -2, ripe: -4 },
  raps:   { germ: -3, leaf: -6, stem: -4, bud: -3, flow: -3, pod: -3, ripe: -6 },
};
// Халуун стресс: цэцэглэлтийн үед тоосонцор үхэх босго (°C)
export const HEAT_CRIT = { buudai: { head: 31, flow: 30, fill: 32 }, raps: { bud: 29, flow: 29, pod: 31 } };

export function frostDay(d) {
  const lvl = d.tmin <= -2 ? 3 : d.tmin <= 0 ? 2 : (d.tmin <= 2 || (d.st0min != null && d.st0min <= 0)) ? 1 : 0;
  return { lvl, label: ["Эрсдэлгүй", "Газрын хяруу", "Хяруу", "Хүчтэй хяруу"][lvl] };
}

// Мөндөр: агаарын тогтворгүй байдал (CAPE, J/kg), өргөлтийн индекс (LI), WMO 95/96/99
export function hailRisk(d) {
  const cape = d.capeMax ?? 0, li = d.liMin;
  const hailCode = d.codes.has(96) || d.codes.has(99);
  const storm = hailCode || d.codes.has(95);
  let lvl = 0;
  if (hailCode || (cape >= 1500 && (li == null || li <= -4))) lvl = 3;
  else if (storm || cape >= 800 || (cape >= 500 && li != null && li <= -2)) lvl = 2;
  else if (cape >= 250 && d.pMaxH >= 0.5) lvl = 1;
  return { lvl, storm, hailCode, cape, li, label: ["Байхгүй", "Бага", "Дунд", "Өндөр"][lvl] };
}

/* ─────────────  Өвчний эрсдэлийн загварууд  ─────────────
   Навчны нойтон цаг (ойролцоо): тунадас ≥0.1 мм, RH ≥90% эсвэл T−Td ≤1.5°C (шүүдэр).
   Түвшин: 0 байхгүй · 1 бага · 2 дунд · 3 өндөр. */
const isWet = (h) => h.p >= 0.1 || h.rh >= 90 || (h.td != null && h.t - h.td <= 1.5);
const wetIn = (hs, lo, hi) => hs.filter((h) => isWet(h) && h.t >= lo && h.t <= hi).length;
const step = (n, a, b, c) => (n >= c ? 3 : n >= b ? 2 : n >= a ? 1 : 0);

export const DISEASES = [
  { key: "yrust", label: "Шар зэв", latin: "Puccinia striiformis", crop: "buudai",
    stages: ["leaf", "till", "stem", "head", "flow"], rule: "7–17°C, ≥6 цаг нойтон навч",
    score: (hs) => { const n = wetIn(hs, 7, 17); return { lvl: step(n, 1, 3, 6), v: n + "ц" }; } },
  { key: "lrust", label: "Бор зэв", latin: "Puccinia triticina", crop: "buudai",
    stages: ["till", "stem", "head", "flow", "fill"], rule: "15–26°C, ≥6 цаг нойтон навч",
    score: (hs) => { const n = wetIn(hs, 15, 26); return { lvl: step(n, 1, 3, 6), v: n + "ц" }; } },
  { key: "sept", label: "Септориоз", latin: "Zymoseptoria tritici", crop: "buudai",
    stages: ["leaf", "till", "stem", "head", "flow", "fill"], rule: "Бороо цацрах ≥1 мм + 10–25°C-д ≥12 цаг чийглэг",
    score: (hs, d) => {
      const n = wetIn(hs, 10, 25);
      const lvl = n >= 12 && d.p >= 1 ? 3 : n >= 8 || (d.p >= 3 && n >= 3) ? 2 : n >= 3 ? 1 : 0;
      return { lvl, v: n + "ц" };
    } },
  { key: "fhb", label: "Түрүүний фузариоз", latin: "Fusarium graminearum", crop: "buudai",
    stages: ["head", "flow"], rule: "Түрүүлэх–цэцэглэх үед RH ≥90%, 15–30°C, ≥10 цаг",
    score: (hs) => { const n = hs.filter((h) => h.rh >= 90 && h.t >= 15 && h.t <= 30).length; return { lvl: step(n, 2, 6, 10), v: n + "ц" }; } },
  { key: "pmil", label: "Цагаан хөг", latin: "Blumeria graminis", crop: "buudai",
    stages: ["till", "stem", "head"], rule: "15–24°C, RH 70–95%, бороогүй (навч хуурай)",
    score: (hs, d) => {
      let n = hs.filter((h) => h.rh >= 70 && h.rh < 95 && h.t >= 15 && h.t <= 24 && h.p < 0.1).length;
      if (d.p >= 5) n = Math.floor(n / 2); // их бороо спорыг угаана
      return { lvl: step(n, 4, 8, 12), v: n + "ц" };
    } },
  { key: "scler", label: "Склеротиниоз (цагаан ялзрал)", latin: "Sclerotinia sclerotiorum", crop: "raps",
    stages: ["bud", "flow", "pod"], rule: "10–25°C, ≥10 цаг нойтон + өмнөх 7 хоногт ≥10 мм бороо (хөрс чийглэг)",
    score: (hs, d) => {
      const n = wetIn(hs, 10, 25);
      let lvl = step(n, 2, 6, 10);
      if (lvl >= 2 && d.rain7 < 10) lvl -= 1; // хөрс хуурай бол апотеци ургахгүй
      return { lvl, v: n + "ц" };
    } },
  { key: "alt", label: "Альтернариоз (хар толбо)", latin: "Alternaria brassicae", crop: "raps",
    stages: ["stem", "bud", "flow", "pod"], rule: "18–27°C, ≥12 цаг нойтон",
    score: (hs) => { const n = wetIn(hs, 18, 27); return { lvl: step(n, 3, 8, 12), v: n + "ц" }; } },
];

export function diseaseDay(d) {
  return Object.fromEntries(DISEASES.map((ds) => [ds.key, ds.score(d.hours, d)]));
}

/* ─────────────  Талбайн ажлын тохиромж  ───────────── */
export const OPS = [
  { key: "sow", label: "Тариалалт", window: ["04-25", "06-10"] },
  { key: "spray", label: "Шүршилт", window: ["05-25", "08-20"] },
  { key: "fert", label: "Азотын бордоо", window: ["05-10", "07-20"] },
  { key: "harvest", label: "Хураалт", window: ["08-10", "10-15"] },
  { key: "till", label: "Хөрс боловсруулалт", window: ["04-15", "11-05"] },
];
export const opInSeason = (op, iso) => inWindow(iso.slice(5), op.window);

export function opsForDay(days, i) {
  const d = days[i], prev = days[i - 1], prev2 = days[i - 2];
  const pPrev = prev?.p ?? 0, pPrev2 = pPrev + (prev2?.p ?? 0);
  const next2 = (days[i + 1]?.p ?? 0) + (days[i + 2]?.p ?? 0);
  const next3 = next2 + (days[i + 3]?.p ?? 0);
  const frozen = d.st6 != null && d.st6 <= 0;
  const snow = d.snowDepth >= 0.02;
  const R = (lvl, why) => ({ lvl, why });

  let sow;
  if (snow) sow = R(0, "Цасан бүрхүүлтэй");
  else if (frozen) sow = R(0, "Хөрс хөлдсөн");
  else if (d.st6 != null && d.st6 < 5) sow = R(0, "Хөрс " + r1(d.st6) + "° — буудайд <5°");
  else if (d.p >= 10) sow = R(0, "Их тунадас " + r1(d.p) + " мм");
  else if (pPrev2 >= 15) sow = R(1, "Хөрс нойтон (2 хоногт " + r1(pPrev2) + " мм)");
  else if (d.st6 != null && d.st6 < 8) sow = R(1, "Хөрс " + r1(d.st6) + "° — буудайд болно, рапст хүйтэн");
  else if (d.tmin <= -4) sow = R(1, "Хүйтэн шөнө " + r1(d.tmin) + "°");
  else sow = R(2, "Хөрс " + r1(d.st6) + "°, чийг тохиромжтой");

  const sw = d.spray || { good: 0, ok: 0 };
  const spray = sw.good >= 4 ? R(2, sw.good + " цаг тохиромжтой" + (sw.best ? " (" + sw.best.label + ")" : ""))
    : sw.good >= 1 || sw.ok >= 4 ? R(1, sw.good + " цаг тохиромжтой, " + sw.ok + " цаг болгоомжтой")
    : R(0, "Тохиромжтой цаг алга");

  let fert;
  if (frozen || snow) fert = R(0, "Хөрс хөлдсөн/цастай");
  else if (next2 + d.p >= 30) fert = R(0, "Их бороо (" + r1(next2 + d.p) + " мм) — угаагдаж алдагдана");
  else if (d.p >= 8) fert = R(1, "Өнөөдөр бороотой — техник шигдэнэ");
  else if (next3 >= 4) fert = R(2, "Ирэх 3 хоногт " + r1(next3) + " мм — бордоо шингэнэ");
  else if (d.tmax >= 25 && d.ws >= 5) fert = R(0, "Халуун, салхитай, бороогүй — аммиак ууршина");
  else fert = R(1, "Бороо хүлээгдэхгүй — шингээлт удаан");

  let harvest;
  if (snow) harvest = R(0, "Цасан бүрхүүлтэй");
  else if (d.p >= 1) harvest = R(0, "Тунадас " + r1(d.p) + " мм");
  else if (pPrev >= 5) harvest = R(0, "Өчигдрийн бороо " + r1(pPrev) + " мм — сүрэл, үр нойтон");
  else if (d.rhMin != null && d.rhMin > 70) harvest = R(1, "Агаар чийглэг (RH≥" + Math.round(d.rhMin) + "%) — үрийн чийг өндөр");
  else if (d.wg >= 15) harvest = R(1, "Шуурга " + r1(d.wg) + " м/с — үр унаж гээгдэнэ");
  else if (d.tmax < 3) harvest = R(1, "Хүйтэн — техник, үрийн чийг");
  else harvest = R(2, "Хуурай" + (d.rhMin != null ? ", өдрийн RH " + Math.round(d.rhMin) + "%" : ""));

  let till;
  if (frozen) till = R(0, "Хөрс хөлдсөн");
  else if (snow) till = R(0, "Цасан бүрхүүлтэй");
  else if (d.p >= 5) till = R(0, "Тунадас " + r1(d.p) + " мм");
  else if (pPrev2 >= 12) till = R(1, "Хөрс нойтон — нягтрал үүснэ");
  else if (d.ws >= 8 && pPrev2 < 1) till = R(1, "Хуурай, салхитай — хөрсний элэгдэл");
  else till = R(2, "Хөрсний нөхцөл тохиромжтой");

  return { sow, spray, fert, harvest, till };
}

/* ─────────────  Улирлын цуврал ба 10 жилийн уур амьсгал  ───────────── */

// Архив (ERA5, ~5 хоног хоцролттой) + прогнозын өнгөрсөн/ирэх өдрүүдийг нэг цуврал болгоно
export function mergeDaily(arch, fc, todayIso) {
  const m = new Map();
  const A = arch?.daily;
  if (A) A.time.forEach((date, i) => {
    const tmax = A.temperature_2m_max[i], tmin = A.temperature_2m_min[i];
    if (tmax == null || tmin == null) return;
    m.set(date, { date, tmax, tmin, p: A.precipitation_sum[i] ?? 0, et0: A.et0_fao_evapotranspiration?.[i] ?? 0, fc: false });
  });
  const F = fc?.daily;
  if (F) F.time.forEach((date, i) => {
    const tmax = F.temperature_2m_max[i], tmin = F.temperature_2m_min[i];
    if (tmax == null || tmin == null) return;
    if (m.has(date) && date < todayIso) return; // хэмжилт тэргүүлнэ
    m.set(date, { date, tmax, tmin, p: F.precipitation_sum[i] ?? 0, et0: F.et0_fao_evapotranspiration?.[i] ?? 0, fc: date >= todayIso });
  });
  return [...m.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}

export const seasonYearOf = (iso) => { const [y, m] = iso.split("-").map(Number); return m >= 4 ? y : y - 1; };

const SEASON_MD = (() => { // 05-01 … 09-30
  const out = []; for (let k = mdToDoy("05-01"); k <= mdToDoy("09-30"); k++) out.push(doyToMd(k)); return out;
})();

export function climate(series, seasonYear, sownMD) {
  const byYear = {};
  series.forEach((r) => { const y = Number(r.date.slice(0, 4)); (byYear[y] = byYear[y] || new Map()).set(r.date.slice(5), r); });
  const years = [];
  for (let y = seasonYear - 10; y <= seasonYear; y++) {
    const m = byYear[y];
    if (!m) continue;
    const rows = [...m.entries()].map(([md, r]) => ({ md, ...r })).sort((a, b) => (a.md < b.md ? -1 : 1));
    const win = rows.filter((r) => !r.fc && inWindow(r.md, ["05-01", "09-30"]));
    const core = rows.filter((r) => !r.fc && inWindow(r.md, ["05-01", "08-31"]));
    const act = rows.filter((r) => !r.fc && inWindow(r.md, ["04-01", "10-31"]));
    const spring = rows.filter((r) => !r.fc && inWindow(r.md, ["03-01", "07-14"]) && r.tmin <= 0);
    const autumn = rows.filter((r) => !r.fc && inWindow(r.md, ["07-15", "11-30"]) && r.tmin <= 0);
    const lastSpring = spring.length ? spring[spring.length - 1].md : null;
    const firstAutumn = autumn.length ? autumn[0].md : null;
    const endMd = firstAutumn || "09-30";
    const toFrost = rows.filter((r) => !r.fc && r.md >= sownMD && r.md < endMd);
    years.push({
      year: y, complete: win.length >= 150, current: y === seasonYear, days: win.length,
      gdd0: sum(win, (r) => gddOf(r.tmax, r.tmin, 0)), gdd5: sum(win, (r) => gddOf(r.tmax, r.tmin, 5)),
      active10: sum(act.filter((r) => (r.tmax + r.tmin) / 2 >= 10), (r) => (r.tmax + r.tmin) / 2),
      p: sum(core, (r) => r.p), et0: sum(core, (r) => r.et0),
      lastSpring, firstAutumn,
      frostFree: lastSpring && firstAutumn ? mdToDoy(firstAutumn) - mdToDoy(lastSpring) - 1 : null,
      gddToFrost: sum(toFrost, (r) => gddOf(r.tmax, r.tmin, 0)),
      hotDays: win.filter((r) => r.tmax >= 30).length,
    });
  }
  const past = years.filter((y) => !y.current && y.complete);

  // Өдөр бүрийн хуримтлагдсан тунадас / GDD₀ (5/1-ээс): 10 жилийн дундаж, мин–макс, энэ улирал
  const curve = (key) => {
    const perYear = {};
    for (let y = seasonYear - 10; y <= seasonYear; y++) {
      const m = byYear[y]; if (!m) continue;
      let acc = 0, alive = true;
      perYear[y] = SEASON_MD.map((md) => {
        const r = m.get(md);
        if (!r || !alive) { alive = false; return null; }
        acc += key === "p" ? r.p : gddOf(r.tmax, r.tmin, 0);
        return { v: acc, fc: r.fc };
      });
    }
    return SEASON_MD.map((md, k) => {
      const hist = past.map((y) => perYear[y.year]?.[k]?.v).filter((v) => v != null);
      const cur = perYear[seasonYear]?.[k];
      const row = { md, label: mdLabel(md) };
      if (hist.length) {
        row.avg = sum(hist) / hist.length;
        row.band = [Math.min(...hist), Math.max(...hist)];
      }
      if (cur) { if (cur.fc) row.fcst = cur.v; else row.cur = cur.v; }
      return row;
    }).map((row, k, arr) => { // прогнозын шугам хэмжилтийн төгсгөлөөс эхлэх
      if (row.cur != null && arr[k + 1]?.fcst != null) row.fcst = row.cur;
      return row;
    });
  };

  // Хярууны статистик
  const springDoys = past.map((y) => y.lastSpring && mdToDoy(y.lastSpring)).filter(Boolean).sort((a, b) => a - b);
  const autumnDoys = past.map((y) => y.firstAutumn && mdToDoy(y.firstAutumn)).filter(Boolean).sort((a, b) => a - b);
  const pct = (arr, q) => (arr.length ? arr[Math.min(arr.length - 1, Math.max(0, Math.ceil(q * arr.length) - 1))] : null);
  const mean = (arr) => (arr.length ? sum(arr) / arr.length : null);
  const avgKey = (k) => mean(past.map((y) => y[k]).filter((v) => v != null));

  return {
    years, past,
    precipCurve: curve("p"), gddCurve: curve("g"),
    norm: { gdd0: avgKey("gdd0"), gdd5: avgKey("gdd5"), active10: avgKey("active10"), p: avgKey("p"), et0: avgKey("et0"), frostFree: avgKey("frostFree"), hotDays: avgKey("hotDays") },
    frost: {
      springAvg: springDoys.length ? doyToMd(mean(springDoys)) : null,
      springLate: springDoys.length ? doyToMd(springDoys[springDoys.length - 1]) : null,
      spring80: springDoys.length ? doyToMd(pct(springDoys, 0.8)) : null,
      autumnAvg: autumnDoys.length ? doyToMd(mean(autumnDoys)) : null,
      autumnEarly: autumnDoys.length ? doyToMd(autumnDoys[0]) : null,
      autumn20: autumnDoys.length ? doyToMd(pct(autumnDoys, 0.2)) : null,
      n: past.length,
    },
  };
}

// Өдөр бүрийн уур амьсгалын дундаж GDD (прогнозоос цааших хугацааг таамаглахад)
export function climDailyGdd(series, seasonYear, base) {
  const acc = {};
  series.forEach((r) => {
    const y = Number(r.date.slice(0, 4));
    if (r.fc || y >= seasonYear || y < seasonYear - 10) return;
    const md = r.date.slice(5);
    (acc[md] = acc[md] || []).push(gddOf(r.tmax, r.tmin, base));
  });
  const out = {};
  Object.entries(acc).forEach(([md, a]) => { out[md] = sum(a) / a.length; });
  return out;
}

/* Хуанлийн үе шат (тарьснаас хойших хоног)-ыг тухайн байршлын өмнөх 10 жилийн дундаж
   GDD руу хөрвүүлнэ: «хэвийн жил энэ хоногт хэдэн GDD хуримтлагддаг вэ». Ингэснээр
   босго нь ферм бүрийн уур амьсгалд автоматаар тохирно. 3-аас цөөн жил бол нөөц утга. */
export function calibrateThermal(field, series, seasonYear) {
  const th = THERMAL[field.crop] || THERMAL.buudai;
  const cal = field.growth?.stages;
  const harvestDas = field.growth?.harvestDas ?? th.calDays;
  if (!cal?.length) return { ...th, calibrated: false, years: 0 };
  const byDate = new Map(series.map((r) => [r.date, r]));
  const marks = [...cal.map((s) => s.from), harvestDas];
  const acc = marks.map(() => []);
  for (let y = seasonYear - 10; y < seasonYear; y++) {
    const sown = y + "-" + field.sown;
    const cum = [0];
    for (let d = 0; d < harvestDas; d++) {
      const r = byDate.get(addDaysIso(sown, d));
      if (!r || r.fc) break;
      cum.push(cum[d] + gddOf(r.tmax, r.tmin, th.base));
    }
    if (cum.length <= harvestDas) continue; // бүрэн бус жил
    marks.forEach((d, i) => acc[i].push(cum[d]));
  }
  const n = acc[0].length;
  if (n < 3) return { ...th, calibrated: false, years: n };
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  return {
    base: th.base, calDays: harvestDas, calibrated: true, years: n,
    maturity: mean(acc[acc.length - 1]),
    stages: cal.map((s, i) => ({ key: s.key, label: s.label, gdd: mean(acc[i]) })),
  };
}

// Талбай бүрийн дулааны нийлбэр, үе шат, боловсрох огноо (хэмжилт → прогноз → уур амьсгалын дундаж)
export function fieldThermal(field, series, seasonYear, todayIso) {
  const th = calibrateThermal(field, series, seasonYear);
  const sownIso = seasonYear + "-" + field.sown;
  const calHarvest = addDaysIso(sownIso, th.calDays);
  if (todayIso < sownIso) return { pre: true, sownIso, calHarvest, cal: th, gdd: 0, stage: { idx: -1, key: "pre", label: "Тарилтын өмнө", pct: 0 }, reached: {} };
  const clim = climDailyGdd(series, seasonYear, th.base);
  let gdd = 0, gddNow = 0, maturity = null;
  const reached = {};
  const mark = (iso, src) => {
    th.stages.forEach((s) => { if (!reached[s.key] && gdd >= s.gdd) reached[s.key] = { date: iso, src }; });
    if (!maturity && gdd >= th.maturity) maturity = { date: iso, src };
  };
  let lastIso = sownIso;
  series.forEach((r) => {
    if (r.date < sownIso) return;
    gdd += gddOf(r.tmax, r.tmin, th.base);
    if (r.date < todayIso) gddNow = gdd;
    mark(r.date, r.fc ? "fc" : "obs");
    lastIso = r.date;
  });
  // Прогноз дууссаны дараа уур амьсгалын дунджаар үргэлжлүүлнэ (10/15 хүртэл)
  let iso = addDaysIso(lastIso, 1);
  const stop = seasonYear + "-10-15";
  while (!maturity && iso <= stop) {
    gdd += clim[iso.slice(5)] ?? 0;
    mark(iso, "clim");
    iso = addDaysIso(iso, 1);
  }
  return {
    pre: false, sownIso, calHarvest, cal: th, gdd: gddNow, stage: thermalStage(th, gddNow), reached, maturity,
    offset: maturity ? daysBetween(calHarvest, maturity.date) : null, // + = хуанлиас хоцорсон
  };
}
