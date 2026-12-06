/* ═══════════════════════  АЖИЛЧИД · САНХҮҮ  ═══════════════════════
   Цаг бүртгэл (табель), цалин, урьдчилгаа (авсан мөнгө), фермийн орлого зарлага,
   санхүүгийн тайлан + AI нягтлан агент. Өгөгдөл: store.js, тооцоо: calc.js, агент: agent.js */
import React, { useState, useMemo, useEffect, useRef, useCallback } from "react";
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";
import {
  Sparkles, Users, Clock, Wallet, Banknote, ArrowLeftRight, BarChart3, Settings2, ChevronLeft, ChevronRight,
  Plus, Trash2, Pencil, Printer, Download, Upload, FileText, UserX, UserCheck, Database, Eraser, Info,
  TrendingUp, TrendingDown, Receipt, Check,
} from "lucide-react";
import { t, mono, sans, Card, fmt } from "../ui.jsx";
import {
  STAFF_CSS, mnt, num, short, inp, Btn, IconBtn, Lbl, Stat, Th, Td, Table, Empty, Badge, Modal, printHTML, esc,
} from "./kit.jsx";
import {
  ROLES, PAY_TYPES, MONEY_KINDS, CATS, AUTO_CATS, DEFAULT_SETTINGS, loadStaff, saveStaff, normalize, emptyState,
  ymd, curYm, shiftYm, monthDates, lastDay, parseYmd, WD, ymLabel, newId, nextWorkerId, ledger, downloadFile, toCSV,
} from "./store.js";
import { payroll, financeReport, workerStatement, workerMonth, normDaysFor, firstYm, demoState } from "./calc.js";
import AgentPanel from "./AgentPanel.jsx";

const SUBS = [
  { k: "ai", label: "AI нягтлан", icon: Sparkles },
  { k: "workers", label: "Ажилчид", icon: Users },
  { k: "time", label: "Цаг бүртгэл", icon: Clock },
  { k: "money", label: "Авсан мөнгө", icon: Wallet },
  { k: "payroll", label: "Цалин", icon: Banknote },
  { k: "finance", label: "Орлого · Зарлага", icon: ArrowLeftRight },
  { k: "report", label: "Тайлан", icon: BarChart3 },
  { k: "settings", label: "Тохиргоо", icon: Settings2 },
];
const MONTH_SUBS = new Set(["workers", "time", "money", "payroll", "finance"]);
const defDate = (ym) => (ymd().startsWith(ym) ? ymd() : `${ym}-01`);
const unitOf = (w) => (w.payType === "piece" ? `₮/${w.pieceUnit || "нэгж"}` : PAY_TYPES[w.payType].unit);

