import React, { useState } from "react";
import { Sparkles, ClipboardList, MapPin, CloudRain, Pencil, Check, Send, ArrowLeft, Sprout, FlaskConical, CircleHelp, CalendarDays, Eye, ArrowRight } from "lucide-react";
import { has, day, today, example, scenarios, zones, measures, days, assess, validate, requestBody, round } from "./assessment.mjs";
import "./advisor.css";

const value = (v, unit="") => has(v) ? v + unit : "—";
const captions = ["Үзлэг, зураглал", "Бордолт", "5 хоногийн төлөв", "Давтан үзлэг"];
const stamps = {visit:"Ажиглалт",lab:"Лаборатори",flight:"Дрон",fed:"Бордолт",again:"Давтан үзлэг"};
const demoField = {id:"Буудайн талбай №1",label:"Улаан буудай",ha:100};

function Editor({field,record,onSave,onClose,now}) {
  const [r,set] = useState(record);
  const [step,jump] = useState(0);
  const [error,warn] = useState("");
  const change = (key,val) => {
    set(old=>({...old,[key]:val}));
    warn("");
  };
  const input=(key,label,type="number",opts={})=><label key={key} className="ad-input">
    <span>{label}</span>
    <input type={type} value={r[key]??""} onChange={e=>change(key,e.target.value)}
      {...(type==="number"?{min:0,step:"any",placeholder:"—"}:type==="date"?{max:now}:{maxLength:160})} {...opts}/>
  </label>;
  function save(e) {
    e.preventDefault();
    const data=Object.fromEntries(Object.entries(r).filter(([,v])=>has(v)));
    if (!Object.keys(data).length) return warn("Хадгалах мэдээллээ оруулна уу.");
    const errors=validate(data,field.ha,now);
    if (errors.length) return warn(errors.join(" "));
    onSave(data);
  }
  return <form className="ad-box ad-edit" onSubmit={save}>
    <h3><Pencil/> {field.id} · Талбайн тэмдэглэл</h3>
    <p>Зөвхөн мэдэж байгаа утгаа оруулна уу. Хэмжсэн 0-ийг бичиж, мэдээлэлгүй нүдийг хоосон үлдээнэ.</p>
    <div className="ad-switch">{captions.map((title,i)=><button key={i} type="button" aria-pressed={step===i} onClick={()=>jump(i)}>{title}</button>)}</div>
    {step===0 && <>
      <div className="ad-grid">
        {input("visit","Үзлэгийн огноо","date")}
        {input("stage","Ургалтын үе","text",{placeholder:"Жишээ нь, бутлалт"})}
        {input("lab","Шинжилгээний огноо","date")}
        {input("depth","Дээжийн гүн","text",{placeholder:"Жишээ нь, 0–20 см"})}
        {input("flight","Дроны зураг авсан өдөр","date")}
        {input("unchecked","Нэмж шалгах талбай (га)")}
      </div>
      <p>Давхцаагүй хоёр хэсэгт баталсан шарлалтаа оруулна. Хоёр дахь хэсэг байхгүйг шалгасан бол C-д 0 бичнэ. NDVI бага ч шалгаагүй талбайг тусад нь бүртгэнэ.</p>
      <div className="ad-zones">{zones.map(z=><fieldset key={z}>
        <legend>{z} · {z==="A"?"Харьцуулах цэг":"Шарласан хэсэг"}</legend>
        {z!=="A" && <>{input("place"+z,z+" байрлал","text")}{input("area"+z,z+" шарлалт (га)")}</>}
        {measures.map(([k,name,unit,min,max])=>input(k+z,z+" "+name+(unit?" ("+unit+")":""),"number",{min,max}))}
      </fieldset>)}</div>
      {input("note","Навч, үндэс, хортон болон бусад ажиглалт","text")}
    </>}
    {step===1 && <>
      <p>Сүүлийн бордолтын бүртгэл. Бордооны нэр болон азотын хувийг шошготой нь тулгана уу.</p>
      <div className="ad-grid">
        {input("fed","Бордсон огноо","date")}
        {input("product","Бордооны нэр","text")}
        {input("rate","Хэрэглэсэн хэмжээ (кг/га)")}
        {input("nitrogen","Азотын агууламж (%)","number",{max:100})}
        {input("coverage","Бордсон талбай (га)")}
        {input("method","Хэрэглэсэн арга","text")}
      </div>
      {has(r.rate)&&has(r.nitrogen)&&<p>Өмнө өгсөн азотын тооцоо · {round(r.rate*r.nitrogen/100)} кг N/га</p>}
    </>}
    {step===2 && <>
      <p>Талбайдаа тохирох төлөвийг гараар оруулна. Сумын мэдээг талбайн хэмжилтээс тусад нь хадгална.</p>
      <div className="ad-grid">
        {input("source","Эх сурвалж, байршил","text",{placeholder:"Жишээ нь, ЦУОШГ · Угтаал"})}
        {input("start","Төлөвийн эхний өдөр","date",{max:undefined})}
      </div>
      {days.map(i=><div className="ad-day" key={i}>
        <b>{day(r.start,i).slice(5)|| (i+1)+" дэх өдөр"}</b>
        {input("mm"+i,"Тунадас (мм)","number",{"aria-label":(i+1)+" дэх өдрийн тунадас (мм)"})}
        {input("p"+i,"Магадлал (%)","number",{max:100,"aria-label":(i+1)+" дэх өдрийн магадлал (%)"})}
        {input("high"+i,"Их (°C)","number",{min:-90,max:65,"aria-label":(i+1)+" дэх өдрийн их температур"})}
        {input("low"+i,"Бага (°C)","number",{min:-90,max:65,"aria-label":(i+1)+" дэх өдрийн бага температур"})}
      </div>)}
    </>}
    {step===3 && <>
      <p>Эхний үзлэгийн дараах хэмжилтээ ижил цэгээс авч, бодит тунадасны нийлбэрийг оруулна.</p>
      <div className="ad-grid">
        {input("again","Давтан үзлэгийн өдөр","date")}
        {input("rain","Бодит тунадас (мм)")}
        {input("nextWater","B бүсийн шинэ чийг (%)","number",{max:100})}
        {input("nextNdvi","B бүсийн шинэ NDVI","number",{min:-1,max:1})}
        {input("nextArea","Одоо шарласан нийт талбай (га)")}
      </div>
    </>}
    <p>Талбайн нэр, таримал, хэмжээг шалгаарай. Зөвхөн энэ хөтөч дээр хадгалагдана.</p>
    {error&&<p role="alert">{error}</p>}
    <div className="ad-actions"><button type="submit" className="ad-primary"><Check/> Хадгалах</button>
      {step<3&&<button type="button" onClick={()=>jump(step+1)}>Дараах <ArrowRight/></button>}
      <button type="button" onClick={onClose}>Болих</button></div>
  </form>;
}

