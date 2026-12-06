import React, { useState, useMemo, useEffect } from "react";
import {
  ComposedChart, Line, Bar, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";
import {
  LayoutDashboard, Clock, SprayCan, CloudHail, Bug, Tractor, History, RefreshCw, Loader2, AlertTriangle,
  MapPin, Thermometer, Droplets, Wind, Gauge, Snowflake, Sun, CloudRain, ShieldCheck, Sprout, Navigation,
  Sunrise, Info,
} from "lucide-react";
import { t, mono, sans, fmt, Card } from "../ui.jsx";
import * as M from "./agroMet.js";
import { WX_CSS, C, SUIT, SubTabs, Title, Sub, Tile, Legend, Chip, tipStyle, axisTick } from "./wxui.jsx";
import { HourlyPanel, SprayPanel, RiskPanel, DiseasePanel, PlannerPanel, SeasonPanel } from "./panels.jsx";

/* ═══════════════════════  АГРО ЦАГ АГААРЫН СИСТЕМ  ═══════════════════════
   Open-Meteo (API түлхүүргүй): 16 хоногийн цагийн прогноз + өнгөрсөн 10 хоног +
   10 жилийн ERA5 архив. Талбай тус бүрийн координат, үе шатаар эрсдэлийг тооцно. */

const LOC_KEY = "agroconsole.wx.loc";
const cache = new Map(); // "lat,lng" → { fc, fcAt, arch, archAt, archYear }
const FC_TTL = 15 * 60e3, ARCH_TTL = 6 * 3600e3;

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}

const TONE = {
  crit: { c: t.clay, bg: t.clayLt, label: "Яаралтай" },
  warn: { c: t.wheat, bg: t.wheatLt, label: "Анхаар" },
  ok: { c: t.green, bg: t.greenLt, label: "Мэдээлэл" },
};

