import React from "react";
import { t, mono, sans } from "../ui.jsx";

/* Агро цаг агаарын модулийн нийтлэг жижиг UI хэсгүүд.
   График цувааны өнгө нь dataviz шалгуураар (өнгөний сохрол, тодрол) баталгаажсан
   тул апп-ын үндсэн (бүдэг шороон) өнгөнөөс тусад нь --wx-* хувьсагчаар тодорхойлов. */
export const WX_CSS = `
  :root { --wx-temp:#eb6834; --wx-rain:#2a78d6; --wx-dew:#1baf7a; --wx-wind:#6250d6; --wx-et:#eda100; --wx-band:rgba(120,128,110,.18); }
  :root[data-theme="dark"] { --wx-temp:#d95926; --wx-rain:#3987e5; --wx-dew:#199e70; --wx-wind:#9085e9; --wx-et:#c98500; --wx-band:rgba(170,180,155,.16); }
  .wx-scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; }
  .wx-cell { transition: transform .08s ease; }
  .wx-cell:hover { transform: scale(1.12); position: relative; z-index: 2; }
  .wx-table td, .wx-table th { white-space: nowrap; }
`;
export const C = {
  temp: "var(--wx-temp)", rain: "var(--wx-rain)", dew: "var(--wx-dew)", wind: "var(--wx-wind)", et: "var(--wx-et)", band: "var(--wx-band)",
};

// Тохиромжийн 3 түвшин (0 муу · 1 болгоомжтой · 2 сайн) ба эрсдэлийн 4 түвшин (0…3)
export const SUIT = [
  { c: t.clay, bg: t.clayLt, sym: "✕", label: "Тохиромжгүй" },
  { c: t.wheat, bg: t.wheatLt, sym: "!", label: "Болгоомжтой" },
  { c: t.green, bg: t.greenLt, sym: "✓", label: "Тохиромжтой" },
];
export const RISK = [
  { c: t.muted, bg: "transparent", label: "Байхгүй" },
  { c: t.sub, bg: t.panel2, label: "Бага" },
  { c: t.wheat, bg: t.wheatLt, label: "Дунд" },
  { c: t.clay, bg: t.clayLt, label: "Өндөр" },
];

export const tipStyle = { borderRadius: 8, border: `1px solid ${t.line}`, background: t.panel, color: t.ink, fontSize: 12, fontFamily: mono };
export const axisTick = { fontSize: 10, fill: t.muted };

