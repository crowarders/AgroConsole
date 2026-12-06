import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  ScanSearch, Pencil, MousePointerClick, Trash2, Save, LocateFixed,
  Scissors, Merge, Eraser, Loader2, Wheat, Leaf, Satellite,
} from "lucide-react";
import { t, mono, sans, fmt, Card } from "../ui.jsx";
import { ringAreaHa, ringCentroid, splitRing, mergeRings } from "./geom.js";
import { NDVI_GAP, MIN_ZONE_HA, obsMatches } from "./ndvi.js";

/* Угтаал сум, Төв аймаг — тариалангийн блокууд сумын төвийн баруун урд талд. */
const UGTAAL = { lat: 48.26, lng: 105.33, zoom: 14 };
const DRAFT_KEY = "agroconsole.boundaries.v1";
const TILES = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

function defaultStats(crop) {
  return crop === "raps"
    ? { n: 15, p: 11, k: 130, weed: 25, ndvi: 0.65, moist: 50 }
    : { n: 18, p: 12, k: 160, weed: 25, ndvi: 0.65, moist: 50 };
}

function uid() {
  return "f" + Math.random().toString(36).slice(2, 8);
}

function polysFromFields(fields) {
  return (fields || [])
    .filter((f) => Array.isArray(f.ring) && f.ring.length >= 3)
    .map((f) => {
      const ha = Math.round(ringAreaHa(f.ring) * 10) / 10;
      const c = ringCentroid(f.ring);
      return {
        id: f.id, name: f.id, crop: f.crop === "raps" ? "raps" : "buudai",
        ring: f.ring, ha: ha || f.ha, lat: f.lat ?? c.lat, lng: f.lng ?? c.lng,
        ndviObs: f.ndviObs || null,
      };
    });
}

function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const arr = JSON.parse(raw);
    if (Array.isArray(arr) && arr.length && arr.every((p) => p && p.ring && p.ring.length >= 3)) return arr;
  } catch (e) { /* ноорог эвдэрсэн */ }
  return null;
}

function nextName(polys) {
  let n = polys.length + 1;
  let name = `Т-${n}`;
  const have = new Set(polys.map((p) => p.name));
  while (have.has(name)) { n += 1; name = `Т-${n}`; }
  return name;
}

const vertexIcon = L.divIcon({
  className: "ag-vertex",
  iconSize: [14, 14],
  iconAnchor: [7, 7],
  html: `<div style="width:14px;height:14px;border-radius:50%;background:#fff;border:2px solid #1D3B2C;box-shadow:0 0 0 1px #C08A2B"></div>`,
});

const btn = (on) => ({
  display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 12px", borderRadius: 9,
  border: `1px solid ${on ? t.green : t.line}`, background: on ? t.green : t.panel,
  color: on ? "#fff" : t.ink, fontFamily: sans, fontSize: 12.5, fontWeight: 600, cursor: "pointer",
});