export default function AgroWeather({ D }) {
  const [tab, setTab] = useState("overview");
  const [locKey, setLocKey] = useState(() => { try { return localStorage.getItem(LOC_KEY) || "farm"; } catch (e) { return "farm"; } });
  const [fc, setFc] = useState(null);
  const [arch, setArch] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [archErr, setArchErr] = useState("");
  const [tick, setTick] = useState(0);
  const [fetchedAt, setFetchedAt] = useState(null);

  // Байршлын сонголт: фермийн дундаж төв эсвэл талбай тус бүр
  const locs = useMemo(() => {
    const g = D.filter((f) => f.lat != null && f.lng != null);
    const farm = g.length
      ? { key: "farm", label: "Ферм (талбайнуудын төв)", lat: g.reduce((s, f) => s + f.lat, 0) / g.length, lng: g.reduce((s, f) => s + f.lng, 0) / g.length }
      : { key: "farm", label: "Сэлэнгэ/Дархан бүс", lat: 49.62, lng: 105.9 };
    return [farm, ...g.map((f) => ({ key: f.id, label: f.id + " · " + f.c.short + " · " + fmt(f.ha) + " га", lat: f.lat, lng: f.lng }))];
  }, [D]);
  const loc = locs.find((l) => l.key === locKey) || locs[0];
  useEffect(() => { try { localStorage.setItem(LOC_KEY, loc.key); } catch (e) { /* хаалттай */ } }, [loc.key]);

  const browserToday = M.isoOf(new Date());
  const seasonYear = M.seasonYearOf(fc?.current?.time?.slice(0, 10) || browserToday);

  useEffect(() => {
    let alive = true;
    const lat = loc.lat.toFixed(2), lng = loc.lng.toFixed(2), key = lat + "," + lng;
    const hit = cache.get(key) || {};
    const now = Date.now();
    const needFc = tick > 0 || !hit.fc || now - hit.fcAt > FC_TTL;
    const needArch = !hit.arch || now - hit.archAt > ARCH_TTL || hit.archYear !== seasonYear;
    setErr(""); setArchErr("");
    if (!needFc) { setFc(hit.fc); setFetchedAt(hit.fcAt); }
    if (!needArch) setArch(hit.arch);
    if (!needFc && !needArch) return;
    setBusy(true);
    const base = "latitude=" + lat + "&longitude=" + lng + "&timezone=Asia%2FUlaanbaatar";
    const jobs = [];
    if (needFc) jobs.push(getJSON("https://api.open-meteo.com/v1/forecast?" + base +
      "&current=" + M.FC_CURRENT + "&hourly=" + M.FC_HOURLY + "&daily=" + M.FC_DAILY +
      "&past_days=10&forecast_days=16&wind_speed_unit=ms")
      .then((j) => { cache.set(key, { ...(cache.get(key) || {}), fc: j, fcAt: Date.now() }); if (alive) { setFc(j); setFetchedAt(Date.now()); } })
      .catch(() => { if (alive) setErr("Прогноз татахад алдаа гарлаа. Интернэт холболтоо шалгаад «Шинэчлэх»-ийг дарна уу."); }));
    if (needArch) jobs.push(getJSON("https://archive-api.open-meteo.com/v1/archive?" + base +
      "&start_date=" + (seasonYear - 10) + "-03-01&end_date=" + M.addDaysIso(browserToday, -1) +
      "&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,et0_fao_evapotranspiration")
      .then((j) => { cache.set(key, { ...(cache.get(key) || {}), arch: j, archAt: Date.now(), archYear: seasonYear }); if (alive) setArch(j); })
      .catch(() => { if (alive) setArchErr("10 жилийн архив татаж чадсангүй — улирлын харьцуулалт түр харагдахгүй."); }));
    Promise.all(jobs).finally(() => { if (alive) setBusy(false); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.lat, loc.lng, tick, seasonYear]);

  /* ─── Прогнозын загвар: цаг/өдөр бүрийн агро үзүүлэлт ─── */
  const m = useMemo(() => {
    if (!fc?.hourly || !fc?.daily) return null;
    const nowStr = fc.current?.time || browserToday + "T12:00";
    const today = nowStr.slice(0, 10);
    const hours = M.rateSprayHours(M.buildHours(fc));
    const days = M.buildDays(fc, hours);
    days.forEach((d, i) => {
      d.rain7 = days.slice(Math.max(0, i - 7), i).reduce((s, x) => s + x.p, 0);
      d.spray = M.sprayWindows(d.hours.filter((h) => h.hour >= 5 && h.hour <= 21));
      d.hail = M.hailRisk(d);
      d.frost = M.frostDay(d);
      d.dis = M.diseaseDay(d);
    });
    days.forEach((d, i) => { d.ops = M.opsForDay(days, i); });
    const ti = Math.max(0, days.findIndex((d) => d.date === today));
    const hi = Math.max(0, hours.findIndex((h) => h.time === nowStr.slice(0, 13) + ":00"));
    return { nowStr, today, hours, hi, days, ti, future: days.slice(ti), past: days.slice(0, ti), cur: fc.current, nowH: hours[hi] };
  }, [fc, browserToday]);

  /* ─── Улирлын цуврал + талбай бүрийн дулааны нийлбэр ─── */
  const series = useMemo(() => (m ? M.mergeDaily(arch, fc, m.today) : null), [arch, fc, m]);
  const clim = useMemo(() => {
    if (!arch || !series) return null;
    const sowns = D.map((f) => f.sown).sort();
    return M.climate(series, seasonYear, sowns[Math.floor(sowns.length / 2)] || "05-10");
  }, [arch, series, seasonYear, D]);
  const thermal = useMemo(() => {
    if (!arch || !series || !m) return null;
    return Object.fromEntries(D.map((f) => [f.id, M.fieldThermal(f, series, seasonYear, m.today)]));
  }, [arch, series, m, D, seasonYear]);

  // Талбайн одоогийн үе шат — архив байвал дулааны нийлбэрээр, үгүй бол хуанлиар
  const fctx = useMemo(() => D.map((f) => {
    const th = thermal?.[f.id];
    if (th) return { id: f.id, crop: f.crop, short: f.c.short, ha: f.ha, sown: f.sown, stageKey: th.stage.key,
      stageLabel: th.stage.label, active: !th.pre && th.stage.key !== "done", src: "GDD", th };
    const g = f.growth;
    const active = g.idx >= 0 && g.idx < g.stages.length;
    return { id: f.id, crop: f.crop, short: f.c.short, ha: f.ha, sown: f.sown,
      stageKey: active ? g.stages[g.idx].key : g.idx < 0 ? "pre" : "done", stageLabel: g.label, active, src: "хуанли" };
  }), [D, thermal]);

  const alerts = useMemo(() => (m ? buildAlerts(m, fctx) : []), [m, fctx]);
  const nCrit = alerts.filter((a) => a.tone === "crit").length;

  const TABS = [
    { k: "overview", label: "Тойм", icon: LayoutDashboard, badge: nCrit || null },
    { k: "hourly", label: "Цагийн прогноз", icon: Clock },
    { k: "spray", label: "Шүршилтийн цонх", icon: SprayCan },
    { k: "risk", label: "Хяруу · Мөндөр · Халуун", icon: CloudHail },
    { k: "disease", label: "Өвчний эрсдэл", icon: Bug },
    { k: "plan", label: "Ажлын төлөвлөгч", icon: Tractor },
    { k: "season", label: "Улирал · Уур амьсгал", icon: History },
  ];

  return (
    <div className="flex" style={{ flexDirection: "column", gap: 16 }}>
      <style>{WX_CSS}</style>
      <Header loc={loc} locs={locs} setLocKey={setLocKey} m={m} busy={busy} fetchedAt={fetchedAt}
        reload={() => setTick((x) => x + 1)} />

      {err && <Banner tone="crit" icon={AlertTriangle} text={err} />}
      {busy && !m && (
        <Card>
          <div className="flex items-center justify-center" style={{ gap: 8, color: t.sub, fontSize: 13, padding: 30 }}>
            <Loader2 size={16} className="spin" /> Open-Meteo-оос 16 хоногийн цагийн прогноз, 10 жилийн архив татаж байна...
          </div>
        </Card>
      )}

      {m && (
        <>
          <SubTabs tabs={TABS} value={tab} onChange={setTab} />
          {tab === "overview" && <Overview m={m} alerts={alerts} fctx={fctx} go={setTab} />}
          {tab === "hourly" && <HourlyPanel m={m} />}
          {tab === "spray" && <SprayPanel m={m} fctx={fctx} />}
          {tab === "risk" && <RiskPanel m={m} fctx={fctx} />}
          {tab === "disease" && <DiseasePanel m={m} fctx={fctx} />}
          {tab === "plan" && <PlannerPanel m={m} />}
          {tab === "season" && <SeasonPanel m={m} clim={clim} fctx={fctx} seasonYear={seasonYear} archErr={archErr} loading={busy && !arch} />}
        </>
      )}

      <div style={{ fontSize: 10.5, fontFamily: mono, color: t.muted, lineHeight: 1.6 }}>
        Эх сурвалж: Open-Meteo (ECMWF/GFS/ICON загваруудын нэгдэл, ERA5 архив) · координат {loc.lat.toFixed(3)}, {loc.lng.toFixed(3)}.
        Эрсдэлийн загвар, босго утгууд нь агрономийн ерөнхий эх сурвалжид тулгуурласан ойролцоо тооцоо — бодит шийдвэрт
        орон нутгийн цаг уурын станц, талбайн үзлэг, агрономичийн зөвлөгөөг хамт ашиглана.
      </div>
    </div>
  );
}

/* ─────────────  Толгой: байршил + одоогийн нөхцөл  ───────────── */
function Header({ loc, locs, setLocKey, m, busy, fetchedAt, reload }) {
  const cur = m?.cur, h = m?.nowH;
  const [desc, emo] = cur ? M.wmo(cur.weather_code) : ["Ачааллаж байна...", "🌡️"];
  const sprayNow = h ? SUIT[h.spray] : null;
  const freeze = h ? [["0", h.st0], ["6", h.st6], ["18", h.st18], ["54", h.st54]].filter(([, v]) => v != null && v <= 0).pop() : null;
  return (
    <Card>
      <div className="flex items-center justify-between" style={{ flexWrap: "wrap", gap: 14 }}>
        <div className="flex items-center" style={{ gap: 12, minWidth: 0 }}>
          <div style={{ fontSize: 38, lineHeight: 1 }}>{emo}</div>
          <div style={{ minWidth: 0 }}>
            <div className="flex items-center" style={{ gap: 6, flexWrap: "wrap" }}>
              <MapPin size={14} color={t.green} />
              <select value={loc.key} onChange={(e) => setLocKey(e.target.value)} aria-label="Байршил сонгох"
                style={{ fontFamily: sans, fontSize: 14, fontWeight: 700, color: t.ink, background: "transparent",
                  border: `1px solid ${t.line}`, borderRadius: 8, padding: "4px 8px", maxWidth: 260 }}>
                {locs.map((l) => <option key={l.key} value={l.key}>{l.label}</option>)}
              </select>
            </div>
            <div style={{ fontSize: 12, color: t.muted, fontFamily: mono, marginTop: 4 }}>
              {desc}{cur && " · мэдрэгдэх " + fmt(cur.apparent_temperature, 0) + "° · үүл " + fmt(cur.cloud_cover) + "%"}
              {fetchedAt && " · " + new Date(fetchedAt).toTimeString().slice(0, 5) + "-д шинэчилсэн"}
            </div>
          </div>
        </div>
        <button onClick={reload} disabled={busy} className="flex items-center" style={{ gap: 6,
          padding: "8px 12px", borderRadius: 9, border: `1px solid ${t.line}`, background: t.panel2,
          color: t.green, fontFamily: sans, fontSize: 12.5, fontWeight: 600, cursor: busy ? "default" : "pointer" }}>
          <RefreshCw size={13} className={busy ? "spin" : ""} /> Шинэчлэх
        </button>
      </div>
      {cur && h && (
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(118px,1fr))", gap: 10, marginTop: 14 }}>
          <Now icon={Thermometer} c={C.temp} v={fmt(cur.temperature_2m, 1) + "°"} l={"Агаар · шүүдэр " + fmt(cur.dew_point_2m, 0) + "°"} />
          <Now icon={Droplets} c={C.rain} v={fmt(cur.relative_humidity_2m) + "%"} l={"Чийгшил · тунадас " + fmt(cur.precipitation, 1) + "мм"} />
          <Now icon={Wind} c={C.wind} v={fmt(cur.wind_speed_10m, 1) + " м/с"}
            l={<span className="flex items-center" style={{ gap: 3 }}>
              <Navigation size={10} style={{ transform: `rotate(${(cur.wind_direction_10m ?? 0) + 180}deg)` }} />
              {M.windDir(cur.wind_direction_10m)} · шуурга {fmt(cur.wind_gusts_10m, 0)}</span>} />
          <Now icon={Gauge} c={t.sub} v={fmt(cur.pressure_msl, 0)} l="Даралт, гПа" />
          <Now icon={SprayCan} c={sprayNow.c} v={"ΔT " + fmt(h.dT ?? 0, 1)} l={sprayNow.sym + " Шүршилт: " + sprayNow.label.toLowerCase()} />
          <Now icon={Sprout} c={t.olive} v={h.st6 != null ? fmt(h.st6, 1) + "°" : "—"}
            l={freeze ? "Хөрс 6см · " + freeze[0] + " см хүртэл хөлдсөн" : "Хөрсний темп. 6 см"} />
        </div>
      )}
    </Card>
  );
}
const Now = ({ icon: I, c, v, l }) => (
  <div style={{ background: t.panel2, borderRadius: 10, padding: "9px 11px", minWidth: 0 }}>
    <div className="flex items-center" style={{ gap: 6 }}>
      <I size={14} color={c} />
      <span style={{ fontFamily: mono, fontWeight: 700, fontSize: 15, color: t.ink }}>{v}</span>
    </div>
    <div style={{ fontSize: 10.5, color: t.muted, marginTop: 3, lineHeight: 1.3 }}>{l}</div>
  </div>
);

const Banner = ({ tone, icon: I, text, title }) => (
  <div className="flex" style={{ gap: 11, background: TONE[tone].bg, borderRadius: 10, padding: "11px 13px",
    borderLeft: `3px solid ${TONE[tone].c}` }}>
    <I size={16} color={TONE[tone].c} style={{ flexShrink: 0, marginTop: 1 }} />
    <div>
      {title && <div style={{ fontSize: 12.5, fontWeight: 600, color: t.ink }}>{title}</div>}
      <div style={{ fontSize: 11.5, color: t.sub, marginTop: title ? 2 : 0, lineHeight: 1.5 }}>{text}</div>
    </div>
  </div>
);

/* ─────────────  Анхааруулга нэгтгэгч  ───────────── */
function buildAlerts(m, fctx) {
  const A = [];
  const F = m.future;
  const near = F.slice(0, 7);
  const lbl = (d) => M.dayName(d.date, m.today) + " " + M.shortDate(d.date);
  const month = Number(m.today.slice(5, 7));
  const active = fctx.filter((f) => f.active);

  // 1. Үе шатанд тохирсон хярууны гэмтэл
  const frostHits = {};
  active.forEach((f) => {
    const crit = M.FROST_CRIT[f.crop]?.[f.stageKey];
    if (crit == null) return;
    near.forEach((d) => {
      if (d.tmin <= crit + 1) (frostHits[d.date] = frostHits[d.date] || { d, list: [], dmg: false }).list.push(f.id);
      if (d.tmin <= crit) frostHits[d.date].dmg = true;
    });
  });
  Object.values(frostHits).forEach(({ d, list, dmg }) => A.push({ tone: dmg ? "crit" : "warn", icon: Snowflake,
    title: (dmg ? "Хярууны гэмтэл" : "Хярууны эрсдэл") + " · " + lbl(d) + " · " + fmt(d.tmin, 1) + "°",
    text: list.join(", ") + " талбай одоогийн үе шатандаа гэмтэх босгод " + (dmg ? "хүрнэ" : "ойртоно") +
      ". Өмнөх орой утаа/усалгаа, хярууны дараа 3–5 хоногт ургамлын өсөлтийн цэгийг шалга." }));
  // Ургамалгүй ч тариалалтын улиралд энгийн хяруу
  if (!active.length && month >= 4 && month <= 9) {
    const fr = near.filter((d) => d.tmin <= 0);
    if (fr.length) A.push({ tone: "warn", icon: Snowflake, title: "Хяруу " + fr.length + " өдөр",
      text: fr.map((d) => lbl(d) + " (" + fmt(d.tmin, 0) + "°)").join(", ") + " — тариалалтын хугацаа, соёололтыг тооцож төлөвлө." });
  }

  // 2. Мөндөр / аянга
  near.filter((d) => d.hail.lvl >= 2).forEach((d) => A.push({ tone: d.hail.lvl === 3 ? "crit" : "warn", icon: CloudHail,
    title: (d.hail.hailCode ? "Мөндөртэй аянга" : d.hail.lvl === 3 ? "Мөндрийн өндөр эрсдэл" : "Аянга, аадрын эрсдэл") + " · " + lbl(d),
    text: "CAPE " + fmt(d.hail.cape) + " J/kg" + (d.hail.li != null ? ", LI " + fmt(d.hail.li, 1) : "") +
      (active.length ? ". Даатгалын баримт бүрдүүлэхэд талбайн зургийг өмнө нь авч хадгал; техникийг саравчинд оруул." : ". Техник, агуулахаа хамгаал.") }));

  // 3. Цэцэглэлтийн халуун стресс
  active.forEach((f) => {
    const crit = M.HEAT_CRIT[f.crop]?.[f.stageKey];
    if (crit == null) return;
    const hot = near.filter((d) => d.tmax >= crit);
    if (hot.length) A.push({ tone: "warn", icon: Sun, title: "Халуун стресс · " + f.id + " (" + f.stageLabel.toLowerCase() + ")",
      text: hot.map((d) => lbl(d) + " " + fmt(d.tmax, 0) + "°").join(", ") + " — " + crit + "°-аас дээш тоосжилт, үр суулт буурна. Усалгаатай бол өглөө эрт усал." });
  });

  // 4. Өвчний өндөр эрсдэл (одоо мэдрэг үе шаттай талбайд)
  M.DISEASES.forEach((ds) => {
    const fl = active.filter((f) => f.crop === ds.crop && ds.stages.includes(f.stageKey));
    if (!fl.length) return;
    const hi = F.slice(0, 5).filter((d) => d.dis[ds.key].lvl >= 3);
    if (hi.length) A.push({ tone: "warn", icon: Bug, title: ds.label + " — өндөр эрсдэл " + hi.length + " өдөр",
      text: hi.map(lbl).join(", ") + " · " + fl.map((f) => f.id).join(", ") + " талбай. " + ds.rule + "." , go: "disease" });
  });

  // 5. Их тунадас, хүчтэй салхи, хэт хүйтэн, цасан шуурга
  near.filter((d) => d.p >= 20).forEach((d) => A.push({ tone: d.p >= 40 ? "crit" : "warn", icon: CloudRain,
    title: "Их тунадас · " + lbl(d) + " · " + fmt(d.p, 0) + " мм",
    text: "Үер, хөрсний угаалга, техник шигдэх эрсдэл. Бордоо, шүршилтийг хойшлуул." }));
  near.filter((d) => d.wg >= 18).forEach((d) => A.push({ tone: d.wg >= 25 ? "crit" : "warn", icon: Wind,
    title: "Хүчтэй салхи · " + lbl(d) + " · шуурга " + fmt(d.wg, 0) + " м/с",
    text: d.snow >= 1 ? "Цасан шуурга (" + fmt(d.snow, 1) + " см цас) — зам хаагдах, мал, техникийн аюулгүй байдлыг хангах."
      : "Хөрсний салхины элэгдэл, шүршилт хийхгүй; агуулах, саравчны дээврийг шалга." }));
  near.filter((d) => d.tmin <= -30).forEach((d) => A.push({ tone: d.tmin <= -35 ? "crit" : "warn", icon: Snowflake,
    title: "Хэт хүйтэн · " + lbl(d) + " · " + fmt(d.tmin, 0) + "°",
    text: "Техникийн аккумлятор, түлш (өвлийн дизель), агуулахын үр/бордооны хадгалалтыг шалга." }));

  // 6. Усны баланс (улиралд)
  if (month >= 5 && month <= 8) {
    const P = F.reduce((s, d) => s + d.p, 0), E = F.reduce((s, d) => s + d.et0, 0);
    if (P - E < -40) A.push({ tone: "warn", icon: Droplets, title: "Хуурайшилт: 16 хоногийн баланс " + fmt(P - E, 0) + " мм",
      text: "Тунадас " + fmt(P, 0) + " мм, ууршилт (ET₀) " + fmt(E, 0) + " мм. «Ган · Хөрсний чийг» цэсээс хөрсний нөөцийг шалга." });
  }

  // 7. Шүршилтийн боломж (улиралд)
  if (active.length || (month >= 5 && month <= 8)) {
    const good = near.filter((d) => d.spray.good >= 4);
    A.push({ tone: good.length ? "ok" : "warn", icon: SprayCan,
      title: good.length ? "Шүршилтийн тохиромжтой өдрүүд" : "Ирэх 7 хоногт шүршилтийн цонх хомс",
      text: good.length ? good.map((d) => lbl(d) + " " + d.spray.best.label).join(" · ") : "Салхи, бороо, ΔT-ийн нөхцөл хангагдахгүй байна — цагаар нь «Шүршилтийн цонх»-оос харна уу.",
      go: "spray" });
  }

  if (!A.some((a) => a.tone !== "ok"))
    A.unshift({ tone: "ok", icon: ShieldCheck, title: "Ирэх 7 хоногт онцгой эрсдэл илрээгүй",
      text: "Хяруу, мөндөр, их бороо, хүчтэй салхины босго давахгүй байна." });
  const order = { crit: 0, warn: 1, ok: 2 };
  return A.sort((a, b) => order[a.tone] - order[b.tone]);
}

/* ─────────────  Тойм  ───────────── */
function Overview({ m, alerts, fctx, go }) {
  const F = m.future;
  const active = fctx.filter((f) => f.active);
  const month = Number(m.today.slice(5, 7));
  const frostMatters = month >= 4 && month <= 10; // өвөл хяруу өдөр бүр — тэмдэглэх утгагүй
  const P = F.reduce((s, d) => s + d.p, 0), E = F.reduce((s, d) => s + d.et0, 0);
  const snowTot = F.reduce((s, d) => s + d.snow, 0);
  const h = m.nowH;

  const chart = F.map((d) => ({
    name: M.shortDate(d.date), tmax: +d.tmax.toFixed(1), tmin: +d.tmin.toFixed(1), range: [+d.tmin.toFixed(1), +d.tmax.toFixed(1)],
    p: +d.p.toFixed(1), et0: +d.et0.toFixed(1),
  }));

  return (
    <div className="flex" style={{ flexDirection: "column", gap: 16 }}>
      {!active.length && (
        <Banner tone="ok" icon={Info}
          title={month >= 10 || month <= 3 ? "Улирлын бус үе — талбайд ургамалгүй" : "Талбайд идэвхтэй ургамал алга"}
          text={(month >= 10 || month <= 3
            ? "Өвлийн нөхцөл (хүйтэн, цас, хөрсний хөлдөлт)-ийг хянаж, ирэх улирлын бэлтгэлээ «Улирал · Уур амьсгал» цэсний 10 жилийн хярууны статистикаар төлөвлөнө үү. "
            : "Тарилтын өмнөх эсвэл хураалтын дараах үе. ")
            + "Өвчин, үе шатны хярууны загварууд тарилтын дараа автоматаар идэвхжинэ."} />
      )}

      {/* Анхааруулга */}
      <Card>
        <Title icon={AlertTriangle}>Агро анхааруулга</Title>
        <div className="flex" style={{ flexDirection: "column", gap: 9 }}>
          {alerts.map((a, i) => (
            <div key={i} className="flex" style={{ gap: 11, background: TONE[a.tone].bg, borderRadius: 10,
              padding: "11px 13px", borderLeft: `3px solid ${TONE[a.tone].c}` }}>
              <a.icon size={16} color={TONE[a.tone].c} style={{ flexShrink: 0, marginTop: 1 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="flex items-center" style={{ gap: 8, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: t.ink }}>{a.title}</span>
                  <Chip c={TONE[a.tone].c} bg={t.panel}>{TONE[a.tone].label}</Chip>
                </div>
                <div style={{ fontSize: 11.5, color: t.sub, marginTop: 3, lineHeight: 1.5 }}>{a.text}</div>
              </div>
              {a.go && (
                <button onClick={() => go(a.go)} style={{ alignSelf: "center", border: `1px solid ${t.line}`, background: t.panel,
                  color: t.green, borderRadius: 8, padding: "5px 10px", fontSize: 11.5, fontWeight: 600, cursor: "pointer", fontFamily: sans, whiteSpace: "nowrap" }}>
                  Дэлгэрэнгүй
                </button>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* 16 хоногийн хураангуй */}
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10 }}>
        <Tile icon={CloudRain} c={C.rain} label="16 хоногийн тунадас" value={fmt(P, 1)} unit="мм"
          note={snowTot >= 0.5 ? "үүнээс цас ≈ " + fmt(snowTot, 1) + " см" : F.filter((d) => d.p >= 1).length + " өдөр ≥1 мм"} />
        <Tile icon={Sun} c={C.et} label="Ууршилт ET₀ (FAO-56)" value={fmt(E, 1)} unit="мм"
          note={"Баланс P − ET₀: " + fmt(P - E, 0) + " мм"} tone={P - E < -30 ? t.clay : t.muted} />
        <Tile icon={Snowflake} c={C.rain} label="Хяруутай өдөр (≤0°)" value={F.filter((d) => d.tmin <= 0).length} unit="өдөр"
          note={"Хамгийн бага " + fmt(Math.min(...F.map((d) => d.tmin)), 1) + "°"} />
        <Tile icon={SprayCan} c={t.green} label="Шүршилтэд тохиромжтой" value={F.filter((d) => d.spray.good >= 4).length} unit="өдөр"
          note={"нийт " + F.reduce((s, d) => s + d.spray.good, 0) + " цаг (05–21 цаг)"} />
        <Tile icon={CloudHail} c={t.clay} label="Мөндөр/аянгын эрсдэл" value={F.filter((d) => d.hail.lvl >= 2).length} unit="өдөр"
          note={"CAPE дээд " + fmt(Math.max(...F.map((d) => d.hail.cape))) + " J/kg"} />
        <Tile icon={Sunrise} c={C.et} label="Нар мандах · жаргах" value={F[0].sunrise} unit={"– " + F[0].sunset}
          note={"Өдрийн урт " + fmt(F[0].dayl, 1) + " ц · нартай " + fmt(F[0].sun, 1) + " ц"} />
      </div>

      {/* Өдрийн картууд */}
      <div className="wx-scroll">
        <div className="flex" style={{ gap: 8, paddingBottom: 4 }}>
          {F.map((d) => {
            const [desc, emo] = M.wmo(d.code);
            return (
              <div key={d.date} title={desc} style={{ flex: "0 0 92px", background: t.panel, borderRadius: 12, padding: "10px 9px",
                border: `1px solid ${(frostMatters && d.frost.lvl >= 2) || d.hail.lvl >= 2 ? t.clay : d.date === m.today ? t.green : t.line}` }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: d.date === m.today ? t.green : t.sub }}>{M.dayName(d.date, m.today)}</div>
                <div style={{ fontSize: 10, color: t.muted, fontFamily: mono }}>{M.shortDate(d.date)}</div>
                <div style={{ fontSize: 24, margin: "4px 0" }}>{emo}</div>
                <div style={{ fontFamily: mono, fontSize: 13 }}>
                  <b style={{ color: t.ink }}>{fmt(d.tmax, 0)}°</b>{" "}
                  <span style={{ color: d.tmin <= 0 ? t.clay : t.muted, fontSize: 11.5 }}>{fmt(d.tmin, 0)}°</span>
                </div>
                <div style={{ fontSize: 10, fontFamily: mono, color: t.sub, marginTop: 3 }}>
                  {fmt(d.p, 1)}мм{d.pp != null ? " · " + d.pp + "%" : ""}
                </div>
                <div style={{ fontSize: 10, fontFamily: mono, color: t.sub }}>{fmt(d.ws, 0)} м/с {M.windDir(d.wd)}</div>
                <div className="flex" style={{ gap: 3, marginTop: 5, flexWrap: "wrap" }}>
                  {frostMatters && d.frost.lvl >= 2 && <Chip c={t.clay} bg={t.clayLt} title="Хяруу">❄</Chip>}
                  {d.hail.lvl >= 2 && <Chip c={t.clay} bg={t.clayLt} title={"Мөндөр/аянга: " + d.hail.label}>⛈</Chip>}
                  {d.spray.good >= 4 && <Chip c={t.green} bg={t.greenLt} title={"Шүршилт " + d.spray.best?.label}>✓{d.spray.good}ц</Chip>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Графикууд — нэг тэнхлэг бүхий хоёр тусдаа график */}
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))", gap: 16 }}>
        <Card>
          <Title icon={Thermometer}>Температур, 16 хоног</Title>
          <Legend items={[{ c: C.temp, label: "Их (өдөр)" }, { c: C.rain, label: "Бага (шөнө)", dash: true }, { c: C.band, label: "Хэлбэлзэл", box: true }]} />
          <ResponsiveContainer width="100%" height={220}>
            <ComposedChart data={chart} margin={{ left: -18, right: 8, top: 4 }}>
              <CartesianGrid strokeDasharray="2 4" stroke={t.line} vertical={false} />
              <XAxis dataKey="name" tick={axisTick} axisLine={false} tickLine={false} interval={1} />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} unit="°" />
              <Tooltip contentStyle={tipStyle} formatter={(v, n) => [Array.isArray(v) ? v[0] + "…" + v[1] + "°" : v + "°", n]} />
              <ReferenceLine y={0} stroke={t.muted} strokeDasharray="3 3" />
              <Area dataKey="range" stroke="none" fill={C.band} name="Хэлбэлзэл" isAnimationActive={false} />
              <Line dataKey="tmax" stroke={C.temp} strokeWidth={2} dot={{ r: 3 }} name="Их" isAnimationActive={false} />
              <Line dataKey="tmin" stroke={C.rain} strokeWidth={2} strokeDasharray="5 3" dot={{ r: 3 }} name="Бага" isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </Card>
        <Card>
          <Title icon={Droplets}>Тунадас ба ууршилт (мм/өдөр)</Title>
          <Legend items={[{ c: C.rain, label: "Тунадас", box: true }, { c: C.et, label: "Ууршилт ET₀" }]} />
          <ResponsiveContainer width="100%" height={220}>
            <ComposedChart data={chart} margin={{ left: -18, right: 8, top: 4 }}>
              <CartesianGrid strokeDasharray="2 4" stroke={t.line} vertical={false} />
              <XAxis dataKey="name" tick={axisTick} axisLine={false} tickLine={false} interval={1} />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tipStyle} cursor={{ fill: t.panel2 }} formatter={(v, n) => [v + " мм", n]} />
              <Bar dataKey="p" fill={C.rain} radius={[4, 4, 0, 0]} name="Тунадас" maxBarSize={18} isAnimationActive={false} />
              <Line dataKey="et0" stroke={C.et} strokeWidth={2} dot={{ r: 3 }} name="ET₀" isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* Талбайн үе шат */}
      <Card>
        <Title icon={Sprout} right={<span style={{ fontSize: 11, color: t.muted }}>үе шатыг {fctx[0]?.src === "GDD" ? "дулааны нийлбэрээр (GDD)" : "хуанлиар"} тооцсон</span>}>
          Талбайн одоогийн үе шат ба цаг агаарын мэдрэг байдал
        </Title>
        <div className="flex" style={{ gap: 8, flexWrap: "wrap" }}>
          {fctx.map((f) => {
            const crit = M.FROST_CRIT[f.crop]?.[f.stageKey];
            return (
              <div key={f.id} style={{ background: t.panel2, borderRadius: 10, padding: "8px 11px", minWidth: 130, opacity: f.active ? 1 : 0.7 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: t.ink }}>{f.id} <span style={{ fontWeight: 500, color: t.muted }}>· {f.short}</span></div>
                <div style={{ fontSize: 11, color: f.active ? t.green : t.sub, marginTop: 2 }}>{f.stageLabel}</div>
                {f.active && crit != null && <div style={{ fontSize: 10, color: t.muted, fontFamily: mono, marginTop: 2 }}>хяруу ≤ {crit}°</div>}
              </div>
            );
          })}
        </div>
        {h && (
          <div style={{ fontSize: 11, color: t.muted, marginTop: 12, fontFamily: mono, lineHeight: 1.6 }}>
            Хөрсний температур одоо: 0см {fmt(h.st0 ?? 0, 1)}° · 6см {fmt(h.st6 ?? 0, 1)}° · 18см {fmt(h.st18 ?? 0, 1)}° · 54см {fmt(h.st54 ?? 0, 1)}°
            {h.snowD > 0 ? " · цасан бүрхүүл " + fmt(h.snowD * 100, 0) + " см" : ""}
          </div>
        )}
      </Card>
    </div>
  );
}
