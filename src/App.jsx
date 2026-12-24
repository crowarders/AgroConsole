import NdviScout from './NdviScout.jsx';
import React, { useState, useMemo, useEffect } from "react";
import "./fieldwork.css";
import terrainArt from "./agro-growing-field.webp";
import terrainWind from "./agro-wheat-breeze.mp4";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
  RadialBarChart, RadialBar, PolarAngleAxis,
  ComposedChart, Line, Area, ReferenceLine,
} from "recharts";
import {
  LayoutDashboard, Sprout, Droplets, Bug, TrendingUp, Sparkles, AlertTriangle,
  Wheat, Leaf, CheckCircle2, Loader2, Send, Beaker, CloudRain, MapPin, Ruler,
  Plane, Upload, Crosshair, MapPinned, X, Settings2, Plus, Trash2, Copy,
  Snowflake, Wind, Sun, Moon, Thermometer, RefreshCw, Layers, ShieldCheck,
  Coins, Wallet, CalendarDays, Tractor, Scissors, Sprout as SproutIcon, Clock,
} from "lucide-react";

/* ─────────────────────────  ТӨРХ (theme)  ─────────────────────────
   Утгууд нь CSS хувьсагч руу заадаг тул компонентуудыг өөрчлөлгүйгээр
   dark/light хооронд сэлгэнэ. Жинхэнэ өнгөнүүд fieldwork.css-д тодорхойлогдоно. */
const t = {
  bg: "var(--bg)", panel: "var(--panel)", panel2: "var(--panel2)", line: "var(--line)",
  ink: "var(--ink)", sub: "var(--sub)", muted: "var(--muted)",
  green: "var(--green)", greenDk: "var(--greenDk)", greenLt: "var(--greenLt)",
  wheat: "var(--wheat)", wheatLt: "var(--wheatLt)", olive: "var(--olive)",
  clay: "var(--clay)", clayLt: "var(--clayLt)", sky: "var(--sky)",
};
const THEME_KEY = "agroconsole.theme";
const mono = "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace";
const sans = "'IBM Plex Sans', system-ui, -apple-system, 'Segoe UI', sans-serif";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (n, d = 0) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const tug = (n) => "₮" + fmt(Math.round(n / 1000) * 1000);

/* ─────────────────────────  АГРОНОМИЙН ЗАГВАР  ───────────────────────── */
const CROP = {
  buudai: { label: "Улаан буудай", short: "Буудай", icon: Wheat, color: "#C08A2B",
    yGoal: 3.2, nT: 30, pT: 13, kT: 20 },
  raps:   { label: "Рапс", short: "Рапс", icon: Leaf, color: "#7B8A2A",
    yGoal: 2.3, nT: 55, pT: 18, kT: 40 },
};

// Үнэ (ойролцоо, ₮/кг)
const PRICE = { urea: 1500, dap: 2350, kcl: 1850 };

// Талбайн эх өгөгдөл (lat/lng — Сэлэнгэ/Дархан тариалангийн бүс)
const SEED = [
  { id: "А-1", crop: "buudai", ha: 145, n: 22, p: 14, k: 180, weed: 18, ndvi: 0.72, moist: 58, sown: "05-08", lat: 49.680, lng: 105.880 },
  { id: "А-2", crop: "buudai", ha: 120, n: 12, p: 9,  k: 150, weed: 52, ndvi: 0.51, moist: 41, sown: "05-11", lat: 49.660, lng: 105.910 },
  { id: "А-3", crop: "buudai", ha: 160, n: 30, p: 18, k: 210, weed: 9,  ndvi: 0.79, moist: 63, sown: "05-05", lat: 49.690, lng: 105.950 },
  { id: "Б-1", crop: "raps",   ha: 95,  n: 15, p: 11, k: 120, weed: 38, ndvi: 0.64, moist: 49, sown: "05-14", lat: 49.640, lng: 105.860 },
  { id: "Б-2", crop: "buudai", ha: 130, n: 9,  p: 7,  k: 140, weed: 61, ndvi: 0.44, moist: 37, sown: "05-19", lat: 49.620, lng: 105.900 },
  { id: "Б-3", crop: "buudai", ha: 110, n: 25, p: 15, k: 175, weed: 21, ndvi: 0.70, moist: 55, sown: "05-09", lat: 49.630, lng: 105.940 },
  { id: "В-1", crop: "raps",   ha: 105, n: 20, p: 13, k: 160, weed: 12, ndvi: 0.75, moist: 60, sown: "05-06", lat: 49.600, lng: 105.870 },
  { id: "В-2", crop: "buudai", ha: 175, n: 14, p: 10, k: 145, weed: 44, ndvi: 0.57, moist: 44, sown: "05-12", lat: 49.590, lng: 105.920 },
  { id: "В-3", crop: "buudai", ha: 90,  n: 28, p: 17, k: 195, weed: 7,  ndvi: 0.81, moist: 66, sown: "05-04", lat: 49.610, lng: 105.970 },
  { id: "Г-1", crop: "buudai", ha: 135, n: 19, p: 12, k: 168, weed: 29, ndvi: 0.68, moist: 52, sown: "05-10", lat: 49.570, lng: 105.850 },
  { id: "Г-2", crop: "raps",   ha: 80,  n: 10, p: 8,  k: 110, weed: 55, ndvi: 0.49, moist: 39, sown: "05-16", lat: 49.560, lng: 105.900 },
  { id: "Г-3", crop: "buudai", ha: 100, n: 16, p: 11, k: 155, weed: 33, ndvi: 0.62, moist: 47, sown: "05-13", lat: 49.550, lng: 105.950 },
  { id: "Д-1", crop: "buudai", ha: 155, n: 27, p: 16, k: 200, weed: 11, ndvi: 0.77, moist: 61, sown: "05-05", lat: 49.580, lng: 105.990 },
  { id: "Д-2", crop: "raps",   ha: 70,  n: 18, p: 12, k: 135, weed: 24, ndvi: 0.71, moist: 56, sown: "05-07", lat: 49.540, lng: 105.880 },
];

/* ─────────────────────────  УРГАЛТЫН ҮЕ ШАТ (цаг хугацаагаар)  ─────────────────────────
   Тарьсан өдрөөс хойших хоногоор (DAS) тооцож, буудай/рапс тус бүрийн жинхэнэ
   агротехникийн дарааллаар үе шатыг автоматаар тодорхойлно. */
const GROWTH = {
  buudai: [
    { key: "germ", label: "Соёолол",       from: 0,  to: 10  },
    { key: "leaf", label: "Ургах/Навчлах", from: 10, to: 25  },
    { key: "till", label: "Бутлах",        from: 25, to: 40  },
    { key: "stem", label: "Иш сунах",      from: 40, to: 55  },
    { key: "head", label: "Түрүүлэх",      from: 55, to: 70  },
    { key: "flow", label: "Цэцэглэх",      from: 70, to: 80  },
    { key: "fill", label: "Дүүрэх",        from: 80, to: 95  },
    { key: "ripe", label: "Боловсрох",     from: 95, to: 108 },
  ],
  raps: [
    { key: "germ", label: "Соёолол",       from: 0,  to: 10  },
    { key: "leaf", label: "Ургах (розетка)", from: 10, to: 25 },
    { key: "stem", label: "Ишлэх",         from: 25, to: 40  },
    { key: "bud",  label: "Дэлбээлэх",     from: 40, to: 52  },
    { key: "flow", label: "Цэцэглэх",      from: 52, to: 68  },
    { key: "pod",  label: "Буурцаглах",    from: 68, to: 90  },
    { key: "ripe", label: "Боловсрох",     from: 90, to: 102 },
  ],
};
const HARVEST_DAS = { buudai: 108, raps: 102 };

function growthInfo(sown, crop) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const base = sownToDate(sown, today.getFullYear());
  const das = Math.round((today - base) / 86400000);
  const stages = GROWTH[crop] || GROWTH.buudai;
  const harvestDas = HARVEST_DAS[crop] ?? 105;
  if (das < 0) return { label: "Тарилтын өмнө", das, pct: 0, idx: -1, stages, harvestDas };
  if (das >= harvestDas) return { label: "Хураалтад бэлэн", das, pct: 100, idx: stages.length, stages, harvestDas };
  const idx = stages.findIndex((s) => das >= s.from && das < s.to);
  const cur = idx >= 0 ? stages[idx] : stages[stages.length - 1];
  const pct = clamp((das / harvestDas) * 100, 0, 100);
  return { label: cur.label, das, pct, idx, stages, harvestDas };
}

function derive(f) {
  const c = CROP[f.crop];
  const growth = growthInfo(f.sown, f.crop);
  // Хөрсний бэлэн шимт бодис (кг/га, ойролцоо)
  const nAvail = f.n * 2.0, pAvail = f.p * 1.6, kAvail = f.k * 0.9;
  // Хэрэгцээ
  const nNeed = c.yGoal * c.nT, pNeed = c.yGoal * c.pT, kNeed = c.yGoal * c.kT;
  // Зөвлөмж (дутагдал)
  const recN = Math.max(0, nNeed - nAvail);
  const recP = Math.max(0, pNeed - pAvail);
  const recK = Math.max(0, kNeed - kAvail);
  // Бордооны норм (кг/га)
  const urea = recN / 0.46;
  const dap = recP / 0.46;
  const kcl = recK / 0.60;
  // Нийт (тн) талбайд
  const ureaT = (urea * f.ha) / 1000, dapT = (dap * f.ha) / 1000, kclT = (kcl * f.ha) / 1000;
  const cost = urea * f.ha * PRICE.urea + dap * f.ha * PRICE.dap + kcl * f.ha * PRICE.kcl;

  // Ургацын таамаглал
  const healthF = clamp(f.ndvi / 0.75, 0.45, 1.08);
  const adeq = clamp((Math.min(nAvail / nNeed, 1) + Math.min(pAvail / pNeed, 1) + Math.min(kAvail / kNeed, 1)) / 3, 0.4, 1);
  const nutF = 0.72 + 0.28 * adeq;
  const weedF = 1 - (f.weed / 100) * 0.4;
  const moistF = clamp(0.62 + (f.moist / 100) * 0.42, 0.62, 1.05);
  const yieldPred = clamp(c.yGoal * healthF * nutF * weedF * moistF, 0.5, c.yGoal * 1.1);
  const yieldPot = c.yGoal * 1.05; // боломжит дээд
  const yieldTn = yieldPred * f.ha;

  // Анхаарлын түвшин
  const flags = [];
  if (recN > 45) flags.push("fert");
  if (f.weed >= 45) flags.push("weed");
  if (f.ndvi < 0.55) flags.push("health");
  const status = flags.length === 0 ? "ok" : flags.length >= 2 ? "crit" : "warn";

  // Хог ургамлын зөвлөмж
  let weedLvl, weedAdvice;
  if (f.weed < 22) { weedLvl = "Бага"; weedAdvice = "Хяналт үргэлжлүүл. Одоогоор хортой хэмжээнд хүрээгүй."; }
  else if (f.weed < 45) { weedLvl = "Дунд"; weedAdvice = "7–10 хоногт хортон судал, гербицид төлөвлө."; }
  else { weedLvl = "Их"; weedAdvice = "Яаралтай боловсруулалт. Ургацын алдагдал эхэлж байна."; }
  const herb = f.crop === "buudai"
    ? "Өргөн навчтанд 2,4-Д / МЦПА бүлэг; үетэнд феноксапроп-п-этил."
    : "Рапсад үетэн зэрлэгт клетодим / пропаквизафоп бүлэг.";

  return { ...f, c, growth, nAvail, pAvail, kAvail, nNeed, pNeed, kNeed, recN, recP, recK,
    urea, dap, kcl, ureaT, dapT, kclT, cost, yieldPred, yieldPot, yieldTn,
    healthF, nutF, weedF, moistF, flags, status, weedLvl, weedAdvice, herb };
}

const STATUS = {
  ok:   { c: t.green, bg: t.greenLt, label: "Хэвийн" },
  warn: { c: t.wheat, bg: t.wheatLt, label: "Анхаарах" },
  crit: { c: t.clay,  bg: t.clayLt,  label: "Яаралтай" },
};

/* ─────────────────────────  ЖИЖИГ КОМПОНЕНТУУД  ───────────────────────── */
const Card = ({ children, style, pad = true }) => (
  <div className="ag-card" style={{ background: t.panel, border: `1px solid ${t.line}`, borderRadius: 14,
    padding: pad ? 18 : 0, ...style }}>{children}</div>
);

const NPKBar = ({ label, avail, need, color }) => {
  const pct = clamp((avail / need) * 100, 0, 100);
  const ok = pct >= 85;
  return (
    <div style={{ marginBottom: 8 }}>
      <div className="flex justify-between" style={{ fontSize: 11, fontFamily: mono, color: t.sub, marginBottom: 3 }}>
        <span>{label}</span>
        <span style={{ color: ok ? t.green : t.clay }}>{fmt(pct)}%</span>
      </div>
      <div style={{ height: 6, background: t.panel2, borderRadius: 4, overflow: "hidden" }}>
        <div style={{ width: pct + "%", height: "100%", background: ok ? color : t.clay, borderRadius: 4 }} />
      </div>
    </div>
  );
};

const Ring = ({ value, size = 68, color, label }) => {
  const data = [{ v: clamp(value, 0, 100) }];
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <ResponsiveContainer width="100%" height="100%">
        <RadialBarChart innerRadius="72%" outerRadius="100%" data={data} startAngle={90} endAngle={-270}>
          <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
          <RadialBar background={{ fill: t.panel2 }} dataKey="v" cornerRadius={8} fill={color} />
        </RadialBarChart>
      </ResponsiveContainer>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center" }}>
        <span style={{ fontFamily: mono, fontWeight: 600, fontSize: 15, color: t.ink }}>{fmt(value)}</span>
        {label && <span style={{ fontSize: 8, color: t.muted }}>{label}</span>}
      </div>
    </div>
  );
};

/* ─────────────────────────  ГОЛ АПП  ───────────────────────── */
const STORE_KEY = "agroconsole.fields.v1";

function loadFields() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return SEED;
    const arr = JSON.parse(raw);
    if (Array.isArray(arr) && arr.length && arr.every((f) => f.id && CROP[f.crop])) return arr;
  } catch (e) { /* эвдэрсэн өгөгдөл — жишиг рүү буцна */ }
  return SEED;
}

function AgroBannerScene(){
  const video=React.useRef(null);
  const [allowMotion,setAllowMotion]=useState(false);
  const [ready,setReady]=useState(false);
  const [playing,setPlaying]=useState(false);
  useEffect(()=>{
    const preference=window.matchMedia("(prefers-reduced-motion: reduce)");
    function sync(){
      if(preference.matches){
        video.current?.pause();
        setReady(false);
        setPlaying(false);
      }
      setAllowMotion(!preference.matches);
    }
    sync();
    if(preference.addEventListener){
      preference.addEventListener("change",sync);
      return ()=>preference.removeEventListener("change",sync);
    }
    preference.addListener(sync);
    return ()=>preference.removeListener(sync);
  },[]);
  function toggle(){
    const player=video.current;
    if(!player)return;
    if(player.paused)player.play().catch(()=>{});
    else player.pause();
  }
  return <>
    <img className="ag-terrain" src={terrainArt} width="1536" height="1024" alt="" />
    {allowMotion&&<>
      <video ref={video} className="ag-terrain ag-terrain-motion" aria-hidden="true"
        src={terrainWind} poster={terrainArt} width="1152" height="768"
        autoPlay loop muted playsInline preload="metadata"
        onLoadedMetadata={()=>setReady(true)} onError={()=>setReady(false)}
        onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)}
      />
      {ready&&<button type="button" className="ag-wind-toggle" onClick={toggle}
        aria-label={playing?"Баннерын хөдөлгөөнийг түр зогсоох":"Баннерын хөдөлгөөнийг үргэлжлүүлэх"}>
        <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          {playing?<path d="M6 4h2.5v12H6zm5.5 0H14v12h-2.5z"/>:<path d="M6 4v12l10-6z"/>}
        </svg>
        {playing?"Түр зогсоох":"Үргэлжлүүлэх"}
      </button>}
    </>}
  </>;
}


