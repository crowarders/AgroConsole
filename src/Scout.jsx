import React, { useState, useMemo } from "react";
import {
  Upload, Loader2, X, Wheat, Leaf, Sprout, Bug, Microscope, ScanSearch, Palette, Search,
  ChevronDown, ChevronRight, AlertTriangle, CheckCircle2, RotateCw, ListChecks, BookOpen, Play, Crosshair,
} from "lucide-react";
import { t, mono, sans, fmt, Card } from "./ui.jsx";
import { readExifGPS, nearestField } from "./geo.js";
import {
  KB, KB_COUNT, KIND, KINDS, SEVERITY, CROP_NAME, controlFor, weedType, WEED_TYPE_LABEL,
} from "./scoutKB.js";
import { prepareImage, analyzeImage, normalizeResult, SENSE, SENSE_KEYS } from "./scoutAI.js";
import { makeDemoScene, demoRawResult } from "./scoutDemo.js";

/* ═══════════════════════  АГРОДРОН · ТАНИХ СИСТЕМ  ═══════════════════════
   Зураг → тарьмал / хог ургамал / хортон шавж / өвчнийг өнгөөр ялгаж,
   тус бүрийн устгах, эмчлэх аргыг номын сангаас харуулна. */

const MAX_BATCH = 6;   // нэг удаад шинжлэх зураг
const MAX_SCANS = 12;  // санах ойд хадгалах үр дүн

const KIND_ICON = { crop: Sprout, weed: Leaf, pest: Bug, disease: Microscope };
const SEV_COLOR = { low: t.green, medium: t.wheat, high: t.clay, critical: t.clay };
const SCENE_LABEL = { aerial: "Дрон (дээрээс)", closeup: "Ойрын зураг", unclear: "Тодорхойгүй" };

const uid = () => Math.random().toString(36).slice(2, 10);
// Өнгөт дэвсгэр дээрх бичвэрийн өнгө (тод дэвсгэрт хар, бараанд цагаан)
const inkOn = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150 ? "#141414" : "#fff";
};

const Swatches = ({ colors, size = 10 }) => (
  <span className="flex" style={{ gap: 2 }}>
    {colors.map((c) => (
      <span key={c} style={{ width: size, height: size, borderRadius: 3, background: c,
        boxShadow: "inset 0 0 0 1px rgba(0,0,0,.25)" }} />
    ))}
  </span>
);

const Pill = ({ c, children }) => (
  <span style={{ fontSize: 10.5, fontFamily: mono, fontWeight: 600, color: c, border: `1px solid ${c}`,
    borderRadius: 20, padding: "1px 7px", whiteSpace: "nowrap" }}>{children}</span>
);

