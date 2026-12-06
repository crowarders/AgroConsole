import React, { useState, useMemo } from "react";
import {
  ComposedChart, LineChart, Line, Bar, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";
import {
  Clock, SprayCan, Thermometer, Droplets, Wind, Snowflake, CloudHail, Sun, Bug, Tractor, History, Sprout,
  Loader2, AlertTriangle, Navigation, CalendarDays, ShieldCheck, Info, Wheat,
} from "lucide-react";
import { t, mono, sans, fmt, Card } from "../ui.jsx";
import * as M from "./agroMet.js";
import { C, SUIT, RISK, Title, Sub, Tile, Legend, Chip, DayGrid, ScaleLegend, tipStyle, axisTick } from "./wxui.jsx";

/* Агро цаг агаарын дэд цэсүүд: цагийн прогноз, шүршилт, эрсдэл, өвчин, ажил, улирал. */

const colsOf = (m, days) => days.map((d, i) => ({
  key: d.date, today: d.date === m.today, sub: M.shortDate(d.date),
  label: d.date === m.today ? "Өнөө" : i === 1 && d.date === M.addDaysIso(m.today, 1) ? "Марг" : M.dayName(d.date, m.today),
}));

const Toggle = ({ options, value, onChange }) => (
  <div className="flex" style={{ gap: 2, background: t.panel2, borderRadius: 8, padding: 3, border: `1px solid ${t.line}` }}>
    {options.map(([v, l]) => (
      <button key={v} onClick={() => onChange(v)} aria-pressed={value === v}
        style={{ border: "none", borderRadius: 6, padding: "4px 10px", fontSize: 11.5, fontFamily: sans, cursor: "pointer",
          fontWeight: value === v ? 600 : 500, background: value === v ? t.panel : "transparent", color: value === v ? t.green : t.sub,
          boxShadow: value === v ? `0 0 0 1px ${t.line}` : "none" }}>{l}</button>
    ))}
  </div>
);

const th = { padding: "6px 8px", fontWeight: 500, color: t.muted, textAlign: "left", fontSize: 10.5, borderBottom: `1px solid ${t.line}` };
const td = { padding: "6px 8px", borderBottom: `1px solid ${t.line}` };
const hh = (h) => String(h).padStart(2, "0") + ":00";
const Arrow = ({ deg, size = 11 }) => <Navigation size={size} style={{ transform: `rotate(${(deg ?? 0) + 180}deg)`, flexShrink: 0 }} />;

/* ═══════════════  1. ЦАГИЙН ПРОГНОЗ  ═══════════════ */
export function HourlyPanel({ m }) {
  const [range, setRange] = useState(48);
  const hours = m.hours.slice(m.hi, m.hi + range);
  const data = hours.map((h) => ({
    name: M.shortDate(h.date) + " " + hh(h.hour).slice(0, 2) + "ц",
    t: +h.t.toFixed(1), td: h.td != null ? +h.td.toFixed(1) : null, p: +h.p.toFixed(1),
    ws: +h.ws.toFixed(1), wg: +h.wg.toFixed(1),
  }));
  const tableRows = m.hours.slice(m.hi, m.hi + 48);
  const charts = [
    { key: "t", title: "Температур ба шүүдрийн цэг (°C)", icon: Thermometer, h: 190,
      legend: [{ c: C.temp, label: "Агаар 2 м" }, { c: C.dew, label: "Шүүдрийн цэг", dash: true }],
      body: (<>
        <ReferenceLine y={0} stroke={t.muted} strokeDasharray="3 3" />
        <Line dataKey="t" stroke={C.temp} strokeWidth={2} dot={false} name="Агаар °C" isAnimationActive={false} />
        <Line dataKey="td" stroke={C.dew} strokeWidth={2} strokeDasharray="5 3" dot={false} name="Шүүдэр °C" isAnimationActive={false} />
      </>) },
    { key: "p", title: "Тунадас (мм/цаг)", icon: Droplets, h: 130, legend: null,
      body: <Bar dataKey="p" fill={C.rain} radius={[3, 3, 0, 0]} name="Тунадас мм" maxBarSize={10} isAnimationActive={false} /> },
    { key: "w", title: "Салхи ба шуурга (м/с) — тасархай шугам = шүршилтийн дээд хязгаар 5 м/с", icon: Wind, h: 150,
      legend: [{ c: C.wind, label: "Дундаж салхи 10 м" }, { c: C.wind, label: "Шуурга (gust)", dash: true }],
      body: (<>
        <ReferenceLine y={5} stroke={t.wheat} strokeDasharray="4 4" />
        <Line dataKey="ws" stroke={C.wind} strokeWidth={2} dot={false} name="Салхи м/с" isAnimationActive={false} />
        <Line dataKey="wg" stroke={C.wind} strokeWidth={1.5} strokeDasharray="4 3" dot={false} name="Шуурга м/с" isAnimationActive={false} />
      </>) },
  ];
  return (
    <div className="flex" style={{ flexDirection: "column", gap: 16 }}>
      <Card>
        <Title icon={Clock} right={<Toggle value={range} onChange={setRange} options={[[48, "48 цаг"], [168, "7 хоног"], [384, "16 хоног"]]} />}>
          Цагийн нарийвчилсан прогноз
        </Title>
        <div className="flex" style={{ flexDirection: "column", gap: 18 }}>
          {charts.map((c) => (
            <div key={c.key}>
              <div className="flex items-center" style={{ gap: 6, fontSize: 12, fontWeight: 600, color: t.sub, marginBottom: 6 }}>
                <c.icon size={13} /> {c.title}
              </div>
              {c.legend && <Legend items={c.legend} />}
              <ResponsiveContainer width="100%" height={c.h}>
                <ComposedChart data={data} syncId="wxh" margin={{ left: -18, right: 8, top: 4 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke={t.line} vertical={false} />
                  <XAxis dataKey="name" tick={axisTick} axisLine={false} tickLine={false} minTickGap={28} />
                  <YAxis tick={axisTick} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tipStyle} cursor={{ stroke: t.muted, strokeDasharray: "3 3" }} />
                  {c.body}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <Title icon={CalendarDays}>Ирэх 48 цагийн хүснэгт</Title>
        <div className="wx-scroll">
          <table className="wx-table" style={{ borderCollapse: "collapse", width: "100%", fontSize: 11.5, fontFamily: mono }}>
            <thead>
              <tr>{["Цаг", "Нөхцөл", "Агаар", "Шүүдэр", "RH", "ΔT", "Салхи", "Шуурга", "Тунадас", "Магадл.", "Хөрс 6см", "Шүршилт"].map((x) => <th key={x} style={th}>{x}</th>)}</tr>
            </thead>
            <tbody>
              {tableRows.map((h, i) => {
                const s = SUIT[h.spray];
                const newDay = i === 0 || h.hour === 0;
                return (
                  <tr key={h.time} style={{ background: h.isDay ? "transparent" : t.panel2 }}>
                    <td style={{ ...td, fontWeight: newDay ? 700 : 400, color: newDay ? t.ink : t.sub }}>
                      {newDay ? M.shortDate(h.date) + " " : ""}{hh(h.hour)}
                    </td>
                    <td style={td} title={M.wmo(h.code)[0]}>{M.wmo(h.code)[1]} <span style={{ fontFamily: sans, color: t.sub, fontSize: 11 }}>{M.wmo(h.code)[0]}</span></td>
                    <td style={{ ...td, fontWeight: 600, color: h.t <= 0 ? t.clay : t.ink }}>{fmt(h.t, 1)}°</td>
                    <td style={td}>{h.td != null ? fmt(h.td, 1) + "°" : "—"}</td>
                    <td style={td}>{fmt(h.rh)}%</td>
                    <td style={td}>{h.dT != null ? fmt(h.dT, 1) : "—"}</td>
                    <td style={td}><span className="flex items-center" style={{ gap: 4 }}><Arrow deg={h.wd} />{fmt(h.ws, 1)} {M.windDir(h.wd)}</span></td>
                    <td style={td}>{fmt(h.wg, 0)}</td>
                    <td style={{ ...td, color: h.p > 0 ? C.rain : t.muted }}>{h.p > 0 ? fmt(h.p, 1) : "·"}</td>
                    <td style={td}>{h.pp != null ? h.pp + "%" : "—"}</td>
                    <td style={td}>{h.st6 != null ? fmt(h.st6, 1) + "°" : "—"}</td>
                    <td style={td} title={h.sprayWhy.join(" · ")}><Chip c={s.c} bg={s.bg}>{s.sym} {s.label}</Chip></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div style={{ fontSize: 10.5, color: t.muted, marginTop: 8 }}>Саарал дэвсгэр = шөнийн цаг · шүршилтийн шалтгааныг харахын тулд тэмдэг дээр хулганаа барина уу.</div>
      </Card>
    </div>
  );
}

/* ═══════════════  2. ШҮРШИЛТИЙН ЦОНХ  ═══════════════ */
const HEAT = [
  { bg: t.clayLt, c: t.clay },
  { bg: t.wheat, c: "#fff" },
  { bg: t.green, c: "#fff" },
];
export function SprayPanel({ m, fctx }) {
  const [nDays, setNDays] = useState(7);
  const [sel, setSel] = useState(null); // hour time
  const days = m.future.slice(0, nDays);
  const selH = sel ? m.hours.find((h) => h.time === sel) : null;
  const goodDays = days.filter((d) => d.spray.good >= 1);
  const active = fctx.filter((f) => f.active);

  return (
    <div className="flex" style={{ flexDirection: "column", gap: 16 }}>
      <Card>
        <Title icon={SprayCan} right={<Toggle value={nDays} onChange={setNDays} options={[[7, "7 хоног"], [16, "16 хоног"]]} />}>
          Шүршилтийн цонх — цаг бүрээр
        </Title>
        <Sub>
          Салхи 1–5 м/с, ΔT 2–8, температур 8–27°C, ирэх 3 цагт бороогүй, температурын инверсигүй (80 м-ийн агаар 2 м-ээс
          дулаан биш), өдрийн цаг. Нүдэн дээр дарж шалтгааныг харна уу.
        </Sub>
        <div className="flex" style={{ gap: 12, flexWrap: "wrap", marginBottom: 12, fontSize: 11, color: t.sub }}>
          {[2, 1, 0].map((l) => (
            <span key={l} className="flex items-center" style={{ gap: 5 }}>
              <span style={{ width: 16, height: 14, borderRadius: 3, background: HEAT[l].bg, color: HEAT[l].c, fontSize: 9, fontWeight: 700,
                display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{SUIT[l].sym}</span>{SUIT[l].label}
            </span>
          ))}
          <span className="flex items-center" style={{ gap: 5 }}>
            <span style={{ width: 16, height: 14, borderRadius: 3, background: t.green, opacity: 0.4 }} />шөнө (бүдэг)
          </span>
        </div>
        <div className="wx-scroll">
          <div style={{ minWidth: 640 }}>
            <div className="grid" style={{ gridTemplateColumns: "92px repeat(24, 1fr) 116px", gap: 2, alignItems: "center" }}>
              <div />
              {Array.from({ length: 24 }, (_, i) => (
                <div key={i} style={{ fontSize: 9.5, color: t.muted, fontFamily: mono, textAlign: "center" }}>{i % 3 === 0 ? String(i).padStart(2, "0") : ""}</div>
              ))}
              <div style={{ fontSize: 10, color: t.muted, paddingLeft: 8 }}>Шилдэг цонх</div>
              {days.map((d) => {
                const byHour = Object.fromEntries(d.hours.map((h) => [h.hour, h]));
                return (
                  <React.Fragment key={d.date}>
                    <div style={{ fontSize: 11, color: d.date === m.today ? t.green : t.sub, fontWeight: 600 }}>
                      {M.dayName(d.date, m.today)} <span style={{ fontFamily: mono, fontWeight: 400, color: t.muted }}>{M.shortDate(d.date)}</span>
                    </div>
                    {Array.from({ length: 24 }, (_, hr) => {
                      const h = byHour[hr];
                      if (!h) return <div key={hr} style={{ height: 22, borderRadius: 3, background: t.panel2 }} />;
                      const past = h.time < m.hours[m.hi].time;
                      const s = HEAT[h.spray];
                      return (
                        <div key={hr} className="wx-cell" onClick={() => setSel(h.time)}
                          title={hh(hr) + " · " + SUIT[h.spray].label + (h.sprayWhy.length ? " — " + h.sprayWhy.join(", ") : "")}
                          style={{ height: 22, borderRadius: 3, background: s.bg, color: s.c, cursor: "pointer",
                            opacity: past ? 0.25 : h.isDay ? 1 : 0.45, fontSize: 9, fontWeight: 700,
                            display: "flex", alignItems: "center", justifyContent: "center",
                            outline: sel === h.time ? `2px solid ${t.ink}` : "none", outlineOffset: 1 }}>
                          {h.spray === 2 ? "✓" : ""}
                        </div>
                      );
                    })}
                    <div style={{ fontSize: 10.5, fontFamily: mono, paddingLeft: 8, color: d.spray.best ? t.green : t.muted }}>
                      {d.spray.best ? d.spray.best.label : "—"}<span style={{ color: t.muted }}> · {d.spray.good}ц</span>
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        </div>

        {selH && (
          <div style={{ marginTop: 14, background: t.panel2, borderRadius: 10, padding: "11px 13px" }}>
            <div className="flex items-center" style={{ gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
              <b style={{ fontSize: 13 }}>{M.shortDate(selH.date)} {hh(selH.hour)}</b>
              <Chip c={SUIT[selH.spray].c} bg={SUIT[selH.spray].bg}>{SUIT[selH.spray].sym} {SUIT[selH.spray].label}</Chip>
            </div>
            <div className="flex" style={{ gap: 14, flexWrap: "wrap", fontSize: 11.5, fontFamily: mono, color: t.sub }}>
              <span>T {fmt(selH.t, 1)}°</span><span>RH {fmt(selH.rh)}%</span><span>ΔT {fmt(selH.dT ?? 0, 1)}</span>
              <span className="flex items-center" style={{ gap: 3 }}>салхи {fmt(selH.ws, 1)} м/с <Arrow deg={selH.wd} /> {M.windDir(selH.wd)}</span>
              <span>шуурга {fmt(selH.wg, 0)}</span><span>тунадас {fmt(selH.p, 1)} мм{selH.pp != null ? " (" + selH.pp + "%)" : ""}</span>
              {selH.t80 != null && <span>80м−2м {fmt(selH.t80 - selH.t, 1)}°</span>}
            </div>
            <div style={{ fontSize: 11.5, color: t.ink, marginTop: 6, lineHeight: 1.5 }}>
              {selH.sprayWhy.length ? selH.sprayWhy.join(" · ") : "Бүх шалгуур хангагдсан."}
            </div>
            <div style={{ fontSize: 11, color: t.muted, marginTop: 4 }}>
              Хий зөөгдөх чиглэл: {M.windDir(((selH.wd ?? 0) + 180) % 360)} зүг рүү — тэр талын хөрш талбай, ус, амьтны байрнаас хамгаалалтын зурвас үлдээ.
            </div>
          </div>
        )}
      </Card>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 16 }}>
        <Card>
          <Title icon={ShieldCheck}>Бэлдмэл тус бүрийн зөвлөмж</Title>
          {[
            ["Системийн гербицид (2,4-Д, МЦПА, глифосат)", "10–25°C, ургамал идэвхтэй ургаж буй үед; шүршсэнээс хойш 4–6 цаг бороогүй байх. Хүйтэн шөнө (<5°C)-ийн дараа 1–2 хоног хүлээ."],
            ["Үетний эсрэг гербицид (феноксапроп, клетодим)", "Агаарын чийг ≥50%, ΔT < 8 үед үр дүн сайн. Хуурай халуунд үйлчлэл суларна."],
            ["Фунгицид (триазол, стробилурин)", "Өвчний эрсдэл өсөхөөс 1–3 хоногийн өмнө (Өвчний эрсдэл цэс). Шүүдэр хатсаны дараа өглөө."],
            ["Шавьж устгагч", "Зөгий, тоос хүртээгчийг хамгаалж оройн 18:00-аас хойш, цэцэглэлтийн үед болгоомжтой."],
          ].map(([h, d]) => (
            <div key={h} style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: t.ink }}>{h}</div>
              <div style={{ fontSize: 11.5, color: t.sub, lineHeight: 1.5 }}>{d}</div>
            </div>
          ))}
        </Card>
        <Card>
          <Title icon={CalendarDays}>Хураангуй</Title>
          <div style={{ fontSize: 12, color: t.sub, lineHeight: 1.7 }}>
            {nDays} хоногт нийт <b style={{ color: t.ink }}>{days.reduce((s, d) => s + d.spray.good, 0)}</b> цаг тохиромжтой,
            {" "}<b style={{ color: t.ink }}>{goodDays.length}</b> өдөрт дор хаяж 1 цаг цонх бий.
            {goodDays.length > 0 && (
              <div style={{ marginTop: 8 }}>
                {goodDays.slice(0, 6).map((d) => (
                  <div key={d.date} className="flex justify-between" style={{ fontFamily: mono, fontSize: 11.5, borderBottom: `1px dashed ${t.line}`, padding: "3px 0" }}>
                    <span>{M.dayName(d.date, m.today)} {M.shortDate(d.date)}</span>
                    <span style={{ color: t.green }}>{d.spray.best?.label} · {d.spray.good}ц</span>
                  </div>
                ))}
              </div>
            )}
            {!active.length && <div style={{ marginTop: 8, fontSize: 11, color: t.muted }}>Одоогоор талбайд ургамалгүй тул шүршилтийн цонх зөвхөн мэдээллийн чанартай.</div>}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ═══════════════  3. ХЯРУУ · МӨНДӨР · ХАЛУУН  ═══════════════ */
export function RiskPanel({ m, fctx }) {
  const F = m.future;
  const cols = colsOf(m, F);
  const near7 = F.slice(0, 7);
  const lv = (v, a, b, c, rev) => (rev ? (v <= c ? 3 : v <= b ? 2 : v <= a ? 1 : 0) : (v >= c ? 3 : v >= b ? 2 : v >= a ? 1 : 0));
  const rows = [
    { key: "frost", label: "Хяруу (агаар 2 м)", sub: "≤2° сул · ≤0° · ≤−2° хүчтэй",
      cells: F.map((d) => ({ lvl: d.frost.lvl, text: fmt(d.tmin, 0) + "°", title: d.frost.label + " · бага темп " + fmt(d.tmin, 1) + "°, " + d.frostHours + " цаг ≤0°" })) },
    { key: "ground", label: "Газрын хяруу (хөрс 0 см)", sub: "хөрсний гадаргуугийн бага темп",
      cells: F.map((d) => ({ lvl: d.st0min == null ? 0 : lv(d.st0min, 2, 0, -2, true), text: d.st0min != null ? fmt(d.st0min, 0) + "°" : "—", title: "Хөрсний гадаргуу хамгийн бага " + (d.st0min != null ? fmt(d.st0min, 1) + "°" : "—") })) },
    { key: "hail", label: "Мөндөр · аянга", sub: "CAPE J/kg, LI, WMO 95/96/99",
      cells: F.map((d) => ({ lvl: d.hail.lvl, text: d.hail.cape >= 100 ? (d.hail.cape >= 1000 ? fmt(d.hail.cape / 1000, 1) + "k" : fmt(d.hail.cape)) : "·",
        title: "Эрсдэл: " + d.hail.label + " · CAPE " + fmt(d.hail.cape) + (d.hail.li != null ? " · LI " + fmt(d.hail.li, 1) : "") + (d.hail.storm ? " · аянгатай" : "") })) },
    { key: "heat", label: "Халуун стресс", sub: "≥28° · ≥30° · ≥33°",
      cells: F.map((d) => ({ lvl: lv(d.tmax, 28, 30, 33), text: fmt(d.tmax, 0) + "°", title: "Их темп " + fmt(d.tmax, 1) + "°" })) },
    { key: "wind", label: "Хүчтэй салхи", sub: "шуурга ≥12 · ≥18 · ≥25 м/с",
      cells: F.map((d) => ({ lvl: lv(d.wg, 12, 18, 25), text: fmt(d.wg, 0), title: "Шуурга " + fmt(d.wg, 1) + " м/с, дундаж " + fmt(d.ws, 1) + " " + M.windDir(d.wd) })) },
    { key: "rain", label: "Их тунадас", sub: "≥8 · ≥20 · ≥40 мм",
      cells: F.map((d) => ({ lvl: lv(d.p, 8, 20, 40), text: d.p >= 0.5 ? fmt(d.p, 0) : "·", title: fmt(d.p, 1) + " мм" + (d.snow > 0 ? " (цас " + fmt(d.snow, 1) + " см)" : "") })) },
  ];

  // Хөрсний температурын профиль — 7 хоног, цаг бүр
  const soil = m.hours.slice(m.hi, m.hi + 168).filter((h, i) => i % 2 === 0).map((h) => ({
    name: M.shortDate(h.date) + " " + String(h.hour).padStart(2, "0") + "ц",
    s0: h.st0 != null ? +h.st0.toFixed(1) : null, s6: h.st6 != null ? +h.st6.toFixed(1) : null,
    s18: h.st18 != null ? +h.st18.toFixed(1) : null, s54: h.st54 != null ? +h.st54.toFixed(1) : null,
  }));

  return (
    <div className="flex" style={{ flexDirection: "column", gap: 16 }}>
      <Card>
        <Title icon={CloudHail}>Цаг агаарын эрсдэл — 16 хоног</Title>
        <Sub>Нүдэнд гол утга бичигдсэн; дэлгэрэнгүйг хулганаа бариад харна уу.</Sub>
        <DayGrid cols={cols} rows={rows} scale={RISK} />
        <div style={{ marginTop: 10 }}><ScaleLegend scale={RISK} /></div>
      </Card>

      <Card>
        <Title icon={Sprout}>Талбай бүрийн эгзэгтэй босго (ирэх 7 хоног)</Title>
        <Sub>Хяруу/халууны гэмтэх босго нь ургамлын үе шатаас хамаарна — соёололт, бутлалт тэсвэртэй, түрүүлэх–цэцэглэх үе хамгийн эмзэг.</Sub>
        <div className="wx-scroll">
          <table className="wx-table" style={{ borderCollapse: "collapse", width: "100%", fontSize: 11.5, fontFamily: mono }}>
            <thead><tr>{["Талбай", "Үе шат", "Хярууны босго", "7 хоногийн бага", "Халууны босго", "7 хоногийн их", "Төлөв"].map((x) => <th key={x} style={th}>{x}</th>)}</tr></thead>
            <tbody>
              {fctx.map((f) => {
                const fc = M.FROST_CRIT[f.crop]?.[f.stageKey];
                const hc = M.HEAT_CRIT[f.crop]?.[f.stageKey];
                const tmin = Math.min(...near7.map((d) => d.tmin)), tmax = Math.max(...near7.map((d) => d.tmax));
                let st = { c: t.muted, bg: t.panel2, l: "Ургамалгүй" };
                if (f.active) {
                  if ((fc != null && tmin <= fc) || (hc != null && tmax >= hc)) st = { c: t.clay, bg: t.clayLt, l: "Гэмтэх эрсдэл" };
                  else if ((fc != null && tmin <= fc + 2) || (hc != null && tmax >= hc - 2)) st = { c: t.wheat, bg: t.wheatLt, l: "Ойрхон" };
                  else st = { c: t.green, bg: t.greenLt, l: "Аюулгүй" };
                }
                return (
                  <tr key={f.id}>
                    <td style={{ ...td, fontWeight: 600 }}>{f.id} <span style={{ color: t.muted, fontWeight: 400 }}>{f.short}</span></td>
                    <td style={{ ...td, fontFamily: sans }}>{f.stageLabel}</td>
                    <td style={td}>{f.active && fc != null ? fc + "°" : "—"}</td>
                    <td style={{ ...td, color: f.active && fc != null && tmin <= fc + 2 ? t.clay : t.ink }}>{fmt(tmin, 1)}°</td>
                    <td style={td}>{f.active && hc != null ? hc + "°" : "—"}</td>
                    <td style={{ ...td, color: f.active && hc != null && tmax >= hc - 2 ? t.clay : t.ink }}>{fmt(tmax, 1)}°</td>
                    <td style={td}><Chip c={st.c} bg={st.bg}>{st.l}</Chip></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))", gap: 16 }}>
        <Card>
          <Title icon={Thermometer}>Хөрсний температурын профиль · 7 хоног</Title>
          <Legend items={[{ c: C.temp, label: "0 см" }, { c: C.et, label: "6 см" }, { c: C.dew, label: "18 см" }, { c: C.wind, label: "54 см" }]} />
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={soil} margin={{ left: -18, right: 8, top: 4 }}>
              <CartesianGrid strokeDasharray="2 4" stroke={t.line} vertical={false} />
              <XAxis dataKey="name" tick={axisTick} axisLine={false} tickLine={false} minTickGap={36} />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} unit="°" />
              <Tooltip contentStyle={tipStyle} formatter={(v, n) => [v + "°", n]} />
              <ReferenceLine y={0} stroke={t.muted} strokeDasharray="3 3" />
              <ReferenceLine y={5} stroke={t.green} strokeDasharray="2 4" />
              <Line dataKey="s0" stroke={C.temp} strokeWidth={1.5} dot={false} name="0 см" isAnimationActive={false} />
              <Line dataKey="s6" stroke={C.et} strokeWidth={2} dot={false} name="6 см" isAnimationActive={false} />
              <Line dataKey="s18" stroke={C.dew} strokeWidth={2} dot={false} name="18 см" isAnimationActive={false} />
              <Line dataKey="s54" stroke={C.wind} strokeWidth={2} dot={false} name="54 см" isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
          <div style={{ fontSize: 10.5, color: t.muted, marginTop: 6 }}>
            Ногоон тасархай = 5°C: буудай тариалах хөрсний доод хэм (6–10 см), рапст ≥8°C. 0°-аас доош = хөлдөлт.
          </div>
        </Card>
        <Card>
          <Title icon={ShieldCheck}>Хамгаалалтын арга хэмжээ</Title>
          {[
            [Snowflake, "Хяруу", "Цэлмэг, салхигүй шөнө хамгийн хүйтэн. Тариалалтын өмнөх өдрүүдэд хяруу бол рапсын тариалалтыг хойшлуул. Хярууны дараа 3–5 хоногт буудайн өсөлтийн цэг (иш хуваавал ногоон байх ёстой), рапсын навч, цэцгийг шалга."],
            [CloudHail, "Мөндөр", "CAPE >1000 J/kg + бороо = мөндөр унах магадлалтай. Ургацын даатгалд хамрагдсан талбайн зургийг урьдчилан авч хадгал. Мөндөрийн дараа 7–10 хоногт фунгицидийн эмчилгээ (шарх → өвчин) авч үз."],
            [Sun, "Халуун", "Цэцэглэлтийн үед ≥30°C 2+ өдөр бол үр суулт буурна. Азотын нэмэлт бордоо, шүршилтийг сэрүүн цагт хий."],
            [Wind, "Салхи", "≥12 м/с шуургатай өдөр хөрс боловсруулалт, шүршилт хийхгүй — хөрсний элэгдэл, хий зөөгдөнө. Хураалтын үед үр унахаас сэргийлж үйлдвэрлэгчийн тохиргоог шалга."],
          ].map(([I, h, d]) => (
            <div key={h} className="flex" style={{ gap: 10, marginBottom: 10 }}>
              <I size={15} color={t.green} style={{ flexShrink: 0, marginTop: 2 }} />
              <div><div style={{ fontSize: 12, fontWeight: 600 }}>{h}</div><div style={{ fontSize: 11.5, color: t.sub, lineHeight: 1.5 }}>{d}</div></div>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

/* ═══════════════  4. ӨВЧНИЙ ЭРСДЭЛ  ═══════════════ */
const DIS_TIPS = {
  yrust: "Триазол (тебуконазол, пропиконазол) — эхний шар судал гармагц. Тэсвэртэй сорт хамгийн үр дүнтэй.",
  lrust: "Триазол + стробилурин хольц; туг навч (дээд навч)-ийг хамгаалах нь ургацад хамгийн чухал.",
  sept: "Азоксистробин + пропиконазол; доод навчнаас дээш тархахаас өмнө, иш сунах–туг навчны үед.",
  fhb: "Цэцэглэлтийн эхэнд (10–30% анир гарсан) метконазол / протиоконазол / тебуконазол. Микотоксины эрсдэлтэй.",
  pmil: "Триадимефон, пропиконазол; азотыг хэтрүүлэхгүй, өтгөн тариалалтаас зайлсхий.",
  scler: "Цэцэглэлтийн 20–50%-д боскалид / ипродион / азоксистробин — халдвар орсны дараа эмчлэх боломжгүй.",
  alt: "Ипродион, азоксистробин — буурцаглах үед; хураалтын үед буурцаг хагарахаас сэргийлнэ.",
};
export function DiseasePanel({ m, fctx }) {
  const F = m.future;
  const cols = colsOf(m, F);
  const [sel, setSel] = useState(M.DISEASES[0].key);
  const rows = M.DISEASES.map((ds) => {
    const fl = fctx.filter((f) => f.active && f.crop === ds.crop && ds.stages.includes(f.stageKey));
    return {
      key: ds.key, label: ds.label, sub: (ds.crop === "buudai" ? "Буудай" : "Рапс") + " · " + ds.latin, dim: !fl.length,
      tag: <div style={{ fontSize: 9.5, color: fl.length ? t.clay : t.muted, marginTop: 1 }}>{fl.length ? "мэдрэг: " + fl.map((f) => f.id).join(", ") : "мэдрэг үе шаттай талбай алга"}</div>,
      cells: F.map((d) => ({ lvl: d.dis[ds.key].lvl, text: d.dis[ds.key].lvl ? d.dis[ds.key].v : "·",
        title: ds.label + " · " + RISK[d.dis[ds.key].lvl].label + " · таатай нөхцөл " + d.dis[ds.key].v })),
    };
  });
  const ds = M.DISEASES.find((x) => x.key === sel);
  const cnt = [0, 1, 2, 3].map((l) => F.filter((d) => d.dis[sel].lvl === l).length);
  const active = fctx.filter((f) => f.active);

  return (
    <div className="flex" style={{ flexDirection: "column", gap: 16 }}>
      <Card>
        <Title icon={Bug}>Өвчний эрсдэлийн загвар — 16 хоног</Title>
        <Sub>
          Цагийн температур, агаарын чийг, шүүдэр, тунадаснаас навчны нойтон хугацааг тооцож, өвчин үүсгэгчийн
          таатай нөхцөлийн цагийг (нүдэн дэх «ц») гаргана. Бүдэг мөр = одоо мэдрэг үе шатанд байгаа талбай алга.
          Мөрийн нэр дээр дарж дэлгэрэнгүйг харна уу.
        </Sub>
        <DayGrid cols={cols} rows={rows.map((r) => ({ ...r, label: <span onClick={() => setSel(r.key)} style={{ cursor: "pointer", color: r.key === sel ? t.green : t.ink }}>{r.label}</span> }))}
          scale={RISK} onCell={(rk) => setSel(rk)} />
        <div style={{ marginTop: 10 }}><ScaleLegend scale={RISK} /></div>
      </Card>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 16 }}>
        <Card>
          <Title icon={Info}>{ds.label} <span style={{ fontWeight: 400, fontStyle: "italic", color: t.muted, fontSize: 12 }}>{ds.latin}</span></Title>
          <div style={{ fontSize: 12, color: t.sub, lineHeight: 1.6 }}>
            <div><b style={{ color: t.ink }}>Таатай нөхцөл:</b> {ds.rule}</div>
            <div><b style={{ color: t.ink }}>Мэдрэг үе шат:</b> {ds.stages.map((k) => M.THERMAL[ds.crop].stages.find((s) => s.key === k)?.label).join(", ")}</div>
            <div style={{ marginTop: 6 }}><b style={{ color: t.ink }}>Хяналт:</b> {DIS_TIPS[ds.key]}</div>
          </div>
          <div className="flex" style={{ gap: 8, marginTop: 12, flexWrap: "wrap" }}>
            {[3, 2, 1].map((l) => <Chip key={l} c={RISK[l].c} bg={RISK[l].bg === "transparent" ? t.panel2 : RISK[l].bg}>{RISK[l].label}: {cnt[l]} өдөр</Chip>)}
          </div>
        </Card>
        <Card>
          <Title icon={ShieldCheck}>Хэрхэн ашиглах вэ</Title>
          <div style={{ fontSize: 11.5, color: t.sub, lineHeight: 1.6 }}>
            1. «Өндөр» эрсдэл 2+ өдөр дараалж, талбай мэдрэг үе шатанд байвал фунгицидийн шүршилтийг эрсдэл эхлэхээс 1–3 хоногийн
            өмнө «Шүршилтийн цонх»-д таарсан цагт төлөвлө.<br />
            2. Шүршихээс өмнө АгроДрон → Таних системээр талбайн зураг авч өвчин эхэлсэн эсэхийг баталгаажуул.<br />
            3. Загвар нь халдварын <i>нөхцөл</i>-ийг үнэлдэг — спор байхгүй бол өвчин гарахгүй. Өмнөх жил өвчилсөн талбай, мэдрэг сортод илүү анхаар.
            {!active.length && <div style={{ marginTop: 8, color: t.muted }}>Одоогоор талбайд ургамалгүй — загвар тарилтын дараа идэвхжинэ.</div>}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ═══════════════  5. АЖЛЫН ТӨЛӨВЛӨГЧ  ═══════════════ */
export function PlannerPanel({ m }) {
  const F = m.future;
  const cols = colsOf(m, F);
  const [sel, setSel] = useState(null);
  const rows = M.OPS.map((op) => {
    const inS = M.opInSeason(op, m.today);
    return {
      key: op.key, label: op.label, sub: "улирал " + M.mdLabel(op.window[0]) + "–" + M.mdLabel(op.window[1]), dim: !inS,
      tag: !inS ? <div style={{ fontSize: 9.5, color: t.muted, marginTop: 1 }}>одоо улирал биш</div> : null,
      cells: F.map((d) => ({ lvl: d.ops[op.key].lvl, text: SUIT[d.ops[op.key].lvl].sym, title: op.label + ": " + d.ops[op.key].why })),
    };
  });
  const selDay = sel ? F[sel.col] : null;
  const selOp = sel ? M.OPS.find((o) => o.key === sel.row) : null;

  return (
    <div className="flex" style={{ flexDirection: "column", gap: 16 }}>
      <Card>
        <Title icon={Tractor}>Талбайн ажлын тохиромж — 16 хоног</Title>
        <Sub>
          Хөрсний температур/чийг, тунадас (өмнөх ба ирэх өдрүүд), салхи, агаарын чийгээр өдөр бүрийн ажлын тохиромжийг үнэлнэ.
          Нүдэн дээр дарж шалтгааныг харна уу.
        </Sub>
        <DayGrid cols={cols} rows={rows} scale={SUIT} onCell={(row, col) => setSel({ row, col })} selected={sel} />
        <div style={{ marginTop: 10 }}><ScaleLegend scale={SUIT} sym /></div>
        {selDay && selOp && (
          <div style={{ marginTop: 12, background: t.panel2, borderRadius: 10, padding: "10px 13px", fontSize: 12 }}>
            <b>{selOp.label}</b> · {M.dayName(selDay.date, m.today)} {M.shortDate(selDay.date)} —{" "}
            <span style={{ color: SUIT[selDay.ops[selOp.key].lvl].c, fontWeight: 600 }}>{SUIT[selDay.ops[selOp.key].lvl].label}</span>:{" "}
            {selDay.ops[selOp.key].why}
            <div style={{ fontSize: 11, color: t.muted, fontFamily: mono, marginTop: 4 }}>
              {fmt(selDay.tmin, 0)}…{fmt(selDay.tmax, 0)}° · тунадас {fmt(selDay.p, 1)} мм · салхи {fmt(selDay.ws, 0)} (шуурга {fmt(selDay.wg, 0)}) м/с
              {selDay.st6 != null ? " · хөрс 6см " + fmt(selDay.st6, 1) + "°" : ""}{selDay.rhMin != null ? " · өдрийн RH " + Math.round(selDay.rhMin) + "%" : ""}
            </div>
          </div>
        )}
      </Card>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12 }}>
        {M.OPS.map((op) => {
          const best = F.filter((d) => d.ops[op.key].lvl === 2);
          return (
            <Card key={op.key} style={{ padding: 14, opacity: M.opInSeason(op, m.today) ? 1 : 0.7 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>{op.label}</div>
              {best.length ? best.slice(0, 5).map((d) => (
                <div key={d.date} className="flex justify-between" style={{ fontSize: 11, fontFamily: mono, padding: "2px 0", color: t.sub }}>
                  <span>{M.dayName(d.date, m.today)} {M.shortDate(d.date)}</span><span style={{ color: t.green }}>✓</span>
                </div>
              )) : <div style={{ fontSize: 11, color: t.muted }}>16 хоногт тохиромжтой өдөр алга</div>}
              {best.length > 5 && <div style={{ fontSize: 10.5, color: t.muted, marginTop: 2 }}>+{best.length - 5} өдөр</div>}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

/* ═══════════════  6. УЛИРАЛ · УУР АМЬСГАЛ  ═══════════════ */
export function SeasonPanel({ m, clim, fctx, seasonYear, archErr, loading }) {
  if (loading) return (
    <Card><div className="flex items-center justify-center" style={{ gap: 8, color: t.sub, fontSize: 13, padding: 30 }}>
      <Loader2 size={16} className="spin" /> 10 жилийн архив (ERA5) татаж байна...</div></Card>
  );
  if (!clim) return (
    <Card style={{ background: t.clayLt, borderColor: t.clay }}>
      <div className="flex items-center" style={{ gap: 8, color: t.clay, fontSize: 13 }}><AlertTriangle size={16} /> {archErr || "Архивын мэдээ алга."}</div>
    </Card>
  );
  const { norm, frost, years, past } = clim;
  const lastCur = (curve) => { const r = [...curve].reverse().find((x) => x.cur != null); return r ? { v: r.cur, avg: r.avg, md: r.md } : null; };
  const pNow = lastCur(clim.precipCurve), gNow = lastCur(clim.gddCurve);
  const cy = years.find((y) => y.current);
  const pctTxt = (v, n) => (n ? (v >= n ? "+" : "") + fmt(((v - n) / n) * 100, 0) + "% нормоос" : "");
  const calOf = (crop) => fctx.find((f) => f.crop === crop && f.th)?.th.cal || M.THERMAL[crop];
  const wheatMat = calOf("buudai").maturity, rapsMat = calOf("raps").maturity;
  const enough = past.filter((y) => y.gddToFrost >= wheatMat).length;

  const curveChart = (data, color, unit, title, icon) => (
    <Card>
      <Title icon={icon}>{title}</Title>
      <Legend items={[{ c: color, label: seasonYear + " он" }, { c: color, label: "прогноз", dash: true }, { c: t.muted, label: "10 жилийн дундаж", dash: true }, { c: C.band, label: "10 жилийн мин–макс", box: true }]} />
      <ResponsiveContainer width="100%" height={230}>
        <ComposedChart data={data} margin={{ left: -10, right: 18, top: 4 }}>
          <CartesianGrid strokeDasharray="2 4" stroke={t.line} vertical={false} />
          <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} minTickGap={30} />
          <YAxis tick={axisTick} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tipStyle} formatter={(v, n) => [Array.isArray(v) ? fmt(v[0]) + "–" + fmt(v[1]) + unit : fmt(v) + unit, n]} />
          <Area dataKey="band" stroke="none" fill={C.band} name="Мин–макс" isAnimationActive={false} />
          <Line dataKey="avg" stroke={t.muted} strokeWidth={1.5} strokeDasharray="5 4" dot={false} name="Дундаж" isAnimationActive={false} />
          <Line dataKey="cur" stroke={color} strokeWidth={2.2} dot={false} name={seasonYear + " он"} isAnimationActive={false} connectNulls={false} />
          <Line dataKey="fcst" stroke={color} strokeWidth={2} strokeDasharray="4 3" dot={false} name="Прогноз" isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </Card>
  );

  return (
    <div className="flex" style={{ flexDirection: "column", gap: 16 }}>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 10 }}>
        <Tile icon={Sun} c={C.temp} label={"Дулааны нийлбэр GDD₀ (" + (gNow ? "5/1–" + M.mdLabel(gNow.md) : "улирал") + ")"}
          value={gNow ? fmt(gNow.v) : "—"} unit="°·хоног" note={gNow ? pctTxt(gNow.v, gNow.avg) + " (дундаж " + fmt(gNow.avg) + ")" : ""}
          tone={gNow && gNow.v < gNow.avg * 0.95 ? t.clay : t.muted} />
        <Tile icon={Droplets} c={C.rain} label={"Тунадас (" + (pNow ? "5/1–" + M.mdLabel(pNow.md) : "улирал") + ")"}
          value={pNow ? fmt(pNow.v) : "—"} unit="мм" note={pNow ? pctTxt(pNow.v, pNow.avg) + " (дундаж " + fmt(pNow.avg) + ")" : ""}
          tone={pNow && pNow.v < pNow.avg * 0.8 ? t.clay : t.muted} />
        <Tile icon={Thermometer} c={C.temp} label="≥10°C идэвхтэй темп. нийлбэр" value={cy ? fmt(cy.active10) : "—"} unit="°"
          note={"Дундаж " + fmt(norm.active10) + "° · буудайд 1400–1800° хэрэгтэй"} />
        <Tile icon={Snowflake} c={C.rain} label="Хяруугүй хугацаа" value={cy?.frostFree ?? "—"} unit="хоног"
          note={"Дундаж " + fmt(norm.frostFree ?? 0) + " хоног"} />
        <Tile icon={Sun} c={C.temp} label="≥30°C халуун өдөр (5–9 сар)" value={cy ? cy.hotDays : "—"} unit="өдөр" note={"Дундаж " + fmt(norm.hotDays ?? 0, 1)} />
      </div>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))", gap: 16 }}>
        {curveChart(clim.gddCurve, C.temp, "°", "Хуримтлагдсан дулааны нийлбэр GDD₀ (5/1-ээс)", Sun)}
        {curveChart(clim.precipCurve, C.rain, " мм", "Хуримтлагдсан тунадас (5/1-ээс)", Droplets)}
      </div>

      <Card>
        <Title icon={Wheat}>Талбай бүрийн дулааны нийлбэр ба боловсролт ({seasonYear})</Title>
        <Sub>Үе шатыг хуанлийн хоногоор биш хуримтлагдсан дулаанаар тооцно (буудай: суурь 0°C, боловсролт ≈{fmt(wheatMat)} GDD;
          рапс: суурь 5°C, ≈{fmt(rapsMat)} GDD — энэ байршлын {calOf("buudai").years || 10} жилийн дунджаар хуанлийн хураалтын хоногт тааруулсан).
          Хэмжилт → 16 хоногийн прогноз → 10 жилийн дунджаар үргэлжлүүлж боловсрох огноог таамаглана. «Хуанлиас» = хэвийн жилээс түрүүлсэн/хоцорсон хоног.</Sub>
        <div className="wx-scroll">
          <table className="wx-table" style={{ borderCollapse: "collapse", width: "100%", fontSize: 11.5, fontFamily: mono }}>
            <thead><tr>{["Талбай", "Тарьсан", "GDD одоо", "Үе шат (GDD)", "Явц", "Боловсрох", "Хуанлиас"].map((x) => <th key={x} style={th}>{x}</th>)}</tr></thead>
            <tbody>
              {fctx.map((f) => {
                const tr = f.th;
                if (!tr) return null;
                const mat = tr.maturity;
                const src = mat ? { obs: "хүрсэн", fc: "прогноз", clim: "таамаг" }[mat.src] : null;
                return (
                  <tr key={f.id}>
                    <td style={{ ...td, fontWeight: 600 }}>{f.id} <span style={{ color: t.muted, fontWeight: 400 }}>{f.short}</span></td>
                    <td style={td}>{M.shortDate(tr.sownIso)}</td>
                    <td style={td}>{fmt(tr.gdd)}</td>
                    <td style={{ ...td, fontFamily: sans }}>{tr.stage.label}</td>
                    <td style={{ ...td, minWidth: 90 }}>
                      <div style={{ height: 6, background: t.panel2, borderRadius: 4, overflow: "hidden" }}>
                        <div style={{ width: tr.stage.pct + "%", height: "100%", background: tr.stage.pct >= 100 ? t.wheat : t.green }} />
                      </div>
                    </td>
                    <td style={td}>{mat ? M.shortDate(mat.date) : "10/15-аас хойш"} {src && <span style={{ color: t.muted }}>({src})</span>}</td>
                    <td style={{ ...td, color: tr.offset == null ? t.muted : Math.abs(tr.offset) <= 3 ? t.sub : tr.offset > 0 ? t.clay : t.green }}>
                      {tr.offset == null ? "—" : tr.offset === 0 ? "яг таарсан" : Math.abs(tr.offset) + " хоног " + (tr.offset > 0 ? "хоцорсон" : "түрүүлсэн")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 16 }}>
        <Card>
          <Title icon={Snowflake}>Хярууны уур амьсгал ({frost.n} жил)</Title>
          <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {[
              ["Хаврын сүүлчийн хяруу", [["Дундаж", frost.springAvg], ["10-аас 8 жилд түүнээс өмнө", frost.spring80], ["Хамгийн хожуу", frost.springLate]]],
              ["Намрын анхны хяруу", [["Дундаж", frost.autumnAvg], ["10-аас 8 жилд түүнээс хойш", frost.autumn20], ["Хамгийн эрт", frost.autumnEarly]]],
            ].map(([h, list]) => (
              <div key={h} style={{ background: t.panel2, borderRadius: 10, padding: "10px 12px" }}>
                <div style={{ fontSize: 11.5, fontWeight: 600, marginBottom: 6 }}>{h}</div>
                {list.map(([k, v]) => (
                  <div key={k} className="flex justify-between" style={{ fontSize: 11, gap: 8, padding: "2px 0" }}>
                    <span style={{ color: t.sub }}>{k}</span><b style={{ fontFamily: mono }}>{M.mdLabel(v)}</b>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div style={{ fontSize: 11.5, color: t.sub, lineHeight: 1.6, marginTop: 12 }}>
            <b style={{ color: t.ink }}>Ирэх улирлын зөвлөмж:</b> Буудайн соёолол −6°C хүртэл тэсвэртэй тул тариалалтыг хаврын сүүлчийн
            хярууг хүлээлгүй хөрс (6 см) ≥5°C болмогц эхлүүлж болно. Рапсын соёолол (−3°C) эмзэг тул {M.mdLabel(frost.spring80)}-аас
            өмнөх хярууг тооц. Одоогийн буудайн сорт (≈{fmt(wheatMat)} GDD) сүүлийн {past.length} жилийн <b style={{ color: t.ink }}>{enough}</b>-д нь
            намрын анхны хяруунаас өмнө боловсорсон{enough < past.length * 0.8 ? " — эрт боловсордог сортыг хэсэгчлэн тарих эсвэл тариалалтыг эрт эхлүүлэх нь эрсдэлийг бууруулна." : "."}
          </div>
        </Card>
        <Card>
          <Title icon={History}>10 жилийн харьцуулалт</Title>
          <div className="wx-scroll">
            <table className="wx-table" style={{ borderCollapse: "collapse", width: "100%", fontSize: 11, fontFamily: mono }}>
              <thead><tr>{["Он", "GDD₀", "≥10°", "Тунадас 5–8", "P−ET₀", "Хаврын хяруу", "Намрын хяруу", "Хяруугүй", "≥30°"].map((x) => <th key={x} style={th}>{x}</th>)}</tr></thead>
              <tbody>
                {[...years].reverse().map((y) => (
                  <tr key={y.year} style={{ background: y.current ? t.greenLt : "transparent" }}>
                    <td style={{ ...td, fontWeight: 700 }}>{y.year}{y.current && !y.complete ? "*" : ""}</td>
                    <td style={td}>{fmt(y.gdd0)}</td>
                    <td style={td}>{fmt(y.active10)}</td>
                    <td style={{ ...td, color: norm.p && y.p < norm.p * 0.75 ? t.clay : t.ink }}>{fmt(y.p)}</td>
                    <td style={{ ...td, color: y.p - y.et0 < -250 ? t.clay : t.ink }}>{fmt(y.p - y.et0)}</td>
                    <td style={td}>{M.mdLabel(y.lastSpring)}</td>
                    <td style={td}>{M.mdLabel(y.firstAutumn)}</td>
                    <td style={td}>{y.frostFree ?? "—"}</td>
                    <td style={td}>{y.hotDays}</td>
                  </tr>
                ))}
                <tr style={{ fontWeight: 700 }}>
                  <td style={td}>Дундаж</td><td style={td}>{fmt(norm.gdd0)}</td><td style={td}>{fmt(norm.active10)}</td>
                  <td style={td}>{fmt(norm.p)}</td><td style={td}>{fmt(norm.p - norm.et0)}</td>
                  <td style={td}>{M.mdLabel(frost.springAvg)}</td><td style={td}>{M.mdLabel(frost.autumnAvg)}</td>
                  <td style={td}>{fmt(norm.frostFree ?? 0)}</td><td style={td}>{fmt(norm.hotDays ?? 0, 1)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div style={{ fontSize: 10.5, color: t.muted, marginTop: 6 }}>
            GDD₀ ба ≥30° өдөр: 5/1–9/30 · тунадас, ET₀: 5/1–8/31 · ≥10° нийлбэр: 4/1–10/31 · хяруу = агаарын бага темп ≤0°C. * = улирал дуусаагүй.
          </div>
        </Card>
      </div>
    </div>
  );
}