export default function FieldMap({ fields, setFields, goDash }) {
  const mapEl = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const modeRef = useRef("view");
  const selRef = useRef(null);
  const drawRef = useRef([]);
  const splitRef = useRef(null);

  const [ready, setReady] = useState(false);
  const [polys, setPolys] = useState(() => loadDraft() || polysFromFields(fields));
  const [mode, setMode] = useState("view");
  const [sel, setSel] = useState(null);
  const [checked, setChecked] = useState([]);
  const [drawPts, setDrawPts] = useState([]);
  const [busy, setBusy] = useState(false);
  const [ndviBusy, setNdviBusy] = useState(false);
  const [ndviDate, setNdviDate] = useState("");
  const [msg, setMsg] = useState("Угтаалын тариалан дээр нээгдэнэ. «Автоматаар илрүүлэх» товчоор хүрээг гаргана.");
  const [err, setErr] = useState("");

  const seasonYear = (() => {
    const n = new Date();
    return n.getMonth() + 1 >= 6 ? n.getFullYear() : n.getFullYear() - 1;
  })();

  modeRef.current = mode;
  selRef.current = sel;
  drawRef.current = drawPts;

  useEffect(() => {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(polys)); } catch (e) { /* */ }
  }, [polys]);

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return;
    const map = L.map(mapEl.current, { zoomControl: true, attributionControl: true }).setView(
      [UGTAAL.lat, UGTAAL.lng], UGTAAL.zoom,
    );
    L.tileLayer(TILES, {
      maxZoom: 18,
      attribution: "Эх зураг: Esri, Maxar, Earthstar Geographics",
    }).addTo(map);
    map.on("click", (e) => onMapClick(e.latlng));
    mapRef.current = map;
    setReady(true);
    return () => { map.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onMapClick(latlng) {
    const m = modeRef.current;
    const ll = [latlng.lng, latlng.lat];
    if (m === "draw") {
      setDrawPts((pts) => [...pts, ll]);
      return;
    }
    if (m === "grow") {
      growAt(latlng.lat, latlng.lng);
      return;
    }
    if (m === "split") {
      const id = selRef.current;
      if (!id) { setErr("Эхлээд хуваах талбайгаа жагсаалтаас сонгоно уу."); return; }
      const prev = splitRef.current;
      if (!prev) { splitRef.current = ll; setMsg("Хуваах шулууны хоёр дахь цэгээ товшоно уу."); return; }
      splitRef.current = null;
      setPolys((list) => {
        const target = list.find((p) => p.id === id);
        if (!target) return list;
        const parts = splitRing(target.ring, prev, ll);
        if (!parts) { setErr("Шулуун талбайг хоёр хуваасангүй. Хүрээг нь огтолсон хоёр цэг товшоно уу."); return list; }
        const rest = list.filter((p) => p.id !== id);
        const made = parts.map((ring, i) => makePoly(ring, (i === 0 ? target.name : nextName(rest)) , target.crop));
        made[0].name = target.name;
        setMsg(`${target.name} талбайг ${made.map((p) => p.ha.toFixed(0) + " га").join(" + ")} болгон хуваалаа.`);
        setSel(made[0].id);
        return [...rest, ...made];
      });
      setMode("view");
    }
  }

  function makePoly(ring, name, crop) {
    const ha = Math.round(ringAreaHa(ring) * 10) / 10;
    const c = ringCentroid(ring);
    return { id: uid(), name, crop: crop || "buudai", ring, ha, lat: c.lat, lng: c.lng };
  }

  function boundsOfMap() {
    const map = mapRef.current;
    if (!map) return null;
    const b = map.getBounds();
    return { west: b.getWest(), south: b.getSouth(), east: b.getEast(), north: b.getNorth() };
  }

  async function callApi(payload) {
    setBusy(true); setErr("");
    try {
      const res = await fetch("/api/fields", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Алдаа " + res.status);
      return data;
    } finally {
      setBusy(false);
    }
  }

  async function detect() {
    const b = boundsOfMap();
    if (!b) return;
    setMsg("Хиймэл дагуулын зургаас талбайн хүрээ хайж байна…");
    try {
      const data = await callApi({ ...b, mode: "auto" });
      const found = (data.fields || []).map((f) => ({
        id: uid(), name: "", crop: "buudai", ring: f.ring, ha: f.ha, lat: f.lat, lng: f.lng,
      }));
      // нэрийг дарааллаар
      found.forEach((p, i) => { p.name = `Т-${i + 1}`; });
      setPolys(found);
      setSel(found[0]?.id || null);
      setChecked([]);
      setMode("view");
      setMsg(data.note || `${found.length} талбай илэрлээ.`);
    } catch (e) {
      setErr(e.message);
      setMsg("Илрүүлэлт амжилтгүй.");
    }
  }

  async function growAt(lat, lng) {
    const b = boundsOfMap();
    if (!b) return;
    setMsg("Товшсон цэгээс талбайг өсгөж байна…");
    try {
      const data = await callApi({ ...b, mode: "grow", lat, lng });
      const f = (data.fields || [])[0];
      if (!f) { setErr(data.note || "Энэ цэгээс талбай өсгөж чадсангүй."); setMsg(""); return; }
      setPolys((list) => {
        const poly = { id: uid(), name: nextName(list), crop: "buudai", ring: f.ring, ha: f.ha, lat: f.lat, lng: f.lng };
        setSel(poly.id);
        return [...list, poly];
      });
      setMsg(`Нэмэгдлээ · ${f.ha} га. Хүрээг нь шалгаад засаарай.`);
    } catch (e) {
      setErr(e.message);
    }
  }

  function closeDraw() {
    if (drawPts.length < 3) { setErr("Дор хаяж 3 цэг хэрэгтэй."); return; }
    setPolys((list) => {
      const poly = makePoly(drawPts, nextName(list), "buudai");
      setSel(poly.id);
      return [...list, poly];
    });
    setDrawPts([]);
    setMode("view");
    setMsg("Гараар зурсан талбайг нэмлээ.");
  }

  function doMerge() {
    if (checked.length !== 2) { setErr("Нэгтгэхийн тулд хоёр талбайг тэмдэглэнэ үү."); return; }
    const [a, b] = checked.map((id) => polys.find((p) => p.id === id));
    if (!a || !b) return;
    const ring = mergeRings(a.ring, b.ring);
    if (!ring) { setErr("Энэ хоёр талбай залгаагүй тул нэгтгэсэнгүй. Оройг нь ойртуулаад дахин оролдоно уу."); return; }
    const poly = makePoly(ring, a.name, a.crop);
    setPolys((list) => [...list.filter((p) => p.id !== a.id && p.id !== b.id), poly]);
    setChecked([]);
    setSel(poly.id);
    setMsg(`${a.name} + ${b.name} → ${poly.ha.toFixed(0)} га.`);
  }

  function removePoly(id) {
    setPolys((list) => list.filter((p) => p.id !== id));
    setChecked((c) => c.filter((x) => x !== id));
    if (sel === id) setSel(null);
  }

  function patchPoly(id, patch) {
    setPolys((list) => list.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }

  async function fetchNdvi(poly) {
    if (!poly || !poly.ring || poly.ring.length < 3) return;
    setNdviBusy(true); setErr("");
    setMsg(`${poly.name || "Талбай"}: Sentinel-2 зургаас NDVI тооцоолж байна…`);
    try {
      const res = await fetch("/api/ndvi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ring: poly.ring, date: ndviDate || "" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Алдаа " + res.status);
      const { png, bounds, width, height, ...obs } = data;
      const pngInfo = png && bounds ? { href: png, ...bounds } : null;
      setPolys((list) => list.map((q) => (q.id === poly.id ? { ...q, ndviObs: obs, ndviPng: pngInfo } : q)));
      const name = (poly.name || "").trim();
      const named = fields.filter((f) => f.id === name);
      if (name && named.length === 1) {
        setFields((prev) => prev.map((f) => (f.id === name ? { ...f, ndvi: obs.mean, ndviObs: obs } : f)));
      }
      if (bounds && mapRef.current) {
        mapRef.current.fitBounds([[bounds.south, bounds.west], [bounds.north, bounds.east]], { padding: [20, 20] });
      }
      const zoneHa = (obs.zones || []).reduce((s, z) => s + z.ha, 0);
      const saved = name && fields.some((f) => f.id === name);
      setMsg(`${name || "Талбай"} · ${obs.date}: дундаж NDVI ${obs.mean.toFixed(2)}, `
        + `асуудалтай бүс ${(obs.zones || []).length} (${zoneHa.toFixed(1)} га). `
        + (saved ? "Самбарын NDVI шинэчлэгдлээ." : "«Самбарт хадгалах» дээр дарвал самбар энэ дундажийг авна."));
    } catch (e) {
      setErr(e.message);
      setMsg("NDVI авч чадсангүй.");
    } finally {
      setNdviBusy(false);
    }
  }

  function saveToDashboard() {
    if (!polys.length) { setErr("Хадгалах талбай алга."); return; }
    const names = polys.map((p) => (p.name || "").trim()).filter(Boolean);
    if (new Set(names).size !== names.length) { setErr("Талбайн нэр давхцаж байна. Нэрийг ялгаатай болгоно уу."); return; }
    if (!window.confirm("Илэрсэн талбайнууд хяналтын самбарын жагсаалтыг солино. Одоогийн талбайн тоо (жишиг эсвэл таны оруулсан) солигдоно. Үргэлжлүүлэх үү?")) return;
    const next = polys.map((p) => {
      const id = (p.name || "").trim() || p.id;
      const prev = fields.find((f) => f.id === id);
      const crop = p.crop === "raps" ? "raps" : "buudai";
      const fresh = obsMatches(p.ndviObs, p.ring) ? p.ndviObs : null;
      const prevObs = obsMatches(prev?.ndviObs, p.ring) ? prev.ndviObs : null;
      const obs = fresh || prevObs;
      const base = prev && prev.crop === crop
        ? { n: prev.n, p: prev.p, k: prev.k, weed: prev.weed, ndvi: prev.ndvi, moist: prev.moist }
        : defaultStats(crop);
      return {
        id, crop,
        ha: Math.max(1, Math.round(p.ha)),
        sown: prev?.sown || "05-10",
        ...base,
        ...(obs ? { ndvi: obs.mean, ndviObs: obs } : { ndviObs: null }),
        lat: p.lat, lng: p.lng,
        ring: p.ring,
      };
    });
    setFields(next);
    setMsg(`${next.length} талбай самбарт хадгалагдлаа · нийт ${fmt(next.reduce((s, f) => s + f.ha, 0))} га. Дахин ачааллахад энэ хөтөч дээр үлдэнэ.`);
    if (goDash) goDash();
  }

  function clearAll() {
    if (polys.length && !window.confirm("Газрын зураг дээрх бүх хүрээг арилгах уу?")) return;
    setPolys([]); setSel(null); setChecked([]); setDrawPts([]);
    setMsg("Хүрээг арилгалаа. Самбар дээрх хадгалсан талбай хэвээр.");
  }

  // олон өнцөгт болон оройг зурах
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (layerRef.current) { layerRef.current.remove(); layerRef.current = null; }
    const group = L.layerGroup().addTo(map);
    layerRef.current = group;
    const showVerts = mode === "view" && sel;

    polys.forEach((p) => {
      const latlngs = p.ring.map(([lng, lat]) => [lat, lng]);
      const on = p.id === sel;
      const live = obsMatches(p.ndviObs, p.ring);
      if (live && p.ndviPng && p.ndviPng.href) {
        const b = p.ndviPng;
        L.imageOverlay(b.href, [[b.south, b.west], [b.north, b.east]], {
          opacity: 0.92, interactive: false,
        }).addTo(group);
      }
      const poly = L.polygon(latlngs, {
        color: on ? "#E3AE49" : "#F6E7A2",
        weight: on ? 3.5 : 2,
        fillColor: p.crop === "raps" ? "#7B8A2A" : "#C08A2B",
        fillOpacity: live ? 0.04 : (on ? 0.32 : 0.14),
      }).addTo(group);
      poly.bindTooltip(`${p.name} · ${p.ha.toFixed(0)} га`, {
        permanent: true, direction: "center", className: "ag-tip", opacity: 0.92,
      });
      poly.on("click", (e) => {
        if (modeRef.current === "view") {
          L.DomEvent.stopPropagation(e);
          setSel(p.id);
        }
      });
      if (live && p.ndviObs.zones) {
        p.ndviObs.zones.forEach((z) => {
          if (!z.ring || z.ring.length < 3) return;
          const zone = L.polygon(z.ring.map(([lng, lat]) => [lat, lng]), {
            color: "#B24A31", weight: 2.5, fillColor: "#B24A31", fillOpacity: 0.2,
          }).addTo(group);
          zone.bindTooltip(`Асуудал · ${z.ha} га · NDVI ${z.mean.toFixed(2)}`, {
            permanent: false, direction: "center", className: "ag-tip", opacity: 0.92,
          });
          zone.on("click", (e) => {
            L.DomEvent.stopPropagation(e);
            if (modeRef.current === "view") setSel(p.id);
          });
        });
      }
      if (showVerts && on) {
        p.ring.forEach((pt, idx) => {
          const marker = L.marker([pt[1], pt[0]], { draggable: true, icon: vertexIcon, zIndexOffset: 800 }).addTo(group);
          marker.on("dragend", () => {
            const ll = marker.getLatLng();
            setPolys((list) => list.map((q) => {
              if (q.id !== p.id) return q;
              const ring = q.ring.map((r, i) => (i === idx ? [ll.lng, ll.lat] : r));
              const c = ringCentroid(ring);
              return { ...q, ring, ha: Math.round(ringAreaHa(ring) * 10) / 10, lat: c.lat, lng: c.lng };
            }));
          });
        });
      }
    });

    if (drawPts.length) {
      const ll = drawPts.map(([lng, lat]) => [lat, lng]);
      L.polyline(ll, { color: "#E3AE49", weight: 2, dashArray: "6 4" }).addTo(group);
      ll.forEach((p) => L.circleMarker(p, { radius: 4, color: "#fff", weight: 2, fillColor: "#C08A2B", fillOpacity: 1 }).addTo(group));
    }
  }, [polys, sel, mode, drawPts, ready]);

  const totalHa = polys.reduce((s, p) => s + (p.ha || 0), 0);
  const selected = polys.find((p) => p.id === sel) || null;

  return (
    <div className="flex" style={{ flexDirection: "column", gap: 12 }}>
      <style>{`
        .ag-tip { background: rgba(24,32,25,.88) !important; color: #fff !important; border: none !important;
          border-radius: 6px !important; font-family: ${mono}; font-size: 11px !important; padding: 2px 6px !important;
          box-shadow: none !important; }
        .ag-tip::before { display: none !important; }
        .leaflet-container { background: #141910; font-family: ${sans}; }
        .ag-map-grid { display: grid; grid-template-columns: 1fr 320px; gap: 12px; align-items: start; }
        @media (max-width: 860px) { .ag-map-grid { grid-template-columns: 1fr; } }
      `}</style>

      <Card style={{ background: t.greenLt }}>
        <div style={{ fontWeight: 650, fontSize: 14, marginBottom: 4 }}>Талбайн хил — автоматаар илрүүлэх</div>
        <div style={{ fontSize: 12.5, color: t.sub, lineHeight: 1.55 }}>
          Угтаал сум (Төв аймаг)-ын хиймэл дагуулын зураг дээрх том тэгш өнцөгт талбайг хүрээлж,
          га-г нь тооцоолно. Нэрлэж, оройг нь чирж засах, устгах, хуваах, нэгтгэх, эсвэл гараар зурж болно.
          Хадгалбал хяналтын самбар болон бусад цэс энэ талбайнуудаар ажиллана. Дахин ачааллахад хөтөч дээр үлдэнэ.
        </div>
        <div style={{ fontSize: 11.5, color: t.muted, marginTop: 6, lineHeight: 1.5 }}>
          Хязгаар: ижил өнгөтэй зэргэлдээ талбай нэг хүрээнд нийлж болно, үүл болон сул хил хүрээг хазна.
          Алдсан талбайг «Нэг талбай заах» эсвэл «Гараар зурах»-аар нэмнэ. Эх зураг: Esri World Imagery (түлхүүргүй).
          Сонгосон талбайн NDVI-г Sentinel-2-оос авна (12 сард цастай тул 6–8 сарын үүлгүй зураг).
        </div>
      </Card>

      <div className="flex" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button style={btn(false)} disabled={busy} onClick={detect}>
          {busy ? <Loader2 size={14} className="spin" /> : <ScanSearch size={14} />} Автоматаар илрүүлэх
        </button>
        <button style={btn(mode === "grow")} onClick={() => { setMode(mode === "grow" ? "view" : "grow"); setDrawPts([]); splitRef.current = null; setErr(""); }}>
          <MousePointerClick size={14} /> Нэг талбай заах
        </button>
        <button style={btn(mode === "draw")} onClick={() => { setMode(mode === "draw" ? "view" : "draw"); setDrawPts([]); splitRef.current = null; setErr(""); }}>
          <Pencil size={14} /> Гараар зурах
        </button>
        <button style={btn(mode === "split")} onClick={() => { setMode(mode === "split" ? "view" : "split"); splitRef.current = null; setErr(""); setMsg(sel ? "Сонгосон талбайг огтолсон хоёр цэг товшоно уу." : "Эхлээд талбай сонгоно уу."); }}>
          <Scissors size={14} /> Хуваах
        </button>
        <button style={btn(false)} onClick={doMerge}><Merge size={14} /> Нэгтгэх</button>
        <button style={btn(false)} onClick={() => mapRef.current?.setView([UGTAAL.lat, UGTAAL.lng], UGTAAL.zoom)}>
          <LocateFixed size={14} /> Угтаал
        </button>
        <button style={{ ...btn(false), marginLeft: "auto", background: t.green, color: "#fff", border: "none" }} onClick={saveToDashboard}>
          <Save size={14} /> Самбарт хадгалах
        </button>
      </div>

      {mode === "draw" && (
        <div className="flex" style={{ gap: 8, alignItems: "center", fontSize: 12.5, color: t.sub }}>
          Газрын зураг дээр талбайн булангуудыг товшоно уу ({drawPts.length} цэг).
          <button style={btn(false)} onClick={closeDraw}>Хүрээг хаах</button>
          <button style={btn(false)} onClick={() => setDrawPts((p) => p.slice(0, -1))}>Сүүлийн цэгийг буцаах</button>
        </div>
      )}

      {(msg || err) && (
        <div style={{ fontSize: 12.5, color: err ? t.clay : t.sub, lineHeight: 1.45 }}>
          {err || msg}
        </div>
      )}

      <div className="ag-map-grid">
        <div style={{ position: "relative", height: 640, borderRadius: 14, overflow: "hidden", border: `1px solid ${t.line}` }}>
          <div ref={mapEl} style={{ height: "100%", width: "100%" }} />
          {(busy || ndviBusy) && (
            <div style={{ position: "absolute", inset: 0, background: "rgba(20,25,16,.35)", display: "flex",
              alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 600, gap: 8, zIndex: 500 }}>
              <Loader2 size={18} className="spin" /> {ndviBusy ? "Sentinel-2 зургаас NDVI тооцоолж байна…" : "Зургийг шинжилж байна…"}
            </div>
          )}
        </div>

        <Card pad={false} style={{ maxHeight: 640, display: "flex", flexDirection: "column" }}>
          <div className="flex items-center justify-between" style={{ padding: "12px 14px 8px" }}>
            <div style={{ fontWeight: 650, fontSize: 13.5 }}>Илэрсэн талбай ({polys.length})</div>
            <div style={{ fontFamily: mono, fontSize: 12, color: t.sub }}>{fmt(totalHa, 0)} га</div>
          </div>
          <div style={{ overflowY: "auto", padding: "0 10px 10px", flex: 1 }}>
            {polys.length === 0 && (
              <div style={{ fontSize: 12.5, color: t.muted, padding: "8px 4px", lineHeight: 1.5 }}>
                Одоогоор хоосон. Автоматаар илрүүлэх, эсвэл гараар зурна уу.
              </div>
            )}
            {polys.map((p) => {
              const on = p.id === sel;
              return (
                <div key={p.id} onClick={() => { setSel(p.id); const map = mapRef.current; if (map) map.panTo([p.lat, p.lng]); }}
                  style={{ border: `1.5px solid ${on ? t.green : t.line}`, borderRadius: 10, padding: "8px 8px",
                    marginBottom: 8, background: on ? t.greenLt : t.panel, cursor: "pointer" }}>
                  <div className="flex items-center" style={{ gap: 6 }}>
                    <input type="checkbox" checked={checked.includes(p.id)} onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setChecked((c) => {
                        if (e.target.checked) return c.length >= 2 ? [c[1], p.id] : [...c, p.id];
                        return c.filter((x) => x !== p.id);
                      })} />
                    <input value={p.name} onClick={(e) => e.stopPropagation()}
                      onChange={(e) => patchPoly(p.id, { name: e.target.value })}
                      style={{ flex: 1, padding: "4px 6px", borderRadius: 6, border: `1px solid ${t.line}`,
                        fontFamily: mono, fontSize: 12.5, background: t.panel, color: t.ink, width: 70 }} />
                    <span style={{ fontFamily: mono, fontWeight: 650, fontSize: 13, color: t.green, whiteSpace: "nowrap" }}>
                      {p.ha.toFixed(0)} га
                    </span>
                    <button title="Устгах" onClick={(e) => { e.stopPropagation(); removePoly(p.id); }}
                      style={{ border: "none", background: "none", color: t.clay, cursor: "pointer", padding: 2 }}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="flex" style={{ gap: 6, marginTop: 6 }} onClick={(e) => e.stopPropagation()}>
                    <button style={{ ...btn(p.crop === "buudai"), padding: "4px 8px", fontSize: 11.5 }}
                      onClick={() => patchPoly(p.id, { crop: "buudai" })}>
                      <Wheat size={12} /> Буудай
                    </button>
                    <button style={{ ...btn(p.crop === "raps"), padding: "4px 8px", fontSize: 11.5 }}
                      onClick={() => patchPoly(p.id, { crop: "raps" })}>
                      <Leaf size={12} /> Рапс
                    </button>
                  </div>
                  {obsMatches(p.ndviObs, p.ring) && (
                    <div style={{ marginTop: 6, fontFamily: mono, fontSize: 11, color: t.olive }} onClick={(e) => e.stopPropagation()}>
                      NDVI {p.ndviObs.mean.toFixed(2)} · {p.ndviObs.date}
                    </div>
                  )}
                  {on && (
                    <div style={{ marginTop: 8 }} onClick={(e) => e.stopPropagation()}>
                      <div style={{ fontSize: 11.5, fontWeight: 650, marginBottom: 4, display: "flex", alignItems: "center", gap: 4 }}>
                        <Satellite size={12} /> Sentinel-2 NDVI
                      </div>
                      <label style={{ fontSize: 11, color: t.muted, display: "block", marginBottom: 4 }}>
                        Огноо (хоосон бол {seasonYear} оны 6–8 сарын сүүлийн үүлгүй зураг)
                        <input type="date" min={`${seasonYear}-06-01`} max={`${seasonYear}-08-31`} value={ndviDate}
                          onChange={(e) => setNdviDate(e.target.value)}
                          style={{ display: "block", marginTop: 3, width: "100%", padding: "4px 6px", borderRadius: 6,
                            border: `1px solid ${t.line}`, fontFamily: mono, fontSize: 12, background: t.panel, color: t.ink }} />
                      </label>
                      <button style={{ ...btn(false), width: "100%", justifyContent: "center", marginTop: 4 }}
                        disabled={ndviBusy || busy} onClick={() => fetchNdvi(p)}>
                        {ndviBusy ? <Loader2 size={13} className="spin" /> : <Satellite size={13} />} NDVI авах
                      </button>
                      {obsMatches(p.ndviObs, p.ring) && (
                        <div style={{ marginTop: 8, fontSize: 11.5, color: t.sub, lineHeight: 1.45 }}>
                          <div style={{ fontFamily: mono, color: t.ink }}>
                            Дундаж {p.ndviObs.mean.toFixed(2)} · голч {p.ndviObs.median.toFixed(2)}
                          </div>
                          <div style={{ fontFamily: mono }}>
                            Доод 10% {p.ndviObs.p10.toFixed(2)} · дээд 10% {p.ndviObs.p90.toFixed(2)}
                          </div>
                          <div style={{ fontSize: 11, color: t.muted, marginTop: 2 }}>
                            {p.ndviObs.date}
                            {p.ndviObs.cloud != null ? ` · гранулын үүл ${p.ndviObs.cloud}%` : ""}
                            {p.ndviObs.clearPct != null ? ` · цэвэр ${Math.round(p.ndviObs.clearPct * 100)}%` : ""}
                          </div>
                          <div style={{ height: 8, borderRadius: 4, margin: "6px 0 2px",
                            background: "linear-gradient(90deg,#8C4A2F,#E3AE49,#7B8A2A,#1D6B3A)" }} />
                          <div style={{ fontSize: 10, color: t.muted }}>бага NDVI → өндөр</div>
                          <div style={{ fontWeight: 650, marginTop: 8, color: t.ink }}>
                            Асуудалтай бүс ({(p.ndviObs.zones || []).length})
                          </div>
                          {(p.ndviObs.zones || []).length === 0 && (
                            <div>Энэ зураг дээр голчоос тод доогуур бүс алга.</div>
                          )}
                          {(p.ndviObs.zones || []).map((z) => (
                            <button key={z.id} onClick={() => {
                              const c = ringCentroid(z.ring);
                              mapRef.current?.panTo([c.lat, c.lng]);
                            }} style={{ display: "block", width: "100%", textAlign: "left", marginTop: 4,
                              border: `1px solid ${t.line}`, background: t.panel, borderRadius: 6, padding: "4px 6px",
                              cursor: "pointer", fontFamily: mono, fontSize: 11.5, color: t.clay }}>
                              Бүс {z.id} · {z.ha.toFixed(z.ha >= 10 ? 1 : 2)} га · NDVI {z.mean.toFixed(2)}
                            </button>
                          ))}
                          <div style={{ fontSize: 10.5, color: t.muted, marginTop: 6, lineHeight: 1.4 }}>
                            Голчоос {NDVI_GAP.toFixed(2)}-аар доош, хажуу залгаа пикселийг нэгтгэсэн, {MIN_ZONE_HA} га-аас том.
                            Захын 10 м-ийг хассан. Эх: Copernicus Sentinel-2 L2A, Microsoft Planetary Computer.
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div style={{ padding: "0 10px 12px" }}>
            <button style={{ ...btn(false), width: "100%", justifyContent: "center" }} onClick={clearAll}>
              <Eraser size={14} /> Хүрээг цэвэрлэх
            </button>
          </div>
        </Card>
      </div>

      {selected && (
        <div style={{ fontSize: 12, color: t.muted, fontFamily: mono }}>
          Сонгосон: {selected.name} · {selected.ha.toFixed(1)} га · оройг шар цэгээр чирж хэлбэрийг засна.
          Хуваах — хоёр цэг. Нэгтгэх — хоёр талбайг тэмдэглээд товч дарна.
        </div>
      )}
    </div>
  );
}

/** Самбар дээр хадгалсан хүрээг жижиг тоймоор харуулна. */
export function FieldSketch({ fields }) {
  const items = (fields || []).filter((f) => Array.isArray(f.ring) && f.ring.length >= 3);
  if (!items.length) return null;
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  for (const f of items) for (const [lng, lat] of f.ring) {
    if (lng < west) west = lng;
    if (lng > east) east = lng;
    if (lat < south) south = lat;
    if (lat > north) north = lat;
  }
  const dx = Math.max(1e-6, east - west), dy = Math.max(1e-6, north - south);
  const W = 640, H = 320, pad = 18;
  const X = (lng) => pad + ((lng - west) / dx) * (W - pad * 2);
  const Y = (lat) => pad + ((north - lat) / dy) * (H - pad * 2);
  return (
    <Card>
      <div className="flex items-center justify-between" style={{ marginBottom: 8 }}>
        <div style={{ fontWeight: 650, fontSize: 14 }}>Талбайн тойм</div>
        <div style={{ fontFamily: mono, fontSize: 12, color: t.sub }}>{items.length} талбай · хил хадгалсан</div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="280" role="img" aria-label="Илэрсэн талбайн тойм">
        <rect x="0" y="0" width={W} height={H} fill="var(--panel2)" rx="10" />
        {items.map((f) => {
          const d = f.ring.map(([lng, lat], i) => `${i ? "L" : "M"}${X(lng).toFixed(1)},${Y(lat).toFixed(1)}`).join(" ") + " Z";
          const c = ringCentroid(f.ring);
          const fill = f.crop === "raps" ? "#7B8A2A" : "#C08A2B";
          return (
            <g key={f.id}>
              <path d={d} fill={fill} fillOpacity="0.35" stroke="#E3AE49" strokeWidth="2" />
              <text x={X(c.lng)} y={Y(c.lat)} textAnchor="middle" dominantBaseline="middle"
                fill="var(--ink)" fontSize="12" fontFamily={mono} fontWeight="600">
                {f.id} · {f.ha} га
              </text>
            </g>
          );
        })}
      </svg>
    </Card>
  );
}