function Chat({field,r,a,now}) {
  const [q,ask]=useState("Энэ талбайд нэмэлт бордолт шийдэхээс өмнө юу шалгах вэ?");
  const [answer,show]=useState("");
  const [busy,wait]=useState(false);
  async function send(e) {
    e.preventDefault();
    if (busy || !q.trim()) return;
    wait(true); show("");
    try {
      const res=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(requestBody(field,r,a,q.trim(),now)), signal:AbortSignal.timeout(60000)});
      if (!res.ok) {
        show(res.status===429?"Хүсэлтийн хязгаарт хүрлээ. Түр хүлээгээд дахин оролдоорой.":
          res.status===401||res.status===403?"Нэвтрэх эрх болон AI холболтоо шалгана уу.":"AI хариу өгсөнгүй. Тэмдэглэл, тооцоо хэвээр байна.");
        return;
      }
      const data=await res.json();
      const answer=data.content?.filter(b=>b.type==="text").map(b=>b.text).join("\n").trim();
      if (!answer) throw Error();
      // Withhold prescriptive rates even if a model disregards the assessment-only instruction.
      const prescriptions = /(?:\d[\d.,– —-]*\s*(?:кг|г|мл|л|kg|g|ml|l)\s*(?:N\s*)?(?:\/|per|нэг)\s*(?:га|ha)|(?:шүрш|цац|борд|эмчил)(?:ээрэй|аарай|оорой|өөрэй|ина уу|нэ үү|оно уу))/iu;
      show(prescriptions.test(answer) ? "Хариултад тун эсвэл боловсруулалтын заавар байж болзошгүй тул харуулаагүй. Хэмжилтээ агрономтой тулгаарай." : answer);
    } catch { show("AI-тай холбогдож чадсангүй. Дахин оролдоно уу. Таны бүртгэл хадгалагдсан."); }
    finally { wait(false); }
  }
  return <form className="ad-box" onSubmit={send}>
    <h3><Sparkles/> AI агрономоос асуух</h3>
    <p>«Асуух» товчоор зөвхөн {field.id} талбайн энэ тэмдэглэл, тооцоо, асуултыг Claude руу илгээнэ.</p>
    <div className="ad-actions"><input aria-label="Асуулт" value={q} maxLength={1000} disabled={busy} onChange={e=>{ask(e.target.value);show("");}}/>
      <button className="ad-primary" disabled={busy||!q.trim()}><Send/> {busy?"Уншиж байна…":"Асуух"}</button></div>
    {answer&&<p className="ad-answer" aria-live="polite">{answer}</p>}
  </form>;
}

