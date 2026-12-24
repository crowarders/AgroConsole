import React,{useEffect,useRef,useState} from 'react';
import {MapPin, Upload, ScanLine, Download} from 'lucide-react';
import {exampleNDVI,loadNDVI} from './ndvi-analysis.mjs';
import './ndvi-scout.css';

const checks=[
 ['Хог ургамал','RGB зураг дээр мөр хоорондын ургалтыг хар. Талбай дээр төрөл, нягтыг тоол. NDVI өндөр хэсэг ч хог ургамалтай байж болно.'],
 ['Өвчин','Өөрчлөлттэй бүс болон хэвийн бүсээс навч, иш, түрүүний ойрын зураг ав. Шаардлагатай бол агрономичоор баталгаажуул.'],
 ['Чийгийн дутагдал','Сул болон хэвийн бүсийн үндэс орчмын хөрсний чийгийг ижил гүнд хэмжиж, бороо ба усалгааны түүхтэй тулга.'],
 ['Шавж','Сул хэсгийн зах ба дотроос ургамал үзэж, шавж болон гэмтлийн тоо, тархалтыг бүртгэ.'],
 ['Шим тэжээлийн дутагдал','NDRE давхарга байвал харьцуул. Сул ба хэвийн хэсгээс хөрс, ургамлын тусдаа сорьц авч шинжлүүл.'],
];
const num=(v,n=2)=>v.toFixed(n);
function MapView({data,zone}){
 const canvas=useRef(null);
 useEffect(()=>{
  const el=canvas.current,c=el?.getContext('2d');if(!c)return;
  const {width:w,height:h,values,zones}=data, px=c.createImageData(w,h);
  values.forEach((v,i)=>{
   const ref=Math.max(0,Math.min(1,(v+0.1)/0.95)), x=i*4;
   px.data.set(Number.isNaN(v)?[31,50,45,255]:[Math.round(192-ref*131),Math.round(121+ref*65),Math.round(73+ref*45),255],x);
  });
  for(const z of zones)for(const i of z.cells)px.data.set(z.id===zone?.id?[255,216,110,255]:[229,136,65,255],i*4);
  c.putImageData(px,0,0);
 },[data,zone]);
 return <div className="ndv-map" style={{aspectRatio:data.width+'/'+data.height}}>
   <canvas ref={canvas} width={data.width} height={data.height} role="img" aria-label="NDVI газрын зураг. Шалгах бүсүүд шар, улбар өнгөтэй." />
   {zone&&<span aria-hidden="true" className="ndv-pin" style={{left:100*zone.x/data.width+'%',top:100*zone.y/data.height+'%'}}>{zone.id}</span>}
 </div>;
}
function download(zones,demo){
 const csv=['zone,estimated_area_ha,mean_ndvi,below_field_median,latitude,longitude',...zones.map(z=>[
 z.id,num(z.ha,4),num(z.mean,4),num(z.gap,4),!demo&&Number.isFinite(z.lat)?num(z.lat,6):'',!demo&&Number.isFinite(z.lng)?num(z.lng,6):''].join(','))].join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=demo?'DEMO-ndvi-zones.csv':'ndvi-scouting-zones.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export default function NdviScout(){
 const [data,setData]=useState(null),[name,setName]=useState(''),[demo,setDemo]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[id,setId]=useState(1);
 const select=useRef(null); const selected=data?.zones.find(z=>z.id===id);
 const showDemo=()=>{setData(exampleNDVI());setDemo(true);setName('Жишиг өгөгдөл');setId(1);setError('');};
 async function importFile(e){
  const file=e.target.files?.[0]; e.target.value=''; if(!file)return;
  setBusy(true); setError(''); setData(null); setName('');
  try{setData(await loadNDVI(file));setName(file.name);setDemo(false);setId(1);}
  catch(err){const msg=String(err?.message||'');setError(/[А-Яа-яӨөҮүЁё]/.test(msg)?msg:'GeoTIFF-ийг уншиж чадсангүй. DJI Terra-ийн тоон NDVI файлаа UTM GeoTIFF-ээр дахин экспортлоно уу.');}
  finally{setBusy(false);}
 }
 return <section className="ndv-shell" aria-label="Талбайн NDVI шинжилгээ">
   <div className="ndv-intro">
    <span className="ndv-kicker"><ScanLine size={15}/> АГРОДРОН · ТАЛБАЙН ШИНЖИЛГЭЭ</span>
    <h2>Дроны NDVI газрын зураг</h2>
    <p>Нэг талбайн TIFF зургаас бусад хэсгээсээ сул ургалттай бүсийг олж, ойролцоогоор хэдэн га байгааг хэмжинэ. NDVI нь шалтгааны онош биш.</p>
    <div className="ndv-actions">
     <input ref={select} aria-label="Тоон NDVI GeoTIFF файл" type="file" accept=".tif,.tiff,image/tiff" hidden onChange={importFile} disabled={busy}/>
     <button className="ndv-primary" onClick={()=>select.current.click()} disabled={busy}><Upload size={16}/> NDVI GeoTIFF оруулах</button>
     <button onClick={showDemo} disabled={busy}>Жишээ үзэх</button>
    </div>
    <small>DJI Terra → index_map → тоон NDVI (.tif), WGS 84 / UTM. Нэг талбайн хилээр тайрсан, 180 МБ хүртэлх файл. Файл сервер рүү илгээгдэхгүй.</small>
    {busy&&<p role="status">Газрын зургийг уншиж, шалгах бүсүүдийг тооцоолж байна…</p>}
    {error&&<p role="alert" className="ndv-error">{error}</p>}
   </div>
   {data&&<div className="ndv-result">
    <div className="ndv-resulthead" role="status"><strong>{name}</strong>{demo?' • бодит талбай биш':''}</div>
    <div className="ndv-stats">
     <div><small>Хэмжилттэй талбай</small><b>{num(data.validHa)} га</b></div>
     <div><small>Шалгах нийт талбай</small><b>{num(data.checkHa)} га</b></div>
     <div><small>Шалгах бүс</small><b>{data.zones.length}</b></div>
     <div><small>NDVI медиан</small><b>{num(data.center)}</b></div>
    </div>
    <div className="ndv-grid">
     <div><MapView data={data} zone={selected}/><p className="ndv-legend">● Шар: сонгосон бүс · Улбар: бусад шалгах бүс · Бараан: хэмжилтгүй</p></div>
     <div>
      <h3>Эхэлж очиж шалгах бүсүүд</h3>
      <p>Талбайн медианаас мэдэгдэхүйц доогуур, залгаа хэсгүүдийг хэмжээ ба зөрүүгээр эрэмбэлэв.</p>
      {data.zones.length===0?<p>Тод ялгарах бүс илрээгүй. Энэ нь бүх талбай эрүүл гэсэн баталгаа биш.</p>:
        <div className="ndv-zones">{data.zones.map(z=><button key={z.id} aria-pressed={z.id===id} onClick={()=>setId(z.id)}>Бүс {z.id} · {num(z.ha)} га · NDVI {num(z.mean)}</button>)}</div>}
      {selected&&!demo&&<p className="ndv-coords"><MapPin size={16}/> GPS: {num(selected.lat,6)}, {num(selected.lng,6)}</p>}
      {data.zones.length>0&&<button className="ndv-export" onClick={()=>download(data.zones,demo)}><Download size={15}/> Шалгах бүсүүдийг CSV-ээр авах</button>}
     </div>
    </div>
    <p className="ndv-caveat">{data.sampled?'Том зурагт цөөн цэгээр тоймлосон тул га ба координатыг ойролцоогоор харуулна. ':''}Тооцоо зөвхөн зурагт хэмжилттэй хэсгийг хамарна. Газрын зурагт талбайн гаднах хэсэг үлдвэл дүн гажна.</p>
    <div className="ndv-guide"><h3>Ургац бууруулж буй шалтгааныг газар дээр нь ялгах</h3><p>Эхний бүсийг ойролцоох хэвийн хэсэгтэй харьцуулж үз. Хэмжилтгүй үед бодис, бордооны тун эсвэл ургацын өсөлтийн хувь тооцохгүй.</p>
    {checks.map(([label,tip])=><details key={label}><summary>{label}</summary><p>{tip}</p></details>)}
    </div>
   </div>}
 </section>;
}