export function Scout({ fields, scans, setScans, applyWeed }) {
  const [fieldId, setFieldId] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const patch = (id, p) => setScans((prev) => prev.map((s) => (s.id === id ? { ...s, ...p } : s)));

  async function run(scan) {
    patch(scan.id, { status: "busy", error: "" });
    try {
      const field = fields.find((f) => f.id === scan.fieldId) || null;
      const result = await analyzeImage({ dataUrl: scan.img, field, date: scan.date, gps: scan.gps });
      patch(scan.id, { status: "done", result });
    } catch (e) {
      patch(scan.id, { status: "error", error: e.message || "Алдаа гарлаа." });
    }
  }

  async function onFiles(list) {
    const files = Array.from(list).filter((f) => /image\/(jpe?g|png|webp)/.test(f.type));
    if (!files.length) return;
    setNote(files.length > MAX_BATCH ? `Нэг удаад ${MAX_BATCH} хүртэл зураг шинжилнэ — эхний ${MAX_BATCH}-г авлаа.` : "");
    setBusy(true);
    const queue = [];
    for (const file of files.slice(0, MAX_BATCH)) {
      try {
        const exif = readExifGPS(await file.arrayBuffer());
        const prep = await prepareImage(file);
        const gps = exif?.lat != null ? { lat: exif.lat, lng: exif.lng } : null;
        let fid = fieldId;
        if (!fid && gps) { // талбай сонгоогүй бол GPS-ээр 5 км доторх талбайд оноох
          const nf = nearestField(gps.lat, gps.lng, fields);
          if (nf.field && nf.km < 5) fid = nf.field.id;
        }
        const scan = { id: uid(), name: file.name, img: prep.url, sense: prep.sense, fieldId: fid, gps,
          date: exif?.dateTime || "", status: "wait", error: "", result: null, demo: false };
        queue.push(scan);
        setScans((prev) => [scan, ...prev].slice(0, MAX_SCANS));
      } catch (e) {
        setNote(`"${file.name}" зургийг уншиж чадсангүй.`);
      }
    }
    setBusy(false);
    for (const scan of queue) await run(scan); // дараалан — AI-ийн хурдны хязгаарт багтаана
  }

  async function runDemo() {
    const prep = await prepareImage(makeDemoScene());
    const scan = { id: uid(), name: "Жишээ дүр зураг (зохиомол)", img: prep.url, sense: prep.sense, fieldId: "",
      gps: null, date: "", status: "done", error: "", result: normalizeResult(demoRawResult()), demo: true };
    setScans((prev) => [scan, ...prev.filter((s) => !s.demo)].slice(0, MAX_SCANS));
  }

  return (
    <div className="flex" style={{ flexDirection: "column", gap: 16 }}>
      <style>{`
        .scan-line { position: absolute; left: 0; right: 0; height: 26%; pointer-events: none;
          background: linear-gradient(to bottom, transparent, rgba(95,176,136,.45)); border-bottom: 2px solid #7CE0AE;
          animation: scanmove 1.7s linear infinite; }
        @keyframes scanmove { from { top: -26%; } to { top: 100%; } }
        @media (prefers-reduced-motion: reduce) { .scan-line { animation: none; top: 37%; } }
      `}</style>

      {/* Тайлбар + өнгөний тайлал */}
      <Card style={{ background: t.greenLt, borderColor: t.line }}>
        <div className="flex items-center" style={{ gap: 8, fontWeight: 600, fontSize: 14, marginBottom: 6 }}>
          <ScanSearch size={16} color={t.green} /> Зургаас тарьмал, хог ургамал, хортон шавж, өвчнийг таних
        </div>
        <div style={{ fontSize: 12, color: t.sub, lineHeight: 1.6, marginBottom: 12 }}>
          Дрон эсвэл утсаар авсан талбайн зургийг оруулахад AI зураг дээрх зүйл бүрийг таньж <b>өнгөт хүрээгээр</b> тэмдэглэнэ.
          Олдвор бүрийн <b>устгах, эмчлэх аргыг</b> «Таримал ургамлын өвчин, хортон шавж, тэдгээртэй тэмцэх» номын
          сангаас ({KB_COUNT.weed} хог ургамал · {KB_COUNT.pest} хортон шавж · {KB_COUNT.disease} өвчин) харуулна.
        </div>
        <div className="flex" style={{ gap: 8, flexWrap: "wrap" }}>
          {KINDS.map((k) => {
            const I = KIND_ICON[k];
            return (
              <span key={k} className="flex items-center" style={{ gap: 7, background: t.panel, border: `1px solid ${t.line}`,
                borderRadius: 9, padding: "6px 10px", fontSize: 12, fontWeight: 600 }}>
                <I size={13} color={t.sub} /> {KIND[k].label}
                <Swatches colors={KIND[k].colors.slice(0, k === "crop" ? 1 : 4)} />
              </span>
            );
          })}
        </div>
      </Card>

      {/* Зураг оруулах */}
      <Card>
        <div className="flex items-center" style={{ gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
          <label htmlFor="scout-field" style={{ fontSize: 12, color: t.sub }}>Аль талбайн зураг вэ?</label>
          <select id="scout-field" value={fieldId} onChange={(e) => setFieldId(e.target.value)}
            style={{ padding: "7px 10px", borderRadius: 8, border: `1px solid ${t.line}`, fontFamily: mono, fontSize: 12,
              color: t.ink, background: t.panel2, outline: "none" }}>
            <option value="">GPS-ээр автоматаар / сонгоогүй</option>
            {fields.map((f) => <option key={f.id} value={f.id}>{f.id} · {CROP_NAME[f.crop]}</option>)}
          </select>
          <span style={{ fontSize: 11, color: t.muted }}>Талбай мэдэгдвэл тарьмалд тохирсон бэлдмэлийг харуулна.</span>
        </div>
        <label style={{ display: "block", border: `2px dashed ${t.line}`, borderRadius: 12, padding: 26,
          textAlign: "center", cursor: "pointer", background: t.panel2 }}>
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple style={{ display: "none" }}
            onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
          <Upload size={26} color={t.green} style={{ margin: "0 auto 8px" }} />
          <div style={{ fontWeight: 600, fontSize: 13.5 }}>Шинжлэх зураг оруулах</div>
          <div style={{ fontSize: 11.5, color: t.muted, marginTop: 3 }}>
            JPG/PNG · нэг удаад {MAX_BATCH} хүртэл · ойроос авсан зураг зүйлийг илүү нарийн таньдаг
          </div>
        </label>
        <div className="flex items-center justify-between" style={{ gap: 10, flexWrap: "wrap", marginTop: 12 }}>
          <div className="flex items-center" style={{ gap: 8, fontSize: 12.5, color: t.sub, minHeight: 20 }}>
            {busy && <><Loader2 size={15} className="spin" /> Зураг бэлтгэж байна...</>}
            {!busy && note}
          </div>
          <button onClick={runDemo} className="flex items-center" style={{ gap: 6, padding: "7px 12px", borderRadius: 9,
            border: `1px solid ${t.line}`, background: t.panel, color: t.green, cursor: "pointer", fontFamily: sans,
            fontSize: 12.5, fontWeight: 600 }}>
            <Play size={13} /> Жишээ зургаар турших
          </button>
        </div>
      </Card>

      {scans.map((scan) => (
        <ScanCard key={scan.id} scan={scan} fields={fields} applyWeed={applyWeed}
          onField={(id) => patch(scan.id, { fieldId: id })}
          onRetry={() => run(scan)}
          onRemove={() => setScans((prev) => prev.filter((s) => s.id !== scan.id))} />
      ))}

      <div style={{ fontSize: 11, color: t.muted, lineHeight: 1.6 }}>
        AI таних нь зөвлөх шинжтэй бөгөөд алдах боломжтой — шүрших шийдвэр гаргахын өмнө олдворыг газар дээр нь
        баталгаажуул. Бэлдмэлийн тун, хэрэглэх хугацааг шошгын заавар болон Монгол Улсад бүртгэгдсэн бэлдмэлийн
        жагсаалтаар тулгана уу.
      </div>
    </div>
  );
}

/* ─────────────────────────  НЭГ ЗУРГИЙН ҮР ДҮН  ───────────────────────── */
function ScanCard({ scan, fields, applyWeed, onField, onRetry, onRemove }) {
  const [show, setShow] = useState({ crop: true, weed: true, pest: true, disease: true, sense: false });
  const [sel, setSel] = useState(null);
  const [applied, setApplied] = useState(null); // оноосон хувь

  const r = scan.result;
  const field = fields.find((f) => f.id === scan.fieldId) || null;
  const classes = r?.classes || [];
  // Тэмцэх арга сонгох таримал: зураг дээр танигдсан нь, үгүй бол бүртгэлийнх
  const guideCrop = r && CROP_NAME[r.crop.key] ? r.crop.key : field?.crop || null;
  const mismatch = r && field && CROP_NAME[r.crop.key] && r.crop.key !== field.crop && r.crop.confidence >= 50;
  const CropIcon = r?.crop.key === "buudai" ? Wheat : r?.crop.key === "raps" ? Leaf : Sprout;
  const toggle = (k) => setShow((s) => ({ ...s, [k]: !s[k] }));

  return (
    <Card>
      {/* Толгой */}
      <div className="flex items-center justify-between" style={{ gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
        <div className="flex items-center" style={{ gap: 8, minWidth: 0, flexWrap: "wrap" }}>
          <span style={{ fontWeight: 600, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
            maxWidth: 320 }}>{scan.name}</span>
          {scan.demo && <Pill c={t.wheat}>ЖИШЭЭ — бодит шинжилгээ биш</Pill>}
          {scan.date && <span style={{ fontSize: 11, fontFamily: mono, color: t.muted }}>{scan.date}</span>}
        </div>
        <div className="flex items-center" style={{ gap: 8 }}>
          {!scan.demo && (
            <select value={scan.fieldId || ""} onChange={(e) => { onField(e.target.value); setApplied(null); }}
              aria-label="Талбай" style={{ padding: "5px 8px", borderRadius: 8, border: `1px solid ${t.line}`,
                fontFamily: mono, fontSize: 11.5, color: t.ink, background: t.panel2, outline: "none" }}>
              <option value="">— талбай —</option>
              {fields.map((f) => <option key={f.id} value={f.id}>{f.id} · {CROP_NAME[f.crop]}</option>)}
            </select>
          )}
          {!scan.demo && (scan.status === "done" || scan.status === "error") && (
            <button onClick={onRetry} title="Дахин шинжлэх" className="flex items-center justify-center"
              style={{ width: 30, height: 30, borderRadius: 8, border: `1px solid ${t.line}`, background: t.panel,
                color: t.sub, cursor: "pointer" }}><RotateCw size={14} /></button>
          )}
          <button onClick={onRemove} title="Хасах" className="flex items-center justify-center"
            style={{ width: 30, height: 30, borderRadius: 8, border: `1px solid ${t.line}`, background: t.panel,
              color: t.sub, cursor: "pointer" }}><X size={14} /></button>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(330px, 1fr))", gap: 16, alignItems: "start" }}>
        {/* Зүүн: зураг + давхарга */}
        <div>
          <div style={{ position: "relative", borderRadius: 10, overflow: "hidden", background: "#0b0d09", lineHeight: 0 }}>
            <img src={scan.img} alt="" style={{ width: "100%", display: "block" }} />
            {show.sense && (
              <img src={scan.sense.overlay} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%",
                imageRendering: "pixelated" }} />
            )}
            {classes.filter((c) => show[c.kind]).flatMap((c) => c.boxes.map((b, i) => {
              const on = sel === c.n;
              return (
                <div key={c.n + "-" + i} onClick={() => setSel(on ? null : c.n)} title={`${c.n}. ${c.name}`}
                  style={{ position: "absolute", left: b.x1 / 10 + "%", top: b.y1 / 10 + "%",
                    width: (b.x2 - b.x1) / 10 + "%", height: (b.y2 - b.y1) / 10 + "%",
                    border: `${on ? 3 : 2}px solid ${c.color}`, borderRadius: 4, cursor: "pointer",
                    boxShadow: "0 0 0 1px rgba(0,0,0,.6), inset 0 0 0 1px rgba(0,0,0,.4)",
                    background: on ? c.color + "38" : "transparent",
                    opacity: sel == null || on ? 1 : 0.4, zIndex: on ? 2 : 1 }}>
                  <span style={{ position: "absolute", top: 0, left: 0, background: c.color, color: inkOn(c.color),
                    fontFamily: mono, fontSize: 11, fontWeight: 700, lineHeight: 1.3, padding: "0 5px",
                    borderRadius: "0 0 4px 0" }}>{c.n}</span>
                </div>
              );
            }))}
            {(scan.status === "busy" || scan.status === "wait") && (
              <div style={{ position: "absolute", inset: 0, background: "rgba(8,12,8,.35)" }}>
                {scan.status === "busy" && <div className="scan-line" />}
              </div>
            )}
          </div>

          {/* Давхарга асаах/унтраах */}
          <div className="flex" style={{ gap: 6, flexWrap: "wrap", marginTop: 10 }}>
            {KINDS.map((k) => {
              const n = classes.filter((c) => c.kind === k).length;
              return (
                <LayerChip key={k} on={show[k]} onClick={() => toggle(k)} disabled={!n}
                  swatch={KIND[k].colors[0]} label={`${KIND[k].label}${n ? " " + n : ""}`} />
              );
            })}
            <LayerChip on={show.sense} onClick={() => toggle("sense")} icon={Palette} label="Өнгөний зураглал" />
          </div>

          <SenseBar pct={scan.sense.pct} />
        </div>

        {/* Баруун: үр дүн */}
        <div style={{ minWidth: 0 }}>
          {scan.status === "wait" && (
            <div className="flex items-center" style={{ gap: 8, color: t.muted, fontSize: 13 }}>
              <Loader2 size={15} /> Дараалалд байна...
            </div>
          )}
          {scan.status === "busy" && (
            <div className="flex items-center" style={{ gap: 8, color: t.sub, fontSize: 13 }}>
              <Loader2 size={15} className="spin" /> AI зургийг шинжилж байна (20–40 секунд)...
            </div>
          )}
          {scan.status === "error" && (
            <div style={{ background: t.clayLt, borderRadius: 10, padding: 14 }}>
              <div className="flex items-center" style={{ gap: 7, color: t.clay, fontWeight: 600, fontSize: 13, marginBottom: 4 }}>
                <AlertTriangle size={15} /> Шинжилж чадсангүй
              </div>
              <div style={{ fontSize: 12.5, color: t.ink, lineHeight: 1.5 }}>{scan.error}</div>
              <div style={{ fontSize: 11.5, color: t.sub, marginTop: 6 }}>
                Өнгөний зураглал AI-гүй ажилладаг — зүүн талын «Өнгөний зураглал» товчоор үзнэ үү.
              </div>
            </div>
          )}

          {r && scan.status !== "busy" && (
            <>
              {/* Тарьмал */}
              <div className="flex items-center" style={{ gap: 10, background: t.panel2, borderRadius: 10, padding: "10px 12px" }}>
                <CropIcon size={20} color={t.green} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 11, color: t.muted }}>Тарьсан таримал</div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>
                    {r.crop.key === "none" ? "Таримал харагдахгүй байна" : r.crop.name || "Тодорхойгүй"}
                    {r.crop.stage && <span style={{ fontWeight: 400, color: t.sub }}> · {r.crop.stage}</span>}
                  </div>
                </div>
                {r.crop.key !== "none" && <Pill c={t.green}>{r.crop.confidence}%</Pill>}
              </div>
              {mismatch && (
                <div className="flex items-center" style={{ gap: 6, fontSize: 11.5, color: t.wheat, marginTop: 6 }}>
                  <AlertTriangle size={13} /> Бүртгэлд {field.id} талбай «{CROP_NAME[field.crop]}» боловч зураг дээр «{r.crop.name}» харагдаж байна.
                </div>
              )}

              <div className="grid" style={{ gridTemplateColumns: "repeat(3, 1fr)", gap: 8, margin: "10px 0" }}>
                <Stat label="Хог ургамлын бүрхэц" v={r.weedCover < 0 ? "—" : r.weedCover + "%"}
                  c={r.weedCover >= 45 ? t.clay : r.weedCover >= 22 ? t.wheat : t.green} />
                <Stat label="Тарьмлын эрүүл байдал" v={r.health < 0 ? "—" : r.health + "%"}
                  c={r.health < 0 ? t.sub : r.health < 50 ? t.clay : r.health < 70 ? t.wheat : t.green} />
                <Stat label="Зургийн төрөл" v={SCENE_LABEL[r.scene]} c={t.sub} small />
              </div>

              {r.summary && <div style={{ fontSize: 12.5, color: t.sub, lineHeight: 1.6, marginBottom: 12 }}>{r.summary}</div>}

              {/* Олдворууд ангиллаар */}
              {KINDS.map((k) => {
                const list = classes.filter((c) => c.kind === k);
                const I = KIND_ICON[k];
                if (k === "crop" && !list.length) return null;
                return (
                  <div key={k} style={{ marginBottom: 10 }}>
                    <div className="flex items-center" style={{ gap: 6, fontSize: 11, fontFamily: mono, color: t.muted,
                      textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 5 }}>
                      <I size={12} /> {KIND[k].label}{list.length ? ` · ${list.length}` : ""}
                    </div>
                    {!list.length && <div style={{ fontSize: 12, color: t.muted, paddingLeft: 2 }}>Илрээгүй</div>}
                    <div className="flex" style={{ flexDirection: "column", gap: 5 }}>
                      {list.map((c) => (
                        <FindingRow key={c.n} c={c} open={sel === c.n} guideCrop={guideCrop}
                          onClick={() => setSel(sel === c.n ? null : c.n)} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>

      {/* Ажлын төлөвлөгөө + талбайд оноох */}
      {r && scan.status !== "busy" && (r.plan.length > 0 || (field && r.weedCover >= 0)) && (
        <div style={{ borderTop: `1px solid ${t.line}`, marginTop: 14, paddingTop: 14 }}>
          {r.plan.length > 0 && (
            <>
              <div className="flex items-center" style={{ gap: 7, fontWeight: 600, fontSize: 13.5, marginBottom: 8 }}>
                <ListChecks size={15} color={t.green} /> Ажлын төлөвлөгөө
              </div>
              <ol style={{ margin: 0, paddingLeft: 20, fontSize: 12.5, color: t.ink, lineHeight: 1.65 }}>
                {r.plan.map((p, i) => <li key={i}>{p}</li>)}
              </ol>
            </>
          )}
          {field && r.weedCover >= 0 && !scan.demo && (
            <div className="flex items-center" style={{ gap: 10, flexWrap: "wrap", marginTop: r.plan.length ? 12 : 0 }}>
              <button onClick={() => { applyWeed(field.id, r.weedCover); setApplied(r.weedCover); }}
                className="flex items-center" style={{ gap: 7, padding: "9px 14px", borderRadius: 10, border: "none",
                  background: t.green, color: "#fff", cursor: "pointer", fontFamily: sans, fontWeight: 600, fontSize: 12.5 }}>
                <Crosshair size={14} /> Хог ургамлын түвшинг {field.id}-д оноох ({fmt(field.weed)}% → {r.weedCover}%)
              </button>
              {applied != null && (
                <span className="flex items-center" style={{ gap: 6, color: t.green, fontSize: 12 }}>
                  <CheckCircle2 size={14} /> Оноолоо. «Хог ургамал», «Ургацын таамаглал» цэс дахин тооцоологдсон.
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

const LayerChip = ({ on, onClick, disabled, swatch, icon: I, label }) => (
  <button onClick={onClick} disabled={disabled} aria-pressed={on}
    className="flex items-center" style={{ gap: 6, padding: "5px 10px", borderRadius: 20, fontFamily: sans, fontSize: 11.5,
      fontWeight: 600, cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.45 : 1,
      border: `1px solid ${on && !disabled ? t.green : t.line}`, background: on && !disabled ? t.greenLt : t.panel,
      color: on && !disabled ? t.ink : t.muted }}>
    {swatch && <span style={{ width: 10, height: 10, borderRadius: 3, background: swatch, boxShadow: "inset 0 0 0 1px rgba(0,0,0,.25)" }} />}
    {I && <I size={12} />}
    {label}
  </button>
);

const Stat = ({ label, v, c, small }) => (
  <div style={{ background: t.panel2, borderRadius: 9, padding: "8px 10px", minWidth: 0 }}>
    <div style={{ fontSize: 10.5, color: t.muted, marginBottom: 2 }}>{label}</div>
    <div style={{ fontFamily: small ? sans : mono, fontWeight: 600, fontSize: small ? 12.5 : 17, color: c }}>{v}</div>
  </div>
);

/* Өнгөний мэдрэгчийн үр дүн — давхарласан зурвас */
function SenseBar({ pct }) {
  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ fontSize: 11, color: t.muted, marginBottom: 5 }}>Өнгөний мэдрэгч (AI-гүй, ойролцоо)</div>
      <div className="flex" style={{ height: 10, borderRadius: 5, overflow: "hidden", background: t.panel2 }}>
        {SENSE_KEYS.map((k) => pct[k] > 0.4 && (
          <div key={k} title={`${SENSE[k].label}: ${fmt(pct[k])}%`} style={{ width: pct[k] + "%", background: SENSE[k].color }} />
        ))}
      </div>
      <div className="flex" style={{ gap: "3px 12px", flexWrap: "wrap", marginTop: 6, fontSize: 11, color: t.sub }}>
        {SENSE_KEYS.map((k) => (
          <span key={k} className="flex items-center" style={{ gap: 5 }}>
            <span style={{ width: 8, height: 8, borderRadius: 2, background: SENSE[k].color }} />
            {SENSE[k].label} <b style={{ fontFamily: mono, color: t.ink }}>{fmt(pct[k])}%</b>
          </span>
        ))}
      </div>
    </div>
  );
}

/* Нэг олдвор: дугаар, нэр, итгэл, эрсдэл → дарахад устгах/эмчлэх арга нээгдэнэ */
function FindingRow({ c, open, onClick, guideCrop }) {
  const Chev = open ? ChevronDown : ChevronRight;
  // Олон зүйл нэгтгэсэн бичлэгийн (ж: царцаа) латин нэрийг мөрөнд товчилно
  const latin = c.latin.includes(",") ? c.latin.split(",")[0] + " …" : c.latin;
  return (
    <div style={{ border: `1px solid ${open ? c.color : t.line}`, borderRadius: 10, background: t.panel, overflow: "hidden" }}>
      <button onClick={onClick} aria-expanded={open} className="flex items-center"
        style={{ width: "100%", gap: 9, padding: "8px 10px", border: "none", background: "none", cursor: "pointer",
          fontFamily: sans, textAlign: "left", color: t.ink }}>
        <span style={{ flex: "none", minWidth: 22, height: 22, borderRadius: 6, background: c.color, color: inkOn(c.color),
          fontFamily: mono, fontWeight: 700, fontSize: 12, display: "flex", alignItems: "center", justifyContent: "center",
          boxShadow: "inset 0 0 0 1px rgba(0,0,0,.25)" }}>{c.n}</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ fontWeight: 600, fontSize: 13 }}>{c.name}</span>
          {latin && <span style={{ fontSize: 11.5, fontStyle: "italic", color: t.muted }}> · {latin}</span>}
        </span>
        <span style={{ fontFamily: mono, fontSize: 11.5, color: t.sub }}>{c.confidence}%</span>
        {c.kind !== "crop" && <Pill c={SEV_COLOR[c.severity]}>{SEVERITY[c.severity].label}</Pill>}
        <Chev size={14} color={t.muted} style={{ flex: "none" }} />
      </button>
      {open && (
        <div style={{ padding: "2px 12px 12px 41px", fontSize: 12.5, lineHeight: 1.6 }}>
          {c.evidence && <Section label="Таньсан шинж" text={c.evidence} />}
          {c.entry
            ? <EntryBody entry={c.entry} cropKey={guideCrop} brief />
            : c.kind !== "crop" && (
              <div style={{ fontSize: 11.5, color: t.muted, marginBottom: 6 }}>
                Номын санд энэ зүйл алга — доорх нь AI-ийн тодорхойлолт, зөвлөмж.
              </div>
            )}
          {c.action && <Section label="AI-ийн зөвлөмж" text={c.action} />}
        </div>
      )}
    </div>
  );
}

const Section = ({ label, text, strong }) => (
  <div style={{ marginBottom: 7 }}>
    <div style={{ fontSize: 10.5, fontFamily: mono, textTransform: "uppercase", letterSpacing: 0.4,
      color: strong ? t.green : t.muted, fontWeight: strong ? 600 : 400 }}>{label}</div>
    <div style={{ color: t.ink }}>{text}</div>
  </div>
);

/* Номын сангийн бичлэгийн дэлгэрэнгүй (олдворын дэлгэрэнгүй болон Лавлах хоёуланд) */
function EntryBody({ entry, cropKey, brief }) {
  const d = entry.data;
  const control = controlFor(entry, cropKey);
  return (
    <>
      {entry.kind === "weed" && (
        <Section label="Хэв шинж" text={`${WEED_TYPE_LABEL[weedType(d)]} · ${d.lifecycle} · ${d.family}`} />
      )}
      {entry.kind === "weed" && !brief && (
        <>
          {d.leaf && <Section label="Навч" text={d.leaf} />}
          {d.stem && <Section label="Иш" text={d.stem} />}
          {d.flower && <Section label="Цэцэг" text={d.flower} />}
          {d.seed && <Section label="Үр" text={d.seed} />}
          {d.note && <Section label="Онцлог" text={d.note} />}
        </>
      )}
      {entry.kind === "pest" && !brief && <Section label="Ангилал · эзэн ургамал" text={`${d.order}, ${d.family} · ${d.host}`} />}
      {entry.kind === "disease" && !brief && (
        <Section label="Таримал · үүсгэгч" text={`${CROP_NAME[entry.crop]} · ${d.pathogen}`} />
      )}
      {control.map((s) => (
        <Section key={s.label} label={s.label} text={s.text}
          strong={/арга|талбай|Уринш/.test(s.label)} />
      ))}
      <div style={{ fontSize: 10.5, color: t.muted, marginBottom: 6 }}>Эх сурвалж: номын сан ({entry.id})</div>
    </>
  );
}

/* ═══════════════════════  ЛАВЛАХ  ═══════════════════════ */
export function ScoutRef() {
  const [kind, setKind] = useState("weed");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(null);
  const [limit, setLimit] = useState(24);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return KB.filter((e) => e.kind === kind && (!s || `${e.name} ${e.latin} ${e.tag}`.toLowerCase().includes(s)));
  }, [kind, q]);

  return (
    <div className="flex" style={{ flexDirection: "column", gap: 14 }}>
      <Card>
        <div className="flex items-center" style={{ gap: 8, fontWeight: 600, fontSize: 14, marginBottom: 10 }}>
          <BookOpen size={16} color={t.green} /> Тэмцэх аргын лавлах
        </div>
        <div className="flex" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {["weed", "pest", "disease"].map((k) => {
            const on = kind === k, I = KIND_ICON[k];
            return (
              <button key={k} onClick={() => { setKind(k); setOpen(null); setLimit(24); }} aria-pressed={on}
                className="flex items-center" style={{ gap: 6, padding: "7px 12px", borderRadius: 9, cursor: "pointer",
                  fontFamily: sans, fontSize: 12.5, fontWeight: 600, border: `1px solid ${on ? t.green : t.line}`,
                  background: on ? t.greenLt : t.panel, color: on ? t.ink : t.sub }}>
                <I size={13} /> {KIND[k].label} <span style={{ fontFamily: mono, color: t.muted }}>{KB_COUNT[k]}</span>
              </button>
            );
          })}
          <div className="flex items-center" style={{ gap: 7, flex: 1, minWidth: 200, padding: "0 10px", borderRadius: 9,
            border: `1px solid ${t.line}`, background: t.panel2 }}>
            <Search size={14} color={t.muted} />
            <input value={q} onChange={(e) => { setQ(e.target.value); setLimit(24); }} placeholder="Нэр эсвэл латин нэрээр хайх..."
              aria-label="Лавлахаас хайх" style={{ flex: 1, padding: "8px 0", border: "none", outline: "none",
                background: "none", fontFamily: sans, fontSize: 13, color: t.ink }} />
          </div>
        </div>
      </Card>

      {!list.length && <div style={{ fontSize: 13, color: t.muted, padding: "4px 2px" }}>Тохирох бичлэг олдсонгүй.</div>}

      <div className="flex" style={{ flexDirection: "column", gap: 6 }}>
        {list.slice(0, limit).map((e) => {
          const on = open === e.id, Chev = on ? ChevronDown : ChevronRight;
          return (
            <div key={e.id} style={{ border: `1px solid ${t.line}`, borderLeft: `4px solid ${KIND[e.kind].colors[0]}`,
              borderRadius: 10, background: t.panel, overflow: "hidden" }}>
              <button onClick={() => setOpen(on ? null : e.id)} aria-expanded={on} className="flex items-center"
                style={{ width: "100%", gap: 10, padding: "10px 12px", border: "none", background: "none", cursor: "pointer",
                  fontFamily: sans, textAlign: "left", color: t.ink }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ fontWeight: 600, fontSize: 13.5 }}>{e.name}</span>
                  <span style={{ fontSize: 12, fontStyle: "italic", color: t.muted }}> · {e.latin}</span>
                  <div style={{ fontSize: 11.5, color: t.sub, marginTop: 1, overflow: "hidden", textOverflow: "ellipsis",
                    whiteSpace: "nowrap" }}>{e.tag}</div>
                </span>
                {e.kind === "disease" && SEVERITY[e.data.severity] && (
                  <Pill c={SEV_COLOR[e.data.severity]}>{SEVERITY[e.data.severity].label}</Pill>
                )}
                <Chev size={15} color={t.muted} style={{ flex: "none" }} />
              </button>
              {on && (
                <div style={{ padding: "2px 14px 10px", fontSize: 12.5, lineHeight: 1.6 }}>
                  <EntryBody entry={e} cropKey={e.kind === "disease" ? e.crop : null} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {list.length > limit && (
        <button onClick={() => setLimit((n) => n + 40)} style={{ alignSelf: "center", padding: "8px 16px", borderRadius: 9,
          border: `1px solid ${t.line}`, background: t.panel, color: t.green, cursor: "pointer", fontFamily: sans,
          fontSize: 12.5, fontWeight: 600 }}>
          Цааш үзэх ({list.length - limit} үлдсэн)
        </button>
      )}
    </div>
  );
}