function Evidence({r,a,field}) {
  const max=Math.max(1,...days.map(i=>Number(r["mm"+i]||0)));
  return <div className="ad-pair">
    <section className="ad-box">
      <h3><FlaskConical/> Хэмжилт ба ажиглалт</h3>
      <table>
        <thead><tr><th>Цэг</th><th>A</th><th>B</th><th>C</th></tr></thead>
        <tbody>
          <tr><td>Шарлалт, га</td><td>—</td><td>{value(r.areaB)}</td><td>{value(r.areaC)}</td></tr>
          {measures.map(([key,name,unit])=><tr key={key}><td>{name}{unit?", "+unit:""}</td>{zones.map(z=><td key={z}>{value(r[key+z])}</td>)}</tr>)}
        </tbody>
      </table>
      <p>A · Харьцуулах цэг　 B · {r.placeB||"Хэсэг 1"}　 C · {r.placeC||"Хэсэг 2"}</p>
      <p>— Мэдээлэлгүй. Сорьцын утга нь зөвхөн хэмжсэн цэгт хамаарна. {r.depth&&"Дээжийн гүн "+r.depth+"."}</p>
      {r.note&&<p>{r.note}</p>}
      {r.fed&&<div className="ad-inset"><b>{r.product} · {value(r.rate)} кг/га</b>
        <div>{r.coverage} га / {field.ha} га · {r.method} {has(r.nitrogen)&&" · N "+r.nitrogen+"%"}</div></div>}
      <small>{Object.entries(stamps).filter(([key])=>r[key]).map(([key,label])=>label+" "+r[key]).join(" · ")}</small>
    </section>
    <section className="ad-box">
      <h3><CloudRain/> 5 хоногийн төлөв</h3>
      <p>{r.source||"Эх сурвалж оруулаагүй"} {r.start&&" · "+r.start}</p>
      <div className="ad-chart">{days.map(i=>{
        const mm=r["mm"+i];
        return <div key={i}>
          <b>{value(mm," мм")}</b>
          <div className="ad-bar"><i style={{height:has(mm)?mm/max*100+"%":0}}/></div>
          <strong>{day(r.start,i).slice(5)|| (i+1)+" дэх"}</strong>
          <small>{value(r["p"+i],"%")}</small>
          <small>{value(r["high"+i],"°")} / {value(r["low"+i],"°")}</small>
        </div>;
      })}</div>
      <p>Тунадас (мм) · Орох магадлал (%) · Их / бага (°C)</p>
      {!a.upcoming&&<p className="ad-warn">{a.forecast?"Энэ төлөвийг одоогийн зөвлөмжид ашиглаагүй.":"Төлөвийн мэдээлэл дутуу."}</p>}
      <div className="ad-inset">Төлөвийн нийлбэр <b>{value(a.total," мм")}</b>
        <div>Бодит тунадас <b>{value(r.rain," мм")}</b></div></div>
      {r.again&&<p>Давтан үзлэг · {r.again} · B чийг {value(r.nextWater,"%")} · B NDVI {value(r.nextNdvi)} · Шарлалт {value(r.nextArea," га")}</p>}
    </section>
  </div>;
}

