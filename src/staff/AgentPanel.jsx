/* AI нягтлан — чат. Хэрэглэгч энгийн монгол хэлээр бичих эсвэл табель/баримтын зураг
   хавсаргахад агент (agent.js) хэрэгслээр бүртгэж, тайлан гаргана. */
import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  Sparkles, Send, Paperclip, Undo2, Loader2, CheckCircle2, AlertTriangle, MessageSquarePlus, X, FileText,
  Square, Users, Banknote, Wallet, TrendingUp,
} from "lucide-react";
import { t, mono, sans, Card } from "../ui.jsx";
import { Md, Btn, mnt, short, Stat } from "./kit.jsx";
import { runAgent, contextBlock } from "./agent.js";
import { ymd, curYm, lastDay, WD_FULL, parseYmd } from "./store.js";
import { payroll, financeReport } from "./calc.js";

const CHAT_KEY = "agroconsole.staffchat.v1";
// Модулийн түвшний санах ой — АгроКонсолын цэс сэлгэхэд ярианы контекст алдагдахгүй
const MEM = { api: [], view: null, note: "" };
function loadView() {
  try {
    const v = JSON.parse(localStorage.getItem(CHAT_KEY) || "[]");
    return Array.isArray(v) ? v.map((x) => ({ ...x, old: true })) : [];
  } catch (e) { return []; }
}
function saveView(view) {
  try {
    const slim = view.slice(-60).map(({ undo, files, ...x }) => ({ ...x, files: (files || []).map((f) => ({ name: f.name, kind: f.kind })) }));
    localStorage.setItem(CHAT_KEY, JSON.stringify(slim));
  } catch (e) { /* багтаамж */ }
}

/* Зургийг 1600px хүртэл багасгаж JPEG болгоно (сервер рүү илгээх хэмжээг багасгана) */
function shrinkImage(file, max = 1600) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const dataUrl = c.toDataURL("image/jpeg", 0.85);
      resolve({ data: dataUrl.split(",")[1], preview: dataUrl });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Зураг уншигдсангүй")); };
    img.src = url;
  });
}
const fileB64 = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(",")[1]);
  r.onerror = () => reject(new Error("Файл уншигдсангүй"));
  r.readAsDataURL(file);
});

function errText(e) {
  const m = String(e?.message || e);
  if (e?.name === "AbortError") return "Зогсоосон.";
  if (/ANTHROPIC_API_KEY/.test(m)) return "AI түлхүүр тохируулаагүй байна. Локалд `.env.local` файлд `ANTHROPIC_API_KEY=...` гэж нэмээд dev серверээ дахин асаана уу; Vercel дээр Settings → Environment Variables-д нэмнэ.";
  if (/Failed to fetch|NetworkError/i.test(m)) return "Сүлжээний алдаа — интернэт холболтоо шалгаад дахин оролдоно уу.";
  if (/401|нэвтр/i.test(m)) return "Нэвтрэх хугацаа дууссан байж магадгүй — хуудсаа дахин ачаална уу.";
  return "Алдаа гарлаа: " + m;
}