export function SubTabs({ tabs, value, onChange }) {
  return (
    <div className="flex" style={{ gap: 4, background: t.panel2, border: `1px solid ${t.line}`, borderRadius: 11,
      padding: 4, flexWrap: "wrap" }}>
      {tabs.map((m) => {
        const on = value === m.k;
        return (
          <button key={m.k} onClick={() => onChange(m.k)} aria-pressed={on} className="flex items-center"
            style={{ gap: 7, padding: "8px 12px", borderRadius: 8, border: "none", cursor: "pointer", fontFamily: sans,
              fontSize: 12.5, fontWeight: on ? 600 : 500, background: on ? t.panel : "transparent",
              color: on ? t.green : t.sub, boxShadow: on ? `0 0 0 1px ${t.line}` : "none", whiteSpace: "nowrap" }}>
            <m.icon size={14} /> {m.label}
            {m.badge ? (
              <span style={{ fontSize: 10, fontFamily: mono, fontWeight: 700, color: "#fff", background: t.clay,
                borderRadius: 8, padding: "1px 6px" }}>{m.badge}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export const Title = ({ icon: I, children, sub, right }) => (
  <div className="flex items-center justify-between" style={{ gap: 10, marginBottom: sub ? 4 : 12, flexWrap: "wrap" }}>
    <div className="flex items-center" style={{ gap: 7, fontWeight: 600, fontSize: 14 }}>
      {I && <I size={15} color={t.green} />} {children}
    </div>
    {right}
  </div>
);
export const Sub = ({ children }) => (
  <div style={{ fontSize: 11.5, color: t.muted, marginBottom: 14, lineHeight: 1.5 }}>{children}</div>
);

// KPI хавтан: гол утга + харьцуулалт
export const Tile = ({ icon: I, c, label, value, unit, note, tone }) => (
  <div style={{ background: t.panel, border: `1px solid ${t.line}`, borderRadius: 12, padding: "12px 14px", minWidth: 0 }}>
    <div className="flex items-center" style={{ gap: 6, fontSize: 11, color: t.sub, marginBottom: 6 }}>
      {I && <I size={13} color={c || t.green} />} {label}
    </div>
    <div style={{ fontFamily: mono, fontWeight: 700, fontSize: 20, color: t.ink, lineHeight: 1.1 }}>
      {value}<span style={{ fontSize: 12, fontWeight: 500, color: t.muted, marginLeft: 3 }}>{unit}</span>
    </div>
    {note && <div style={{ fontSize: 10.5, color: tone || t.muted, marginTop: 5, lineHeight: 1.4 }}>{note}</div>}
  </div>
);

export const LegendItem = ({ c, label, dash, box }) => (
  <span className="flex items-center" style={{ gap: 6, fontSize: 11, color: t.sub }}>
    {box ? <span style={{ width: 11, height: 11, borderRadius: 3, background: c }} />
      : <span style={{ width: 16, height: 0, borderTop: `2px ${dash ? "dashed" : "solid"} ${c}` }} />}
    {label}
  </span>
);
export const Legend = ({ items }) => (
  <div className="flex" style={{ gap: 14, flexWrap: "wrap", marginBottom: 10 }}>
    {items.map((it) => <LegendItem key={it.label} {...it} />)}
  </div>
);

export const Chip = ({ c, bg, children, title }) => (
  <span title={title} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 10.5, fontWeight: 600,
    color: c, background: bg, borderRadius: 6, padding: "2px 7px", whiteSpace: "nowrap" }}>{children}</span>
);

/* Мөр × өдөр хүснэгт (өвчин, ажлын төлөвлөгч, эрсдэл).
   rows: [{ key, label, sub, dim, tag, cells: [{ lvl, text, title }] }], scale: SUIT | RISK */
export function DayGrid({ cols, rows, scale, onCell, selected }) {
  return (
    <div className="wx-scroll">
      <table style={{ borderCollapse: "separate", borderSpacing: 3, fontSize: 11, fontFamily: mono, minWidth: "100%" }}>
        <thead>
          <tr>
            <th style={{ position: "sticky", left: 0, background: t.panel, zIndex: 3, minWidth: 150 }} />
            {cols.map((c) => (
              <th key={c.key} style={{ fontWeight: 500, color: c.today ? t.green : t.muted, padding: "0 2px 4px",
                fontFamily: sans, fontSize: 10.5, lineHeight: 1.25, minWidth: 46 }}>
                <div style={{ fontWeight: 600 }}>{c.label}</div>
                <div>{c.sub}</div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} style={{ opacity: r.dim ? 0.55 : 1 }}>
              <td style={{ position: "sticky", left: 0, background: t.panel, zIndex: 2, padding: "4px 8px 4px 0",
                fontFamily: sans, verticalAlign: "middle" }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: t.ink, whiteSpace: "nowrap" }}>{r.label}</div>
                {r.sub && <div style={{ fontSize: 10, color: t.muted, whiteSpace: "nowrap" }}>{r.sub}</div>}
                {r.tag}
              </td>
              {r.cells.map((cell, j) => {
                const s = scale[cell.lvl] || scale[0];
                const on = selected && selected.row === r.key && selected.col === j;
                return (
                  <td key={j} title={cell.title} onClick={onCell ? () => onCell(r.key, j) : undefined}
                    className="wx-cell" style={{ background: s.bg, color: s.c, borderRadius: 6, textAlign: "center",
                      padding: "7px 2px", fontWeight: cell.lvl >= 2 ? 700 : 500, cursor: onCell ? "pointer" : "default",
                      border: `1px solid ${on ? t.ink : cell.lvl === 0 && scale === RISK ? t.line : "transparent"}` }}>
                    {cell.text}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const ScaleLegend = ({ scale, sym }) => (
  <div className="flex" style={{ gap: 10, flexWrap: "wrap", fontSize: 11, color: t.sub }}>
    {scale.map((s, i) => (
      <span key={i} className="flex items-center" style={{ gap: 5 }}>
        <span style={{ minWidth: 18, height: 16, borderRadius: 4, background: s.bg, color: s.c,
          border: `1px solid ${s.bg === "transparent" ? t.line : "transparent"}`, fontSize: 10, fontWeight: 700,
          display: "inline-flex", alignItems: "center", justifyContent: "center", fontFamily: mono }}>{sym ? s.sym : ""}</span>
        {s.label}
      </span>
    ))}
  </div>
);