export default function StaffFinance({ D, totals }) {
  const [S, setS0] = useState(loadStaff);
  const SRef = useRef(S);
  const setS = useCallback((next) => {
    const v = typeof next === "function" ? next(SRef.current) : next;
    SRef.current = v; setS0(v);
  }, []);
  const upd = useCallback((fn) => setS((s) => { const c = structuredClone(s); fn(c); return c; }), [setS]);
  const [saveErr, setSaveErr] = useState(false);
  useEffect(() => { setSaveErr(!saveStaff(S)); }, [S]);

  const [sub, setSub] = useState("ai");
  const [ym, setYm] = useState(curYm);
  const [autoPrompt, setAutoPrompt] = useState(null);
  const [stmt, setStmt] = useState(null);
  const askAI = (p) => { setAutoPrompt(p); setSub("ai"); };

  const empty = !S.workers.length && !S.txns.length;
  const loadDemo = () => {
    if (!empty && !window.confirm("Одоогийн бүх өгөгдлийг жишээ өгөгдлөөр солих уу?")) return;
    setS(demoState()); setYm(curYm());
  };
  const clearDemo = () => {
    if (!window.confirm("Жишээ өгөгдлийг бүхэлд нь арилгаж хоосон эхлэх үү?")) return;
    setS(emptyState());
  };

  return (
    <div>
      <style>{STAFF_CSS}</style>
      <div className="flex items-center justify-between" style={{ gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 18, letterSpacing: -0.2 }}>Ажилчид · Санхүү</div>
          <div style={{ fontSize: 11.5, color: t.muted, fontFamily: mono }}>
            Цаг бүртгэл · цалин · авсан мөнгө · орлого зарлага · санхүүгийн тайлан — AI нягтлантай
          </div>
        </div>
        {MONTH_SUBS.has(sub) && <MonthNav ym={ym} setYm={setYm} />}
      </div>

      <div className="flex" style={{ gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
        {SUBS.map((x) => {
          const on = sub === x.k;
          return (
            <button key={x.k} onClick={() => setSub(x.k)} className="flex items-center"
              style={{ gap: 6, padding: "7px 12px", borderRadius: 20, border: `1px solid ${on ? t.green : t.line}`,
                background: on ? t.green : t.panel, color: on ? "#fff" : t.sub, fontFamily: sans, fontSize: 12.5,
                fontWeight: on ? 600 : 500, cursor: "pointer" }}>
              <x.icon size={13} /> {x.label}
            </button>
          );
        })}
      </div>

      {saveErr && <Notice c={t.clay} bg={t.clayLt}>Хөтчийн санах ой дүүрсэн тул сүүлийн өөрчлөлт хадгалагдсангүй. Тохиргоо → «Нөөц татах»-аар хуулбар авна уу.</Notice>}
      {S.demo && (
        <Notice>
          <span><b>Жишээ өгөгдөл</b> ачаалсан байна (9 ажилтан, 3 сарын бүртгэл). Өөрийн фермийн өгөгдлөө оруулахын өмнө арилгаарай.</span>
          <Btn onClick={clearDemo} kind="danger"><Eraser size={13} /> Жишээг арилгах</Btn>
        </Notice>
      )}
      {empty && sub !== "ai" && sub !== "settings" && (
        <Card style={{ marginBottom: 16 }}>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>Эхлэх</div>
          <div style={{ fontSize: 13, color: t.sub, marginBottom: 12 }}>
            Одоогоор бүртгэл хоосон. Ажилчдаа нэмж эхлэх, AI нягтланд бичиж бүртгүүлэх, эсвэл жишээ өгөгдлөөр бүх боломжийг туршиж үзнэ үү.
          </div>
          <div className="flex" style={{ gap: 8, flexWrap: "wrap" }}>
            <Btn kind="primary" onClick={() => setSub("workers")}><Plus size={14} /> Ажилтан нэмэх</Btn>
            <Btn kind="soft" onClick={() => setSub("ai")}><Sparkles size={14} /> AI-д хэлж бүртгүүлэх</Btn>
            <Btn onClick={loadDemo}><Database size={14} /> Жишээ өгөгдлөөр турших</Btn>
          </div>
        </Card>
      )}

      {sub === "ai" && <AgentPanel S={S} setS={setS} SRef={SRef} autoPrompt={autoPrompt} onAutoDone={() => setAutoPrompt(null)} goTab={setSub} />}
      {sub === "ai" && empty && (
        <div style={{ marginTop: 12, fontSize: 12, color: t.muted }}>
          Туршиж үзэх үү? <button onClick={loadDemo} style={{ color: t.green, background: "none", border: "none", cursor: "pointer", fontFamily: sans, fontSize: 12, padding: 0, textDecoration: "underline" }}>Жишээ өгөгдөл ачаалах</button>
        </div>
      )}
      {sub === "workers" && <Workers S={S} upd={upd} ym={ym} openStatement={setStmt} />}
      {sub === "time" && <Timesheet S={S} upd={upd} ym={ym} D={D} />}
      {sub === "money" && <Money S={S} upd={upd} ym={ym} />}
      {sub === "payroll" && <Payroll S={S} upd={upd} ym={ym} openStatement={setStmt} askAI={askAI} />}
      {sub === "finance" && <Finance S={S} upd={upd} ym={ym} D={D} />}
      {sub === "report" && <Report S={S} totals={totals} askAI={askAI} />}
      {sub === "settings" && <SettingsPage S={S} setS={setS} upd={upd} loadDemo={loadDemo} />}

      {stmt && <Statement S={S} wid={stmt} onClose={() => setStmt(null)} />}
    </div>
  );
}

const Notice = ({ children, c = t.wheat, bg = t.wheatLt }) => (
  <div className="flex items-center justify-between" style={{ gap: 12, flexWrap: "wrap", background: bg, color: t.ink,
    border: `1px solid ${t.line}`, borderLeft: `3px solid ${c}`, borderRadius: 10, padding: "10px 14px", marginBottom: 14, fontSize: 12.5 }}>
    {children}
  </div>
);

function MonthNav({ ym, setYm }) {
  return (
    <div className="flex items-center" style={{ gap: 4 }}>
      <IconBtn icon={ChevronLeft} onClick={() => setYm(shiftYm(ym, -1))} title="Өмнөх сар" />
      <input type="month" value={ym} onChange={(e) => e.target.value && setYm(e.target.value)} className="sf-inp"
        style={{ ...inp, padding: "6px 8px", fontFamily: mono }} aria-label="Сар сонгох" />
      <IconBtn icon={ChevronRight} onClick={() => setYm(shiftYm(ym, 1))} title="Дараагийн сар" />
      {ym !== curYm() && <Btn onClick={() => setYm(curYm())} style={{ padding: "5px 9px" }}>Энэ сар</Btn>}
    </div>
  );
}

const SecTitle = ({ children, right }) => (
  <div className="flex items-center justify-between" style={{ marginBottom: 12, gap: 8, flexWrap: "wrap" }}>
    <div style={{ fontWeight: 600, fontSize: 14 }}>{children}</div>
    {right && <div className="flex items-center" style={{ gap: 6, flexWrap: "wrap" }}>{right}</div>}
  </div>
);

/* ═══════════════  АЖИЛЧИД  ═══════════════ */
function Workers({ S, upd, ym, openStatement }) {
  const [edit, setEdit] = useState(null);
  const [showInactive, setShowInactive] = useState(false);
  const P = useMemo(() => payroll(S, ym), [S, ym]);
  const list = S.workers.filter((w) => showInactive || w.active);

  const save = (w) => {
    upd((s) => {
      if (w.id) { const k = s.workers.findIndex((x) => x.id === w.id); s.workers[k] = w; }
      else s.workers.push({ ...w, id: nextWorkerId(s.workers) });
    });
    setEdit(null);
  };
  const used = (id) => Object.values(S.att).some((m) => m[id]) || S.work.some((x) => x.workerId === id)
    || S.money.some((x) => x.workerId === id) || Object.values(S.pay).some((p) => p.paid?.[id]?.length);
  const remove = (w) => {
    if (used(w.id)) { alert(`${w.name}-ийн цаг, мөнгөний бүртгэл байгаа тул устгах боломжгүй. Оронд нь «Чөлөөлөх» товчийг ашиглана уу.`); return; }
    if (window.confirm(`${w.name}-г бүр мөсөн устгах уу?`)) upd((s) => { s.workers = s.workers.filter((x) => x.id !== w.id); });
  };

  return (
    <Card>
      <SecTitle right={<>
        <label className="flex items-center" style={{ gap: 6, fontSize: 12, color: t.sub }}>
          <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} /> Чөлөөлөгдсөнийг харуулах
        </label>
        <Btn kind="primary" onClick={() => setEdit({})}><Plus size={14} /> Ажилтан нэмэх</Btn>
      </>}>Ажилчдын бүртгэл · {S.workers.filter((w) => w.active).length} идэвхтэй</SecTitle>

      {edit && <WorkerForm init={edit} onSave={save} onCancel={() => setEdit(null)} />}

      {!list.length ? <Empty>Ажилтан бүртгэгдээгүй байна.</Empty> : (
        <Table minWidth={860}>
          <thead><tr>
            <Th>Нэр</Th><Th>Цалингийн төрөл</Th><Th n>Үнэлгээ</Th><Th>НДШ</Th><Th>Утас</Th>
            <Th n>{ym.slice(5)}-р сар: өдөр / цаг</Th><Th n>Олгох үлдэгдэл</Th><Th></Th>
          </tr></thead>
          <tbody>
            {list.map((w) => {
              const a = workerMonth(S, w, ym);
              const r = P.rows.find((x) => x.w.id === w.id);
              return (
                <tr key={w.id} className="sf-row" style={{ opacity: w.active ? 1 : 0.55 }}>
                  <Td><div style={{ fontWeight: 600 }}>{w.name} <span style={{ color: t.muted, fontFamily: mono, fontSize: 10.5 }}>{w.id}</span></div>
                    <div style={{ fontSize: 11, color: t.muted }}>{w.role || "—"}{!w.active && " · чөлөөлөгдсөн"}</div></Td>
                  <Td>{PAY_TYPES[w.payType].label}</Td>
                  <Td n>{num(w.rate)} <span style={{ color: t.muted, fontSize: 10.5 }}>{unitOf(w)}</span></Td>
                  <Td>{w.insured ? <Badge c={t.green} bg={t.greenLt}>НДШ, ХХОАТ</Badge> : <span style={{ color: t.muted, fontSize: 11.5 }}>—</span>}</Td>
                  <Td style={{ fontSize: 12, color: t.sub }}>{w.phone || "—"}</Td>
                  <Td n>{num(a.days, a.days % 1 ? 1 : 0)} / {num(a.hours, a.hours % 1 ? 1 : 0)}</Td>
                  <Td n style={{ color: r?.due > 0 ? t.wheat : r?.due < 0 ? t.clay : t.sub, fontWeight: 600 }}>{r ? mnt(r.due) : "—"}</Td>
                  <Td style={{ whiteSpace: "nowrap", textAlign: "right" }}>
                    <IconBtn icon={FileText} title="Хуулга" onClick={() => openStatement(w.id)} />
                    <IconBtn icon={Pencil} title="Засах" onClick={() => setEdit(w)} />
                    <IconBtn icon={w.active ? UserX : UserCheck} title={w.active ? "Чөлөөлөх" : "Буцааж идэвхжүүлэх"}
                      onClick={() => upd((s) => { const x = s.workers.find((y) => y.id === w.id); x.active = !x.active; })} />
                    <IconBtn icon={Trash2} title="Устгах" color={t.clay} onClick={() => remove(w)} />
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </Card>
  );
}

function WorkerForm({ init, onSave, onCancel }) {
  const [w, setW] = useState({ name: "", role: "", payType: "daily", pieceUnit: "га", insured: false,
    phone: "", startDate: ymd(), active: true, ...init, rate: init.rate ?? "" });
  const set = (k, v) => setW((x) => ({ ...x, [k]: v }));
  const ok = w.name.trim() && Number(w.rate) > 0;
  const submit = (e) => { e.preventDefault(); if (ok) onSave({ ...w, name: w.name.trim(), rate: Number(w.rate) }); };
  return (
    <form onSubmit={submit} style={{ background: t.panel2, border: `1px solid ${t.line}`, borderRadius: 12, padding: 14, marginBottom: 14 }}>
      <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 10 }}>{init.id ? `Засах: ${init.name}` : "Шинэ ажилтан"}</div>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
        <Lbl label="Нэр *"><input className="sf-inp" style={inp} value={w.name} onChange={(e) => set("name", e.target.value)} autoFocus /></Lbl>
        <Lbl label="Албан тушаал">
          <input className="sf-inp" style={inp} value={w.role} onChange={(e) => set("role", e.target.value)} list="sf-roles" />
          <datalist id="sf-roles">{ROLES.map((r) => <option key={r} value={r} />)}</datalist>
        </Lbl>
        <Lbl label="Цалингийн төрөл">
          <select className="sf-inp" style={inp} value={w.payType} onChange={(e) => set("payType", e.target.value)}>
            {Object.entries(PAY_TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </Lbl>
        <Lbl label={`Үнэлгээ * (${w.payType === "piece" ? "₮/" + (w.pieceUnit || "нэгж") : PAY_TYPES[w.payType].unit})`}>
          <input className="sf-inp" style={inp} type="number" min="0" step="any" value={w.rate} onChange={(e) => set("rate", e.target.value)} />
        </Lbl>
        {w.payType === "piece" && <Lbl label="Хэмжих нэгж"><input className="sf-inp" style={inp} value={w.pieceUnit} onChange={(e) => set("pieceUnit", e.target.value)} placeholder="га, тн, рейс" /></Lbl>}
        <Lbl label="Утас"><input className="sf-inp" style={inp} value={w.phone} onChange={(e) => set("phone", e.target.value)} /></Lbl>
        <Lbl label="Ажилд орсон"><input className="sf-inp" style={inp} type="date" value={w.startDate} onChange={(e) => set("startDate", e.target.value)} /></Lbl>
      </div>
      <label className="flex items-center" style={{ gap: 7, fontSize: 12.5, marginTop: 10, color: t.sub }}>
        <input type="checkbox" checked={w.insured} onChange={(e) => set("insured", e.target.checked)} />
        НДШ болон ХХОАТ суутгах (гэрээгээр, нийгмийн даатгалд бүртгэлтэй ажилтан)
      </label>
      <div className="flex" style={{ gap: 8, marginTop: 12 }}>
        <Btn type="submit" kind="primary" disabled={!ok}><Check size={14} /> Хадгалах</Btn>
        <Btn onClick={onCancel}>Болих</Btn>
      </div>
    </form>
  );
}

function Statement({ S, wid, onClose }) {
  const st = useMemo(() => workerStatement(S, wid), [S, wid]);
  if (!st) return null;
  const kindL = { advance: "Урьдчилгаа", bonus: "Урамшуулал", deduct: "Суутгал", salary: "Цалин олгосон" };
  const print = () => printHTML(`${st.w.name} — хуулга`, `
    <h1>${esc(st.w.name)} — цалингийн хуулга</h1><div class="muted">${esc(st.w.role || "")} · ${PAY_TYPES[st.w.payType].label} ${fmt(st.w.rate)} ${esc(unitOf(st.w))} · ${ymd()}</div>
    <h2>Сар бүрийн тооцоо</h2><table><tr><th>Сар</th><th class="n">Өдөр</th><th class="n">Цаг</th><th class="n">Нийт цалин</th><th class="n">НДШ+ХХОАТ</th><th class="n">Урьдчилгаа</th><th class="n">Суутгал</th><th class="n">Олгох</th><th class="n">Олгосон</th><th class="n">Үлдэгдэл</th></tr>
    ${st.months.map((m) => `<tr><td>${m.ym}</td><td class="n">${fmt(m.days, 1)}</td><td class="n">${fmt(m.hours, 1)}</td><td class="n">${fmt(m.gross)}</td><td class="n">${fmt(m.ndsh + m.pit)}</td><td class="n">${fmt(m.advance)}</td><td class="n">${fmt(m.deduct)}</td><td class="n">${fmt(m.net)}</td><td class="n">${fmt(m.paid)}</td><td class="n">${fmt(m.balance)}</td></tr>`).join("")}
    </table><h2>Мөнгөний хөдөлгөөн</h2><table><tr><th>Огноо</th><th>Төрөл</th><th class="n">Дүн</th><th>Тайлбар</th></tr>
    ${st.moves.map((x) => `<tr><td>${x.date}</td><td>${kindL[x.kind]}</td><td class="n">${fmt(x.amount)}</td><td>${esc(x.note)}</td></tr>`).join("")}</table>
    <h2>Эцсийн үлдэгдэл: ${fmt(st.balance)}₮ ${st.balance >= 0 ? "(ажилтанд олгох)" : "(ажилтны өр)"}</h2>
    <div class="sign"><div>Нягтлан</div><div>Ажилтан</div></div>`);
  return (
    <Modal title={`${st.w.name} — хуулга`} onClose={onClose} width={900}>
      <div className="flex items-center justify-between" style={{ marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
        <div style={{ fontSize: 12.5, color: t.sub }}>{st.w.role} · {PAY_TYPES[st.w.payType].label} {num(st.w.rate)} {unitOf(st.w)}</div>
        <div className="flex items-center" style={{ gap: 10 }}>
          <span style={{ fontFamily: mono, fontWeight: 600, color: st.balance > 0 ? t.wheat : st.balance < 0 ? t.clay : t.sub }}>
            Үлдэгдэл: {mnt(st.balance)} {st.balance < 0 && "(ажилтны өр)"}</span>
          <Btn onClick={print}><Printer size={13} /> Хэвлэх</Btn>
        </div>
      </div>
      {!st.months.length ? <Empty>Бүртгэл алга.</Empty> : (
        <Table minWidth={760}>
          <thead><tr><Th>Сар</Th><Th n>Өдөр</Th><Th n>Цаг</Th><Th n>Нийт цалин</Th><Th n>НДШ+ХХОАТ</Th><Th n>Урьдчилгаа</Th><Th n>Суутгал</Th><Th n>Олгох</Th><Th n>Олгосон</Th><Th n>Үлдэгдэл</Th></tr></thead>
          <tbody>{st.months.map((m) => (
            <tr key={m.ym}><Td>{m.ym}</Td><Td n>{num(m.days, 1)}</Td><Td n>{num(m.hours, 1)}</Td><Td n>{num(m.gross)}</Td><Td n>{num(m.ndsh + m.pit)}</Td>
              <Td n>{num(m.advance)}</Td><Td n>{num(m.deduct)}</Td><Td n>{num(m.net)}</Td><Td n>{num(m.paid)}</Td><Td n style={{ fontWeight: 600 }}>{num(m.balance)}</Td></tr>
          ))}</tbody>
        </Table>
      )}
      {st.moves.length > 0 && (<>
        <div style={{ fontWeight: 600, fontSize: 13, margin: "16px 0 6px" }}>Мөнгөний хөдөлгөөн</div>
        <Table><tbody>{[...st.moves].reverse().map((x, k) => (
          <tr key={k}><Td style={{ fontFamily: mono, fontSize: 11.5 }}>{x.date}</Td><Td>{kindL[x.kind]}</Td>
            <Td n style={{ color: x.kind === "bonus" ? t.green : x.kind === "salary" ? t.ink : t.clay }}>{mnt(x.amount)}</Td><Td style={{ color: t.sub }}>{x.note}</Td></tr>
        ))}</tbody></Table>
      </>)}
    </Modal>
  );
}

/* ═══════════════  ЦАГ БҮРТГЭЛ (табель) + ГҮЙЦЭТГЭЛ  ═══════════════ */
function Cell({ v, onCommit, ot }) {
  const [x, setX] = useState(v ?? "");
  useEffect(() => setX(v ?? ""), [v]);
  const commit = () => {
    const s = String(x).trim().replace(",", ".");
    const n = s === "" ? 0 : Number(s);
    if (!isFinite(n) || n < 0 || n > 24) { setX(v ?? ""); return; }
    if (n !== (v || 0)) onCommit(n);
  };
  return <input className="sf-cell" value={x} inputMode="decimal" onChange={(e) => setX(e.target.value)} onBlur={commit}
    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} style={{ color: ot ? t.wheat : undefined, fontWeight: ot ? 600 : 400 }} />;
}

function Timesheet({ S, upd, ym, D }) {
  const dates = monthDates(ym);
  const today = ymd();
  const std = S.settings.stdHours;
  const ws = S.workers.filter((w) => w.active || dates.some((d) => S.att[d]?.[w.id]));
  const [bulk, setBulk] = useState({ wid: "all", from: defDate(ym), to: defDate(ym), h: String(std), skipSun: true, skipSat: false });
  useEffect(() => setBulk((b) => ({ ...b, from: defDate(ym), to: defDate(ym) })), [ym]);

  const setH = (d, wid, h) => upd((s) => {
    if (!h) { if (s.att[d]) { delete s.att[d][wid]; if (!Object.keys(s.att[d]).length) delete s.att[d]; } }
    else (s.att[d] ||= {})[wid] = { ...(s.att[d]?.[wid] || {}), h };
  });
  const applyBulk = () => {
    const h = Number(bulk.h);
    if (!(h >= 0 && h <= 24) || bulk.to < bulk.from) return alert("Цаг (0–24) эсвэл огнооны хүрээ буруу байна.");
    const targets = bulk.wid === "all" ? S.workers.filter((w) => w.active).map((w) => w.id) : [bulk.wid];
    upd((s) => {
      for (let d = bulk.from; d <= bulk.to; d = shiftDay(d)) {
        const wd = parseYmd(d).getDay();
        if ((bulk.skipSun && wd === 0) || (bulk.skipSat && wd === 6)) continue;
        for (const wid of targets) {
          if (!h) { if (s.att[d]) { delete s.att[d][wid]; if (!Object.keys(s.att[d]).length) delete s.att[d]; } }
          else (s.att[d] ||= {})[wid] = { h };
        }
      }
    });
  };
  const exportCSV = () => {
    const rows = [["Ажилтан", "Албан тушаал", ...dates.map((d) => d.slice(8)), "Өдөр", "Цаг", "Илүү цаг"]];
    for (const w of ws) {
      const a = workerMonth(S, w, ym);
      rows.push([w.name, w.role, ...dates.map((d) => S.att[d]?.[w.id]?.h ?? ""), a.days, a.hours, a.ot]);
    }
    downloadFile(`tabel-${ym}.csv`, toCSV(rows));
  };
  const print = () => printHTML(`Табель ${ym}`, `<h1>Цаг бүртгэлийн хуудас (табель) — ${ymLabel(ym)}</h1>
    <div class="muted">Хэвийн өдөр ${std} цаг · сарын норм ${normDaysFor(ym, S.settings)} өдөр</div>
    <table style="font-size:10.5px"><tr><th>Ажилтан</th>${dates.map((d) => `<th class="n">${d.slice(8)}</th>`).join("")}<th class="n">Өдөр</th><th class="n">Цаг</th><th class="n">Илүү</th></tr>
    ${ws.map((w) => { const a = workerMonth(S, w, ym); return `<tr><td>${esc(w.name)}</td>${dates.map((d) => `<td class="n">${S.att[d]?.[w.id]?.h ?? ""}</td>`).join("")}<td class="n">${fmt(a.days, 1)}</td><td class="n">${fmt(a.hours, 1)}</td><td class="n">${fmt(a.ot, 1)}</td></tr>`; }).join("")}
    </table><div class="sign"><div>Бригадир</div><div>Нягтлан</div></div>`);

  const dayTot = (d) => Object.values(S.att[d] || {}).reduce((t2, e) => t2 + (e.h || 0), 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Card>
        <SecTitle right={<><Btn onClick={exportCSV}><Download size={13} /> CSV</Btn><Btn onClick={print}><Printer size={13} /> Хэвлэх</Btn></>}>
          Табель · {ymLabel(ym)} <span style={{ fontWeight: 400, color: t.muted, fontSize: 12 }}>· нүдэнд ажилласан цагийг бичнэ (хоосон = ирээгүй), {std}+ цаг шар = илүү цаг</span>
        </SecTitle>

        <div className="flex" style={{ gap: 8, flexWrap: "wrap", alignItems: "flex-end", background: t.panel2, borderRadius: 10, padding: 10, marginBottom: 12 }}>
          <Lbl label="Бөөнөөр бөглөх — хэн">
            <select className="sf-inp" style={inp} value={bulk.wid} onChange={(e) => setBulk({ ...bulk, wid: e.target.value })}>
              <option value="all">Бүх идэвхтэй ажилчид</option>
              {S.workers.filter((w) => w.active).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </Lbl>
          <Lbl label="Эхлэх"><input className="sf-inp" style={inp} type="date" value={bulk.from} onChange={(e) => setBulk({ ...bulk, from: e.target.value })} /></Lbl>
          <Lbl label="Дуусах"><input className="sf-inp" style={inp} type="date" value={bulk.to} onChange={(e) => setBulk({ ...bulk, to: e.target.value })} /></Lbl>
          <Lbl label="Цаг/өдөр"><input className="sf-inp" style={{ ...inp, width: 80 }} type="number" min="0" max="24" step="0.5" value={bulk.h} onChange={(e) => setBulk({ ...bulk, h: e.target.value })} /></Lbl>
          <label className="flex items-center" style={{ gap: 5, fontSize: 12, color: t.sub, paddingBottom: 8 }}><input type="checkbox" checked={bulk.skipSun} onChange={(e) => setBulk({ ...bulk, skipSun: e.target.checked })} /> Ням алгасах</label>
          <label className="flex items-center" style={{ gap: 5, fontSize: 12, color: t.sub, paddingBottom: 8 }}><input type="checkbox" checked={bulk.skipSat} onChange={(e) => setBulk({ ...bulk, skipSat: e.target.checked })} /> Бямба алгасах</label>
          <Btn kind="primary" onClick={applyBulk} disabled={!S.workers.some((w) => w.active)}>Бөглөх</Btn>
        </div>

        {!ws.length ? <Empty>Эхлээд ажилтан нэмнэ үү.</Empty> : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ borderCollapse: "collapse", minWidth: 180 + dates.length * 32 + 150 }}>
              <thead><tr>
                <th style={{ position: "sticky", left: 0, background: t.panel, zIndex: 1, textAlign: "left", padding: "6px 8px", fontSize: 10.5, fontFamily: mono, color: t.muted, fontWeight: 500, borderBottom: `1px solid ${t.line}`, minWidth: 150 }}>Ажилтан</th>
                {dates.map((d) => {
                  const wd = parseYmd(d).getDay();
                  return (
                    <th key={d} style={{ width: 32, padding: "4px 0", fontSize: 10, fontFamily: mono, fontWeight: 500, textAlign: "center",
                      color: wd === 0 || wd === 6 ? t.clay : t.muted, background: d === today ? t.greenLt : wd === 0 || wd === 6 ? t.panel2 : "transparent",
                      borderBottom: `1px solid ${t.line}` }}>
                      <div>{d.slice(8)}</div><div style={{ fontSize: 9 }}>{WD[wd]}</div>
                    </th>
                  );
                })}
                <Th n>Өдөр</Th><Th n>Цаг</Th><Th n>Илүү</Th>
              </tr></thead>
              <tbody>
                {ws.map((w) => {
                  const a = workerMonth(S, w, ym);
                  return (
                    <tr key={w.id} className="sf-row">
                      <td style={{ position: "sticky", left: 0, background: t.panel, zIndex: 1, padding: "3px 8px", fontSize: 12.5, borderBottom: `1px solid ${t.line}`, whiteSpace: "nowrap" }}>
                        {w.name} <span style={{ fontSize: 10.5, color: t.muted }}>{w.role}</span>
                      </td>
                      {dates.map((d) => {
                        const wd = parseYmd(d).getDay();
                        const h = S.att[d]?.[w.id]?.h;
                        return (
                          <td key={d} style={{ padding: 1, borderBottom: `1px solid ${t.line}`, background: d === today ? t.greenLt : wd === 0 || wd === 6 ? t.panel2 : "transparent" }}>
                            <Cell v={h} ot={h > std} onCommit={(n) => setH(d, w.id, n)} />
                          </td>
                        );
                      })}
                      <Td n>{num(a.days, a.days % 1 ? 1 : 0)}</Td><Td n>{num(a.hours, a.hours % 1 ? 1 : 0)}</Td>
                      <Td n style={{ color: a.ot ? t.wheat : t.muted }}>{num(a.ot, a.ot % 1 ? 1 : 0)}</Td>
                    </tr>
                  );
                })}
                <tr>
                  <td style={{ position: "sticky", left: 0, background: t.panel, padding: "6px 8px", fontSize: 11, fontFamily: mono, color: t.muted }}>Нийт цаг</td>
                  {dates.map((d) => <td key={d} style={{ textAlign: "center", fontSize: 10, fontFamily: mono, color: t.muted }}>{dayTot(d) || ""}</td>)}
                  <td colSpan={3} />
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <PieceWork S={S} upd={upd} ym={ym} D={D} />
    </div>
  );
}
const shiftDay = (d) => { const x = parseYmd(d); x.setDate(x.getDate() + 1); return ymd(x); };

function PieceWork({ S, upd, ym, D }) {
  const active = S.workers.filter((w) => w.active);
  const [f, setF] = useState({ date: defDate(ym), wid: "", qty: "", unit: "га", rate: "", note: "" });
  useEffect(() => setF((x) => ({ ...x, date: defDate(ym) })), [ym]);
  const w = S.workers.find((x) => x.id === f.wid);
  const needRate = w && w.payType !== "piece";
  const ok = w && Number(f.qty) > 0 && f.date && (!needRate || Number(f.rate) > 0);
  const add = () => {
    if (!ok) return;
    upd((s) => s.work.push({ id: newId("p"), date: f.date, workerId: w.id, qty: Number(f.qty), unit: f.unit || w.pieceUnit || "нэгж",
      rate: f.rate ? Number(f.rate) : null, note: f.note }));
    setF({ ...f, qty: "", note: "" });
  };
  const rows = S.work.filter((x) => x.date.startsWith(ym)).sort((a, b) => (a.date < b.date ? 1 : -1));
  const name = (id) => S.workers.find((x) => x.id === id);
  return (
    <Card>
      <SecTitle>Гүйцэтгэл (га, тн, рейс) · {ymLabel(ym)} <span style={{ fontWeight: 400, color: t.muted, fontSize: 12 }}>· гүйцэтгэлийн цалинтай эсвэл нэмэлт хөлс</span></SecTitle>
      <div className="flex" style={{ gap: 8, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 12 }}>
        <Lbl label="Огноо"><input className="sf-inp" style={inp} type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Lbl>
        <Lbl label="Ажилтан">
          <select className="sf-inp" style={inp} value={f.wid} onChange={(e) => { const x = S.workers.find((y) => y.id === e.target.value); setF({ ...f, wid: e.target.value, unit: x?.pieceUnit || f.unit }); }}>
            <option value="">— сонгох —</option>
            {active.map((x) => <option key={x.id} value={x.id}>{x.name}{x.payType === "piece" ? ` (${num(x.rate)}₮/${x.pieceUnit})` : ""}</option>)}
          </select>
        </Lbl>
        <Lbl label="Хэмжээ"><input className="sf-inp" style={{ ...inp, width: 90 }} type="number" min="0" step="any" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} /></Lbl>
        <Lbl label="Нэгж"><input className="sf-inp" style={{ ...inp, width: 70 }} value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} /></Lbl>
        <Lbl label={needRate ? "Үнэлгээ ₮/нэгж *" : "Үнэлгээ (заавал биш)"}><input className="sf-inp" style={{ ...inp, width: 120 }} type="number" min="0" placeholder={w?.payType === "piece" ? num(w.rate) : ""} value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} /></Lbl>
        <Lbl label="Талбай / тайлбар" style={{ flex: 1, minWidth: 140 }}>
          <input className="sf-inp" style={inp} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} list="sf-fields" placeholder="ж: А-2 хураалт" />
          <datalist id="sf-fields">{D.map((x) => <option key={x.id} value={x.id} />)}</datalist>
        </Lbl>
        <Btn kind="primary" onClick={add} disabled={!ok}><Plus size={14} /> Нэмэх</Btn>
      </div>
      {!rows.length ? <Empty>Энэ сард гүйцэтгэл бүртгэгдээгүй.</Empty> : (
        <Table><thead><tr><Th>Огноо</Th><Th>Ажилтан</Th><Th n>Хэмжээ</Th><Th n>Үнэлгээ</Th><Th n>Дүн</Th><Th>Тайлбар</Th><Th></Th></tr></thead>
          <tbody>{rows.slice(0, 200).map((x) => {
            const ww = name(x.workerId); const rate = x.rate ?? (ww?.payType === "piece" ? ww.rate : 0);
            return (<tr key={x.id} className="sf-row"><Td style={{ fontFamily: mono, fontSize: 11.5 }}>{x.date}</Td><Td>{ww?.name || x.workerId}</Td>
              <Td n>{num(x.qty, x.qty % 1 ? 1 : 0)} {x.unit}</Td><Td n>{num(rate)}</Td><Td n>{mnt(x.qty * rate)}</Td><Td style={{ color: t.sub }}>{x.note}</Td>
              <Td style={{ textAlign: "right" }}><IconBtn icon={Trash2} color={t.clay} title="Устгах" onClick={() => upd((s) => { s.work = s.work.filter((y) => y.id !== x.id); })} /></Td></tr>);
          })}</tbody></Table>
      )}
    </Card>
  );
}

/* ═══════════════  АВСАН МӨНГӨ (урьдчилгаа), УРАМШУУЛАЛ, СУУТГАЛ  ═══════════════ */
function Money({ S, upd, ym }) {
  const active = S.workers.filter((w) => w.active);
  const [f, setF] = useState({ date: defDate(ym), wid: "", kind: "advance", amount: "", note: "" });
  const [filter, setFilter] = useState("");
  useEffect(() => setF((x) => ({ ...x, date: defDate(ym) })), [ym]);
  const ok = f.wid && Number(f.amount) > 0 && f.date;
  const add = () => {
    if (!ok) return;
    upd((s) => s.money.push({ id: newId("m"), date: f.date, workerId: f.wid, kind: f.kind, amount: Math.round(Number(f.amount)), note: f.note }));
    setF({ ...f, amount: "", note: "" });
  };
  const rows = S.money.filter((x) => x.date.startsWith(ym) && (!filter || x.workerId === filter)).sort((a, b) => (a.date < b.date ? 1 : -1));
  const per = useMemo(() => {
    const m = {};
    for (const x of S.money) if (x.date.startsWith(ym)) { const r = (m[x.workerId] ||= { advance: 0, bonus: 0, deduct: 0 }); r[x.kind] += x.amount; }
    return Object.entries(m).map(([wid, v]) => ({ w: S.workers.find((w) => w.id === wid), ...v })).filter((r) => r.w)
      .sort((a, b) => b.advance - a.advance);
  }, [S, ym]);
  const tot = per.reduce((a, r) => ({ advance: a.advance + r.advance, bonus: a.bonus + r.bonus, deduct: a.deduct + r.deduct }), { advance: 0, bonus: 0, deduct: 0 });
  const kc = { advance: t.clay, bonus: t.green, deduct: t.wheat };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Card>
        <SecTitle>Мөнгө бүртгэх <span style={{ fontWeight: 400, color: t.muted, fontSize: 12 }}>· урьдчилгаа нь бэлнээр өгсөн мөнгө — цалингаас хасагдаж, санхүүд зардлаар автоматаар орно</span></SecTitle>
        <div className="flex" style={{ gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
          <Lbl label="Огноо"><input className="sf-inp" style={inp} type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Lbl>
          <Lbl label="Ажилтан">
            <select className="sf-inp" style={inp} value={f.wid} onChange={(e) => setF({ ...f, wid: e.target.value })}>
              <option value="">— сонгох —</option>{active.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </Lbl>
          <Lbl label="Төрөл">
            <select className="sf-inp" style={inp} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
              {Object.entries(MONEY_KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </Lbl>
          <Lbl label="Дүн ₮"><input className="sf-inp" style={{ ...inp, width: 130 }} type="number" min="0" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} onKeyDown={(e) => e.key === "Enter" && add()} /></Lbl>
          <Lbl label="Тайлбар" style={{ flex: 1, minWidth: 140 }}><input className="sf-inp" style={inp} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} onKeyDown={(e) => e.key === "Enter" && add()} /></Lbl>
          <Btn kind="primary" onClick={add} disabled={!ok}><Plus size={14} /> Бүртгэх</Btn>
        </div>
      </Card>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
        <Stat label="Урьдчилгаа (авсан мөнгө)" value={mnt(tot.advance)} color={t.clay} sub={ymLabel(ym)} />
        <Stat label="Урамшуулал" value={mnt(tot.bonus)} color={t.green} />
        <Stat label="Суутгал" value={mnt(tot.deduct)} color={t.wheat} />
      </div>

      <div className="grid sf-two" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1.5fr)", gap: 16, alignItems: "start" }}>
        <style>{`@media (max-width: 860px){ .sf-two{ grid-template-columns: 1fr !important; } }`}</style>
        <Card>
          <SecTitle>Ажилтан бүрээр</SecTitle>
          {!per.length ? <Empty>Энэ сард бүртгэл алга.</Empty> : (
            <Table><thead><tr><Th>Ажилтан</Th><Th n>Урьдчилгаа</Th><Th n>Урамшуулал</Th><Th n>Суутгал</Th></tr></thead>
              <tbody>{per.map((r) => (
                <tr key={r.w.id} className="sf-row" style={{ cursor: "pointer" }} onClick={() => setFilter(filter === r.w.id ? "" : r.w.id)}>
                  <Td style={{ fontWeight: filter === r.w.id ? 700 : 400 }}>{r.w.name}</Td><Td n>{num(r.advance)}</Td><Td n>{num(r.bonus)}</Td><Td n>{num(r.deduct)}</Td></tr>
              ))}</tbody></Table>
          )}
        </Card>
        <Card>
          <SecTitle right={filter && <Btn onClick={() => setFilter("")}>Шүүлтүүр арилгах</Btn>}>Бүртгэлүүд{filter && ` · ${S.workers.find((w) => w.id === filter)?.name}`}</SecTitle>
          {!rows.length ? <Empty>Бүртгэл алга.</Empty> : (
            <Table><thead><tr><Th>Огноо</Th><Th>Ажилтан</Th><Th>Төрөл</Th><Th n>Дүн</Th><Th>Тайлбар</Th><Th></Th></tr></thead>
              <tbody>{rows.map((x) => (
                <tr key={x.id} className="sf-row"><Td style={{ fontFamily: mono, fontSize: 11.5 }}>{x.date}</Td><Td>{S.workers.find((w) => w.id === x.workerId)?.name || x.workerId}</Td>
                  <Td><Badge c={kc[x.kind]}>{MONEY_KINDS[x.kind].short}</Badge></Td><Td n>{mnt(x.amount)}</Td><Td style={{ color: t.sub }}>{x.note}</Td>
                  <Td style={{ textAlign: "right" }}><IconBtn icon={Trash2} color={t.clay} title="Устгах" onClick={() => window.confirm("Энэ бүртгэлийг устгах уу?") && upd((s) => { s.money = s.money.filter((y) => y.id !== x.id); })} /></Td></tr>
              ))}</tbody></Table>
          )}
        </Card>
      </div>
    </div>
  );
}

/* ═══════════════  ЦАЛИН  ═══════════════ */
function Payroll({ S, upd, ym, openStatement, askAI }) {
  const P = useMemo(() => payroll(S, ym), [S, ym]);
  const [payFor, setPayFor] = useState(null);   // { r } эсвэл { tax: true }
  const st = S.settings;
  const T = P.tot;

  const record = (wid, amount, date) => upd((s) => {
    const p = (s.pay[ym] ||= { paid: {}, tax: [] }); p.paid ||= {};
    (p.paid[wid] ||= []).push({ id: newId("s"), date, amount: Math.round(amount) });
  });
  const recordTax = (amount, date) => upd((s) => {
    const p = (s.pay[ym] ||= { paid: {}, tax: [] });
    (p.tax ||= []).push({ id: newId("x"), date, amount: Math.round(amount) });
  });
  const payAll = () => {
    const list = P.rows.filter((r) => r.due > 0);
    if (!list.length) return;
    const total = list.reduce((a, r) => a + r.due, 0);
    if (!window.confirm(`${list.length} ажилтанд нийт ${mnt(total)} олгосон гэж тэмдэглэх үү? (огноо: ${ymd()})`)) return;
    upd((s) => {
      const p = (s.pay[ym] ||= { paid: {}, tax: [] }); p.paid ||= {};
      for (const r of list) (p.paid[r.w.id] ||= []).push({ id: newId("s"), date: ymd(), amount: r.due });
    });
  };
  const payments = Object.entries(S.pay[ym]?.paid || {}).flatMap(([wid, l]) => l.map((x) => ({ ...x, wid })))
    .concat((S.pay[ym]?.tax || []).map((x) => ({ ...x, tax: true }))).sort((a, b) => (a.date < b.date ? 1 : -1));
  const delPay = (x) => {
    if (!window.confirm("Энэ олголтын бүртгэлийг устгах уу?")) return;
    upd((s) => {
      const p = s.pay[ym];
      if (x.tax) p.tax = p.tax.filter((y) => y.id !== x.id);
      else p.paid[x.wid] = p.paid[x.wid].filter((y) => y.id !== x.id);
    });
  };

  const cols = ["Ажилтан", "Төрөл", "Өдөр", "Цаг", "Үндсэн", "Илүү цаг", "Гүйцэтгэл", "Урамшуулал", "Нийт цалин", "НДШ", "ХХОАТ",
    "Урьдчилгаа", "Суутгал", "Энэ сарын олгох", "Өмнөх үлдэгдэл", "Олгосон", "Үлдэгдэл"];
  const vals = (r) => [r.w.name, PAY_TYPES[r.w.payType].label, r.days, r.hours, r.regular, r.otPay, r.piece, r.bonus, r.gross, r.ndsh, r.pit,
    r.advance, r.deduct, r.net, r.carry, r.paid, r.due];
  const exportCSV = () => downloadFile(`tsalin-${ym}.csv`, toCSV([cols, ...P.rows.map(vals),
    ["НИЙТ", "", T.days, T.hours, T.regular, T.otPay, T.piece, T.bonus, T.gross, T.ndsh, T.pit, T.advance, T.deduct, T.net, T.carry, T.paid, T.due]]));
  const print = () => printHTML(`Цалингийн цэс ${ym}`, `<h1>Цалингийн цэс — ${ymLabel(ym)}</h1>
    <div class="muted">Хэвийн өдөр ${st.stdHours} цаг · норм ${normDaysFor(ym, st)} өдөр · илүү цаг ×${st.otEnabled ? st.otMult : "—"} · НДШ ${st.ndshEmp}% / ажил олгогч ${st.ndshEr}% · ХХОАТ ${st.pit}%</div>
    <table style="font-size:10.5px"><tr>${cols.map((c, k) => `<th class="${k > 1 ? "n" : ""}">${c}</th>`).join("")}<th>Гарын үсэг</th></tr>
    ${P.rows.map((r) => `<tr>${vals(r).map((v, k) => `<td class="${k > 1 ? "n" : ""}">${k > 1 ? fmt(v, k < 4 ? 1 : 0) : esc(v)}</td>`).join("")}<td style="min-width:70px"></td></tr>`).join("")}
    <tr class="tot"><td>НИЙТ</td><td></td>${[T.days, T.hours, T.regular, T.otPay, T.piece, T.bonus, T.gross, T.ndsh, T.pit, T.advance, T.deduct, T.net, T.carry, T.paid, T.due].map((v, k) => `<td class="n">${fmt(v || 0, k < 2 ? 1 : 0)}</td>`).join("")}<td></td></tr></table>
    <h2>Ажил олгогчийн НДШ: ${fmt(T.erNdsh || 0)}₮ · Төсөвт төлөх НДШ+ХХОАТ нийт: ${fmt(P.taxDue)}₮ (төлсөн ${fmt(P.taxPaid)}₮)</h2>
    <div class="sign"><div>Захирал</div><div>Нягтлан</div></div>`);
  const slip = (r) => printHTML(`${r.w.name} цалингийн хуудас`, `<h1>Цалингийн хуудас — ${ymLabel(ym)}</h1>
    <div class="muted">${esc(r.w.name)} · ${esc(r.w.role || "")} · ${PAY_TYPES[r.w.payType].label} ${fmt(r.w.rate)} ${esc(unitOf(r.w))}</div>
    <table style="max-width:460px">
    <tr><td>Ажилласан өдөр / цаг</td><td class="n">${fmt(r.days, 1)} өдөр / ${fmt(r.hours, 1)} цаг (норм ${r.norm})</td></tr>
    <tr><td>Үндсэн цалин</td><td class="n">${fmt(r.regular)}</td></tr><tr><td>Илүү цаг (${fmt(r.ot, 1)} ц)</td><td class="n">${fmt(r.otPay)}</td></tr>
    <tr><td>Гүйцэтгэл</td><td class="n">${fmt(r.piece)}</td></tr><tr><td>Урамшуулал</td><td class="n">${fmt(r.bonus)}</td></tr>
    <tr class="tot"><td>Нийт бодогдсон</td><td class="n">${fmt(r.gross)}</td></tr>
    <tr><td>НДШ (${st.ndshEmp}%)</td><td class="n">−${fmt(r.ndsh)}</td></tr><tr><td>ХХОАТ</td><td class="n">−${fmt(r.pit)}</td></tr>
    <tr><td>Урьдчилгаа</td><td class="n">−${fmt(r.advance)}</td></tr><tr><td>Суутгал</td><td class="n">−${fmt(r.deduct)}</td></tr>
    <tr class="tot"><td>Энэ сарын олгох</td><td class="n">${fmt(r.net)}</td></tr>
    <tr><td>Өмнөх үлдэгдэл</td><td class="n">${fmt(r.carry)}</td></tr><tr><td>Олгосон</td><td class="n">−${fmt(r.paid)}</td></tr>
    <tr class="tot"><td>Үлдэгдэл</td><td class="n">${fmt(r.due)}₮</td></tr></table>
    <div class="sign"><div>Нягтлан</div><div>Хүлээн авсан</div></div>`);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
        <Stat label="Нийт бодогдсон цалин" value={mnt(T.gross || 0)} sub={`${P.rows.length} ажилтан`} />
        <Stat label="Олгох үлдэгдэл" value={mnt(T.due || 0)} color={t.wheat} sub={T.carry ? `өмнөх сарын ${mnt(T.carry)} орсон` : "энэ сарын"} />
        <Stat label="Олгосон" value={mnt(T.paid || 0)} color={t.green} />
        <Stat label="НДШ + ХХОАТ (төсөвт)" value={mnt(P.taxDue)} sub={`төлсөн ${mnt(P.taxPaid)}`} color={P.taxDue > P.taxPaid ? t.clay : t.ink} />
        <Stat label="Ажил олгогчийн зардал" value={mnt(T.cost || 0)} sub={`ажил олгогчийн НДШ ${mnt(T.erNdsh || 0)}`} />
      </div>
      <Card>
        <SecTitle right={<>
          <Btn kind="soft" onClick={() => askAI(`${ym} сарын цалингийн тооцоог шалгаж, анхаарах зүйл (их урьдчилгаа, сөрөг үлдэгдэл, илүү цаг) байвал хэл`)}><Sparkles size={13} /> AI шалгалт</Btn>
          <Btn onClick={exportCSV}><Download size={13} /> CSV</Btn>
          <Btn onClick={print}><Printer size={13} /> Цалингийн цэс</Btn>
          <Btn onClick={() => setPayFor({ tax: true })} disabled={P.taxDue - P.taxPaid <= 0}><Receipt size={13} /> НДШ/ХХОАТ төлсөн</Btn>
          <Btn kind="primary" onClick={payAll} disabled={!P.rows.some((r) => r.due > 0)}><Banknote size={13} /> Бүгдэд олгох</Btn>
        </>}>Цалингийн тооцоо · {ymLabel(ym)}</SecTitle>
        <div style={{ fontSize: 11, color: t.muted, fontFamily: mono, marginBottom: 10 }}>
          Норм {normDaysFor(ym, st)} өдөр × {st.stdHours} цаг · илүү цаг ×{st.otEnabled ? st.otMult : "тооцохгүй"} · НДШ {st.ndshEmp}% · ХХОАТ {st.pit}%{st.pitCredit ? " (хөнгөлөлттэй)" : ""} — Тохиргоонд өөрчилнө
        </div>
        {!P.rows.length ? <Empty>Энэ сард тооцох цаг, гүйцэтгэл алга.</Empty> : (
          <Table minWidth={1250}>
            <thead><tr>
              <Th>Ажилтан</Th><Th n>Өдөр / цаг</Th><Th n>Үндсэн</Th><Th n>Илүү цаг</Th><Th n>Гүйцэтгэл</Th><Th n>Урамшуулал</Th>
              <Th n>Нийт цалин</Th><Th n>НДШ+ХХОАТ</Th><Th n>Урьдчилгаа</Th><Th n>Суутгал</Th><Th n>Энэ сарын</Th><Th n>Өмнөх</Th><Th n>Олгосон</Th><Th n>Үлдэгдэл</Th><Th></Th>
            </tr></thead>
            <tbody>
              {P.rows.map((r) => (
                <tr key={r.w.id} className="sf-row">
                  <Td><button onClick={() => openStatement(r.w.id)} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: sans, fontSize: 12.5, fontWeight: 600, color: t.ink, textAlign: "left" }}>{r.w.name}</button>
                    <div style={{ fontSize: 10.5, color: t.muted }}>{PAY_TYPES[r.w.payType].label}</div></Td>
                  <Td n>{num(r.days, r.days % 1 ? 1 : 0)} / {num(r.hours, r.hours % 1 ? 1 : 0)}</Td>
                  <Td n>{num(r.regular)}</Td><Td n style={{ color: r.otPay ? t.ink : t.muted }}>{num(r.otPay)}</Td>
                  <Td n style={{ color: r.piece ? t.ink : t.muted }}>{num(r.piece)}</Td><Td n style={{ color: r.bonus ? t.green : t.muted }}>{num(r.bonus)}</Td>
                  <Td n style={{ fontWeight: 600 }}>{num(r.gross)}</Td><Td n style={{ color: t.sub }}>{num(r.ndsh + r.pit)}</Td>
                  <Td n style={{ color: r.advance ? t.clay : t.muted }}>{num(r.advance)}</Td><Td n style={{ color: r.deduct ? t.clay : t.muted }}>{num(r.deduct)}</Td>
                  <Td n>{num(r.net)}</Td><Td n style={{ color: r.carry ? t.ink : t.muted }}>{num(r.carry)}</Td><Td n style={{ color: t.green }}>{num(r.paid)}</Td>
                  <Td n style={{ fontWeight: 700, color: r.due > 0 ? t.wheat : r.due < 0 ? t.clay : t.muted }}>{num(r.due)}</Td>
                  <Td style={{ whiteSpace: "nowrap", textAlign: "right" }}>
                    <IconBtn icon={Printer} title="Цалингийн хуудас" onClick={() => slip(r)} />
                    {r.due > 0 && <Btn onClick={() => setPayFor({ r })} style={{ padding: "4px 9px", display: "inline-flex" }}>Олгох</Btn>}
                  </Td>
                </tr>
              ))}
              <tr style={{ background: t.panel2 }}>
                <Td style={{ fontWeight: 700 }}>НИЙТ</Td><Td n>{num(T.days, 1)} / {num(T.hours, 1)}</Td><Td n>{num(T.regular)}</Td><Td n>{num(T.otPay)}</Td><Td n>{num(T.piece)}</Td><Td n>{num(T.bonus)}</Td>
                <Td n style={{ fontWeight: 700 }}>{num(T.gross)}</Td><Td n>{num((T.ndsh || 0) + (T.pit || 0))}</Td><Td n>{num(T.advance)}</Td><Td n>{num(T.deduct)}</Td>
                <Td n>{num(T.net)}</Td><Td n>{num(T.carry)}</Td><Td n>{num(T.paid)}</Td><Td n style={{ fontWeight: 700 }}>{num(T.due)}</Td><Td />
              </tr>
            </tbody>
          </Table>
        )}
        <div style={{ fontSize: 11, color: t.muted, marginTop: 10, lineHeight: 1.6 }}>
          <Info size={11} style={{ verticalAlign: -1 }} /> «Үлдэгдэл» = өмнөх саруудын үлдэгдэл + энэ сарын олгох − олгосон. Сөрөг бол ажилтан урьдчилгаагаа цалингаасаа их авсан (дараагийн сард суутгагдана).
          Олголт, урьдчилгаа, НДШ-ийн төлөлт «Орлого · Зарлага»-д автоматаар зардлаар орно.
        </div>
      </Card>

      {payments.length > 0 && (
        <Card>
          <SecTitle>Олголтын бүртгэл · {ymLabel(ym)}</SecTitle>
          <Table><thead><tr><Th>Огноо</Th><Th>Хэнд</Th><Th n>Дүн</Th><Th></Th></tr></thead>
            <tbody>{payments.map((x) => (
              <tr key={x.id} className="sf-row"><Td style={{ fontFamily: mono, fontSize: 11.5 }}>{x.date}</Td>
                <Td>{x.tax ? "НДШ, ХХОАТ (төсөвт)" : S.workers.find((w) => w.id === x.wid)?.name || x.wid}</Td><Td n>{mnt(x.amount)}</Td>
                <Td style={{ textAlign: "right" }}><IconBtn icon={Trash2} color={t.clay} title="Устгах" onClick={() => delPay(x)} /></Td></tr>
            ))}</tbody></Table>
        </Card>
      )}

      {payFor && <PayModal
        title={payFor.tax ? `НДШ, ХХОАТ төлсөн — ${ym}` : `Цалин олгох — ${payFor.r.w.name}`}
        max={payFor.tax ? P.taxDue - P.taxPaid : payFor.r.due}
        onClose={() => setPayFor(null)}
        onSave={(amount, date) => { payFor.tax ? recordTax(amount, date) : record(payFor.r.w.id, amount, date); setPayFor(null); }} />}
    </div>
  );
}

function PayModal({ title, max, onClose, onSave }) {
  const [a, setA] = useState(String(Math.max(0, Math.round(max))));
  const [d, setD] = useState(ymd());
  const ok = Number(a) > 0 && d;
  return (
    <Modal title={title} onClose={onClose} width={420}>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <Lbl label={`Дүн ₮ (үлдэгдэл ${mnt(max)})`}><input className="sf-inp" style={inp} type="number" min="0" value={a} onChange={(e) => setA(e.target.value)} autoFocus /></Lbl>
        <Lbl label="Огноо"><input className="sf-inp" style={inp} type="date" value={d} onChange={(e) => setD(e.target.value)} /></Lbl>
        <div className="flex" style={{ gap: 8 }}>
          <Btn kind="primary" disabled={!ok} onClick={() => onSave(Number(a), d)}><Check size={14} /> Бүртгэх</Btn>
          <Btn onClick={onClose}>Болих</Btn>
        </div>
        <div style={{ fontSize: 11, color: t.muted }}>Энэ нь зөвхөн бүртгэл — бодит шилжүүлгийг банкаар өөрөө хийнэ.</div>
      </div>
    </Modal>
  );
}

/* ═══════════════  ОРЛОГО · ЗАРЛАГА  ═══════════════ */
function Finance({ S, upd, ym, D }) {
  const [f, setF] = useState({ type: "out", date: defDate(ym), cat: CATS.out[0], amount: "", note: "", field: "" });
  const [flt, setFlt] = useState({ all: false, type: "", cat: "" });
  useEffect(() => setF((x) => ({ ...x, date: defDate(ym) })), [ym]);
  const ok = Number(f.amount) > 0 && f.date && f.cat;
  const add = () => {
    if (!ok) return;
    upd((s) => s.txns.push({ id: newId("t"), date: f.date, type: f.type, cat: f.cat, amount: Math.round(Number(f.amount)), note: f.note, field: f.field }));
    setF({ ...f, amount: "", note: "" });
  };
  const L = useMemo(() => ledger(S), [S]);
  const rows = L.filter((x) => (flt.all || x.date.startsWith(ym)) && (!flt.type || x.type === flt.type) && (!flt.cat || x.cat === flt.cat));
  const inc = rows.filter((x) => x.type === "in").reduce((a, x) => a + x.amount, 0);
  const exp = rows.filter((x) => x.type === "out").reduce((a, x) => a + x.amount, 0);
  const allCats = [...new Set([...CATS.in, ...CATS.out, ...Object.values(AUTO_CATS)])];
  const exportCSV = () => downloadFile(`orlogo-zarlaga-${flt.all ? "buh" : ym}.csv`, toCSV([["Огноо", "Төрөл", "Ангилал", "Дүн", "Тайлбар", "Талбай", "Эх сурвалж"],
    ...rows.map((x) => [x.date, x.type === "in" ? "Орлого" : "Зардал", x.cat, x.amount, x.note, x.field || "", x.auto ? "автомат" : "гараар"])]));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Card>
        <SecTitle>Гүйлгээ бүртгэх</SecTitle>
        <div className="flex" style={{ gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
          <div className="flex" style={{ border: `1px solid ${t.line}`, borderRadius: 8, overflow: "hidden" }}>
            {[["in", "Орлого", "var(--inc)"], ["out", "Зардал", "var(--exp)"]].map(([k, l, c]) => (
              <button key={k} onClick={() => setF({ ...f, type: k, cat: CATS[k][0] })} style={{ padding: "8px 14px", border: "none", cursor: "pointer",
                fontFamily: sans, fontSize: 12.5, fontWeight: 600, background: f.type === k ? c : t.panel, color: f.type === k ? "#fff" : t.sub }}>{l}</button>
            ))}
          </div>
          <Lbl label="Огноо"><input className="sf-inp" style={inp} type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Lbl>
          <Lbl label="Ангилал">
            <select className="sf-inp" style={inp} value={f.cat} onChange={(e) => setF({ ...f, cat: e.target.value })}>
              {CATS[f.type].map((c) => <option key={c}>{c}</option>)}
            </select>
          </Lbl>
          <Lbl label="Дүн ₮"><input className="sf-inp" style={{ ...inp, width: 140 }} type="number" min="0" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} onKeyDown={(e) => e.key === "Enter" && add()} /></Lbl>
          <Lbl label="Тайлбар" style={{ flex: 1, minWidth: 160 }}><input className="sf-inp" style={inp} value={f.note} placeholder="ж: Дизель 3 тн, ХХК-иас" onChange={(e) => setF({ ...f, note: e.target.value })} onKeyDown={(e) => e.key === "Enter" && add()} /></Lbl>
          <Lbl label="Талбай">
            <select className="sf-inp" style={inp} value={f.field} onChange={(e) => setF({ ...f, field: e.target.value })}>
              <option value="">—</option>{D.map((x) => <option key={x.id}>{x.id}</option>)}
            </select>
          </Lbl>
          <Btn kind="primary" onClick={add} disabled={!ok}><Plus size={14} /> Бүртгэх</Btn>
        </div>
      </Card>

      <Card>
        <SecTitle right={<>
          <label className="flex items-center" style={{ gap: 5, fontSize: 12, color: t.sub }}><input type="checkbox" checked={flt.all} onChange={(e) => setFlt({ ...flt, all: e.target.checked })} /> Бүх хугацаа</label>
          <select className="sf-inp" style={{ ...inp, padding: "6px 8px" }} value={flt.type} onChange={(e) => setFlt({ ...flt, type: e.target.value })}>
            <option value="">Бүх төрөл</option><option value="in">Орлого</option><option value="out">Зардал</option>
          </select>
          <select className="sf-inp" style={{ ...inp, padding: "6px 8px" }} value={flt.cat} onChange={(e) => setFlt({ ...flt, cat: e.target.value })}>
            <option value="">Бүх ангилал</option>{allCats.map((c) => <option key={c}>{c}</option>)}
          </select>
          <Btn onClick={exportCSV}><Download size={13} /> CSV</Btn>
        </>}>Гүйлгээ · {flt.all ? "бүх хугацаа" : ymLabel(ym)}</SecTitle>
        <div className="flex" style={{ gap: 18, fontSize: 12.5, marginBottom: 10, flexWrap: "wrap" }}>
          <span>Орлого: <b style={{ fontFamily: mono, color: "var(--inc)" }}>{mnt(inc)}</b></span>
          <span>Зардал: <b style={{ fontFamily: mono, color: "var(--exp)" }}>{mnt(exp)}</b></span>
          <span>Зөрүү: <b style={{ fontFamily: mono, color: inc - exp < 0 ? t.clay : t.green }}>{mnt(inc - exp)}</b></span>
        </div>
        {!rows.length ? <Empty>Гүйлгээ алга.</Empty> : (
          <Table minWidth={720}>
            <thead><tr><Th>Огноо</Th><Th>Ангилал</Th><Th>Тайлбар</Th><Th>Талбай</Th><Th n>Орлого</Th><Th n>Зардал</Th><Th></Th></tr></thead>
            <tbody>{rows.slice(0, 400).map((x) => (
              <tr key={x.id + x.auto} className="sf-row">
                <Td style={{ fontFamily: mono, fontSize: 11.5 }}>{x.date}</Td>
                <Td><span className="flex items-center" style={{ gap: 6 }}><span style={{ width: 7, height: 7, borderRadius: 2, flexShrink: 0, background: x.type === "in" ? "var(--inc)" : "var(--exp)" }} />{x.cat}
                  {x.auto && <Badge>автомат</Badge>}</span></Td>
                <Td style={{ color: t.sub }}>{x.note}</Td><Td style={{ fontFamily: mono, fontSize: 11.5 }}>{x.field || ""}</Td>
                <Td n>{x.type === "in" ? num(x.amount) : ""}</Td><Td n>{x.type === "out" ? num(x.amount) : ""}</Td>
                <Td style={{ textAlign: "right" }}>{!x.auto && <IconBtn icon={Trash2} color={t.clay} title="Устгах"
                  onClick={() => window.confirm("Энэ гүйлгээг устгах уу?") && upd((s) => { s.txns = s.txns.filter((y) => y.id !== x.id); })} />}</Td>
              </tr>
            ))}</tbody>
          </Table>
        )}
        {rows.length > 400 && <div style={{ fontSize: 11, color: t.muted, marginTop: 6 }}>Эхний 400 мөрийг харуулав — CSV-д бүгд орно.</div>}
      </Card>
    </div>
  );
}

/* ═══════════════  САНХҮҮГИЙН ТАЙЛАН  ═══════════════ */
function periodOf(k, S) {
  const today = ymd(), ym = today.slice(0, 7), y = today.slice(0, 4);
  if (k === "month") return [`${ym}-01`, lastDay(ym)];
  if (k === "prev") { const p = shiftYm(ym, -1); return [`${p}-01`, lastDay(p)]; }
  if (k === "quarter") { const m = Number(ym.slice(5)); const q0 = `${y}-${String(m - ((m - 1) % 3)).padStart(2, "0")}`; return [`${q0}-01`, lastDay(shiftYm(q0, 2))]; }
  if (k === "year") return [`${y}-01-01`, `${y}-12-31`];
  const L = ledger(S); const f = firstYm(S);
  const first = [f ? `${f}-01` : today, ...L.map((x) => x.date)].sort()[0];
  return [first, today];
}

function Report({ S, totals, askAI }) {
  const [preset, setPreset] = useState("all");
  const [range, setRange] = useState(() => periodOf("all", S));
  const pick = (k) => { setPreset(k); setRange(periodOf(k, S)); };
  const [from, to] = range;
  const R = useMemo(() => financeReport(S, from, to), [S, from, to]);
  const ha = totals?.ha || 0;
  const maxOut = Math.max(1, ...R.byOut.map((x) => x.amount));
  const maxIn = Math.max(1, ...R.byIn.map((x) => x.amount));
  const chart = R.months.map((m) => ({ ...m, label: m.ym.slice(2).replace("-", "/") }));

  const exportCSV = () => downloadFile(`tailan-${from}_${to}.csv`, toCSV([
    ["Санхүүгийн тайлан", `${from} — ${to}`], [], ["Үзүүлэлт", "Дүн"], ["Орлого", R.income], ["Зарлага", R.expense], ["Цэвэр ашиг", R.net], [],
    ["Сар", "Орлого", "Зарлага", "Цэвэр"], ...R.months.map((m) => [m.ym, m.in, m.out, m.net]), [],
    ["Орлогын ангилал", "Дүн"], ...R.byIn.map((x) => [x.cat, x.amount]), [], ["Зардлын ангилал", "Дүн"], ...R.byOut.map((x) => [x.cat, x.amount]), [],
    ["Огноо", "Төрөл", "Ангилал", "Дүн", "Тайлбар"], ...R.entries.map((x) => [x.date, x.type === "in" ? "Орлого" : "Зардал", x.cat, x.amount, x.note]),
  ]));
  const print = () => printHTML(`Санхүүгийн тайлан ${from}—${to}`, `<h1>Санхүүгийн тайлан</h1><div class="muted">${from} — ${to} · мөнгөн гүйлгээний суурьтай · ${ymd()}</div>
    <h2>Гол үзүүлэлт</h2><table style="max-width:520px"><tr><td>Орлого</td><td class="n">${fmt(R.income)}₮</td></tr><tr><td>Зарлага</td><td class="n">${fmt(R.expense)}₮</td></tr>
    <tr class="tot"><td>Цэвэр ашиг</td><td class="n">${fmt(R.net)}₮</td></tr><tr><td>Ашгийн маржин</td><td class="n">${R.margin == null ? "—" : (R.margin * 100).toFixed(1) + "%"}</td></tr>
    ${ha ? `<tr><td>1 га-д ногдох зардал (${fmt(ha)} га)</td><td class="n">${fmt(R.expense / ha)}₮</td></tr>` : ""}</table>
    <h2>Сар бүрээр</h2><table><tr><th>Сар</th><th class="n">Орлого</th><th class="n">Зарлага</th><th class="n">Цэвэр</th></tr>${R.months.map((m) => `<tr><td>${m.ym}</td><td class="n">${fmt(m.in)}</td><td class="n">${fmt(m.out)}</td><td class="n">${fmt(m.net)}</td></tr>`).join("")}</table>
    <h2>Орлого ангиллаар</h2><table>${R.byIn.map((x) => `<tr><td>${esc(x.cat)}</td><td class="n">${fmt(x.amount)}</td><td class="n">${R.income ? ((x.amount / R.income) * 100).toFixed(1) : 0}%</td></tr>`).join("") || "<tr><td>—</td></tr>"}</table>
    <h2>Зардал ангиллаар</h2><table>${R.byOut.map((x) => `<tr><td>${esc(x.cat)}</td><td class="n">${fmt(x.amount)}</td><td class="n">${R.expense ? ((x.amount / R.expense) * 100).toFixed(1) : 0}%</td></tr>`).join("") || "<tr><td>—</td></tr>"}</table>
    <h2>Цалингийн хуримтлал</h2><table style="max-width:520px"><tr><td>Нийт бодогдсон цалин</td><td class="n">${fmt(R.payroll.gross)}</td></tr><tr><td>Ажилтны НДШ + ХХОАТ</td><td class="n">${fmt(R.payroll.ndsh + R.payroll.pit)}</td></tr>
    <tr><td>Ажил олгогчийн НДШ</td><td class="n">${fmt(R.payroll.erNdsh)}</td></tr><tr class="tot"><td>Ажил олгогчийн нийт цалингийн зардал</td><td class="n">${fmt(R.payroll.cost)}</td></tr></table>
    <div class="sign"><div>Захирал</div><div>Нягтлан</div></div>`);

  const presets = [["month", "Энэ сар"], ["prev", "Өмнөх сар"], ["quarter", "Энэ улирал"], ["year", "Энэ он"], ["all", "Бүх хугацаа"]];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="flex items-center" style={{ gap: 6, flexWrap: "wrap" }}>
        {presets.map(([k, l]) => (
          <button key={k} onClick={() => pick(k)} style={{ padding: "6px 11px", borderRadius: 8, border: `1px solid ${preset === k ? t.green : t.line}`,
            background: preset === k ? t.greenLt : t.panel, color: preset === k ? t.green : t.sub, fontFamily: sans, fontSize: 12, fontWeight: 600, cursor: "pointer" }}>{l}</button>
        ))}
        <input type="date" className="sf-inp" style={{ ...inp, padding: "5px 8px" }} value={from} onChange={(e) => { setPreset(""); setRange([e.target.value, to]); }} aria-label="Эхлэх огноо" />
        <span style={{ color: t.muted }}>—</span>
        <input type="date" className="sf-inp" style={{ ...inp, padding: "5px 8px" }} value={to} onChange={(e) => { setPreset(""); setRange([from, e.target.value]); }} aria-label="Дуусах огноо" />
        <div style={{ flex: 1 }} />
        <Btn kind="soft" onClick={() => askAI(`${from}-аас ${to} хүртэлх санхүүгийн тайланг гаргаж дүгнэ: орлого, зарлагын бүтэц, ашиг, хамгийн том зардлууд, цалингийн зардлын эзлэх хувь, анхаарах эрсдэл, хэмнэх боломж.`)}><Sparkles size={13} /> AI дүгнэлт</Btn>
        <Btn onClick={exportCSV}><Download size={13} /> CSV / Excel</Btn>
        <Btn onClick={print}><Printer size={13} /> Хэвлэх / PDF</Btn>
      </div>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
        <Stat icon={TrendingUp} label="Орлого" value={short(R.income)} sub={mnt(R.income)} />
        <Stat icon={TrendingDown} label="Зарлага" value={short(R.expense)} sub={mnt(R.expense)} />
        <Stat label="Цэвэр ашиг" value={short(R.net)} sub={R.margin == null ? "орлого алга" : `маржин ${(R.margin * 100).toFixed(1)}%`} color={R.net < 0 ? t.clay : t.green} />
        <Stat label="Цалингийн зардал" value={short(R.payroll.cost)} sub={R.expense ? `зарлагын ~${((R.payroll.cost / R.expense) * 100).toFixed(0)}% (хуримтлалаар)` : "ажил олгогчийн нийт"} />
        {ha > 0 && <Stat label="1 га-д ногдох зардал" value={mnt(R.expense / ha)} sub={`${fmt(ha)} га (Талбайн тохиргооноос)`} />}
      </div>

      <Card>
        <SecTitle>Сар бүрийн орлого, зарлага</SecTitle>
        <div className="flex" style={{ gap: 16, fontSize: 11.5, color: t.sub, marginBottom: 8 }}>
          {[["var(--inc)", "Орлого", 10], ["var(--exp)", "Зарлага", 10], [t.ink, "Цэвэр ашиг", 3]].map(([c, l, h]) => (
            <span key={l} className="flex items-center" style={{ gap: 6 }}><span style={{ width: 12, height: h, borderRadius: 2, background: c }} />{l}</span>
          ))}
        </div>
        {R.entries.length === 0 ? <Empty>Энэ хугацаанд гүйлгээ алга.</Empty> : (
          <div style={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2} barSize={Math.max(6, Math.min(24, Math.floor(900 / (chart.length * 3.2))))}>
                <CartesianGrid stroke={t.line} strokeDasharray="0" vertical={false} strokeOpacity={0.6} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: t.muted }} axisLine={{ stroke: t.line }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: t.muted }} axisLine={false} tickLine={false} width={56}
                  tickFormatter={(v) => (Math.abs(v) >= 1e9 ? (v / 1e9).toFixed(1) + "тэрб" : (v / 1e6).toFixed(0) + "с")} />
                <Tooltip cursor={{ fill: t.panel2 }} contentStyle={{ background: t.panel, border: `1px solid ${t.line}`, borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: t.ink, fontWeight: 600 }} itemStyle={{ color: t.ink }}
                  formatter={(v, n) => [mnt(v), { in: "Орлого", out: "Зарлага", net: "Цэвэр ашиг" }[n] || n]}
                  labelFormatter={(l, p) => (p?.[0]?.payload?.ym ? ymLabel(p[0].payload.ym) : l)} />
                <ReferenceLine y={0} stroke={t.sub} />
                <Bar dataKey="in" fill="var(--inc)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="out" fill="var(--exp)" radius={[4, 4, 0, 0]} />
                <Line dataKey="net" stroke={t.ink} strokeWidth={2} dot={{ r: 4, fill: t.ink, stroke: t.panel, strokeWidth: 2 }} activeDot={{ r: 5 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <div className="grid sf-two" style={{ gridTemplateColumns: "minmax(0,1.3fr) minmax(0,1fr)", gap: 16, alignItems: "start" }}>
        <style>{`@media (max-width: 860px){ .sf-two{ grid-template-columns: 1fr !important; } }`}</style>
        <Card>
          <SecTitle>Зардал ангиллаар</SecTitle>
          {!R.byOut.length ? <Empty>Зардал алга.</Empty> : R.byOut.map((x) => (
            <div key={x.cat} style={{ marginBottom: 8 }} title={`${x.cat}: ${mnt(x.amount)}`}>
              <div className="flex justify-between" style={{ fontSize: 12, marginBottom: 3 }}>
                <span>{x.cat}</span>
                <span style={{ fontFamily: mono, color: t.sub }}>{mnt(x.amount)} · {((x.amount / R.expense) * 100).toFixed(1)}%</span>
              </div>
              <div style={{ height: 8, background: t.panel2, borderRadius: 4 }}>
                <div style={{ width: `${(x.amount / maxOut) * 100}%`, height: "100%", background: "var(--exp)", borderRadius: 4 }} />
              </div>
            </div>
          ))}
        </Card>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Card>
            <SecTitle>Орлого ангиллаар</SecTitle>
            {!R.byIn.length ? <Empty>Орлого алга.</Empty> : R.byIn.map((x) => (
              <div key={x.cat} style={{ marginBottom: 8 }} title={`${x.cat}: ${mnt(x.amount)}`}>
                <div className="flex justify-between" style={{ fontSize: 12, marginBottom: 3 }}>
                  <span>{x.cat}</span><span style={{ fontFamily: mono, color: t.sub }}>{mnt(x.amount)}</span>
                </div>
                <div style={{ height: 8, background: t.panel2, borderRadius: 4 }}>
                  <div style={{ width: `${(x.amount / maxIn) * 100}%`, height: "100%", background: "var(--inc)", borderRadius: 4 }} />
                </div>
              </div>
            ))}
          </Card>
          <Card>
            <SecTitle>Цалингийн хуримтлал</SecTitle>
            {[["Нийт бодогдсон цалин", R.payroll.gross], ["Ажилтны НДШ + ХХОАТ", R.payroll.ndsh + R.payroll.pit],
              ["Ажил олгогчийн НДШ", R.payroll.erNdsh], ["Ажилчдад олгосон", R.payroll.paid], ["Ажил олгогчийн нийт зардал", R.payroll.cost]].map(([l, v], k) => (
              <div key={l} className="flex justify-between" style={{ fontSize: 12.5, padding: "5px 0", borderBottom: `1px dashed ${t.line}`, fontWeight: k === 4 ? 700 : 400 }}>
                <span>{l}</span><span style={{ fontFamily: mono }}>{mnt(v)}</span>
              </div>
            ))}
          </Card>
        </div>
      </div>

      <Card>
        <SecTitle>Сар бүрээр (хүснэгт)</SecTitle>
        <Table><thead><tr><Th>Сар</Th><Th n>Орлого</Th><Th n>Зарлага</Th><Th n>Цэвэр</Th></tr></thead>
          <tbody>{R.months.map((m) => (
            <tr key={m.ym} className="sf-row"><Td>{ymLabel(m.ym)}</Td><Td n>{num(m.in)}</Td><Td n>{num(m.out)}</Td>
              <Td n style={{ fontWeight: 600, color: m.net < 0 ? t.clay : t.ink }}>{mnt(m.net)}</Td></tr>
          ))}
            <tr style={{ background: t.panel2 }}><Td style={{ fontWeight: 700 }}>Нийт</Td><Td n>{num(R.income)}</Td><Td n>{num(R.expense)}</Td><Td n style={{ fontWeight: 700 }}>{mnt(R.net)}</Td></tr>
          </tbody></Table>
      </Card>
    </div>
  );
}

/* ═══════════════  ТОХИРГОО  ═══════════════ */
function SettingsPage({ S, setS, upd, loadDemo }) {
  const st = S.settings;
  const set = (k, v) => upd((s) => { s.settings[k] = v; });
  const fileRef = useRef(null);
  const numF = (k, label, step = "1", min = 0) => (
    <Lbl label={label}><input className="sf-inp" style={inp} type="number" step={step} min={min} value={st[k]}
      onChange={(e) => e.target.value !== "" && set(k, Number(e.target.value))} /></Lbl>
  );
  const backup = () => downloadFile(`agroconsole-ajilchid-sanhuu-${ymd()}.json`, JSON.stringify(S, null, 1), "application/json");
  const restore = (file) => {
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = normalize(JSON.parse(String(r.result)));
        if (!window.confirm(`Нөөцөөс сэргээх үү? (${data.workers.length} ажилтан, ${data.txns.length} гүйлгээ) Одоогийн өгөгдөл солигдоно.`)) return;
        setS(data);
      } catch (e) { alert("Файл уншигдсангүй: " + e.message); }
    };
    r.readAsText(file);
  };
  const wipe = () => {
    if (!window.confirm("БҮХ ажилтан, цаг, мөнгө, гүйлгээний бүртгэлийг устгах уу? Буцаах боломжгүй — эхлээд нөөц татахыг зөвлөе.")) return;
    setS(emptyState());
  };
  return (
    <div className="grid sf-two" style={{ gridTemplateColumns: "minmax(0,1.3fr) minmax(0,1fr)", gap: 16, alignItems: "start" }}>
      <style>{`@media (max-width: 860px){ .sf-two{ grid-template-columns: 1fr !important; } }`}</style>
      <Card>
        <SecTitle right={<Btn onClick={() => upd((s) => { s.settings = { ...DEFAULT_SETTINGS }; })}>Анхны утга</Btn>}>Цалингийн дүрэм</SecTitle>
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
          {numF("stdHours", "Өдрийн хэвийн цаг", "0.5", 1)}
          {numF("otMult", "Илүү цагийн итгэлцүүр", "0.1", 1)}
          <Lbl label="Долоо хоногийн ажлын өдөр (норм)">
            <select className="sf-inp" style={inp} value={st.weekDays} onChange={(e) => set("weekDays", Number(e.target.value))}>
              <option value={5}>5 өдөр (Да–Ба)</option><option value={6}>6 өдөр (Да–Бя)</option>
            </select>
          </Lbl>
          {numF("normDays", "Сарын норм (0 = автомат)")}
          {numF("ndshEmp", "НДШ — ажилтан %", "0.1")}
          {numF("ndshEr", "НДШ — ажил олгогч %", "0.1")}
          {numF("pit", "ХХОАТ %", "0.5")}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 12, fontSize: 12.5, color: t.sub }}>
          <label className="flex items-center" style={{ gap: 7 }}><input type="checkbox" checked={st.otEnabled} onChange={(e) => set("otEnabled", e.target.checked)} />
            Хэвийн цагаас илүү цагийг нэмэгдэлтэй тооцох</label>
          <label className="flex items-center" style={{ gap: 7 }}><input type="checkbox" checked={st.pitCredit} onChange={(e) => set("pitCredit", e.target.checked)} />
            ХХОАТ-ын сарын хөнгөлөлт (орлогын шатлалаар 20,000₮ хүртэл)</label>
        </div>
        <div style={{ fontSize: 11.5, color: t.muted, lineHeight: 1.7, marginTop: 12, background: t.panel2, borderRadius: 8, padding: 10 }}>
          <b>Тооцооны арга:</b> Сарын цалинтай — цалин × ажилласан өдөр / норм. Өдрийн хөлстэй — өдөр × хөлс (хагас өдөр = 0.5).
          Цагийн хөлстэй — цаг × хөлс. Илүү цаг — хэвийн цагаас давсан цаг × цагийн үнэлгээ × итгэлцүүр. НДШ, ХХОАТ зөвхөн
          «НДШ суутгах» гэж тэмдэглэсэн ажилтанд. Хувь хэмжээ хуулиар өөрчлөгдвөл энд засна — дүнг нягтлан бодогчоороо баталгаажуулаарай.
        </div>
      </Card>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <Card>
          <SecTitle>Өгөгдөл</SecTitle>
          <div style={{ fontSize: 12, color: t.sub, marginBottom: 10, lineHeight: 1.6 }}>
            Бүртгэл энэ хөтөч дээр хадгалагдана ({S.workers.length} ажилтан, {Object.keys(S.att).length} өдрийн табель, {S.money.length} мөнгөний,
            {" "}{S.txns.length} гүйлгээний бичлэг). Хөтчийн түүх цэвэрлэхэд устах эрсдэлтэй тул долоо хоног бүр нөөц татаж хадгалаарай.
          </div>
          <div className="flex" style={{ gap: 8, flexWrap: "wrap" }}>
            <Btn kind="primary" onClick={backup}><Download size={13} /> Нөөц татах (JSON)</Btn>
            <Btn onClick={() => fileRef.current?.click()}><Upload size={13} /> Нөөцөөс сэргээх</Btn>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { e.target.files[0] && restore(e.target.files[0]); e.target.value = ""; }} />
          </div>
        </Card>
        <Card>
          <SecTitle>Турших / цэвэрлэх</SecTitle>
          <div className="flex" style={{ gap: 8, flexWrap: "wrap" }}>
            <Btn onClick={loadDemo}><Database size={13} /> Жишээ өгөгдөл ачаалах</Btn>
            <Btn kind="danger" onClick={wipe}><Trash2 size={13} /> Бүгдийг устгах</Btn>
          </div>
        </Card>
      </div>
    </div>
  );
}