export default function AgentPanel({ S, setS, SRef, autoPrompt, onAutoDone, goTab }) {
  if (MEM.view === null) MEM.view = loadView();
  const [view, setView] = useState(MEM.view);
  const [draft, setDraft] = useState("");
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState([]);
  const ctrl = useRef(null);
  const scroller = useRef(null);
  const fileInp = useRef(null);

  const pushView = (item) => setView((v) => { const nv = [...v, { id: Math.random().toString(36).slice(2), ...item }]; MEM.view = nv; saveView(nv); return nv; });
  const patchView = (id, patch) => setView((v) => { const nv = v.map((x) => (x.id === id ? { ...x, ...patch } : x)); MEM.view = nv; saveView(nv); return nv; });

  useEffect(() => { const el = scroller.current; if (el) el.scrollTop = el.scrollHeight; }, [view, live, busy]);

  async function send(textArg) {
    const text = (textArg ?? draft).trim();
    if ((!text && !files.length) || busy) return;
    const content = [];
    for (const f of files) {
      content.push(f.kind === "image"
        ? { type: "image", source: { type: "base64", media_type: "image/jpeg", data: f.data } }
        : { type: "document", source: { type: "base64", media_type: "application/pdf", data: f.data } });
    }
    let ctx = contextBlock(SRef.current);
    const note = MEM.note;
    if (note) { ctx += "\n" + note; MEM.note = ""; }
    content.push({ type: "text", text: ctx });
    content.push({ type: "text", text: text || "Хавсаргасан файлыг уншиж, холбогдох бүртгэлийг хий." });

    const before = SRef.current;
    const history = MEM.api;
    pushView({ role: "user", text: text || "(файл хавсаргасан)", files: files.map((f) => ({ name: f.name, kind: f.kind, preview: f.preview })) });
    setDraft(""); setFiles([]); setBusy(true); setLive([]);
    ctrl.current = new AbortController();
    try {
      const r = await runAgent({
        messages: [...history, { role: "user", content }],
        getState: () => SRef.current,
        commit: (st) => { SRef.current = st; setS(st); },
        onStep: (acts) => setLive(acts),
        signal: ctrl.current.signal,
      });
      MEM.api = r.messages;
      pushView({ role: "assistant", text: r.text, actions: r.actions, undo: r.actions.some((a) => !a.error) ? before : null });
    } catch (e) {
      const p = e.partial;
      // Гүйцэтгэгдсэн хэрэгслийн алхмуудыг түүхэнд үлдээнэ (дахин бүртгэхээс сэргийлнэ)
      if (p && p.messages.length > history.length + 1) MEM.api = p.messages;
      else if (note) MEM.note = note;          // мессеж түүхэнд ороогүй тул тэмдэглэлийг дараагийнхад үлдээнэ
      const acts = p?.actions || [];
      pushView({ role: "error", text: errText(e), actions: acts, undo: acts.some((a) => !a.error) ? before : null });
    } finally {
      setBusy(false); setLive([]); ctrl.current = null;
    }
  }

  // Бусад табаас (жишээ нь Тайлан → «AI дүгнэлт») ирсэн хүсэлт
  useEffect(() => {
    if (autoPrompt && !busy) { send(autoPrompt); onAutoDone?.(); }
  }, [autoPrompt]); // eslint-disable-line react-hooks/exhaustive-deps

  function undo(item) {
    if (!window.confirm("Энэ хариултаар хийсэн бүх бүртгэлийг буцаах уу?\n(Үүнээс хойш гараар оруулсан өөрчлөлт байвал тэр нь бас буцна.)")) return;
    SRef.current = item.undo; setS(item.undo);
    patchView(item.id, { undone: true, undo: null });
    MEM.note = "[Тэмдэглэл: хэрэглэгч өмнөх хариултаар хийсэн бүртгэлүүдийг буцааж устгасан — тэдгээр одоо байхгүй.]";
  }

  function newChat() {
    if (busy) return;
    MEM.api = []; MEM.note = ""; MEM.view = [];
    setView([]); saveView([]);
  }

  async function addFiles(list) {
    const next = [...files];
    for (const f of Array.from(list || [])) {
      if (next.length >= 4) { alert("Нэг удаад 4 хүртэл файл хавсаргана."); break; }
      try {
        if (f.type.startsWith("image/")) { const { data, preview } = await shrinkImage(f); next.push({ kind: "image", data, preview, name: f.name || "зураг" }); }
        else if (f.type === "application/pdf") {
          if (f.size > 3e6) { alert(`${f.name}: PDF 3MB-аас бага байх ёстой.`); continue; }
          next.push({ kind: "pdf", data: await fileB64(f), name: f.name });
        } else alert(`${f.name}: зөвхөн зураг эсвэл PDF хавсаргана.`);
      } catch (e) { alert(e.message); }
    }
    setFiles(next);
  }

  const lastUndoId = [...view].reverse().find((x) => x.undo && !x.undone)?.id;
  const hasWorkers = S.workers.some((w) => w.active);
  const firstName = S.workers.find((w) => w.active)?.name;
  const quicks = hasWorkers ? [
    `Өнөөдөр бүх идэвхтэй ажилчид ${S.settings.stdHours} цаг ажилласан гэж бүртгэ`,
    `${firstName} өнөөдөр 150 мянган төгрөгийн урьдчилгаа авсан`,
    "Өчигдөр 2.4 сая төгрөгийн дизель түлш авсан",
    "Энэ сарын цалингийн тооцоог гаргаж, хэнд хэдийг олгохыг харуул",
    "Энэ сарын орлого, зарлага, ашгийн тайлан гаргаж дүгнэ",
    "Хэн хамгийн их урьдчилгаа авсан, хүн бүрийн үлдэгдэл хэд вэ?",
  ] : [
    "Бат гэдэг тракторчин нэм, өдрийн хөлс 90 мянга",
    "Сүхээ — тогооч, сарын цалин 1.3 сая, НДШ төлдөг",
    "Дорж харуул, цагийн 7 мянга, Гэрлээ туслах ажилчин өдрийн 60 мянга гэж бүртгэ",
  ];

  return (
    <div className="grid sf-agent" style={{ gridTemplateColumns: "minmax(0,1.7fr) minmax(260px,1fr)", gap: 16, alignItems: "start" }}>
      <style>{`@media (max-width: 860px){ .sf-agent{ grid-template-columns: 1fr !important; } }`}</style>
      <Card pad={false} style={{ display: "flex", flexDirection: "column", minHeight: 560 }}>
        <div className="flex items-center justify-between" style={{ padding: "14px 16px", borderBottom: `1px solid ${t.line}` }}>
          <div className="flex items-center" style={{ gap: 10 }}>
            <div style={{ width: 32, height: 32, borderRadius: 9, background: t.greenLt, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Sparkles size={16} color={t.green} />
            </div>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>AI нягтлан</div>
              <div style={{ fontSize: 11, color: t.muted, fontFamily: mono }}>Бичээд л бүртгүүл · табель, баримтын зураг уншина</div>
            </div>
          </div>
          <Btn onClick={newChat} disabled={busy || !view.length} title="Ярианы түүхийг цэвэрлэх (өгөгдөл хэвээр)">
            <MessageSquarePlus size={14} /> Шинэ яриа
          </Btn>
        </div>

        <div ref={scroller} style={{ flex: 1, overflowY: "auto", padding: 16, maxHeight: 560, minHeight: 360 }}>
          {!view.length && (
            <div style={{ color: t.sub, fontSize: 13, lineHeight: 1.7, padding: "6px 2px 14px" }}>
              Сайн байна уу! Би ажилчдын <b>цаг бүртгэл</b>, <b>урьдчилгаа (авсан мөнгө)</b>, <b>цалин</b>,
              фермийн <b>орлого зарлагыг</b> бүртгэж, <b>санхүүгийн тайлан</b> гаргана. Энгийнээр бичээрэй —
              жишээ нь «Ганзориг, Бат өнөөдөр 11 цаг ажилласан», «Батад 200 мянга урьдчилгаа өгсөн»,
              «Өнгөрсөн сарын ашиг хэд вэ?». Цаасан табелийн зургийг 📎-ээр хавсаргаж болно.
            </div>
          )}
          {view.map((m, idx) => {
            const prevOld = idx > 0 && view[idx - 1].old;
            return (
              <React.Fragment key={m.id}>
                {prevOld && !m.old && <div style={{ textAlign: "center", fontSize: 10.5, color: t.muted, fontFamily: mono, margin: "6px 0 12px" }}>
                  — дээрх нь өмнөх яриа (AI тэр контекстыг санахгүй, өгөгдөл хадгалагдсан) —</div>}
                <Msg m={m} canUndo={m.id === lastUndoId && !busy} onUndo={() => undo(m)} />
              </React.Fragment>
            );
          })}
          {busy && (
            <div style={{ background: t.panel2, borderRadius: 11, padding: "10px 12px", marginBottom: 10, borderLeft: `3px solid ${t.green}` }}>
              <div className="flex items-center" style={{ gap: 8, color: t.sub, fontSize: 12.5 }}>
                <Loader2 size={14} className="spin" /> {live.length ? "Бүртгэж байна…" : "Бодож байна…"}
              </div>
              <Actions actions={live} />
            </div>
          )}
        </div>

        <div style={{ borderTop: `1px solid ${t.line}`, padding: 12 }}>
          {!busy && view.filter((x) => !x.old).length === 0 && (
            <div className="flex" style={{ gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
              {quicks.map((q) => (
                <button key={q} onClick={() => send(q)} style={{ fontSize: 11.5, color: t.green, background: t.greenLt,
                  border: `1px solid ${t.line}`, borderRadius: 16, padding: "5px 11px", cursor: "pointer", fontFamily: sans, textAlign: "left" }}>{q}</button>
              ))}
            </div>
          )}
          {files.length > 0 && (
            <div className="flex" style={{ gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
              {files.map((f, k) => (
                <div key={k} style={{ position: "relative", border: `1px solid ${t.line}`, borderRadius: 8, padding: f.preview ? 0 : "6px 10px",
                  display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, background: t.panel2 }}>
                  {f.preview ? <img src={f.preview} alt={f.name} style={{ width: 56, height: 56, objectFit: "cover", borderRadius: 8 }} />
                    : <><FileText size={14} /> {f.name}</>}
                  <button onClick={() => setFiles(files.filter((_, j) => j !== k))} aria-label="Хасах"
                    style={{ position: "absolute", top: -7, right: -7, width: 18, height: 18, borderRadius: 9, border: "none",
                      background: t.clay, color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
                    <X size={11} /></button>
                </div>
              ))}
            </div>
          )}
          <div className="flex" style={{ gap: 8, alignItems: "flex-end" }}>
            <input ref={fileInp} type="file" accept="image/*,application/pdf" multiple hidden
              onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
            <Btn onClick={() => fileInp.current?.click()} disabled={busy} title="Табель, баримтын зураг эсвэл PDF хавсаргах" style={{ height: 40 }}>
              <Paperclip size={15} />
            </Btn>
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
              onPaste={(e) => { const imgs = Array.from(e.clipboardData?.files || []).filter((f) => f.type.startsWith("image/")); if (imgs.length) { e.preventDefault(); addFiles(imgs); } }}
              placeholder="Жишээ: Өнөөдөр Бат 10 цаг, Дорж 8 цаг ажилласан. Батад 100 мянга урьдчилгаа өгсөн."
              className="sf-inp"
              style={{ flex: 1, resize: "vertical", minHeight: 40, maxHeight: 160, padding: "10px 12px", borderRadius: 10,
                border: `1px solid ${t.line}`, background: t.panel2, color: t.ink, fontFamily: sans, fontSize: 13.5 }} />
            {busy
              ? <Btn onClick={() => ctrl.current?.abort()} kind="danger" style={{ height: 40 }}><Square size={13} /> Зогсоох</Btn>
              : <Btn onClick={() => send()} kind="primary" disabled={!draft.trim() && !files.length} style={{ height: 40 }}><Send size={14} /> Илгээх</Btn>}
          </div>
          <div style={{ fontSize: 10.5, color: t.muted, fontFamily: mono, marginTop: 6 }}>
            Enter — илгээх · Shift+Enter — шинэ мөр · Зураг Ctrl+V-ээр буулгаж болно · Бүртгэл бүрийг доорх «Буцаах»-аар цуцална
          </div>
        </div>
      </Card>

      <SidePanel S={S} goTab={goTab} />
    </div>
  );
}

function Actions({ actions }) {
  if (!actions?.length) return null;
  return (
    <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }}>
      {actions.map((a, k) => (
        <div key={k} className="flex items-center" style={{ gap: 6, fontSize: 11.5, fontFamily: mono, color: a.error ? t.clay : t.green }}>
          {a.error ? <AlertTriangle size={12} style={{ flexShrink: 0 }} /> : <CheckCircle2 size={12} style={{ flexShrink: 0 }} />}
          <span style={{ color: a.error ? t.clay : t.sub }}>{a.label}</span>
        </div>
      ))}
    </div>
  );
}

function Msg({ m, canUndo, onUndo }) {
  if (m.role === "user") {
    return (
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10, opacity: m.old ? 0.6 : 1 }}>
        <div style={{ maxWidth: "82%", background: t.green, color: "#fff", borderRadius: "12px 12px 3px 12px", padding: "9px 12px", fontSize: 13.5, lineHeight: 1.55, whiteSpace: "pre-wrap" }}>
          {(m.files || []).length > 0 && (
            <div className="flex" style={{ gap: 6, marginBottom: m.text ? 6 : 0, flexWrap: "wrap" }}>
              {m.files.map((f, k) => f.preview
                ? <img key={k} src={f.preview} alt={f.name} style={{ width: 90, height: 90, objectFit: "cover", borderRadius: 7 }} />
                : <span key={k} style={{ fontSize: 11.5, background: "rgba(255,255,255,.18)", borderRadius: 6, padding: "3px 7px" }}>📎 {f.name}</span>)}
            </div>
          )}
          {m.text}
        </div>
      </div>
    );
  }
  const err = m.role === "error";
  return (
    <div style={{ background: err ? t.clayLt : t.panel2, borderRadius: "12px 12px 12px 3px", padding: "10px 12px", marginBottom: 10,
      borderLeft: `3px solid ${err ? t.clay : t.green}`, opacity: m.old ? 0.6 : 1 }}>
      {m.text ? (err ? <div style={{ fontSize: 13, color: t.clay }}><Md text={m.text} /></div> : <Md text={m.text} />) : null}
      <Actions actions={m.actions} />
      {m.undone && <div style={{ fontSize: 11, color: t.muted, fontFamily: mono, marginTop: 6 }}>↩ Энэ хариултын бүртгэлийг буцаасан</div>}
      {canUndo && (
        <button onClick={onUndo} className="flex items-center" style={{ gap: 5, marginTop: 8, fontSize: 11.5, color: t.clay,
          background: "none", border: `1px solid ${t.line}`, borderRadius: 7, padding: "4px 9px", cursor: "pointer", fontFamily: sans }}>
          <Undo2 size={12} /> Буцаах
        </button>
      )}
    </div>
  );
}

function SidePanel({ S, goTab }) {
  const today = ymd(), ym = curYm();
  const data = useMemo(() => {
    const P = payroll(S, ym);
    const F = financeReport(S, `${ym}-01`, lastDay(ym));
    const att = S.att[today] || {};
    const present = S.workers.filter((w) => att[w.id]?.h > 0).map((w) => ({ w, h: att[w.id].h }));
    return { P, F, present };
  }, [S, today, ym]);
  const active = S.workers.filter((w) => w.active).length;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Stat icon={Users} label="Өнөөдөр ирсэн" value={`${data.present.length}/${active}`} sub={WD_FULL[parseYmd(today).getDay()] + " · " + today.slice(5)} />
        <Stat icon={Banknote} label="Олгох цалин" value={short(data.P.tot.due || 0)} sub="өмнөх үлдэгдэлтэй" color={t.wheat} />
        <Stat icon={Wallet} label="Энэ сарын урьдчилгаа" value={short(data.P.tot.advance || 0)} />
        <Stat icon={TrendingUp} label="Энэ сарын ашиг" value={short(data.F.net)} color={data.F.net < 0 ? t.clay : t.green} />
      </div>
      <Card>
        <div className="flex items-center justify-between" style={{ marginBottom: 8 }}>
          <div style={{ fontWeight: 600, fontSize: 13 }}>Өнөөдрийн ирц</div>
          <button onClick={() => goTab("time")} style={{ fontSize: 11.5, color: t.green, background: "none", border: "none", cursor: "pointer", fontFamily: sans }}>Табель →</button>
        </div>
        {data.present.length === 0 ? <div style={{ fontSize: 12, color: t.muted }}>Өнөөдөр цаг бүртгэгдээгүй байна.</div> : (
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            {data.present.map(({ w, h }) => (
              <div key={w.id} className="flex justify-between" style={{ fontSize: 12.5 }}>
                <span>{w.name} <span style={{ color: t.muted, fontSize: 11 }}>{w.role}</span></span>
                <span style={{ fontFamily: mono, color: h > S.settings.stdHours ? t.wheat : t.sub }}>{h} ц</span>
              </div>
            ))}
          </div>
        )}
      </Card>
      <Card>
        <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>Энэ сар · {ym}</div>
        {[["Орлого", data.F.income, "var(--inc)"], ["Зарлага", data.F.expense, "var(--exp)"],
          ["Цалингийн сан (нийт)", data.P.tot.gross || 0, t.ink], ["НДШ, ХХОАТ төлөх", data.P.taxDue - data.P.taxPaid, t.ink]].map(([l, v, c]) => (
          <div key={l} className="flex justify-between" style={{ fontSize: 12.5, padding: "4px 0", borderBottom: `1px dashed ${t.line}` }}>
            <span className="flex items-center" style={{ gap: 6 }}>
              {(l === "Орлого" || l === "Зарлага") && <span style={{ width: 8, height: 8, borderRadius: 2, background: c }} />}{l}</span>
            <span style={{ fontFamily: mono }}>{mnt(v)}</span>
          </div>
        ))}
        <div className="flex" style={{ gap: 6, marginTop: 10, flexWrap: "wrap" }}>
          <Btn kind="soft" onClick={() => goTab("payroll")}>Цалин</Btn>
          <Btn kind="soft" onClick={() => goTab("report")}>Тайлан</Btn>
        </div>
      </Card>
    </div>
  );
}