function Report({field,r,now,demo,history=[]}) {
  const a=assess(r,field.ha,now);
  const [done,mark]=useState({});
  const metrics=[
    ["Анхны шарлалт",value(a.area," га"),has(a.area)?"Бүртгэсэн · "+round(a.area/field.ha*100)+"%":"Мэдээлэлгүй"],
    ["Өмнө өгсөн азот",value(a.n," кг/га"),has(a.n)?"Тооцоолсон":"Мэдээлэлгүй"],
    ["Тунадасны төлөв",value(a.total," мм"),a.forecast?"5 өдрийн нийлбэр":"Мэдээлэл дутуу"],
    [r.again?"Давтан үзлэг":"Бодит тунадас",r.again?value(r.nextArea," га"):value(r.rain," мм"),r.again?"Шарласан талбай":"Мэдээлэлгүй"]
  ];
  return <>
    <section className="ad-result" aria-live="polite">
      <div className="ad-over"><Sprout/> {demo?"ЖИШЭЭ":"ТАЛБАЙН ҮНЭЛГЭЭ"} · {now} {r.stage&&" · "+r.stage}</div>
      <h2>{a.title}</h2>
      <div>Шарлалтаар дангаар нь азотын дутагдлыг батлах боломжгүй. Тун тогтоохын өмнө агрономтой зөвлөөрэй.</div>
      <div className="ad-stats">{metrics.map(([label,num,tag])=><div key={label}><span>{label}</span><strong>{num}</strong><span>{tag}</span></div>)}</div>
    </section>
    <div className="ad-pair">
      <section className="ad-box">
        <h3><Eye/> Юу мэдэж байна вэ?</h3>
        <ul>{a.facts.map(s=><li key={s}>{s}</li>)}</ul>
        {!a.facts.length&&<p>Эхний мэдээллээ доорх хүснэгтээс шалгаарай.</p>}
        <h3 className="ad-warn"><CircleHelp/> Юу дутуу байна вэ?</h3>
        <p>{a.missing.length?a.missing.join(" · "):"Шалтгааныг батлах нэмэлт үзлэг, агрономын үнэлгээ хэрэгтэй."}</p>
      </section>
      <section className="ad-box">
        <h3><ClipboardList/> Газар дээр юу шалгах вэ?</h3>
        {a.checks.map(s=><label className="ad-check" key={s}><input type="checkbox" checked={!!done[s]} onChange={()=>mark({...done,[s]:!done[s]})}/><span>{s}</span></label>)}
        <small>Энэ удаагийн үзлэг · {Object.values(done).filter(Boolean).length} / {a.checks.length} шалгасан</small>
      </section>
    </div>
    <Evidence r={r} a={a} field={field}/>
    {history.length>0&&<details className="ad-box"><summary>Өмнөх үнэлгээ ({history.length})</summary>
      {history.map((h,i)=><p key={i}>{h.date} · {h.title} · Шарлалт {value(h.area," га")} · Төлөв {value(h.total," мм")} · Бодит {value(h.rain," мм")}</p>)}
    </details>}
    {!demo&&<Chat field={field} r={r} a={a} now={now}/>}
  </>;
}

