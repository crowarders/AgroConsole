/* Ажилчид · Санхүү модулийн жижиг UI хэрэгслүүд (АгроКонсолын theme-тэй нэг хэв маяг) */
import React, { useEffect } from "react";
import { X } from "lucide-react";
import { t, mono, sans, fmt } from "../ui.jsx";

export const mnt = (n) => (n < 0 ? "−" : "") + fmt(Math.abs(Math.round(n || 0))) + "₮";
export const num = (n, d = 0) => fmt(n || 0, d);
// Том дүнг товчилно: 1.2 тэрбум, 345.6 сая
export const short = (n) => {
  const a = Math.abs(n), s = n < 0 ? "−" : "";
  if (a >= 1e9) return s + (a / 1e9).toFixed(2) + " тэрбум₮";
  if (a >= 1e6) return s + (a / 1e6).toFixed(1) + " сая₮";
  return mnt(n);
};

// Орлого/зардлын графикийн өнгө — CVD (өнгөний харалган) шалгуурыг хоёр горимд давсан
export const STAFF_CSS = `
  :root { --inc: #1F6FA3; --exp: #B8661A; }
  :root[data-theme="dark"] { --inc: #3D8FCC; --exp: #C07A2C; }
  .sf-inp:focus { border-color: var(--green) !important; outline: none; }
  .sf-row:hover td { background: var(--panel2); }
  .sf-cell { width: 100%; height: 26px; border: 1px solid transparent; border-radius: 5px; background: transparent;
    text-align: center; font-family: ${mono}; font-size: 11.5px; color: var(--ink); padding: 0; }
  .sf-cell:hover { border-color: var(--line); }
  .sf-cell:focus { border-color: var(--green); background: var(--panel); outline: none; }
  .sf-md table { border-collapse: collapse; margin: 8px 0; font-size: 12.5px; width: 100%; }
  .sf-md th, .sf-md td { border: 1px solid var(--line); padding: 5px 8px; text-align: left; }
  .sf-md th { background: var(--panel2); font-weight: 600; }
  .sf-md td.n, .sf-md th.n { text-align: right; font-family: ${mono}; }
  .sf-md p { margin: 6px 0; } .sf-md ul, .sf-md ol { margin: 6px 0; padding-left: 20px; }
  .sf-md h3, .sf-md h4 { margin: 10px 0 4px; font-size: 13.5px; }
  .sf-md code { font-family: ${mono}; background: var(--panel2); padding: 1px 4px; border-radius: 4px; font-size: 12px; }
`;

export const inp = {
  padding: "8px 10px", borderRadius: 8, border: `1px solid ${t.line}`, background: t.panel2,
  color: t.ink, fontFamily: sans, fontSize: 13, minWidth: 0,
};

export const Btn = ({ children, onClick, kind = "ghost", disabled, title, style, type = "button" }) => {
  const k = {
    primary: { background: t.green, color: "#fff", border: `1px solid ${t.green}` },
    ghost: { background: t.panel, color: t.ink, border: `1px solid ${t.line}` },
    soft: { background: t.greenLt, color: t.green, border: `1px solid ${t.line}` },
    danger: { background: t.panel, color: t.clay, border: `1px solid ${t.line}` },
  }[kind];
  return (
    <button type={type} onClick={onClick} disabled={disabled} title={title} className="flex items-center"
      style={{ gap: 6, padding: "7px 12px", borderRadius: 8, fontFamily: sans, fontSize: 12.5, fontWeight: 600,
        cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.5 : 1, whiteSpace: "nowrap", ...k, ...style }}>
      {children}
    </button>
  );
};

export const IconBtn = ({ icon: I, onClick, title, color = t.sub }) => (
  <button type="button" onClick={onClick} title={title} aria-label={title}
    style={{ border: "none", background: "none", cursor: "pointer", color, padding: 4, display: "inline-flex", borderRadius: 6 }}>
    <I size={14} />
  </button>
);

export const Lbl = ({ label, children, style }) => (
  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: t.sub, fontFamily: mono, ...style }}>
    {label}{children}
  </label>
);

export const Stat = ({ label, value, sub, color = t.ink, icon: I }) => (
  <div style={{ background: t.panel, border: `1px solid ${t.line}`, borderRadius: 12, padding: "12px 14px", minWidth: 0 }}>
    <div className="flex items-center" style={{ gap: 6, fontSize: 11, color: t.muted, fontFamily: mono }}>
      {I && <I size={13} />}{label}
    </div>
    <div style={{ fontFamily: mono, fontWeight: 600, fontSize: 18, color, marginTop: 4, whiteSpace: "nowrap",
      overflow: "hidden", textOverflow: "ellipsis" }}>{value}</div>
    {sub && <div style={{ fontSize: 11, color: t.sub, marginTop: 2 }}>{sub}</div>}
  </div>
);

export const Th = ({ children, n, style }) => (
  <th style={{ textAlign: n ? "right" : "left", padding: "8px 8px", fontSize: 10.5, fontFamily: mono, color: t.muted,
    fontWeight: 500, borderBottom: `1px solid ${t.line}`, whiteSpace: "nowrap", ...style }}>{children}</th>
);
export const Td = ({ children, n, style, colSpan }) => (
  <td colSpan={colSpan} style={{ textAlign: n ? "right" : "left", padding: "7px 8px", fontSize: 12.5,
    fontFamily: n ? mono : sans, borderBottom: `1px solid ${t.line}`, whiteSpace: n ? "nowrap" : undefined, ...style }}>{children}</td>
);
export const Table = ({ children, minWidth }) => (
  <div style={{ overflowX: "auto" }}>
    <table style={{ width: "100%", borderCollapse: "collapse", minWidth }}>{children}</table>
  </div>
);

