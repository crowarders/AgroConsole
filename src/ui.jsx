import React from "react";

/* ─────────────────────────  ТӨРХ (theme)  ─────────────────────────
   Утгууд нь CSS хувьсагч руу заадаг тул компонентуудыг өөрчлөлгүйгээр
   dark/light хооронд сэлгэнэ. Жинхэнэ өнгөнүүд THEME_CSS-д тодорхойлогдоно.
   App.jsx болон бусад модуль (Scout.jsx) эндээс дундаа ашиглана. */
export const t = {
  bg: "var(--bg)", panel: "var(--panel)", panel2: "var(--panel2)", line: "var(--line)",
  ink: "var(--ink)", sub: "var(--sub)", muted: "var(--muted)",
  green: "var(--green)", greenDk: "var(--greenDk)", greenLt: "var(--greenLt)",
  wheat: "var(--wheat)", wheatLt: "var(--wheatLt)", olive: "var(--olive)",
  clay: "var(--clay)", clayLt: "var(--clayLt)", sky: "var(--sky)",
};
export const THEME_CSS = `
  :root {
    --bg: #EAEDE5; --panel: #FBFCF9; --panel2: #F2F4EC; --line: #D8DCCF;
    --ink: #182019; --sub: #5C6359; --muted: #818877;
    --green: #2F5B44; --greenDk: #1D3B2C; --greenLt: #E4EDE4;
    --wheat: #C08A2B; --wheatLt: #F4E9CF; --olive: #7B8A2A;
    --clay: #B24A31; --clayLt: #F1DCD3; --sky: #3E6E8E;
  }
  :root[data-theme="dark"] {
    --bg: #11140D; --panel: #191F15; --panel2: #20281A; --line: #303B27;
    --ink: #E9EDE2; --sub: #A9B39B; --muted: #7C8770;
    --green: #5FB088; --greenDk: #3F7A5C; --greenLt: #1D2E20;
    --wheat: #E3AE49; --wheatLt: #332911; --olive: #B4C558;
    --clay: #E37456; --clayLt: #3A2018; --sky: #74AEDA;
  }
`;
export const mono = "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace";
export const sans = "'IBM Plex Sans', system-ui, -apple-system, 'Segoe UI', sans-serif";

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const fmt = (n, d = 0) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

export const Card = ({ children, style, pad = true }) => (
  <div style={{ background: t.panel, border: `1px solid ${t.line}`, borderRadius: 14,
    padding: pad ? 18 : 0, ...style }}>{children}</div>
);