export default function Advisor({fields,selected,setFields,crops,demo,setDemo,storageError,openSetup}) {
  const [index,choose]=useState(()=>Math.max(0,fields.findIndex(f=>f.id===selected || (!selected&&f.advisor))));
  const [editing,edit]=useState(false);
  React.useEffect(()=>edit(false),[demo]);
  const [scenario,pick]=useState(0);
  const f=fields[index];
  const field=demo?demoField:f&&{id:f.id,label:crops[f.crop].label,ha:f.ha};
  const saved=f?.advisor;
  const r=demo?{...example,...scenarios[scenario][1]}:saved?.record;
  const now=demo?r.again||"2026-06-18":today();
  const mismatch=!demo&&saved&&(saved.crop!==f.crop||saved.ha!==f.ha||saved.sown!==f.sown);
  function save(data) {
    const history=[...(saved?.history||[])];
    if(saved) {
      const a=assess(saved.record,saved.ha,saved.date);
      history.unshift({date:saved.date,title:a.title,area:saved.record.nextArea??a.area,total:a.total,rain:saved.record.rain});
    }
    const advisor={record:data,date:now,ha:f.ha,crop:f.crop,sown:f.sown,history:history.slice(0,20)};
    setFields(list=>list.map((row,i)=>i===index?{...row,advisor}:row));
    edit(false);
  }
  return <div className="advisor">
    <div className="ad-head">
      <div><h2><Sparkles/> AI агроном</h2><small>Нэг талбайн үзлэг, бордолт, тунадасны харьцуулалт</small></div>
      {!editing && <button onClick={()=>{setDemo(!demo);pick(0);}}>{demo?<><ArrowLeft/> Миний талбай</>:<><Eye/> 100 га жишээ үзэх</>}</button>}
    </div>
    {demo?<section className="ad-box ad-example">
      <h3><CalendarDays/> Угтаал · Буудай · 100 га</h3>
      <p>Жишээ өгөгдөл. Хувилбар сольж үзээрэй. Таны талбайд хадгалахгүй, Claude руу илгээхгүй.</p>
      <div className="ad-switch">{scenarios.map(([s],i)=><button key={s} aria-pressed={i===scenario} onClick={()=>pick(i)}>{s}</button>)}</div>
    </section>:<>
      <div className="ad-actions ad-pick">
        <MapPin/>
        {f?<select disabled={editing} aria-label="Талбай сонгох" value={index} onChange={e=>choose(+e.target.value)}>
          {fields.map((row,i)=><option key={i} value={i}>{row.id} · {crops[row.crop].short} · {row.ha} га {row.advisor?" · бүртгэлтэй":""}</option>)}
        </select>:<span>Талбай бүртгээгүй байна</span>}
        {!editing&&f&&<button className="ad-primary" onClick={()=>edit(true)}><Pencil/> {saved?"Мэдээлэл шинэчлэх":"Мэдээлэл оруулах"}</button>}
      </div>
      {storageError&&<p role="alert">Хөтөч дээр хадгалж чадсангүй. Хуудсыг хаавал өөрчлөлт алдагдана.</p>}
      {!editing&&!saved&&<section className="ad-box ad-empty">
        <Sprout/><h2>Эхлээд талбайгаа шалгаарай</h2>
        <p>Тохиргооны жишиг тоонуудыг хэмжилтэд оруулаагүй. Талбайн нэр, таримал, хэмжээ зөв бол анхны үзлэгээ бүртгээрэй.</p>
        <button onClick={openSetup}>Талбайн тохиргоо руу очих <ArrowRight/></button>
      </section>}
      {mismatch&&<p role="alert">Талбайн хэмжээ, таримал эсвэл тариалсан өдөр өөрчлөгдсөн байна. Өмнөх бүртгэлийг шалгаж шинэчилнэ үү.</p>}
      {editing&&<Editor field={field} record={saved?.record||{}} now={now} onSave={save} onClose={()=>edit(false)}/>}
    </>}
    {!editing&&!mismatch&&r&&<Report key={demo?"d"+scenario:"f"+index} field={field} r={r} now={now} demo={demo} history={demo?[]:saved.history}/>}
    {!demo&&saved&&!editing&&!storageError&&<small>Сүүлд шинэчилсэн · {saved.date} · Зөвхөн энэ хөтөч дээр хадгална. Жагсаалтыг шинээр үүсгэвэл тэмдэглэл арилна.</small>}
  </div>;
}