export default function App() {
  const [tab, setTab] = useState("dash");
  const [selId, setSelId] = useState(null);
  const [fields, setFields] = useState(loadFields);
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "light" || saved === "dark") return saved;
      if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) return "dark";
    } catch (e) { /* localStorage хаалттай */ }
    return "light";
  });

  // Талбайн өгөгдлийг хөтчид хадгалж, дараагийн удаа сэргээнэ
  useEffect(() => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(fields)); } catch (e) { /* багтаамж дүүрсэн */ }
  }, [fields]);

  // Сонгосон төрхийг <html>-д тавьж, дараагийн удаа сэргээхээр хадгална
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* localStorage хаалттай */ }
  }, [theme]);

  const resetFields = () => {
    if (typeof window !== "undefined" &&
        !window.confirm("Бүх талбайн өгөгдлийг жишиг рүү буцаах уу? Таны оруулсан мэдээлэл устана.")) return;
    setFields(SEED);
    setSelId(null);
  };

  const applyNdvi = (updates) => // updates: { fieldId: ndvi }
    setFields((prev) => prev.map((f) => (updates[f.id] != null ? { ...f, ndvi: updates[f.id] } : f)));

  const D = useMemo(() => fields.map(derive), [fields]);
  const totals = useMemo(() => {
    const ha = D.reduce((s, f) => s + f.ha, 0);
    const ndvi = D.reduce((s, f) => s + f.ndvi * f.ha, 0) / ha;
    const yieldTn = D.reduce((s, f) => s + f.yieldTn, 0);
    const cost = D.reduce((s, f) => s + f.cost, 0);
    const ureaT = D.reduce((s, f) => s + f.ureaT, 0);
    const dapT = D.reduce((s, f) => s + f.dapT, 0);
    const kclT = D.reduce((s, f) => s + f.kclT, 0);
    const attn = D.filter((f) => f.status !== "ok").length;
    return { ha, ndvi, yieldTn, cost, ureaT, dapT, kclT, attn, n: D.length };
  }, [D]);

  const sel = selId ? D.find((f) => f.id === selId) : null;

  const NAV = [
    { k: "dash", label: "Хяналтын самбар", icon: LayoutDashboard },
    { k: "setup", label: "Талбайн тохиргоо", icon: Settings2 },
    { k: "fields", label: "Талбайн бүртгэл", icon: MapPin },
    { k: "fert", label: "Бордоо", icon: Beaker },
    { k: "weed", label: "Хог ургамал", icon: Bug },
    { k: "yield", label: "Ургацын таамаглал", icon: TrendingUp },
    { k: "econ", label: "Эдийн засаг", icon: Coins },
    { k: "calendar", label: "Хуанли", icon: CalendarDays },
    { k: "weather", label: "Цаг агаар", icon: CloudRain },
    { k: "drought", label: "Ган · Хөрсний чийг", icon: Sun },
    { k: "drone", label: "АгроДрон", icon: Plane },
    { k: "ai", label: "AI агроном", icon: Sparkles },
  ];

  return (
    <div className="ag-suite" style={{ backgroundColor: t.bg, minHeight: "100vh", fontFamily: sans, color: t.ink }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap');
        * { box-sizing: border-box; }
        html { background: var(--bg); }
        body { transition: background-color .15s ease; }
        .recharts-text { font-family: ${mono}; }
        ::-webkit-scrollbar { width: 8px; height: 8px; }
        ::-webkit-scrollbar-thumb { background: ${t.line}; border-radius: 4px; }
        .flex { display: flex; }
        .grid { display: grid; }
        .items-center { align-items: center; }
        .justify-between { justify-content: space-between; }
        .justify-center { justify-content: center; }
        .spin { animation: spin 1s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }`}</style>

      <div className="ag-frame">
        {/* Толгой */}
        <header className="ag-header flex items-center justify-between" style={{ padding: "20px 0 16px" }}>
          <div className="flex items-center" style={{ gap: 12 }}>
            <div className="ag-brand-icon" style={{ width: 40, height: 40, borderRadius: 11, background: t.green,
              display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Sprout size={22} color="#fff" />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 17, letterSpacing: -0.2 }}>АгроКонсол</div>
              <div className="ag-brand-sub" style={{ fontSize: 11, fontFamily: mono, color: t.muted }}>
                Тариалангийн AI удирдлага · {fmt(totals.ha)} га · {totals.n} талбай
              </div>
            </div>
          </div>
          <div className="ag-header-actions flex items-center" style={{ gap: 14 }}>
            <div className="ag-season flex items-center" style={{ gap: 8, fontSize: 11, fontFamily: mono, color: t.sub }}>
              <span style={{ width: 7, height: 7, borderRadius: 4, background: t.green }} />
              Улирал идэвхтэй · VII/09
            </div>
            <a href="https://plant-ai-five.vercel.app/" style={{ display: "flex", alignItems: "center", gap: 6,
              fontSize: 12, fontWeight: 600, color: t.green, textDecoration: "none", border: `1px solid ${t.line}`,
              borderRadius: 9, padding: "6px 12px", background: t.panel }}>
              🌱 PlantAI
            </a>
            <button onClick={() => setTheme((th) => (th === "dark" ? "light" : "dark"))}
              title={theme === "dark" ? "Цайвар горим руу сэлгэх" : "Бараан горим руу сэлгэх"}
              className="flex items-center justify-center" style={{ width: 34, height: 34, borderRadius: 9,
                border: `1px solid ${t.line}`, background: t.panel, color: t.green, cursor: "pointer" }}>
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        <section className="ag-hero" aria-labelledby="ag-hero-title">
          <AgroBannerScene />
          <div className="ag-hero-copy">
            <div className="ag-eyebrow">АГРОКОНСОЛ / АЖЛЫН ОРОН ЗАЙ</div>
            <h1 id="ag-hero-title">Талбайн удирдлага</h1>
            <p>Талбайн бүртгэл, ургац ба дроны зураглал нэг дор.</p>
          </div>
        </section>

        {/* Таб */}
        <nav className="ag-nav flex" aria-label="АгроКонсолын цэс" style={{ gap: 4, borderBottom: `1px solid ${t.line}`, overflowX: "auto" }}>
          {NAV.map((n) => {
            const on = tab === n.k;
            return (
              <button key={n.k} onClick={() => setTab(n.k)} aria-current={on ? "true" : undefined}
                className="flex items-center" style={{ gap: 7, padding: "10px 14px", border: "none",
                  background: "none", cursor: "pointer", fontFamily: sans, fontSize: 13.5,
                  fontWeight: on ? 600 : 500, color: on ? t.green : t.sub, whiteSpace: "nowrap",
                  borderBottom: `2px solid ${on ? t.green : "transparent"}`, marginBottom: -1 }}>
                <n.icon size={15} /> {n.label}
              </button>
            );
          })}
        </nav>

        <main className="ag-content" style={{ padding: "22px 0 48px" }}>
          {tab === "dash" && <Dashboard D={D} totals={totals} go={(id) => { setSelId(id); setTab("fields"); }} />}
          {tab === "setup" && <FieldSetup fields={fields} setFields={setFields} onReset={resetFields} goNext={() => setTab("dash")} />}
          {tab === "fields" && <Fields D={D} sel={sel} setSel={setSelId} />}
          {tab === "fert" && <Fertilizer D={D} totals={totals} />}
          {tab === "weed" && <Weeds D={D} />}
          {tab === "yield" && <Yield D={D} totals={totals} />}
          {tab === "econ" && <Economics D={D} />}
          {tab === "calendar" && <Calendar D={D} />}
          {tab === "weather" && <Weather fields={fields} />}
          {tab === "drought" && <Drought fields={fields} />}
          {tab === "drone" && <Drone D={D} fields={fields} applyNdvi={applyNdvi} />}
          {tab === "ai" && <Advisor D={D} totals={totals} />}
        </main>

        <footer className="ag-footer" style={{ padding: "0 0 30px", fontSize: 10.5, fontFamily: mono, color: t.muted, lineHeight: 1.6 }}>
          Тооцоолол нь ерөнхий агрономийн загварт суурилсан ойролцоо утга. Бодит шийдвэрт хөрс,
          цаг уур, дроны NDVI өгөгдөл болон орон нутгийн агрономичийн зөвлөгөөг тулгуурлана.
        </footer>
      </div>
    </div>
  );
}

/* ─────────────────────────  ХЯНАЛТЫН САМБАР  ───────────────────────── */
function Dashboard({ D, totals, go }) {
  const attnFields = D.filter((f) => f.status !== "ok")
    .sort((a, b) => b.flags.length - a.flags.length);
  const yieldByField = [...D].sort((a, b) => b.yieldTn - a.yieldTn)
    .map((f) => ({ name: f.id, tn: +f.yieldTn.toFixed(0), color: f.c.color }));

  const kpis = [
    { label: "Нийт талбай", v: fmt(totals.ha) + " га", sub: totals.n + " талбай", icon: Ruler, c: t.green },
    { label: "Дундаж эрүүл байдал", v: fmt(totals.ndvi * 100) + "%", sub: "NDVI индекс", icon: Leaf, c: t.olive },
    { label: "Таамаглал ургац", v: fmt(totals.yieldTn) + " тн", sub: fmt(totals.yieldTn / totals.ha, 1) + " тн/га", icon: TrendingUp, c: t.wheat },
    { label: "Анхаарал шаардсан", v: totals.attn + " талбай", sub: totals.attn ? "хяналт шаардлагатай" : "бүх талбай хэвийн", icon: AlertTriangle, c: totals.attn ? t.clay : t.green },
  ];

  return (
    <div className="flex" style={{ flexDirection: "column", gap: 16 }}>
      <div className="ag-kpis grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 12 }}>
        {kpis.map((k) => (
          <Card key={k.label}>
            <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
              <span style={{ fontSize: 12, color: t.sub }}>{k.label}</span>
              <k.icon size={16} color={k.c} />
            </div>
            <div style={{ fontFamily: mono, fontWeight: 600, fontSize: 24, color: t.ink }}>{k.v}</div>
            <div style={{ fontSize: 11, color: t.muted, marginTop: 2 }}>{k.sub}</div>
          </Card>
        ))}
      </div>

      <div className="ag-stack grid" style={{ gridTemplateColumns: "1.5fr 1fr", gap: 16 }}>
        <Card>
          <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>Талбай тус бүрийн таамаглал ургац</div>
          <div style={{ fontSize: 11.5, color: t.muted, marginBottom: 14 }}>тонн · алтан шар = буудай, ногоон = рапс</div>
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={yieldByField} margin={{ left: -18, right: 6 }}>
              <CartesianGrid strokeDasharray="2 4" stroke={t.line} vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: t.muted }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: t.muted }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: t.panel2 }} contentStyle={{ borderRadius: 8, border: `1px solid ${t.line}`, fontSize: 12, fontFamily: mono }} />
              <Bar dataKey="tn" radius={[4, 4, 0, 0]}>
                {yieldByField.map((d, i) => <Cell key={i} fill={d.color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <div className="flex items-center" style={{ gap: 7, fontWeight: 600, fontSize: 14, marginBottom: 12 }}>
            <AlertTriangle size={15} color={t.clay} /> Анхаарлын жагсаалт
          </div>
          <div className="flex" style={{ flexDirection: "column", gap: 8, maxHeight: 232, overflowY: "auto" }}>
            {attnFields.length === 0 && (
              <div style={{ fontSize: 12.5, color: t.green, display: "flex", gap: 6, alignItems: "center" }}>
                <CheckCircle2 size={15} /> Бүх талбай хэвийн байна.
              </div>
            )}
            {attnFields.map((f) => (
              <button key={f.id} onClick={() => go(f.id)} style={{ textAlign: "left", cursor: "pointer",
                background: STATUS[f.status].bg, border: `1px solid ${t.line}`, borderRadius: 9, padding: "9px 11px" }}>
                <div className="flex items-center justify-between" style={{ marginBottom: 3 }}>
                  <span style={{ fontFamily: mono, fontWeight: 600, fontSize: 12.5 }}>{f.id} · {f.c.short}</span>
                  <span style={{ fontSize: 10, fontWeight: 600, color: STATUS[f.status].c }}>{STATUS[f.status].label}</span>
                </div>
                <div className="flex" style={{ gap: 5, flexWrap: "wrap" }}>
                  {f.flags.includes("fert") && <Tag icon={Beaker} text="Бордоо дутуу" />}
                  {f.flags.includes("weed") && <Tag icon={Bug} text="Хог ургамал их" />}
                  {f.flags.includes("health") && <Tag icon={Leaf} text="Эрүүл байдал бага" />}
                </div>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

const Tag = ({ icon: I, text }) => (
  <span className="flex items-center" style={{ gap: 4, fontSize: 10.5, color: t.sub,
    background: t.panel, border: `1px solid ${t.line}`, borderRadius: 6, padding: "2px 6px" }}>
    <I size={11} /> {text}
  </span>
);

/* ─────────────────────────  ТАЛБАЙН БҮРТГЭЛ  ───────────────────────── */
function Fields({ D, sel, setSel }) {
  return (
    <div className="ag-fields ag-stack grid" style={{ gridTemplateColumns: sel ? "1fr 340px" : "1fr", gap: 16, alignItems: "start" }}>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))", gap: 12 }}>
        {D.map((f) => {
          const on = sel?.id === f.id;
          return (
            <button className="ag-field-card" key={f.id} onClick={() => setSel(on ? null : f.id)} style={{ textAlign: "left",
              cursor: "pointer", background: t.panel, borderRadius: 13, padding: 15,
              border: `1.5px solid ${on ? t.green : t.line}` }}>
              <div className="flex items-center justify-between" style={{ marginBottom: 10 }}>
                <div className="flex items-center" style={{ gap: 7 }}>
                  <f.c.icon size={16} color={f.c.color} />
                  <span style={{ fontFamily: mono, fontWeight: 600, fontSize: 15 }}>{f.id}</span>
                </div>
                <span style={{ fontSize: 9.5, fontWeight: 600, padding: "2px 7px", borderRadius: 20,
                  color: STATUS[f.status].c, background: STATUS[f.status].bg }}>{STATUS[f.status].label}</span>
              </div>
              <div style={{ fontSize: 11.5, color: t.muted, marginBottom: 11 }}>
                {f.c.label} · {f.ha} га · {f.growth.label}
              </div>
              <NPKBar label="N (азот)" avail={f.nAvail} need={f.nNeed} color={t.green} />
              <NPKBar label="P (фосфор)" avail={f.pAvail} need={f.pNeed} color={t.olive} />
              <NPKBar label="K (кали)" avail={f.kAvail} need={f.kNeed} color={t.sky} />
              <div className="flex justify-between" style={{ marginTop: 10, fontSize: 11, fontFamily: mono, color: t.sub }}>
                <span className="flex items-center" style={{ gap: 4 }}><Leaf size={11} color={t.olive} />{fmt(f.ndvi * 100)}%</span>
                <span className="flex items-center" style={{ gap: 4 }}><Bug size={11} color={t.clay} />{f.weed}%</span>
                <span className="flex items-center" style={{ gap: 4 }}><TrendingUp size={11} color={t.wheat} />{fmt(f.yieldPred, 1)}т/га</span>
              </div>
            </button>
          );
        })}
      </div>

      {sel && <FieldDetail f={sel} onClose={() => setSel(null)} />}
    </div>
  );
}

function FieldDetail({ f, onClose }) {
  return (
    <Card style={{ position: "sticky", top: 16 }}>
      <div className="flex items-center justify-between" style={{ marginBottom: 14 }}>
        <div className="flex items-center" style={{ gap: 8 }}>
          <f.c.icon size={18} color={f.c.color} />
          <span style={{ fontWeight: 700, fontSize: 17, fontFamily: mono }}>{f.id}</span>
        </div>
        <button onClick={onClose} style={{ border: "none", background: t.panel2, borderRadius: 7,
          width: 26, height: 26, cursor: "pointer", color: t.sub, fontSize: 15 }}>×</button>
      </div>

      <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
        {[["Тариалан", f.c.label], ["Талбай", f.ha + " га"], ["Өсөлтийн үе", f.growth.label],
          ["Тарьсан", "V/" + f.sown.split("-")[1]], ["Чийгшил", f.moist + "%"], ["Хог ургамал", f.weed + "%"]]
          .map(([k, v]) => (
            <div key={k} style={{ background: t.panel2, borderRadius: 9, padding: "8px 10px" }}>
              <div style={{ fontSize: 10, color: t.muted }}>{k}</div>
              <div style={{ fontSize: 13, fontWeight: 600, fontFamily: mono }}>{v}</div>
            </div>
          ))}
      </div>

      <GrowthTimeline growth={f.growth} />

      <div className="flex items-center" style={{ gap: 14, marginBottom: 16 }}>
        <Ring value={f.ndvi * 100} color={t.olive} label="эрүүл" />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 12, color: t.sub, marginBottom: 4 }}>Таамаглал ургац</div>
          <div style={{ fontFamily: mono, fontWeight: 700, fontSize: 26, color: t.wheat }}>{fmt(f.yieldPred, 1)}<span style={{ fontSize: 13, color: t.muted }}> тн/га</span></div>
          <div style={{ fontSize: 11, fontFamily: mono, color: t.muted }}>≈ {fmt(f.yieldTn)} тн нийт</div>
        </div>
      </div>

      <SubTitle icon={Beaker} text="Бордооны зөвлөмж (кг/га)" />
      <RecRow label="Мочевин (46% N)" v={f.urea} color={t.green} />
      <RecRow label="Аммофос (DAP)" v={f.dap} color={t.olive} />
      <RecRow label="Калийн давс (KCl)" v={f.kcl} color={t.sky} />
      <div style={{ fontSize: 11, fontFamily: mono, color: t.muted, marginTop: 6 }}>
        Нийт зардал: {tug(f.cost)}
      </div>

      <div style={{ marginTop: 14, background: STATUS[f.status].bg, borderRadius: 10, padding: 12 }}>
        <SubTitle icon={Bug} text={"Хог ургамал: " + f.weedLvl} noMargin />
        <div style={{ fontSize: 11.5, color: t.sub, margin: "4px 0" }}>{f.weedAdvice}</div>
        <div style={{ fontSize: 11, color: t.muted }}>{f.herb}</div>
      </div>
    </Card>
  );
}

// Тарилтаас хураалт хүртэлх ургалтын үе шатыг хугацаагаар харуулах тэнхлэг
function GrowthTimeline({ growth }) {
  const daysLeft = Math.max(0, growth.harvestDas - growth.das);
  return (
    <div style={{ marginBottom: 16 }}>
      <SubTitle icon={CalendarDays} text="Ургалтын үе шат (цаг хугацаагаар)" />
      <div style={{ fontSize: 11, color: t.muted, marginBottom: 8 }}>
        {growth.das >= 0
          ? `Тарьснаас хойш ${growth.das} хоног · хураалт хүртэл ойролцоогоор ${daysLeft} хоног үлдсэн`
          : "Тарилт хараахан болоогүй"}
      </div>
      <div style={{ position: "relative", height: 7, background: t.panel2, borderRadius: 4, marginBottom: 9 }}>
        <div style={{ position: "absolute", left: 0, top: 0, height: "100%", width: growth.pct + "%",
          background: t.green, borderRadius: 4 }} />
        {growth.stages.map((s, i) => (
          <div key={i} title={s.label} style={{ position: "absolute",
            left: clamp((s.from / growth.harvestDas) * 100, 0, 100) + "%", top: -2,
            width: 2, height: 11, background: t.panel }} />
        ))}
      </div>
      <div className="flex" style={{ flexWrap: "wrap", gap: 5 }}>
        {growth.stages.map((s, i) => {
          const on = i === growth.idx;
          return (
            <span key={i} style={{ fontSize: 10, padding: "3px 8px", borderRadius: 20,
              background: on ? t.greenLt : t.panel2, color: on ? t.green : t.muted,
              fontWeight: on ? 700 : 500, border: `1px solid ${on ? t.green : "transparent"}` }}>
              {s.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}

const SubTitle = ({ icon: I, text, noMargin }) => (
  <div className="flex items-center" style={{ gap: 6, fontWeight: 600, fontSize: 12.5,
    color: t.ink, margin: noMargin ? 0 : "4px 0 8px" }}>
    <I size={14} color={t.green} /> {text}
  </div>
);

const RecRow = ({ label, v, color }) => (
  <div className="flex items-center justify-between" style={{ padding: "5px 0", borderBottom: `1px dashed ${t.line}` }}>
    <span style={{ fontSize: 12, color: t.sub }}>{label}</span>
    <span style={{ fontFamily: mono, fontWeight: 600, fontSize: 13, color: v > 0 ? color : t.muted }}>
      {v > 0 ? fmt(v) + " кг/га" : "шаардлагагүй"}
    </span>
  </div>
);

/* ─────────────────────────  ТАЛБАЙН ТОХИРГОО  ───────────────────────── */

// Тариалангийн төрлөөр дундаж (анхны) үзүүлэлт — хэрэглэгч дараа нь тааруулж болно
function defaultStats(crop) {
  return crop === "raps"
    ? { n: 15, p: 11, k: 130, weed: 25, ndvi: 0.65, moist: 50 }
    : { n: 18, p: 12, k: 160, weed: 25, ndvi: 0.65, moist: 50 };
}

// GPS байхгүй үед талбайг тор хэлбэрээр газрын зурагт зохистой байрлуулах
const BASE_LAT = 49.62, BASE_LNG = 105.90;
function gridLatLng(i) {
  return { lat: BASE_LAT - Math.floor(i / 4) * 0.035, lng: BASE_LNG + (i % 4) * 0.045 };
}

function nextId(existing) {
  let n = existing.length + 1;
  let id = `Т-${n}`;
  while (existing.some((f) => f.id === id)) { n++; id = `Т-${n}`; }
  return id;
}

function makeField(i, id, ha, crop) {
  return { id, crop, ha, sown: "05-10", ...defaultStats(crop), ...gridLatLng(i) };
}

function FieldSetup({ fields, setFields, onReset, goNext }) {
  const [numF, setNumF] = useState(String(fields.length || 5));
  const [totalHa, setTotalHa] = useState(String(fields.reduce((s, f) => s + f.ha, 0) || 500));
  const [cropMix, setCropMix] = useState("buudai"); // buudai | raps | mix

  const totalNow = fields.reduce((s, f) => s + f.ha, 0);

  function generate() {
    const n = clamp(parseInt(numF, 10) || 1, 1, 60);
    const total = Math.max(1, parseInt(totalHa, 10) || 0);
    const per = Math.round(total / n);
    const arr = [];
    for (let i = 0; i < n; i++) {
      const crop = cropMix === "mix" ? (i % 3 === 0 ? "raps" : "buudai") : cropMix;
      arr.push(makeField(i, `Т-${i + 1}`, i === n - 1 ? total - per * (n - 1) : per, crop));
    }
    setFields(arr);
  }

  function addRow() {
    setFields((f) => [...f, makeField(f.length, nextId(f), 50, "buudai")]);
  }
  function removeRow(idx) {
    setFields((f) => f.filter((_, i) => i !== idx));
  }
  function updateRow(idx, patch) {
    setFields((f) => f.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  }

  return (
    <div className="flex" style={{ flexDirection: "column", gap: 16, maxWidth: 880, margin: "0 auto" }}>
      <Card style={{ background: t.greenLt }}>
        <div className="flex items-center" style={{ gap: 8, fontWeight: 600, fontSize: 14, marginBottom: 6 }}>
          <Settings2 size={16} color={t.green} /> Талбайнхаа тоо, хэмжээгээ өөрөө оруулах
        </div>
        <div style={{ fontSize: 12, color: t.sub, lineHeight: 1.6 }}>
          Доор хурдан үүсгэгчээр эхлээд, дараа нь доод жагсаалтад талбай бүрийг нэрлэж, гараар нарийвчилж болно.
          Бүх тооцоо (бордоо, хог ургамал, ургацын таамаглал) энд оруулсан га-гаар автоматаар шинэчлэгдэнэ.
        </div>
        <div className="flex items-center" style={{ gap: 6, fontSize: 11, fontFamily: mono, color: t.green, marginTop: 8 }}>
          <CheckCircle2 size={13} /> Таны өгөгдөл энэ хөтчид автоматаар хадгалагдана.
        </div>
      </Card>

      {/* Хурдан үүсгэгч */}
      <Card>
        <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 12 }}>Хурдан үүсгэх</div>
        <div className="ag-mobile-single grid" style={{ gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 14 }}>
          <Field label="Талбайн тоо">
            <input type="number" min={1} max={60} value={numF} onChange={(e) => setNumF(e.target.value)} style={inputStyle} />
          </Field>
          <Field label="Нийт талбай (га)">
            <input type="number" min={1} value={totalHa} onChange={(e) => setTotalHa(e.target.value)} style={inputStyle} />
          </Field>
          <Field label="Тариалан">
            <select value={cropMix} onChange={(e) => setCropMix(e.target.value)} style={inputStyle}>
              <option value="buudai">Зөвхөн буудай</option>
              <option value="raps">Зөвхөн рапс</option>
              <option value="mix">Хольсон (буудай/рапс)</option>
            </select>
          </Field>
        </div>
        <div className="flex items-center justify-between">
          <div style={{ fontSize: 11.5, color: t.muted, fontFamily: mono }}>
            {numF || 0} талбай × ≈{fmt(Math.round((parseInt(totalHa,10)||0)/(parseInt(numF,10)||1)))} га = {fmt(parseInt(totalHa,10)||0)} га
          </div>
          <button onClick={generate} className="flex items-center" style={{ gap: 7, padding: "9px 16px",
            borderRadius: 9, border: "none", background: t.green, color: "#fff", fontFamily: sans,
            fontWeight: 600, fontSize: 13, cursor: "pointer" }}>
            <Copy size={14} /> Жагсаалтыг үүсгэх (доорхыг сольж бичнэ)
          </button>
        </div>
      </Card>

      {/* Нарийвчилсан жагсаалт */}
      <Card pad={false}>
        <div className="flex items-center justify-between" style={{ padding: "16px 18px 10px" }}>
          <div style={{ fontWeight: 600, fontSize: 14 }}>Талбай тус бүрээр ({fields.length})</div>
          <div style={{ fontFamily: mono, fontSize: 12.5, color: t.sub }}>Нийт: {fmt(totalNow)} га</div>
        </div>
        <div style={{ overflowX: "auto", padding: "0 18px 18px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 620 }}>
            <thead>
              <tr style={{ fontSize: 10.5, color: t.muted, textAlign: "left" }}>
                <th style={th}>Код</th><th style={th}>Га</th><th style={th}>Тариалан</th>
                <th style={th}>Тарьсан</th><th style={th}>Үе шат (тооцоолсон)</th><th style={th}></th>
              </tr>
            </thead>
            <tbody>
              {fields.map((f, i) => (
                <tr key={i} style={{ borderTop: `1px solid ${t.line}` }}>
                  <td style={td}>
                    <input value={f.id} onChange={(e) => updateRow(i, { id: e.target.value })}
                      style={{ ...inputStyle, width: 70 }} />
                  </td>
                  <td style={td}>
                    <input type="number" min={1} value={f.ha}
                      onChange={(e) => updateRow(i, { ha: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                      style={{ ...inputStyle, width: 80 }} />
                  </td>
                  <td style={td}>
                    <select value={f.crop} onChange={(e) => updateRow(i, { crop: e.target.value, ...defaultStats(e.target.value) })}
                      style={{ ...inputStyle, width: 110 }}>
                      <option value="buudai">Буудай</option>
                      <option value="raps">Рапс</option>
                    </select>
                  </td>
                  <td style={td}>
                    <input value={f.sown} onChange={(e) => updateRow(i, { sown: e.target.value })}
                      placeholder="05-10" style={{ ...inputStyle, width: 70 }} />
                  </td>
                  <td style={td}>
                    <div style={{ ...inputStyle, width: 140, background: t.panel, color: t.sub,
                      display: "flex", alignItems: "center", cursor: "default" }} title="Тарьсан өдрөөс автоматаар тооцно">
                      {growthInfo(f.sown, f.crop).label}
                    </div>
                  </td>
                  <td style={td}>
                    <button onClick={() => removeRow(i)} title="Устгах" style={{ border: "none",
                      background: "none", cursor: "pointer", color: t.clay, padding: 4 }}>
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button onClick={addRow} className="flex items-center" style={{ gap: 6, marginTop: 12, padding: "8px 14px",
            borderRadius: 8, border: `1px dashed ${t.line}`, background: t.panel2, color: t.green,
            fontFamily: sans, fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}>
            <Plus size={14} /> Талбай нэмэх
          </button>
        </div>
      </Card>

      <div style={{ fontSize: 11, fontFamily: mono, color: t.muted, lineHeight: 1.7 }}>
        N/P/K, чийг, хог ургамал, NDVI зэрэг нарийн үзүүлэлтийг тариалангийн төрлөөр дундаж утгаар автоматаар
        онооно. Эдгээрийг Талбайн бүртгэл цэсээс тус тусад нь нарийвчлах, эсвэл АгроДрон цэснээс дроны
        зургаар шинэчлэх боломжтой. <b>Үе шат</b> баганыг гараар сонгохгүй — зөвхөн <b>тарьсан огноогоор</b>
        буудай, рапс тус бүрийн жинхэнэ агротехникийн дарааллаар (соёолол → ... → хураалт) автоматаар тооцно.
      </div>

      <div className="flex" style={{ gap: 10 }}>
        <button onClick={onReset} className="flex items-center justify-center" style={{ gap: 7, padding: "12px 16px",
          borderRadius: 10, border: `1px solid ${t.line}`, background: t.panel, color: t.clay, fontFamily: sans,
          fontWeight: 600, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap" }}>
          <RefreshCw size={14} /> Жишиг рүү
        </button>
        <button onClick={goNext} className="flex items-center justify-center" style={{ flex: 1, gap: 7, padding: "12px",
          borderRadius: 10, border: "none", background: t.green, color: "#fff", fontFamily: sans,
          fontWeight: 600, fontSize: 14, cursor: "pointer" }}>
          Хяналтын самбар руу үргэлжлүүлэх →
        </button>
      </div>
    </div>
  );
}

const inputStyle = { padding: "7px 9px", borderRadius: 7, border: `1px solid ${t.line}`,
  fontFamily: mono, fontSize: 12.5, color: t.ink, background: t.panel2, outline: "none", width: "100%" };
const th = { padding: "6px 8px", fontWeight: 500 };
const td = { padding: "6px 8px" };
const Field = ({ label, children }) => (
  <div>
    <div style={{ fontSize: 11, color: t.muted, marginBottom: 5 }}>{label}</div>
    {children}
  </div>
);

/* ─────────────────────────  БОРДОО  ───────────────────────── */
function Fertilizer({ D, totals }) {
  const data = D.map((f) => ({ name: f.id, N: +f.recN.toFixed(0), P: +f.recP.toFixed(0), K: +f.recK.toFixed(0) }));
  const products = [
    { label: "Мочевин (карбамид)", t: totals.ureaT, price: PRICE.urea, color: t.green, note: "46% N — азотын үндсэн эх үүсвэр" },
    { label: "Аммофос (DAP)", t: totals.dapT, price: PRICE.dap, color: t.olive, note: "18-46 — фосфор + азот" },
    { label: "Калийн давс (KCl)", t: totals.kclT, price: PRICE.kcl, color: t.sky, note: "60% K₂O — калийн бордоо" },
  ];
  return (
    <div className="flex" style={{ flexDirection: "column", gap: 16 }}>
      <div className="ag-mobile-single grid" style={{ gridTemplateColumns: "repeat(3,1fr)", gap: 12 }}>
        {products.map((p) => (
          <Card key={p.label}>
            <div className="flex items-center justify-between" style={{ marginBottom: 8 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600 }}>{p.label}</span>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: p.color }} />
            </div>
            <div style={{ fontFamily: mono, fontWeight: 600, fontSize: 22 }}>{fmt(p.t, 1)} <span style={{ fontSize: 12, color: t.muted }}>тн</span></div>
            <div style={{ fontSize: 11, color: t.muted, marginTop: 2 }}>{p.note}</div>
            <div style={{ fontSize: 11.5, fontFamily: mono, color: t.sub, marginTop: 8, paddingTop: 8, borderTop: `1px dashed ${t.line}` }}>
              ≈ {tug(p.t * 1000 * p.price)}
            </div>
          </Card>
        ))}
      </div>

      <Card>
        <div className="flex items-center justify-between" style={{ marginBottom: 4 }}>
          <div style={{ fontWeight: 600, fontSize: 14 }}>Талбай тус бүрийн шимт бодисын дутагдал</div>
          <div style={{ fontFamily: mono, fontSize: 12, color: t.sub }}>Нийт: {tug(totals.cost)}</div>
        </div>
        <div style={{ fontSize: 11.5, color: t.muted, marginBottom: 14 }}>кг/га · зөвлөмжилсэн цэвэр шимт бодис (N, P₂O₅, K₂O)</div>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={data} margin={{ left: -18, right: 6 }}>
            <CartesianGrid strokeDasharray="2 4" stroke={t.line} vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 10, fill: t.muted }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: t.muted }} axisLine={false} tickLine={false} />
            <Tooltip cursor={{ fill: t.panel2 }} contentStyle={{ borderRadius: 8, border: `1px solid ${t.line}`, fontSize: 12, fontFamily: mono }} />
            <Bar dataKey="N" stackId="a" fill={t.green} radius={[0, 0, 0, 0]} />
            <Bar dataKey="P" stackId="a" fill={t.olive} />
            <Bar dataKey="K" stackId="a" fill={t.sky} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
        <div className="flex" style={{ gap: 16, fontSize: 11.5, color: t.sub, marginTop: 6 }}>
          <Legend c={t.green} l="Азот (N)" /><Legend c={t.olive} l="Фосфор (P₂O₅)" /><Legend c={t.sky} l="Кали (K₂O)" />
        </div>
      </Card>
    </div>
  );
}

const Legend = ({ c, l }) => (
  <span className="flex items-center" style={{ gap: 5 }}>
    <span style={{ width: 9, height: 9, borderRadius: 2, background: c }} /> {l}
  </span>
);

/* ─────────────────────────  ХОГ УРГАМАЛ  ───────────────────────── */
function Weeds({ D }) {
  const sorted = [...D].sort((a, b) => b.weed - a.weed);
  return (
    <div className="flex" style={{ flexDirection: "column", gap: 12 }}>
      {sorted.map((f) => {
        const lvlColor = f.weed >= 45 ? t.clay : f.weed >= 22 ? t.wheat : t.green;
        return (
          <Card key={f.id} style={{ borderLeft: `4px solid ${lvlColor}` }}>
            <div className="grid" style={{ gridTemplateColumns: "auto 1fr auto", gap: 16, alignItems: "center" }}>
              <div style={{ minWidth: 90 }}>
                <div className="flex items-center" style={{ gap: 7 }}>
                  <f.c.icon size={16} color={f.c.color} />
                  <span style={{ fontFamily: mono, fontWeight: 700, fontSize: 16 }}>{f.id}</span>
                </div>
                <div style={{ fontSize: 11, color: t.muted, marginTop: 2 }}>{f.ha} га · {f.c.short}</div>
              </div>
              <div>
                <div className="flex items-center justify-between" style={{ marginBottom: 5 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: lvlColor }}>Хог ургамал: {f.weedLvl} ({f.weed}%)</span>
                </div>
                <div style={{ height: 8, background: t.panel2, borderRadius: 5, overflow: "hidden", marginBottom: 8 }}>
                  <div style={{ width: f.weed + "%", height: "100%", background: lvlColor, borderRadius: 5 }} />
                </div>
                <div style={{ fontSize: 12, color: t.sub, marginBottom: 3 }}>{f.weedAdvice}</div>
                <div style={{ fontSize: 11, color: t.muted }}>{f.herb}</div>
              </div>
              <div style={{ textAlign: "right", minWidth: 70 }}>
                <div style={{ fontSize: 10, color: t.muted }}>Ургацад эрсдэл</div>
                <div style={{ fontFamily: mono, fontWeight: 700, fontSize: 18, color: lvlColor }}>
                  {fmt((f.weed / 100) * 40)}%
                </div>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

/* ─────────────────────────  УРГАЦЫН ТААМАГЛАЛ  ───────────────────────── */
function Yield({ D, totals }) {
  const data = [...D].sort((a, b) => b.yieldPred - a.yieldPred).map((f) => ({
    name: f.id, pred: +f.yieldPred.toFixed(2), gap: +(f.yieldPot - f.yieldPred).toFixed(2), color: f.c.color,
  }));
  const buudai = D.filter((f) => f.crop === "buudai");
  const raps = D.filter((f) => f.crop === "raps");
  const sumTn = (a) => a.reduce((s, f) => s + f.yieldTn, 0);
  const sumHa = (a) => a.reduce((s, f) => s + f.ha, 0);

  return (
    <div className="flex" style={{ flexDirection: "column", gap: 16 }}>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12 }}>
        <Card>
          <div style={{ fontSize: 12, color: t.sub, marginBottom: 6 }}>Нийт таамаглал ургац</div>
          <div style={{ fontFamily: mono, fontWeight: 700, fontSize: 28, color: t.wheat }}>{fmt(totals.yieldTn)} <span style={{ fontSize: 13, color: t.muted }}>тн</span></div>
          <div style={{ fontSize: 11.5, color: t.muted, marginTop: 2 }}>{fmt(totals.ha)} га талбайгаас</div>
        </Card>
        <Card>
          <div className="flex items-center" style={{ gap: 7, fontSize: 12, color: t.sub, marginBottom: 6 }}>
            <Wheat size={14} color={CROP.buudai.color} /> Буудай
          </div>
          <div style={{ fontFamily: mono, fontWeight: 700, fontSize: 22 }}>{fmt(sumTn(buudai))} тн</div>
          <div style={{ fontSize: 11.5, color: t.muted, marginTop: 2 }}>{fmt(sumTn(buudai) / sumHa(buudai), 1)} тн/га · {fmt(sumHa(buudai))} га</div>
        </Card>
        <Card>
          <div className="flex items-center" style={{ gap: 7, fontSize: 12, color: t.sub, marginBottom: 6 }}>
            <Leaf size={14} color={CROP.raps.color} /> Рапс
          </div>
          <div style={{ fontFamily: mono, fontWeight: 700, fontSize: 22 }}>{fmt(sumTn(raps))} тн</div>
          <div style={{ fontSize: 11.5, color: t.muted, marginTop: 2 }}>{fmt(sumTn(raps) / sumHa(raps), 1)} тн/га · {fmt(sumHa(raps))} га</div>
        </Card>
      </div>

      <Card>
        <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>Таамаглал vs боломжит дээд ургац</div>
        <div style={{ fontSize: 11.5, color: t.muted, marginBottom: 14 }}>тн/га · саарал хэсэг = хог ургамал/чийг/шимт бодисын улмаас алдагдах боломж</div>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={data} margin={{ left: -18, right: 6 }}>
            <CartesianGrid strokeDasharray="2 4" stroke={t.line} vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 10, fill: t.muted }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: t.muted }} axisLine={false} tickLine={false} />
            <Tooltip cursor={{ fill: t.panel2 }} contentStyle={{ borderRadius: 8, border: `1px solid ${t.line}`, fontSize: 12, fontFamily: mono }} />
            <Bar dataKey="pred" stackId="a" radius={[0, 0, 0, 0]}>
              {data.map((d, i) => <Cell key={i} fill={d.color} />)}
            </Bar>
            <Bar dataKey="gap" stackId="a" fill={t.line} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Card>
    </div>
  );
}

/* ─────────────────────────  ЭДИЙН ЗАСАГ  ───────────────────────── */
// Анхдагч эдийн засгийн таамаглал (хэрэглэгч тааруулж болно, localStorage-д хадгална)
const ECON_KEY = "agroconsole.econ.v1";
const ECON_DEFAULT = {
  price: { buudai: 1100, raps: 1650 },      // ₮/кг зарах үнэ
  cost: {                                     // ₮/га үйл ажиллагааны зардал (бордооноос гадна)
    seed: 90000, fuel: 70000, herb: 25000, labor: 30000, misc: 20000,
  },
};
const COST_LABELS = {
  seed: "Үр", fuel: "Түлш/машин", herb: "Хог ургамлын бодис", labor: "Хөдөлмөр", misc: "Бусад",
};

function loadEcon() {
  try {
    const raw = localStorage.getItem(ECON_KEY);
    if (raw) {
      const e = JSON.parse(raw);
      if (e?.price && e?.cost) return { price: { ...ECON_DEFAULT.price, ...e.price }, cost: { ...ECON_DEFAULT.cost, ...e.cost } };
    }
  } catch (e) { /* эвдэрсэн — анхдагч */ }
  return ECON_DEFAULT;
}

function Economics({ D }) {
  const [econ, setEcon] = useState(loadEcon);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try { localStorage.setItem(ECON_KEY, JSON.stringify(econ)); } catch (e) { /* */ }
  }, [econ]);

  const opPerHa = Object.values(econ.cost).reduce((s, v) => s + (+v || 0), 0);

  const rows = useMemo(() => D.map((f) => {
    const price = econ.price[f.crop] || 0;
    const revenue = f.yieldTn * 1000 * price;
    const fertCost = f.cost;
    const opCost = opPerHa * f.ha;
    const totalCost = fertCost + opCost;
    const profit = revenue - totalCost;
    const margin = revenue > 0 ? profit / revenue : 0;
    const beYield = price > 0 ? totalCost / (price * 1000 * f.ha) : 0;   // тн/га
    const bePrice = f.yieldTn > 0 ? totalCost / (f.yieldTn * 1000) : 0;   // ₮/кг
    return { ...f, price, revenue, fertCost, opCost, totalCost, profit, margin, beYield, bePrice };
  }), [D, econ, opPerHa]);

  const tot = useMemo(() => {
    const revenue = rows.reduce((s, r) => s + r.revenue, 0);
    const cost = rows.reduce((s, r) => s + r.totalCost, 0);
    const fert = rows.reduce((s, r) => s + r.fertCost, 0);
    const op = rows.reduce((s, r) => s + r.opCost, 0);
    const profit = revenue - cost;
    const ha = rows.reduce((s, r) => s + r.ha, 0);
    return { revenue, cost, fert, op, profit, ha, margin: revenue > 0 ? profit / revenue : 0,
      loss: rows.filter((r) => r.profit < 0).length };
  }, [rows]);

  const profitByField = [...rows].sort((a, b) => b.profit - a.profit)
    .map((r) => ({ name: r.id, profit: Math.round(r.profit / 1000), pos: r.profit >= 0 }));

  const costStruct = [
    { label: "Бордоо", v: tot.fert, color: t.green },
    { label: "Үр", v: econ.cost.seed * tot.ha, color: t.olive },
    { label: "Түлш/машин", v: econ.cost.fuel * tot.ha, color: t.wheat },
    { label: "Хог ургамал", v: econ.cost.herb * tot.ha, color: t.clay },
    { label: "Хөдөлмөр", v: econ.cost.labor * tot.ha, color: t.sky },
    { label: "Бусад", v: econ.cost.misc * tot.ha, color: t.muted },
  ];

  const kpis = [
    { label: "Нийт орлого", v: tug(tot.revenue), sub: "таамаглал ургацаар", c: t.green, icon: TrendingUp },
    { label: "Нийт зардал", v: tug(tot.cost), sub: "бордоо + үйл ажиллагаа", c: t.clay, icon: Wallet },
    { label: "Цэвэр ашиг", v: tug(tot.profit), sub: fmt(tot.margin * 100, 0) + "% ашгийн маржин", c: tot.profit >= 0 ? t.green : t.clay, icon: Coins },
    { label: "Га-гийн ашиг", v: tug(tot.ha ? tot.profit / tot.ha : 0), sub: tot.loss ? tot.loss + " талбай алдагдалтай" : "бүх талбай ашигтай", c: tot.profit >= 0 ? t.green : t.clay, icon: Ruler },
  ];

  const setPrice = (crop, v) => setEcon((e) => ({ ...e, price: { ...e.price, [crop]: Math.max(0, +v || 0) } }));
  const setCost = (k, v) => setEcon((e) => ({ ...e, cost: { ...e.cost, [k]: Math.max(0, +v || 0) } }));

  return (
    <div className="flex" style={{ flexDirection: "column", gap: 16 }}>
      {/* KPI */}
      <div className="ag-kpis grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 12 }}>
        {kpis.map((k) => (
          <Card key={k.label}>
            <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
              <span style={{ fontSize: 12, color: t.sub }}>{k.label}</span>
              <k.icon size={16} color={k.c} />
            </div>
            <div style={{ fontFamily: mono, fontWeight: 600, fontSize: 21, color: k.c }}>{k.v}</div>
            <div style={{ fontSize: 11, color: t.muted, marginTop: 2 }}>{k.sub}</div>
          </Card>
        ))}
      </div>

      {/* Таамаглал тохиргоо */}
      <Card>
        <button onClick={() => setOpen((o) => !o)} className="flex items-center justify-between"
          style={{ width: "100%", border: "none", background: "none", cursor: "pointer", padding: 0 }}>
          <div className="flex items-center" style={{ gap: 8, fontWeight: 600, fontSize: 14 }}>
            <Settings2 size={15} color={t.green} /> Үнэ ба зардлын таамаглал
          </div>
          <span style={{ fontSize: 12, color: t.muted, fontFamily: mono }}>
            Зарах үнэ: буудай {fmt(econ.price.buudai)}₮ · рапс {fmt(econ.price.raps)}₮ · зардал {fmt(opPerHa)}₮/га {open ? "▲" : "▼"}
          </span>
        </button>
        {open && (
          <div style={{ marginTop: 14, borderTop: `1px solid ${t.line}`, paddingTop: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: t.sub, marginBottom: 8 }}>Зарах үнэ (₮/кг)</div>
            <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
              <Field label="Улаан буудай"><input type="number" min={0} value={econ.price.buudai} onChange={(e) => setPrice("buudai", e.target.value)} style={inputStyle} /></Field>
              <Field label="Рапс"><input type="number" min={0} value={econ.price.raps} onChange={(e) => setPrice("raps", e.target.value)} style={inputStyle} /></Field>
            </div>
            <div style={{ fontSize: 12, fontWeight: 600, color: t.sub, marginBottom: 8 }}>Үйл ажиллагааны зардал (₮/га · бордооноос гадна)</div>
            <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: 12 }}>
              {Object.keys(econ.cost).map((k) => (
                <Field key={k} label={COST_LABELS[k]}>
                  <input type="number" min={0} value={econ.cost[k]} onChange={(e) => setCost(k, e.target.value)} style={inputStyle} />
                </Field>
              ))}
            </div>
            <button onClick={() => setEcon(ECON_DEFAULT)} className="flex items-center" style={{ gap: 6, marginTop: 14,
              padding: "7px 12px", borderRadius: 8, border: `1px solid ${t.line}`, background: t.panel2,
              color: t.clay, fontFamily: sans, fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
              <RefreshCw size={13} /> Анхдагч руу
            </button>
          </div>
        )}
      </Card>

      <div className="ag-stack grid" style={{ gridTemplateColumns: "1.5fr 1fr", gap: 16 }}>
        {/* Ашиг талбайгаар */}
        <Card>
          <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>Талбай тус бүрийн цэвэр ашиг</div>
          <div style={{ fontSize: 11.5, color: t.muted, marginBottom: 14 }}>сая ₮ · ногоон = ашигтай, улаан = алдагдалтай</div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={profitByField} margin={{ left: -10, right: 6 }}>
              <CartesianGrid strokeDasharray="2 4" stroke={t.line} vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: t.muted }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: t.muted }} axisLine={false} tickLine={false}
                tickFormatter={(v) => (v / 1000).toFixed(0) + "с"} />
              <Tooltip cursor={{ fill: t.panel2 }} contentStyle={{ borderRadius: 8, border: `1px solid ${t.line}`, fontSize: 12, fontFamily: mono }}
                formatter={(v) => [tug(v * 1000), "Ашиг"]} />
              <Bar dataKey="profit" radius={[4, 4, 0, 0]}>
                {profitByField.map((d, i) => <Cell key={i} fill={d.pos ? t.green : t.clay} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Зардлын бүтэц */}
        <Card>
          <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 14 }}>Зардлын бүтэц</div>
          <div className="flex" style={{ flexDirection: "column", gap: 9 }}>
            {costStruct.map((c) => {
              const pct = tot.cost > 0 ? (c.v / tot.cost) * 100 : 0;
              return (
                <div key={c.label}>
                  <div className="flex items-center justify-between" style={{ fontSize: 11.5, marginBottom: 3 }}>
                    <span className="flex items-center" style={{ gap: 6, color: t.sub }}>
                      <span style={{ width: 9, height: 9, borderRadius: 2, background: c.color }} /> {c.label}
                    </span>
                    <span style={{ fontFamily: mono, color: t.sub }}>{tug(c.v)}</span>
                  </div>
                  <div style={{ height: 6, background: t.panel2, borderRadius: 4, overflow: "hidden" }}>
                    <div style={{ width: pct + "%", height: "100%", background: c.color }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: `1px solid ${t.line}`, fontSize: 12, fontFamily: mono, color: t.sub }}>
            <div className="flex justify-between"><span>Бордоо</span><span>{tug(tot.fert)}</span></div>
            <div className="flex justify-between" style={{ marginTop: 4 }}><span>Үйл ажиллагаа</span><span>{tug(tot.op)}</span></div>
          </div>
        </Card>
      </div>

      {/* Дэлгэрэнгүй хүснэгт */}
      <Card pad={false}>
        <div style={{ fontWeight: 600, fontSize: 14, padding: "16px 18px 10px" }}>Талбай бүрийн эдийн засаг</div>
        <div style={{ overflowX: "auto", padding: "0 18px 18px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 720, fontSize: 12 }}>
            <thead>
              <tr style={{ fontSize: 10.5, color: t.muted, textAlign: "right" }}>
                <th style={{ ...th, textAlign: "left" }}>Талбай</th>
                <th style={th}>Ургац (тн)</th><th style={th}>Орлого</th><th style={th}>Зардал</th>
                <th style={th}>Ашиг</th><th style={th}>Маржин</th>
                <th style={th}>Ашгийн босго (тн/га)</th><th style={th}>Ашгийн босго (₮/кг)</th>
              </tr>
            </thead>
            <tbody>
              {[...rows].sort((a, b) => b.profit - a.profit).map((r) => (
                <tr key={r.id} style={{ borderTop: `1px solid ${t.line}`, textAlign: "right", fontFamily: mono }}>
                  <td style={{ ...td, textAlign: "left" }}>
                    <span className="flex items-center" style={{ gap: 6 }}>
                      <r.c.icon size={13} color={r.c.color} /> {r.id} · {r.c.short}
                    </span>
                  </td>
                  <td style={td}>{fmt(r.yieldTn)}</td>
                  <td style={td}>{tug(r.revenue)}</td>
                  <td style={td}>{tug(r.totalCost)}</td>
                  <td style={{ ...td, color: r.profit >= 0 ? t.green : t.clay, fontWeight: 600 }}>{tug(r.profit)}</td>
                  <td style={{ ...td, color: r.margin >= 0 ? t.green : t.clay }}>{fmt(r.margin * 100, 0)}%</td>
                  <td style={td}>{fmt(r.beYield, 2)}</td>
                  <td style={td}>{fmt(r.bePrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div style={{ fontSize: 10.5, fontFamily: mono, color: t.muted, lineHeight: 1.6 }}>
        Орлого = таамаглал ургац × зарах үнэ. Зардал = бордооны тооцоо + үйл ажиллагааны зардал (га-гаар).
        "Ашгийн босго" = алдагдалгүй ажиллахад шаардагдах хамгийн бага ургац / үнэ. Үнэ, зардлыг дээрээс тааруулна.
      </div>
    </div>
  );
}

/* ─────────────────────────  AI АГРОНОМ  ───────────────────────── */
function Advisor({ D, totals }) {
  const [q, setQ] = useState("");
  const [scope, setScope] = useState("all");
  const [busy, setBusy] = useState(false);
  const [ans, setAns] = useState("");
  const [err, setErr] = useState("");

  const quicks = [
    "Аль талбайд яаралтай анхаарах ёстой вэ, эрэмбэлж өг.",
    "Энэ долоо хоногийн бордооны ажлын төлөвлөгөө гарга.",
    "Хог ургамлын боловсруулалтын дараалал, хугацааг санал болго.",
  ];

  const context = useMemo(() => {
    const lines = D.map((f) =>
      `${f.id}(${f.c.short}, ${f.ha}га, ${f.growth.label}): NDVI ${(f.ndvi * 100).toFixed(0)}%, ` +
      `хог ${f.weed}%, чийг ${f.moist}%, N-дутагдал ${f.recN.toFixed(0)}кг/га, ` +
      `таамаг ${f.yieldPred.toFixed(1)}т/га, төлөв ${STATUS[f.status].label}`
    ).join("\n");
    return `Нийт ${totals.n} талбай, ${totals.ha.toFixed(0)} га. Дундаж NDVI ${(totals.ndvi*100).toFixed(0)}%. ` +
      `Таамаг ургац ${totals.yieldTn.toFixed(0)} тн.\n${lines}`;
  }, [D, totals]);

  async function ask(question) {
    const query = question ?? q;
    if (!query.trim() || busy) return;
    setBusy(true); setErr(""); setAns("");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-5",
          max_tokens: 1200,
          thinking: { type: "disabled" },
          system: "Чи Монголын хуурай хээрийн бүсэд улаан буудай, рапс тариалдаг томоохон фермерийн " +
            "мэргэжлийн агрономич туслах. Хариултаа зөвхөн монгол хэлээр, тодорхой, богино, үйлдэлд " +
            "чиглэсэн байдлаар өг. Талбайн код (жишээ: А-2)-ыг ашиглан эрэмбэл. Бордоо, хог ургамал, ус, " +
            "цаг хугацааны талаар практик зөвлөгөө өг. Хэт урт бүү бич, чухал зүйлд төвлөр.",
          messages: [{ role: "user", content: `ТАЛБАЙН ОДООГИЙН ТӨЛӨВ:\n${context}\n\nАСУУЛТ: ${query}` }],
        }),
      });
      const data = await res.json();
      const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
      if (!text) throw new Error("empty");
      setAns(text);
    } catch (e) {
      setErr("Хариу авахад алдаа гарлаа. Дахин оролдоно уу.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid" style={{ gridTemplateColumns: "1fr", gap: 16, maxWidth: 820, margin: "0 auto" }}>
      <Card>
        <div className="flex items-center" style={{ gap: 8, marginBottom: 6 }}>
          <div style={{ width: 30, height: 30, borderRadius: 9, background: t.greenLt,
            display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Sparkles size={16} color={t.green} />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 14 }}>AI агрономич зөвлөх</div>
            <div style={{ fontSize: 11, color: t.muted, fontFamily: mono }}>Бүх талбайн өгөгдлийг мэдэрч хариулна</div>
          </div>
        </div>

        <div className="flex" style={{ gap: 6, flexWrap: "wrap", margin: "12px 0" }}>
          {quicks.map((qk) => (
            <button key={qk} onClick={() => { setQ(qk); ask(qk); }} disabled={busy}
              style={{ fontSize: 11.5, color: t.green, background: t.greenLt, border: `1px solid ${t.line}`,
                borderRadius: 20, padding: "6px 12px", cursor: busy ? "default" : "pointer" }}>
              {qk}
            </button>
          ))}
        </div>

        <div className="flex" style={{ gap: 8 }}>
          <input value={q} onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && ask()}
            placeholder="Асуултаа бичнэ үү... (ж: А-2 талбайд юу хийх вэ?)"
            style={{ flex: 1, padding: "11px 14px", borderRadius: 10, border: `1px solid ${t.line}`,
              fontFamily: sans, fontSize: 13.5, color: t.ink, outline: "none", background: t.panel2 }} />
          <button onClick={() => ask()} disabled={busy || !q.trim()}
            className="flex items-center" style={{ gap: 6, padding: "0 16px", borderRadius: 10, border: "none",
              background: busy || !q.trim() ? t.line : t.green, color: "#fff", cursor: busy ? "default" : "pointer",
              fontFamily: sans, fontSize: 13.5, fontWeight: 600 }}>
            {busy ? <Loader2 size={15} className="spin" /> : <Send size={15} />} Асуух
          </button>
        </div>

        {(ans || busy || err) && (
          <div style={{ marginTop: 16, background: t.panel2, borderRadius: 11, padding: 16,
            borderLeft: `3px solid ${t.green}` }}>
            {busy && <div className="flex items-center" style={{ gap: 8, color: t.sub, fontSize: 13 }}>
              <Loader2 size={15} className="spin" /> Талбайн өгөгдлийг шинжилж байна...</div>}
            {err && <div style={{ color: t.clay, fontSize: 13 }}>{err}</div>}
            {ans && <div style={{ fontSize: 13.5, lineHeight: 1.7, color: t.ink, whiteSpace: "pre-wrap" }}>{ans}</div>}
          </div>
        )}
      </Card>
      <style>{`.spin{animation:sp 1s linear infinite}@keyframes sp{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

/* ═══════════════════════  ТАРИАЛАЛТЫН ХУАНЛИ  ═══════════════════════ */
// Хуурай хээрийн улаан буудай/рапсын үндсэн агротехникийн үйл ажиллагаа
// (тарьсан өдрөөс хойших ойролцоо хоног)
const OPS = [
  { key: "sow",     label: "Тариалалт",                 icon: SproutIcon, off: 0,   note: "Үрийн норм, тарих гүн, хөрсний чийгийг шалга." },
  { key: "nEarly",  label: "Үндсэн азотын тэжээл",       icon: Beaker,     off: 22,  note: "Соёолол–навчлалын үе. Мочевин тараах." },
  { key: "herb",    label: "Хог ургамлын шүршилт",       icon: Bug,        off: 40,  note: "Бутлалтын үе. Гербицид (салхи сул өдөр)." },
  { key: "nTop",    label: "Нэмэлт азотын тэжээл",       icon: Beaker,     off: 52,  note: "Иш сунах үе. Ургац, уургийг нэмнэ." },
  { key: "fung",    label: "Фунгицид / өвчний хяналт",   icon: Leaf,       off: 65,  note: "Түрүүлэх үе. Навч, түрүүг хамгаална." },
  { key: "harvest", label: "Ургац хураалт",              icon: Scissors,   off: 105, note: "Үрийн чийг ~14%-д хүрэхэд хурааж эхэл." },
];

const MON = (m) => m + "-р сар";
function sownToDate(sown, year) {
  const [mm, dd] = (sown || "05-10").split("-").map((x) => parseInt(x, 10));
  return new Date(year, (mm || 5) - 1, dd || 10);
}
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }

function Calendar({ D }) {
  const [filter, setFilter] = useState("active"); // active | all
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const year = today.getFullYear();

  const tasks = useMemo(() => {
    const list = [];
    D.forEach((f) => {
      const base = sownToDate(f.sown, year);
      OPS.forEach((op) => {
        const date = addDays(base, op.off);
        const days = Math.round((date - today) / 86400000);
        const status = days < -7 ? "past" : days <= 7 ? "now" : "soon";
        // Талбайн төлөвөөс хамаарсан яаралтай тэмдэглэгээ
        let urgent = false, extra = "";
        if (op.key === "herb" && f.weed >= 45) { urgent = true; extra = " Хог ургамал өндөр (" + f.weed + "%) — яаралтай."; }
        if ((op.key === "nEarly" || op.key === "nTop") && f.recN > 45) { urgent = true; extra = " Азот дутагдалтай (" + fmt(f.recN) + " кг/га)."; }
        if (op.key === "fung" && f.ndvi < 0.55) { urgent = true; extra = " Эрүүл байдал сул — өвчинд болгоомжтой."; }
        list.push({ id: f.id, crop: f.c, ha: f.ha, op, date, days, status, urgent, note: op.note + extra });
      });
    });
    return list.sort((a, b) => a.date - b.date);
  }, [D, year]);

  const counts = useMemo(() => ({
    now: tasks.filter((t) => t.status === "now").length,
    soon: tasks.filter((t) => t.status === "soon").length,
    urgent: tasks.filter((t) => t.urgent && t.status !== "past").length,
  }), [tasks]);

  // Идэвхтэй = өнгөрснөөс сүүлийн 2 долоо хоног + бүх ирээдүй
  const shown = tasks.filter((t) => (filter === "all" ? true : t.days >= -14));

  // Сараар бүлэглэх
  const groups = useMemo(() => {
    const g = {};
    shown.forEach((t) => {
      const key = t.date.getFullYear() + "-" + (t.date.getMonth() + 1);
      (g[key] ||= { label: MON(t.date.getMonth() + 1), items: [] }).items.push(t);
    });
    return Object.entries(g).sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
  }, [shown]);

  const STAT = {
    past: { c: t.muted, bg: t.panel2, label: "Өнгөрсөн" },
    now:  { c: t.green, bg: t.greenLt, label: "Одоо хийх" },
    soon: { c: t.wheat, bg: t.wheatLt, label: "Удахгүй" },
  };
  const dOfWeek = ["Ням", "Дав", "Мяг", "Лха", "Пүр", "Баа", "Бям"];

  return (
    <div className="flex" style={{ flexDirection: "column", gap: 16 }}>
      {/* Товч тойм */}
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 12 }}>
        <Card>
          <div className="flex items-center justify-between" style={{ marginBottom: 10 }}>
            <span style={{ fontSize: 12, color: t.sub }}>Одоо хийх</span><Clock size={16} color={t.green} />
          </div>
          <div style={{ fontFamily: mono, fontWeight: 600, fontSize: 24, color: t.green }}>{counts.now}</div>
          <div style={{ fontSize: 11, color: t.muted, marginTop: 2 }}>±7 хоногт багтах ажил</div>
        </Card>
        <Card>
          <div className="flex items-center justify-between" style={{ marginBottom: 10 }}>
            <span style={{ fontSize: 12, color: t.sub }}>Удахгүй</span><CalendarDays size={16} color={t.wheat} />
          </div>
          <div style={{ fontFamily: mono, fontWeight: 600, fontSize: 24, color: t.wheat }}>{counts.soon}</div>
          <div style={{ fontSize: 11, color: t.muted, marginTop: 2 }}>төлөвлөх ажил</div>
        </Card>
        <Card>
          <div className="flex items-center justify-between" style={{ marginBottom: 10 }}>
            <span style={{ fontSize: 12, color: t.sub }}>Яаралтай</span><AlertTriangle size={16} color={t.clay} />
          </div>
          <div style={{ fontFamily: mono, fontWeight: 600, fontSize: 24, color: counts.urgent ? t.clay : t.green }}>{counts.urgent}</div>
          <div style={{ fontSize: 11, color: t.muted, marginTop: 2 }}>талбайн төлөвөөс шалтгаалсан</div>
        </Card>
      </div>

      {/* Шүүлтүүр */}
      <div className="flex items-center justify-between" style={{ flexWrap: "wrap", gap: 8 }}>
        <div style={{ fontSize: 12, color: t.muted, fontFamily: mono }}>
          Өнөөдөр: {today.getFullYear()}/{today.getMonth() + 1}/{today.getDate()} · {dOfWeek[today.getDay()]} гараг
        </div>
        <div className="flex" style={{ gap: 6 }}>
          {[["active", "Идэвхтэй"], ["all", "Бүх улирал"]].map(([k, l]) => (
            <button key={k} onClick={() => setFilter(k)} style={{ fontSize: 12, fontWeight: 600,
              padding: "6px 12px", borderRadius: 8, cursor: "pointer",
              border: `1px solid ${filter === k ? t.green : t.line}`,
              background: filter === k ? t.greenLt : t.panel, color: filter === k ? t.green : t.sub }}>
              {l}
            </button>
          ))}
        </div>
      </div>

      {/* Хуанлийн жагсаалт */}
      {groups.length === 0 && (
        <Card><div style={{ fontSize: 13, color: t.muted, textAlign: "center", padding: 20 }}>Харуулах ажил алга.</div></Card>
      )}
      {groups.map(([key, g]) => (
        <div key={key}>
          <div className="flex items-center" style={{ gap: 8, margin: "4px 0 10px" }}>
            <CalendarDays size={15} color={t.green} />
            <span style={{ fontWeight: 700, fontSize: 14 }}>{g.label}</span>
            <span style={{ fontSize: 11, color: t.muted, fontFamily: mono }}>· {g.items.length} ажил</span>
          </div>
          <div className="flex" style={{ flexDirection: "column", gap: 8 }}>
            {g.items.map((tk, i) => {
              const s = STAT[tk.status];
              return (
                <Card key={i} style={{ padding: 0, overflow: "hidden" }}>
                  <div className="flex" style={{ alignItems: "stretch" }}>
                    {/* Огноо */}
                    <div className="flex" style={{ flexDirection: "column", alignItems: "center", justifyContent: "center",
                      minWidth: 66, background: s.bg, padding: "10px 8px", borderRight: `1px solid ${t.line}` }}>
                      <div style={{ fontFamily: mono, fontWeight: 700, fontSize: 19, color: s.c }}>{tk.date.getDate()}</div>
                      <div style={{ fontSize: 10, color: t.muted }}>{MON(tk.date.getMonth() + 1)}</div>
                    </div>
                    {/* Агуулга */}
                    <div style={{ flex: 1, padding: "11px 14px" }}>
                      <div className="flex items-center justify-between" style={{ marginBottom: 3, flexWrap: "wrap", gap: 6 }}>
                        <div className="flex items-center" style={{ gap: 8 }}>
                          <tk.op.icon size={15} color={tk.urgent ? t.clay : t.green} />
                          <span style={{ fontWeight: 600, fontSize: 13.5 }}>{tk.op.label}</span>
                          <span style={{ fontSize: 11, fontFamily: mono, color: t.sub,
                            background: t.panel2, borderRadius: 5, padding: "1px 6px" }}>
                            <tk.crop.icon size={10} style={{ verticalAlign: -1 }} /> {tk.id} · {tk.ha}га
                          </span>
                          {tk.urgent && tk.status !== "past" && (
                            <span style={{ fontSize: 10, fontWeight: 700, color: t.clay,
                              background: t.clayLt, borderRadius: 5, padding: "1px 6px" }}>ЯАРАЛТАЙ</span>
                          )}
                        </div>
                        <span style={{ fontSize: 10.5, fontWeight: 600, color: s.c }}>
                          {s.label}{tk.status === "now" && tk.days !== 0 ? ` (${tk.days > 0 ? tk.days + " хоногт" : Math.abs(tk.days) + " хоног хэтэрсэн"})` : ""}
                        </span>
                      </div>
                      <div style={{ fontSize: 11.5, color: t.sub, lineHeight: 1.5 }}>{tk.note}</div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      ))}

      <div style={{ fontSize: 10.5, fontFamily: mono, color: t.muted, lineHeight: 1.6 }}>
        Огноог тарьсан өдрөөс агротехникийн ойролцоо хугацаагаар тооцно. "Яаралтай" тэмдэглэгээ нь тухайн
        талбайн одоогийн төлөв (хог ургамал, азотын дутагдал, эрүүл байдал)-өөс автоматаар үүснэ. Бодит
        хугацааг цаг агаар, хөрсний байдалд тааруулж тохируул.
      </div>
    </div>
  );
}

/* ═══════════════════════  ЦАГ АГААР  ═══════════════════════ */

// WMO цаг агаарын код → монгол тайлбар, эмож
function wmo(code) {
  const m = {
    0: ["Цэлмэг", "☀️"], 1: ["Багавтар үүлтэй", "🌤️"], 2: ["Үүлшинэ", "⛅"], 3: ["Бүрхэг", "☁️"],
    45: ["Манан", "🌫️"], 48: ["Хярууны манан", "🌫️"],
    51: ["Шиврээ бороо", "🌦️"], 53: ["Шиврээ бороо", "🌦️"], 55: ["Их шиврээ", "🌧️"],
    61: ["Бага зэрэг бороо", "🌦️"], 63: ["Бороо", "🌧️"], 65: ["Их бороо", "🌧️"],
    66: ["Хүйтэн бороо", "🌧️"], 67: ["Их хүйтэн бороо", "🌧️"],
    71: ["Бага цас", "🌨️"], 73: ["Цас", "🌨️"], 75: ["Их цас", "❄️"], 77: ["Цасан ширхэг", "🌨️"],
    80: ["Аадар бороо", "🌦️"], 81: ["Аадар бороо", "🌧️"], 82: ["Хүчтэй аадар", "⛈️"],
    85: ["Цасан аадар", "🌨️"], 86: ["Их цасан аадар", "❄️"],
    95: ["Аянга цахилгаан", "⛈️"], 96: ["Мөндөртэй аянга", "⛈️"], 99: ["Хүчтэй мөндөр", "⛈️"],
  };
  return m[code] || ["—", "🌡️"];
}

const WEEKDAY = ["Ням", "Дав", "Мяг", "Лха", "Пүр", "Баа", "Бям"];
function dayLabel(iso, i) {
  if (i === 0) return "Өнөөдөр";
  if (i === 1) return "Маргааш";
  const d = new Date(iso + "T00:00:00");
  return WEEKDAY[d.getDay()] + " " + (d.getMonth() + 1) + "/" + d.getDate();
}

function Weather({ fields }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState("");

  // Талбайнуудын төвийн координат (эсвэл Сэлэнгэ/Дархан бүсийн анхдагч)
  const loc = useMemo(() => {
    const withGps = fields.filter((f) => f.lat != null && f.lng != null);
    if (!withGps.length) return { lat: 49.62, lng: 105.90 };
    return {
      lat: withGps.reduce((s, f) => s + f.lat, 0) / withGps.length,
      lng: withGps.reduce((s, f) => s + f.lng, 0) / withGps.length,
    };
  }, [fields]);

  async function load() {
    setBusy(true); setErr("");
    try {
      const url = "https://api.open-meteo.com/v1/forecast?latitude=" + loc.lat.toFixed(3) +
        "&longitude=" + loc.lng.toFixed(3) +
        "&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code" +
        "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max" +
        "&timezone=Asia%2FUlaanbaatar&forecast_days=7&wind_speed_unit=ms";
      const res = await fetch(url);
      if (!res.ok) throw new Error("http " + res.status);
      setData(await res.json());
    } catch (e) {
      setErr("Цаг агаарын мэдээ авахад алдаа гарлаа. Интернэт холболтоо шалгаад дахин оролдоно уу.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [loc.lat, loc.lng]);

  const days = useMemo(() => {
    if (!data?.daily) return [];
    const d = data.daily;
    return d.time.map((iso, i) => ({
      iso, i,
      label: dayLabel(iso, i),
      code: d.weather_code[i],
      tmax: d.temperature_2m_max[i],
      tmin: d.temperature_2m_min[i],
      precip: d.precipitation_sum[i] ?? 0,
      pprob: d.precipitation_probability_max[i] ?? 0,
      wind: d.wind_speed_10m_max[i] ?? 0,
    }));
  }, [data]);

  // Агрономийн анхааруулга
  const advisories = useMemo(() => {
    if (!days.length) return [];
    const list = [];
    const totalPrecip = days.reduce((s, d) => s + d.precip, 0);
    const frostDays = days.filter((d) => d.tmin <= 0);
    const sprayDays = days.filter((d) => d.wind < 5 && d.pprob < 40 && d.precip < 1);
    const rainDays = days.filter((d) => d.precip >= 10);
    const windDays = days.filter((d) => d.wind >= 8);

    if (frostDays.length)
      list.push({ tone: "crit", icon: Snowflake,
        title: "Хярууны эрсдэл",
        text: frostDays.map((d) => d.label + " (" + fmt(d.tmin, 0) + "°)").join(", ") +
          " — цантах магадлалтай. Соёолол/цэцэглэлтийн үед онцгой болгоомжил." });

    list.push({ tone: totalPrecip < 8 ? "warn" : "ok", icon: Droplets,
      title: "7 хоногийн хур тунадас: " + fmt(totalPrecip, 1) + " мм",
      text: totalPrecip < 8
        ? "Хуурайших хандлагатай. Чийгийн нөөцөө хэмнэ, шаардлагатай бол усалгаа төлөвл."
        : "Тохиромжтой хур тунадас хүлээгдэж байна. Азотын бордоог борооны өмнө тарааж болно." });

    if (sprayDays.length)
      list.push({ tone: "ok", icon: Wind,
        title: "Шүршилтэнд тохиромжтой өдрүүд",
        text: sprayDays.map((d) => d.label).join(", ") +
          " — салхи сул (<5 м/с), бороогүй. Гербицид/фунгицид шүршихэд тохиромжтой." });
    else
      list.push({ tone: "warn", icon: Wind,
        title: "Шүршилтэнд тохиромжгүй долоо хоног",
        text: "Салхи ихтэй эсвэл бороотой. Дрейф (хий зөөгдөлт)-ээс сэргийлж шүршилтийг хойшлуул." });

    if (rainDays.length)
      list.push({ tone: "warn", icon: CloudRain,
        title: "Их бороо хүлээгдэж байна",
        text: rainDays.map((d) => d.label + " (" + fmt(d.precip, 0) + "мм)").join(", ") +
          " — талбайн ажлыг урьдчилан төлөвлө, машин механизмын зөөлөн хөрсний эрсдэлийг тооц." });

    if (windDays.length)
      list.push({ tone: "warn", icon: Wind,
        title: "Салхи ихтэй өдрүүд",
        text: windDays.map((d) => d.label + " (" + fmt(d.wind, 0) + "м/с)").join(", ") + " — шүршилт, тоос хийсэлтээс болгоомжил." });

    return list;
  }, [days]);

  const cur = data?.current;
  const chartData = days.map((d) => ({
    name: d.label.replace("Өнөөдөр", "Өнөөдөр").slice(0, 6),
    precip: +d.precip.toFixed(1), tmax: Math.round(d.tmax), tmin: Math.round(d.tmin),
  }));

  const TONE = {
    ok:   { c: t.green, bg: t.greenLt },
    warn: { c: t.wheat, bg: t.wheatLt },
    crit: { c: t.clay,  bg: t.clayLt },
  };

  return (
    <div className="flex" style={{ flexDirection: "column", gap: 16 }}>
      {/* Толгой + одоогийн байдал */}
      <Card>
        <div className="flex items-center justify-between" style={{ flexWrap: "wrap", gap: 12 }}>
          <div className="flex items-center" style={{ gap: 12 }}>
            <div style={{ fontSize: 34 }}>{cur ? wmo(cur.weather_code)[1] : "🌡️"}</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>
                Тариалангийн бүс · {loc.lat.toFixed(2)}, {loc.lng.toFixed(2)}
              </div>
              <div style={{ fontSize: 12, color: t.muted, fontFamily: mono }}>
                {busy ? "Ачааллаж байна..." : cur ? wmo(cur.weather_code)[0] : "—"}
                {cur && ` · Чийгшил ${fmt(cur.relative_humidity_2m)}%`}
              </div>
            </div>
          </div>
          <div className="flex items-center" style={{ gap: 18 }}>
            {cur && (
              <>
                <Metric icon={Thermometer} c={t.clay} v={fmt(cur.temperature_2m, 0) + "°"} l="Одоо" />
                <Metric icon={Droplets} c={t.sky} v={fmt(cur.precipitation, 1) + "мм"} l="Тунадас" />
                <Metric icon={Wind} c={t.olive} v={fmt(cur.wind_speed_10m, 0) + "м/с"} l="Салхи" />
              </>
            )}
            <button onClick={load} disabled={busy} className="flex items-center" style={{ gap: 6,
              padding: "8px 12px", borderRadius: 9, border: `1px solid ${t.line}`, background: t.panel2,
              color: t.green, fontFamily: sans, fontSize: 12.5, fontWeight: 600, cursor: busy ? "default" : "pointer" }}>
              <RefreshCw size={13} className={busy ? "spin" : ""} /> Шинэчлэх
            </button>
          </div>
        </div>
      </Card>

      {err && (
        <Card style={{ background: t.clayLt, borderColor: t.clay }}>
          <div className="flex items-center" style={{ gap: 8, color: t.clay, fontSize: 13 }}>
            <AlertTriangle size={16} /> {err}
          </div>
        </Card>
      )}

      {busy && !data && (
        <Card>
          <div className="flex items-center justify-center" style={{ gap: 8, color: t.sub, fontSize: 13, padding: 30 }}>
            <Loader2 size={16} className="spin" /> Open-Meteo-оос 7 хоногийн мэдээ татаж байна...
          </div>
        </Card>
      )}

      {days.length > 0 && (
        <>
          {/* 7 хоногийн карт */}
          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))", gap: 10 }}>
            {days.map((d) => {
              const [desc, emo] = wmo(d.code);
              const frost = d.tmin <= 0;
              return (
                <Card key={d.iso} style={{ padding: 13, borderColor: frost ? t.clay : t.line }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: t.sub, marginBottom: 6 }}>{d.label}</div>
                  <div style={{ fontSize: 26, marginBottom: 4 }}>{emo}</div>
                  <div style={{ fontSize: 10.5, color: t.muted, marginBottom: 8, minHeight: 26, lineHeight: 1.25 }}>{desc}</div>
                  <div className="flex items-center" style={{ gap: 6, fontFamily: mono, marginBottom: 5 }}>
                    <span style={{ fontSize: 15, fontWeight: 700, color: t.ink }}>{fmt(d.tmax, 0)}°</span>
                    <span style={{ fontSize: 12, color: frost ? t.clay : t.muted }}>{fmt(d.tmin, 0)}°</span>
                    {frost && <Snowflake size={12} color={t.clay} />}
                  </div>
                  <div className="flex items-center justify-between" style={{ fontSize: 10.5, fontFamily: mono, color: t.sky }}>
                    <span className="flex items-center" style={{ gap: 3 }}><Droplets size={11} />{fmt(d.precip, 1)}мм</span>
                    <span style={{ color: t.muted }}>{fmt(d.pprob, 0)}%</span>
                  </div>
                  <div className="flex items-center" style={{ gap: 3, fontSize: 10.5, fontFamily: mono, color: t.olive, marginTop: 3 }}>
                    <Wind size={11} />{fmt(d.wind, 0)} м/с
                  </div>
                </Card>
              );
            })}
          </div>

          {/* График */}
          <Card>
            <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>Хур тунадас ба температур</div>
            <div style={{ fontSize: 11.5, color: t.muted, marginBottom: 14 }}>багана = тунадас (мм) · шугам = өдрийн их/бага температур (°C)</div>
            <ResponsiveContainer width="100%" height={250}>
              <ComposedChart data={chartData} margin={{ left: -18, right: 6 }}>
                <CartesianGrid strokeDasharray="2 4" stroke={t.line} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: t.muted }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="p" tick={{ fontSize: 10, fill: t.muted }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="t" orientation="right" tick={{ fontSize: 10, fill: t.muted }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: t.panel2 }} contentStyle={{ borderRadius: 8, border: `1px solid ${t.line}`, fontSize: 12, fontFamily: mono }} />
                <Bar yAxisId="p" dataKey="precip" fill={t.sky} radius={[4, 4, 0, 0]} name="Тунадас (мм)" />
                <Line yAxisId="t" type="monotone" dataKey="tmax" stroke={t.clay} strokeWidth={2} dot={{ r: 2 }} name="Их темп (°)" />
                <Line yAxisId="t" type="monotone" dataKey="tmin" stroke={t.sky} strokeWidth={2} strokeDasharray="4 3" dot={{ r: 2 }} name="Бага темп (°)" />
              </ComposedChart>
            </ResponsiveContainer>
          </Card>

          {/* Агрономийн зөвлөмж */}
          <Card>
            <div className="flex items-center" style={{ gap: 7, fontWeight: 600, fontSize: 14, marginBottom: 12 }}>
              <Sparkles size={15} color={t.green} /> Агрономийн анхааруулга
            </div>
            <div className="flex" style={{ flexDirection: "column", gap: 9 }}>
              {advisories.map((a, i) => (
                <div key={i} className="flex" style={{ gap: 11, background: TONE[a.tone].bg,
                  borderRadius: 10, padding: "11px 13px", borderLeft: `3px solid ${TONE[a.tone].c}` }}>
                  <a.icon size={16} color={TONE[a.tone].c} style={{ flexShrink: 0, marginTop: 1 }} />
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 600, color: t.ink }}>{a.title}</div>
                    <div style={{ fontSize: 11.5, color: t.sub, marginTop: 2, lineHeight: 1.5 }}>{a.text}</div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}

      <div style={{ fontSize: 10.5, fontFamily: mono, color: t.muted, lineHeight: 1.6 }}>
        Эх сурвалж: Open-Meteo (үнэгүй). Координатыг талбайнуудын дунджаар авна. Бодит шийдвэрт орон нутгийн
        цаг уурын мэдээ болон агрономичийн зөвлөгөөг нэмж тулгуурлана.
      </div>
    </div>
  );
}

const Metric = ({ icon: I, c, v, l }) => (
  <div style={{ textAlign: "center" }}>
    <I size={15} color={c} style={{ margin: "0 auto 2px" }} />
    <div style={{ fontFamily: mono, fontWeight: 700, fontSize: 15, color: t.ink }}>{v}</div>
    <div style={{ fontSize: 9.5, color: t.muted }}>{l}</div>
  </div>
);

/* ═══════════════════════  ГАН · ХӨРСНИЙ ЧИЙГ МОДУЛЬ  ═══════════════════════
   Монголын газар тариалангийн №1 эрсдэл — ган, чийгийн дутагдал (2025 онд
   улсын буудайн ургац 5 жилийн дунджаас ~40% унасны гол шалтгаан).
   Open-Meteo-ийн (а) 10 жилийн архив, (б) хөрсний 5 давхаргын чийг,
   (в) 16 хоногийн урьдчилсан мэдээг нэгтгэж ган эрсдэлийн оноо гаргана. */

// Хөрсний усны тогтмолууд (хүрэн шавранцар хөрс, ойролцоо)
const SOIL_WP = 0.10; // хатах цэг, m³/m³ — үүнээс доош ургамал ус авч чадахгүй
const SOIL_FC = 0.28; // талбайн чийг багтаамж, m³/m³
const SM_LAYERS = [
  { key: "soil_moisture_0_to_1cm",   label: "0–1 см",   cm: 1 },
  { key: "soil_moisture_1_to_3cm",   label: "1–3 см",   cm: 2 },
  { key: "soil_moisture_3_to_9cm",   label: "3–9 см",   cm: 6 },
  { key: "soil_moisture_9_to_27cm",  label: "9–27 см",  cm: 18 },
  { key: "soil_moisture_27_to_81cm", label: "27–81 см", cm: 54 },
];
const PAW_CAP_MM = (SOIL_FC - SOIL_WP) * 81 * 10; // 0–81 см үеийн ашиглагдах усны багтаамж ≈ 146 мм

const isoDate = (d) =>
  d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");

function Drought({ fields }) {
  const [arch, setArch] = useState(null);
  const [fc, setFc] = useState(null);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState("");

  const loc = useMemo(() => {
    const withGps = fields.filter((f) => f.lat != null && f.lng != null);
    if (!withGps.length) return { lat: 49.62, lng: 105.90 };
    return {
      lat: withGps.reduce((s, f) => s + f.lat, 0) / withGps.length,
      lng: withGps.reduce((s, f) => s + f.lng, 0) / withGps.length,
    };
  }, [fields]);
  const totalHa = useMemo(() => fields.reduce((s, f) => s + (+f.ha || 0), 0), [fields]);

  async function load() {
    setBusy(true); setErr("");
    try {
      const now = new Date();
      const seasonYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
      const base = "latitude=" + loc.lat.toFixed(3) + "&longitude=" + loc.lng.toFixed(3) +
        "&timezone=Asia%2FUlaanbaatar";
      const archUrl = "https://archive-api.open-meteo.com/v1/archive?" + base +
        "&start_date=" + (seasonYear - 10) + "-04-01&end_date=" + isoDate(now) +
        "&daily=precipitation_sum,et0_fao_evapotranspiration";
      const fcUrl = "https://api.open-meteo.com/v1/forecast?" + base +
        "&hourly=" + SM_LAYERS.map((l) => l.key).join(",") +
        "&daily=precipitation_sum,et0_fao_evapotranspiration&past_days=14&forecast_days=16";
      const [a, f] = await Promise.all([fetch(archUrl), fetch(fcUrl)]);
      if (!a.ok || !f.ok) throw new Error("http");
      setArch(await a.json());
      setFc(await f.json());
    } catch (e) {
      setErr("Ган/чийгийн өгөгдөл татахад алдаа гарлаа. Интернэт холболтоо шалгаад дахин оролдоно уу.");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [loc.lat, loc.lng]);

  const calc = useMemo(() => {
    if (!arch?.daily?.time || !fc?.daily?.time) return null;
    const now = new Date();
    const todayIso = isoDate(now);
    const seasonYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    const endMD = now.getMonth() >= 3 ? todayIso.slice(5) : "10-31";

    // 1) Жил бүрийн 4-р сарын 1 → өнөөдрийн сар/өдөр хүртэлх тунадас, ET₀-ийн нийлбэр
    const sums = {};
    const seen = new Set();
    const at = arch.daily.time, ap = arch.daily.precipitation_sum, ae = arch.daily.et0_fao_evapotranspiration;
    for (let i = 0; i < at.length; i++) {
      const md = at[i].slice(5);
      if (md < "04-01" || md > endMD || ap[i] == null) continue;
      const y = +at[i].slice(0, 4);
      (sums[y] ||= { p: 0, e: 0 }).p += ap[i];
      sums[y].e += ae?.[i] ?? 0;
      if (y === seasonYear) seen.add(at[i]);
    }
    // Архивын сүүлийн хоногийн хоцрогдлыг урьдчилсан мэдээний past_days-ээр нөхнө
    const ft = fc.daily.time, fp = fc.daily.precipitation_sum, fe = fc.daily.et0_fao_evapotranspiration;
    for (let i = 0; i < ft.length; i++) {
      const iso = ft[i];
      if (iso > todayIso || iso.slice(0, 4) !== String(seasonYear)) continue;
      const md = iso.slice(5);
      if (md < "04-01" || md > endMD || seen.has(iso) || fp[i] == null) continue;
      (sums[seasonYear] ||= { p: 0, e: 0 }).p += fp[i];
      sums[seasonYear].e += fe?.[i] ?? 0;
    }

    const hist = [];
    for (let y = seasonYear - 10; y < seasonYear; y++) if (sums[y]) hist.push({ y, p: sums[y].p, e: sums[y].e });
    const cur = sums[seasonYear] || { p: 0, e: 0 };
    const normP = hist.length ? hist.reduce((s, h) => s + h.p, 0) / hist.length : 0;
    const normE = hist.length ? hist.reduce((s, h) => s + h.e, 0) / hist.length : 0;
    const ratio = normP > 0 ? cur.p / normP : 1;
    const balCur = cur.p - cur.e;   // усны баланс: тунадас − ууршилт (P − ET₀)
    const balNorm = normP - normE;

    // 2) Хөрсний чийгийн профайл — хамгийн сүүлийн цагийн ажиглалт
    const ht = fc.hourly?.time || [];
    const nowKey = todayIso + "T" + String(now.getHours()).padStart(2, "0") + ":59";
    let hi = -1;
    for (let i = ht.length - 1; i >= 0; i--) {
      if (ht[i] <= nowKey && fc.hourly[SM_LAYERS[0].key]?.[i] != null) { hi = i; break; }
    }
    const layers = SM_LAYERS.map((L) => {
      const v = hi >= 0 ? fc.hourly[L.key]?.[hi] : null;
      const paw = v == null ? 0 : clamp(((v - SOIL_WP) / (SOIL_FC - SOIL_WP)) * 100, 0, 120);
      const mm = v == null ? 0 : Math.max(0, v - SOIL_WP) * L.cm * 10;
      return { ...L, v, paw, mm };
    });
    const pawMm = layers.reduce((s, l) => s + l.mm, 0);
    const pawPct = clamp((pawMm / PAW_CAP_MM) * 100, 0, 120);

    // 3) Ирэх 16 хоногийн тунадас
    const future = [];
    for (let i = 0; i < ft.length; i++)
      if (ft[i] > todayIso) future.push({ iso: ft[i], label: +ft[i].slice(5, 7) + "/" + +ft[i].slice(8), p: +(fp[i] ?? 0).toFixed(1) });
    const next16 = future.reduce((s, d) => s + d.p, 0);

    // 4) Ган эрсдэлийн нэгдсэн оноо (0–100)
    const riskPrecip = clamp((1 - ratio) * 140, 0, 100);      // улирлын тунадасны хомсдол
    const riskSoil = clamp(100 - pawPct, 0, 100);             // хөрсний чийгийн нөөц
    const riskFut = clamp((1 - next16 / 25) * 100, 0, 100);   // ойрын хур тунадасны хүлээлт
    const risk = Math.round(clamp(riskPrecip * 0.35 + riskSoil * 0.45 + riskFut * 0.2, 0, 100));

    const cls = ratio < 0.5 ? { label: "Гамшигт ган", tone: "crit" }
      : ratio < 0.7 ? { label: "Хүчтэй ган", tone: "crit" }
      : ratio < 0.85 ? { label: "Ганшилт", tone: "warn" }
      : ratio <= 1.15 ? { label: "Хэвийн", tone: "ok" }
      : { label: "Чийг сайтай", tone: "ok" };
    const lvl = risk >= 70 ? { label: "Маш өндөр", tone: "crit" }
      : risk >= 50 ? { label: "Өндөр", tone: "crit" }
      : risk >= 25 ? { label: "Дунд", tone: "warn" }
      : { label: "Бага", tone: "ok" };

    const yearChart = [
      ...hist.map((h) => ({ name: "'" + String(h.y).slice(2), p: +h.p.toFixed(0), now: false })),
      { name: "'" + String(seasonYear).slice(2), p: +cur.p.toFixed(0), now: true },
    ];

    return { seasonYear, endMD, cur, normP, balCur, balNorm, ratio, cls, layers, hi,
      hiTime: hi >= 0 ? ht[hi] : "", pawMm, pawPct, future, next16, risk, lvl,
      riskPrecip, riskSoil, riskFut, yearChart };
  }, [arch, fc]);

  const TONE = {
    ok:   { c: t.green, bg: t.greenLt },
    warn: { c: t.wheat, bg: t.wheatLt },
    crit: { c: t.clay,  bg: t.clayLt },
  };

  // Чийг хэмнэх арга хэмжээний эдийн засаг (буудай 1100₮/кг, дундаж нөхцөлд)
  const practices = [
    { icon: Tractor, name: "Шууд тарилт (no-till)", gain: [0.3, 0.5],
      note: "Сүрлэн бүрхэвч ууршилтыг 60–70% бууруулна. Казахстаны хээрийн бүсэд ургац 30–40% өссөн туршлагатай." },
    { icon: Snowflake, name: "Цас тогтоолт (өндөр сүрэл 25–30 см, кулис)", gain: [0.2, 0.3],
      note: "Хээрийн бүсэд жилийн тунадасны ~40% нь цас — тогтоовол хавар 20–30 мм нэмэлт чийг хөрсөнд шингэнэ." },
    { icon: Beaker, name: "Химийн уринш (механик элдэншүүлэг цөөлөх)", gain: [0.1, 0.2],
      note: "Элдэншүүлэг бүр хөрснөөс 10–15 мм чийг алдуулдаг — хог ургамлыг гербицидээр дарж чийгээ хамгаална." },
  ];
  const gainTug = (tHa) => totalHa * tHa * 1000 * 1100;

  return (
    <div className="flex" style={{ flexDirection: "column", gap: 16 }}>
      {/* Асуудлын тайлбар */}
      <Card style={{ background: t.greenLt, borderColor: t.line }}>
        <div className="flex items-center" style={{ gap: 8, fontWeight: 600, fontSize: 14, marginBottom: 6 }}>
          <Sun size={16} color={t.green} /> Яагаад ган бол №1 эрсдэл вэ?
        </div>
        <div style={{ fontSize: 12, color: t.sub, lineHeight: 1.6 }}>
          Монголын тариалан дийлэнхдээ <b>усалгаагүй</b> — ургац бүхэлдээ байгалийн хур тунадаснаас хамаардаг.
          2025 онд 5–7-р сарын ган, халууны улмаас улсын буудайн ургац <b>282 мянган тн</b> болж, сүүлийн 5 жилийн
          дунджаас <b>~40% унасан</b>. Энэ модуль таны талбайн бүсийн бодит өгөгдлөөр ган эрсдэлийг хэмжиж,
          чийг хэмнэх шийдвэрийг цагт нь гаргахад тусална.
        </div>
      </Card>

      {err && (
        <Card style={{ background: t.clayLt, borderColor: t.clay }}>
          <div className="flex items-center" style={{ gap: 8, color: t.clay, fontSize: 13 }}>
            <AlertTriangle size={16} /> {err}
          </div>
        </Card>
      )}

      {busy && !calc && (
        <Card>
          <div className="flex items-center justify-center" style={{ gap: 8, color: t.sub, fontSize: 13, padding: 30 }}>
            <Loader2 size={16} className="spin" /> 10 жилийн архив + хөрсний чийгийн өгөгдөл татаж байна...
          </div>
        </Card>
      )}

      {calc && (
        <>
          {/* Эрсдэлийн нэгдсэн самбар */}
          <Card>
            <div className="flex items-center justify-between" style={{ flexWrap: "wrap", gap: 16 }}>
              <div className="flex items-center" style={{ gap: 16 }}>
                <Ring value={calc.risk} size={84} color={TONE[calc.lvl.tone].c} label="эрсдэл" />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>
                    Ган эрсдэл: <span style={{ color: TONE[calc.lvl.tone].c }}>{calc.lvl.label}</span>
                  </div>
                  <div style={{ fontSize: 12, color: t.muted, fontFamily: mono, marginTop: 3 }}>
                    Улирлын ангилал: <span style={{ color: TONE[calc.cls.tone].c, fontWeight: 600 }}>{calc.cls.label}</span>
                    {" · "}{calc.seasonYear}-04-01 → өнөөдөр
                  </div>
                  <div style={{ fontSize: 11, color: t.muted, marginTop: 4, fontFamily: mono }}>
                    тунадас {fmt(calc.riskPrecip)} · хөрс {fmt(calc.riskSoil)} · прогноз {fmt(calc.riskFut)} (жин 35/45/20)
                  </div>
                </div>
              </div>
              <div className="flex items-center" style={{ gap: 18, flexWrap: "wrap" }}>
                <Metric icon={CloudRain} c={t.sky} v={fmt(calc.cur.p, 0) + "мм"} l={"Улирлын тунадас (норм " + fmt(calc.normP, 0) + ")"} />
                <Metric icon={Droplets} c={calc.pawPct < 40 ? t.clay : t.green} v={fmt(calc.pawMm, 0) + "мм"} l={"Хөрсний нөөц ус (" + fmt(calc.pawPct, 0) + "%)"} />
                <Metric icon={Thermometer} c={calc.balCur < 0 ? t.clay : t.green} v={fmt(calc.balCur, 0) + "мм"} l={"Усны баланс P−ET₀ (норм " + fmt(calc.balNorm, 0) + ")"} />
                <Metric icon={CalendarDays} c={t.olive} v={fmt(calc.next16, 0) + "мм"} l="Ирэх 16 хоногт" />
                <button onClick={load} disabled={busy} className="flex items-center" style={{ gap: 6,
                  padding: "8px 12px", borderRadius: 9, border: `1px solid ${t.line}`, background: t.panel2,
                  color: t.green, fontFamily: sans, fontSize: 12.5, fontWeight: 600, cursor: busy ? "default" : "pointer" }}>
                  <RefreshCw size={13} className={busy ? "spin" : ""} /> Шинэчлэх
                </button>
              </div>
            </div>
          </Card>

          <div className="ag-mobile-single grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(330px,1fr))", gap: 16 }}>
            {/* 11 жилийн улирлын тунадас */}
            <Card>
              <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>
                Улирлын тунадас, сүүлийн 11 жил (04-01 → {calc.endMD.replace("-", "/")})
              </div>
              <div style={{ fontSize: 11.5, color: t.muted, marginBottom: 12 }}>
                тасархай шугам = 10 жилийн норм {fmt(calc.normP, 0)} мм · туйлын багана = энэ жил
              </div>
              <ResponsiveContainer width="100%" height={210}>
                <BarChart data={calc.yearChart} margin={{ left: -22, right: 6 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke={t.line} vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: t.muted }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: t.muted }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: t.panel2 }} contentStyle={{ borderRadius: 8, border: `1px solid ${t.line}`, fontSize: 12, fontFamily: mono }} />
                  <ReferenceLine y={calc.normP} stroke={t.sub} strokeDasharray="5 4" />
                  <Bar dataKey="p" name="Тунадас (мм)" radius={[4, 4, 0, 0]}>
                    {calc.yearChart.map((d, i) => (
                      <Cell key={i} fill={d.now ? (calc.ratio < 0.85 ? t.clay : t.wheat) : t.sky} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Card>

            {/* Хөрсний чийгийн профайл */}
            <Card>
              <div className="flex items-center" style={{ gap: 7, fontWeight: 600, fontSize: 14, marginBottom: 4 }}>
                <Layers size={15} color={t.green} /> Хөрсний чийгийн профайл (гүнээр)
              </div>
              <div style={{ fontSize: 11.5, color: t.muted, marginBottom: 12, fontFamily: mono }}>
                {calc.hiTime && "ажиглалт: " + calc.hiTime.replace("T", " ") + " · "}
                % = ургамлын ашиглах боломжит чийг (ХЦ {SOIL_WP} → ТЧБ {SOIL_FC} m³/m³)
              </div>
              {calc.layers.map((L) => {
                const col = L.paw < 30 ? t.clay : L.paw < 55 ? t.wheat : t.green;
                return (
                  <div key={L.key} style={{ marginBottom: 10 }}>
                    <div className="flex justify-between" style={{ fontSize: 11, fontFamily: mono, color: t.sub, marginBottom: 3 }}>
                      <span>{L.label}</span>
                      <span>
                        <span style={{ color: col, fontWeight: 700 }}>{fmt(L.paw, 0)}%</span>
                        <span style={{ color: t.muted }}> · {L.v == null ? "—" : L.v.toFixed(3)} m³/m³</span>
                      </span>
                    </div>
                    <div style={{ height: 8, background: t.panel2, borderRadius: 4, overflow: "hidden" }}>
                      <div style={{ width: clamp(L.paw, 0, 100) + "%", height: "100%", background: col, borderRadius: 4 }} />
                    </div>
                  </div>
                );
              })}
              <div style={{ fontSize: 11.5, color: t.sub, marginTop: 10, lineHeight: 1.5 }}>
                Нийт ашиглагдах ус (0–81 см): <b style={{ fontFamily: mono }}>{fmt(calc.pawMm, 0)} мм</b> /
                багтаамж {fmt(PAW_CAP_MM, 0)} мм. Буудай өдөрт 3–5 мм зарцуулдаг тул энэ нөөц
                ойролцоогоор <b style={{ fontFamily: mono }}>{fmt(calc.pawMm / 4, 0)} хоног</b> хүрэлцэнэ.
              </div>
            </Card>
          </div>

          {/* Ирэх 16 хоногийн тунадас */}
          <Card>
            <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>Ирэх 16 хоногийн хур тунадас</div>
            <div style={{ fontSize: 11.5, color: t.muted, marginBottom: 12 }}>
              нийт {fmt(calc.next16, 0)} мм хүлээгдэж байна{calc.next16 < 15 ? " — чийг нөхөгдөхөөргүй бага" : ""}
            </div>
            <ResponsiveContainer width="100%" height={170}>
              <BarChart data={calc.future} margin={{ left: -22, right: 6 }}>
                <CartesianGrid strokeDasharray="2 4" stroke={t.line} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: t.muted }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: t.muted }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: t.panel2 }} contentStyle={{ borderRadius: 8, border: `1px solid ${t.line}`, fontSize: 12, fontFamily: mono }} />
                <Bar dataKey="p" name="Тунадас (мм)" fill={t.sky} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          {/* Чийг хэмнэх шийдлүүд + эдийн засаг */}
          <Card>
            <div className="flex items-center" style={{ gap: 7, fontWeight: 600, fontSize: 14, marginBottom: 4 }}>
              <Sparkles size={15} color={t.green} /> Чийг хэмнэх шийдлүүд — танай {fmt(totalHa)} га-д
            </div>
            <div style={{ fontSize: 11.5, color: t.muted, marginBottom: 12 }}>
              Казахстан, Канадын хээрийн бүсэд батлагдсан хуурай тариалангийн (dryland) агротехник ·
              үнэлгээ: буудай 1,100₮/кг
            </div>
            <div className="flex" style={{ flexDirection: "column", gap: 10 }}>
              {practices.map((p, i) => (
                <div key={i} className="flex" style={{ gap: 12, background: t.panel2, borderRadius: 10,
                  padding: "12px 14px", borderLeft: `3px solid ${t.green}`, flexWrap: "wrap", alignItems: "center" }}>
                  <p.icon size={18} color={t.green} style={{ flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{p.name}</div>
                    <div style={{ fontSize: 11.5, color: t.sub, marginTop: 2, lineHeight: 1.5 }}>{p.note}</div>
                  </div>
                  <div style={{ textAlign: "right", fontFamily: mono }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: t.green }}>
                      +{p.gain[0]}–{p.gain[1]} тн/га
                    </div>
                    <div style={{ fontSize: 11, color: t.muted }}>
                      ≈ {tug(gainTug(p.gain[0]))}–{tug(gainTug(p.gain[1]))}/жил
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex" style={{ gap: 11, background: t.wheatLt, borderRadius: 10, padding: "11px 13px",
              borderLeft: `3px solid ${t.wheat}`, marginTop: 10 }}>
              <ShieldCheck size={16} color={t.wheat} style={{ flexShrink: 0, marginTop: 1 }} />
              <div style={{ fontSize: 11.5, color: t.sub, lineHeight: 1.55 }}>
                <b style={{ color: t.ink }}>Нэмэлт хамгаалалт:</b> тарилтын хугацааг хөрсний 3–9 см давхаргын
                чийгээр шийдэх (55%-иас доош бол хойшлуулах/гүн тарих), ганд тэсвэртэй эрт болцтой сорт сонгох,
                мөндөр/гангийн даатгалд хамрагдах. Ган өндөр жилд эдгээр нь алдагдлыг хамгийн их бууруулдаг.
              </div>
            </div>
          </Card>

          <div style={{ fontSize: 10.5, fontFamily: mono, color: t.muted, lineHeight: 1.6 }}>
            Эх сурвалж: Open-Meteo архив/прогноз (ERA5, ICON — үнэгүй) · ургацын статистик: FAO GIEWS ·
            no-till үр дүн: FAO/Дэлхийн банк, Казахстаны хээрийн бүсийн судалгаа. Хөрсний тогтмолууд (ХЦ/ТЧБ)
            ойролцоо утга тул өөрийн хөрсний шинжилгээгээр тохируулж болно.
          </div>
        </>
      )}
    </div>
  );
}

/* ═══════════════════════  АГРОДРОН МОДУЛЬ  ═══════════════════════ */

/* --- JPEG-ээс GPS/EXIF метадата задлах (гуравдагч сангүй, цэвэр JS) --- */
function readExifGPS(buf) {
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

/* --- RGB зурагнаас ургамлын индекс (VARI) → NDVI прокси --- */
async function imageHealth(file) {
  const bmp = await createImageBitmap(file);
  const s = 72;
  const cv = document.createElement("canvas");
  cv.width = s; cv.height = s;
  const ctx = cv.getContext("2d");
  ctx.drawImage(bmp, 0, 0, s, s);
  const { data } = ctx.getImageData(0, 0, s, s);
  let sum = 0, cnt = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const denom = g + r - b;
    if (denom <= 0) continue;
    const v = (g - r) / denom; // VARI
    if (v > -0.7 && v < 0.95) { sum += v; cnt++; }
  }
  const vari = cnt ? sum / cnt : 0;
  const ndvi = clamp(0.38 + vari * 0.9, 0.15, 0.9); // прокси NDVI
  const thumb = cv.toDataURL("image/jpeg", 0.6);
  return { vari, ndvi, thumb };
}

/* --- Хамгийн ойрын талбайг GPS-ээр олох (км) --- */
function nearestField(lat, lng, fields) {
  let best = null, bd = Infinity;
  for (const f of fields) {
    const dx = (f.lat - lat) * 111;
    const dy = (f.lng - lng) * 111 * Math.cos((lat * Math.PI) / 180);
    const d = Math.hypot(dx, dy);
    if (d < bd) { bd = d; best = f; }
  }
  return { field: best, km: bd };
}

/* ─────────────────────────  АГРОДРОН UI  ───────────────────────── */
function Drone({ D, fields, applyNdvi }) {
  const [photos, setPhotos] = useState([]);
  const [busy, setBusy] = useState(false);
  const [applied, setApplied] = useState(false);

  async function onFiles(fileList) {
    const files = Array.from(fileList).filter((f) => /image\/(jpe?g|png)/.test(f.type));
    if (!files.length) return;
    setBusy(true); setApplied(false);
    const out = [];
    for (const file of files) {
      const buf = await file.arrayBuffer();
      const gps = readExifGPS(buf);
      const { vari, ndvi, thumb } = await imageHealth(file);
      let match = null, km = null;
      if (gps?.lat != null) {
        const nf = nearestField(gps.lat, gps.lng, fields);
        km = nf.km;
        match = nf.km < 5 ? nf.field.id : null; // 5 км дотор бол оноох
      }
      out.push({
        name: file.name, thumb, vari, ndvi,
        lat: gps?.lat ?? null, lng: gps?.lng ?? null,
        date: gps?.dateTime ?? "", match, manual: match, km,
      });
    }
    setPhotos((p) => [...p, ...out]);
    setBusy(false);
  }

  const setManual = (i, id) =>
    setPhotos((p) => p.map((ph, j) => (j === i ? { ...ph, manual: id || null } : ph)));

  // Талбай бүрийн онооход бэлэн дундаж NDVI
  const grouped = useMemo(() => {
    const g = {};
    photos.forEach((ph) => { if (ph.manual) (g[ph.manual] ||= []).push(ph.ndvi); });
    const res = {};
    Object.entries(g).forEach(([id, arr]) => { res[id] = arr.reduce((s, v) => s + v, 0) / arr.length; });
    return res;
  }, [photos]);

  const nGrouped = Object.keys(grouped).length;

  function apply() {
    if (!nGrouped) return;
    applyNdvi(grouped);
    setApplied(true);
  }

  return (
    <div className="flex" style={{ flexDirection: "column", gap: 16 }}>
      <NdviScout />
      <h2 style={{ fontSize: 15, margin: 0 }}>JPG/PNG зургийн тусдаа үнэлгээ · NDVI GeoTIFF биш</h2>
      {/* Тайлбар */}
      <Card style={{ background: t.greenLt, borderColor: t.line }}>
        <div className="flex items-center" style={{ gap: 8, fontWeight: 600, fontSize: 14, marginBottom: 6 }}>
          <Plane size={16} color={t.green} /> Дроны зургаас талбайн эрүүл байдлыг тодорхойлох
        </div>
        <div style={{ fontSize: 12, color: t.sub, lineHeight: 1.6 }}>
          DJI зургийг оруулахад <b>EXIF/GPS координат</b> задарч, ойролцоо талбайд автоматаар оноогдоно. RGB зурагнаас
          <b> ургамлын индекс (VARI)</b> тооцож эрүүл байдлыг үнэлнэ. Жинхэнэ NDVI-д мультиспектрал камер (Mavic 3M,
          P4 Multispectral) шаардлагатай — процесс адилхан, зөвхөн улаан/NIR суваг нэмэгдэнэ.
        </div>
      </Card>

      {/* Оруулах талбар */}
      <Card>
        <label style={{ display: "block", border: `2px dashed ${t.line}`, borderRadius: 12, padding: 28,
          textAlign: "center", cursor: "pointer", background: t.panel2 }}>
          <input type="file" accept="image/jpeg,image/png" multiple style={{ display: "none" }}
            onChange={(e) => onFiles(e.target.files)} />
          <Upload size={26} color={t.green} style={{ margin: "0 auto 8px" }} />
          <div style={{ fontWeight: 600, fontSize: 13.5 }}>Дроны зураг оруулах</div>
          <div style={{ fontSize: 11.5, color: t.muted, marginTop: 3 }}>JPG/PNG · олон зураг сонгож болно · EXIF/GPS-тэй бол илүү сайн</div>
        </label>
        {busy && (
          <div className="flex items-center" style={{ gap: 8, color: t.sub, fontSize: 12.5, marginTop: 12 }}>
            <Loader2 size={15} className="spin" /> Зураг боловсруулж, GPS задалж байна...
          </div>
        )}
      </Card>

      {photos.length > 0 && (
        <div className="ag-stack grid" style={{ gridTemplateColumns: "1fr 380px", gap: 16, alignItems: "start" }}>
          {/* Газрын зураг */}
          <Card>
            <div className="flex items-center justify-between" style={{ marginBottom: 4 }}>
              <div className="flex items-center" style={{ gap: 7, fontWeight: 600, fontSize: 14 }}>
                <MapPinned size={15} color={t.green} /> Газарзүйн эрүүл байдлын зураглал
              </div>
              <span style={{ fontSize: 11, fontFamily: mono, color: t.muted }}>{photos.filter(p=>p.lat!=null).length} GPS цэг</span>
            </div>
            <div style={{ fontSize: 11.5, color: t.muted, marginBottom: 12 }}>Дугуй = талбай · цэг = дроны зураг (ногоон=эрүүл, улаан=сул)</div>
            <GeoMap D={D} photos={photos} />
          </Card>

          {/* Оноох самбар */}
          <Card>
            <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>Талбайд оноох</div>
            <div style={{ fontSize: 11.5, color: t.muted, marginBottom: 12 }}>
              {nGrouped ? `${nGrouped} талбайн эрүүл байдал шинэчлэгдэхэд бэлэн` : "GPS-тэй зураг эсвэл гар оноолт хэрэгтэй"}
            </div>
            <div className="flex" style={{ flexDirection: "column", gap: 7, maxHeight: 220, overflowY: "auto", marginBottom: 12 }}>
              {Object.entries(grouped).map(([id, ndvi]) => {
                const cur = D.find((f) => f.id === id);
                const diff = (ndvi - cur.ndvi) * 100;
                return (
                  <div key={id} className="flex items-center justify-between"
                    style={{ background: t.panel2, borderRadius: 8, padding: "8px 11px" }}>
                    <span style={{ fontFamily: mono, fontWeight: 600, fontSize: 13 }}>{id}</span>
                    <span style={{ fontSize: 11.5, fontFamily: mono, color: t.sub }}>
                      {fmt(cur.ndvi * 100)}% → <b style={{ color: t.green }}>{fmt(ndvi * 100)}%</b>
                      <span style={{ color: diff >= 0 ? t.green : t.clay, marginLeft: 5 }}>
                        {diff >= 0 ? "+" : ""}{fmt(diff)}
                      </span>
                    </span>
                  </div>
                );
              })}
              {!nGrouped && <div style={{ fontSize: 12, color: t.muted }}>Онооход бэлэн зураг алга.</div>}
            </div>
            <button onClick={apply} disabled={!nGrouped}
              className="flex items-center justify-center" style={{ width: "100%", gap: 7, padding: "11px",
                borderRadius: 10, border: "none", fontFamily: sans, fontWeight: 600, fontSize: 13.5,
                background: nGrouped ? t.green : t.line, color: "#fff", cursor: nGrouped ? "pointer" : "default" }}>
              <Crosshair size={15} /> Эрүүл байдлыг талбайд оноох
            </button>
            {applied && (
              <div className="flex items-center" style={{ gap: 6, color: t.green, fontSize: 12, marginTop: 9 }}>
                <CheckCircle2 size={14} /> Шинэчлэгдлээ. Бусад таб дахь ургац/анхаарал автоматаар дахин тооцоологдсон.
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Зургийн жагсаалт */}
      {photos.length > 0 && (
        <Card>
          <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 12 }}>Боловсруулсан зураг ({photos.length})</div>
          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(240px,1fr))", gap: 12 }}>
            {photos.map((ph, i) => {
              const hc = ph.ndvi > 0.65 ? t.green : ph.ndvi > 0.5 ? t.wheat : t.clay;
              return (
                <div key={i} style={{ border: `1px solid ${t.line}`, borderRadius: 11, overflow: "hidden", background: t.panel }}>
                  <div style={{ position: "relative", height: 96, background: t.panel2 }}>
                    <img src={ph.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    <span style={{ position: "absolute", top: 6, right: 6, background: hc, color: "#fff",
                      fontSize: 10.5, fontFamily: mono, fontWeight: 600, padding: "2px 7px", borderRadius: 20 }}>
                      NDVI {fmt(ph.ndvi * 100)}%
                    </span>
                  </div>
                  <div style={{ padding: 10 }}>
                    <div style={{ fontSize: 11, color: t.muted, marginBottom: 6, overflow: "hidden",
                      textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ph.name}</div>
                    <div style={{ fontSize: 10.5, fontFamily: mono, color: t.sub, marginBottom: 8 }}>
                      {ph.lat != null
                        ? `${ph.lat.toFixed(4)}, ${ph.lng.toFixed(4)}`
                        : "GPS алга — гар оноолт"}
                      {ph.km != null && ph.match && ` · ${ph.km.toFixed(1)}км`}
                    </div>
                    <select value={ph.manual || ""} onChange={(e) => setManual(i, e.target.value)}
                      style={{ width: "100%", padding: "6px 8px", borderRadius: 8, border: `1px solid ${t.line}`,
                        fontFamily: mono, fontSize: 12, color: t.ink, background: t.panel2, outline: "none" }}>
                      <option value="">— талбай сонгох —</option>
                      {fields.map((f) => <option key={f.id} value={f.id}>{f.id} · {CROP[f.crop].short}</option>)}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}

/* --- Газрын зураг (SVG проекц) --- */
function GeoMap({ D, photos }) {
  const pts = [...D.map((f) => ({ lat: f.lat, lng: f.lng })), ...photos.filter((p) => p.lat != null)];
  const lats = pts.map((p) => p.lat), lngs = pts.map((p) => p.lng);
  const pad = 0.02;
  const minLat = Math.min(...lats) - pad, maxLat = Math.max(...lats) + pad;
  const minLng = Math.min(...lngs) - pad, maxLng = Math.max(...lngs) + pad;
  const W = 560, H = 340;
  const px = (lng) => ((lng - minLng) / (maxLng - minLng)) * W;
  const py = (lat) => H - ((lat - minLat) / (maxLat - minLat)) * H;
  const hc = (n) => (n > 0.65 ? t.green : n > 0.5 ? t.wheat : t.clay);

  return (
    <div className="ag-geo" style={{ width: "100%", background: t.panel2, borderRadius: 10, overflow: "hidden" }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", display: "block" }}>
        {/* тор */}
        {[0.25, 0.5, 0.75].map((g) => (
          <g key={g}>
            <line x1={W * g} y1={0} x2={W * g} y2={H} stroke={t.line} strokeWidth="1" strokeDasharray="3 5" />
            <line x1={0} y1={H * g} x2={W} y2={H * g} stroke={t.line} strokeWidth="1" strokeDasharray="3 5" />
          </g>
        ))}
        {/* талбайн дугуй */}
        {D.map((f) => (
          <g key={f.id}>
            <circle cx={px(f.lng)} cy={py(f.lat)} r={Math.sqrt(f.ha) * 1.5} fill={hc(f.ndvi)} fillOpacity="0.18"
              stroke={hc(f.ndvi)} strokeWidth="1.5" />
            <text x={px(f.lng)} y={py(f.lat) + 3.5} textAnchor="middle"
              style={{ fontFamily: mono, fontSize: 10, fontWeight: 600, fill: t.ink }}>{f.id}</text>
          </g>
        ))}
        {/* дроны зургийн цэг */}
        {photos.filter((p) => p.lat != null).map((p, i) => (
          <circle key={i} cx={px(p.lng)} cy={py(p.lat)} r="4" fill={hc(p.ndvi)}
            stroke="#fff" strokeWidth="1.5" />
        ))}
      </svg>
    </div>
  );
}