export const Empty = ({ children }) => (
  <div style={{ padding: "28px 12px", textAlign: "center", color: t.muted, fontSize: 13 }}>{children}</div>
);

export const Badge = ({ children, c = t.sub, bg = t.panel2 }) => (
  <span style={{ fontSize: 10.5, fontFamily: mono, color: c, background: bg, borderRadius: 5, padding: "2px 6px",
    whiteSpace: "nowrap" }}>{children}</span>
);

export function Modal({ title, onClose, children, width = 760 }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(10,14,8,.45)", zIndex: 50,
      display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "48px 16px", overflowY: "auto" }}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}
        style={{ background: t.panel, border: `1px solid ${t.line}`, borderRadius: 14, width: "100%", maxWidth: width, padding: 18 }}>
        <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
          <div style={{ fontWeight: 600, fontSize: 15 }}>{title}</div>
          <IconBtn icon={X} onClick={onClose} title="Хаах" />
        </div>
        {children}
      </div>
    </div>
  );
}

/* Хэвлэх — шинэ цонхонд цэвэр HTML нээж хэвлэх цонхыг дуудна (PDF болгож хадгалж болно) */
export function printHTML(title, body) {
  const w = window.open("", "_blank");
  if (!w) { alert("Хэвлэх цонх нээгдсэнгүй — хөтчийн popup хоригийг зөвшөөрнө үү."); return; }
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>
    body{font-family:'IBM Plex Sans',system-ui,'Segoe UI',sans-serif;color:#182019;margin:28px;font-size:12.5px}
    h1{font-size:18px;margin:0 0 4px} h2{font-size:14px;margin:20px 0 6px} .muted{color:#5C6359;font-size:11.5px}
    table{border-collapse:collapse;width:100%;margin-top:6px} th,td{border:1px solid #cfd3c6;padding:5px 7px;text-align:left}
    th{background:#F2F4EC;font-weight:600} td.n,th.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
    tr.tot td{font-weight:700;background:#F7F8F3} .sign{margin-top:36px;display:flex;gap:60px}
    .sign div{border-top:1px solid #182019;padding-top:4px;min-width:200px}
    @media print{body{margin:12mm}}
  </style></head><body>${body}<script>window.onload=()=>{window.print()}</script></body></html>`);
  w.document.close();
}
export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ─────────────  Энгийн markdown (AI хариу: гарчиг, жагсаалт, хүснэгт, тод, код)  ───────────── */
function inline(s, key) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0, m, i = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    const tok = m[0];
    out.push(tok.startsWith("**") ? <strong key={key + "b" + i++}>{tok.slice(2, -2)}</strong>
      : <code key={key + "c" + i++}>{tok.slice(1, -1)}</code>);
    last = m.index + tok.length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}
const isNumCell = (c) => /^[−\-+]?[\d\s,.']+(₮|%|ц|га|тн)?$/.test(c.trim()) && /\d/.test(c);

export function Md({ text }) {
  const lines = String(text || "").split("\n");
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (/^\s*\|.*\|\s*$/.test(l)) {
      const rows = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { rows.push(lines[i]); i++; }
      const cells = rows.map((r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
      const sepIdx = cells.findIndex((r) => r.every((c) => /^:?-{2,}:?$/.test(c)));
      const head = sepIdx === 1 ? cells[0] : null;
      const body = cells.filter((_, k) => k !== sepIdx && !(head && k === 0));
      blocks.push(
        <div key={"t" + i} style={{ overflowX: "auto" }}><table>
          {head && <thead><tr>{head.map((c, k) => <th key={k}>{inline(c, "h" + k)}</th>)}</tr></thead>}
          <tbody>{body.map((r, a) => <tr key={a}>{r.map((c, k) => <td key={k} className={isNumCell(c) ? "n" : ""}>{inline(c, `${a}-${k}`)}</td>)}</tr>)}</tbody>
        </table></div>
      );
      continue;
    }
    if (/^\s*([-*•]|\d+[.)])\s+/.test(l)) {
      const ordered = /^\s*\d+[.)]/.test(l);
      const items = [];
      while (i < lines.length && /^\s*([-*•]|\d+[.)])\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*([-*•]|\d+[.)])\s+/, "")); i++;
      }
      const Tag = ordered ? "ol" : "ul";
      blocks.push(<Tag key={"l" + i}>{items.map((it, k) => <li key={k}>{inline(it, "li" + k)}</li>)}</Tag>);
      continue;
    }
    const h = l.match(/^(#{1,4})\s+(.*)/);
    if (h) { blocks.push(h[1].length <= 2 ? <h3 key={"h" + i}>{inline(h[2], "h")}</h3> : <h4 key={"h" + i}>{inline(h[2], "h")}</h4>); i++; continue; }
    if (/^\s*(---|\*\*\*)\s*$/.test(l)) { blocks.push(<hr key={"r" + i} style={{ border: "none", borderTop: `1px solid ${t.line}` }} />); i++; continue; }
    if (!l.trim()) { i++; continue; }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^\s*(\||[-*•]\s|\d+[.)]\s|#{1,4}\s)/.test(lines[i])) { para.push(lines[i]); i++; }
    if (!para.length) { para.push(l); i++; }
    blocks.push(<p key={"p" + i}>{para.map((p, k) => <React.Fragment key={k}>{k > 0 && <br />}{inline(p, "p" + k)}</React.Fragment>)}</p>);
  }
  return <div className="sf-md" style={{ fontSize: 13.5, lineHeight: 1.65, color: t.ink }}>{blocks}</div>;
}
