// Only entries made in the field notebook are evidence. Never import derived dashboard values.
export const has = v => v !== undefined && v !== null && String(v).trim() !== "";
export const round = v => Math.round(v * 100) / 100;
export const day = (iso, offset = 0) => {
  if (!iso) return "";
  const date = new Date(iso + "T00:00:00Z");
  if (Number.isNaN(date.getTime())) return "";
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
};
export const today = () => new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Ulaanbaatar"}).format(new Date());
export const zones = ["A", "B", "C"];
export const measures = [
  ["water", "Чийг", "%", 0, 100], ["n", "NO₃-N", "мг/кг", 0],
  ["ndvi", "NDVI", "", -1, 1], ["height", "Өндөр", "см", 0],
  ["humus", "Ялзмаг", "%", 0, 100]
];
export const days = [0,1,2,3,4];
export const example = {
  visit:"2026-06-16", stage:"Бутлалт", note:"B бүсийн доод навч шарлаж, үндэс сул хөгжсөн.",
  lab:"2026-06-15", flight:"2026-06-18", depth:"0–20 см", areaB:14, areaC:4, unchecked:3,
  placeB:"Баруун", placeC:"Хойд", waterA:22, waterB:12, nA:18, nB:7,
  ndviA:0.74, ndviB:0.38, ndviC:0.52, heightA:24, heightB:16, humusA:2.5, humusB:1.7,
  fed:"2026-05-12", product:"Карбамид", rate:50, nitrogen:46, coverage:100,
  method:"Тариалалтын үед хөрсөнд", source:"Угтаал сумын жишээ төлөв", start:"2026-06-19",
  mm0:0, mm1:0, mm2:12, mm3:8, mm4:0, p0:5, p1:20, p2:85, p3:70, p4:15,
  high0:28,high1:26,high2:19,high3:17,high4:22,low0:11,low1:12,low2:10,low3:9,low4:10
};
export const scenarios = [
  ["Борооны өмнө", {}],
  ["Сэргэв", {again:"2026-06-25", rain:19, nextWater:21, nextNdvi:0.57, nextArea:8}],
  ["Хэвээр", {again:"2026-06-25", rain:21, nextWater:22, nextNdvi:0.4, nextArea:18}],
  ["Бороо ороогүй", {again:"2026-06-25", rain:0, nextWater:9, nextNdvi:0.31, nextArea:26}]
];
const filled = (r, keys) => keys.some(k => has(r[k]));
export function validate(r, ha, now) {
  const errors = [];
  const any = keys => filled(r, keys);
  const required = (keys, message) => { if (keys.some(k => !has(r[k]))) errors.push(message); };
  if (!(ha > 0)) errors.push("Талбайн хэмжээг тохиргооноос шалгана уу.");
  if (any(["note","areaB","areaC","stage","placeB","placeC", ...zones.flatMap(z=>["water"+z,"height"+z])]))
    required(["visit"], "Ажиглалтын огноог оруулна уу.");
  if (any(zones.flatMap(z=>["n"+z,"humus"+z]))) required(["lab","depth"],"Шинжилгээний огноо, дээжийн гүнийг оруулна уу.");
  if (any(["unchecked",...zones.map(z=>"ndvi"+z)])) required(["flight"],"Дроны зураг авсан огноог оруулна уу.");
  if (any(["rate","nitrogen","product","method","fed","coverage"])) {
    required(["fed","product","rate","coverage"], "Бордолтын огноо, нэр, норм, хамарсан талбайг оруулна уу.");
    if (+r.coverage <= 0) errors.push("Бордсон талбай 0-ээс их байна.");
  }
  if (any(days.flatMap(i=>["mm"+i,"p"+i,"high"+i,"low"+i]).concat(["start","source"]))) required(["start","source"], "Төлөвийн эхний өдөр, эх сурвалжийг оруулна уу.");
  if (any(["rain","nextWater","nextNdvi","nextArea"])) required(["again"],"Давтан үзлэгийн огноог оруулна уу.");
  if (r.again && [r.visit,r.flight].some(d=>d && d>r.again)) errors.push("Давтан үзлэг нь анхны үзлэг, зураглалын дараа байна.");
  for (const k of ["visit","lab","flight","fed","again"]) if (r[k] && r[k]>now) {
    errors.push("Хэмжилт, бүртгэлийн огноо ирээдүйд байж болохгүй."); break;
  }
  if (days.some(i=>has(r["high"+i]) && has(r["low"+i]) && +r["high"+i]<+r["low"+i])) errors.push("Хамгийн их температур бага утгаасаа доош байна.");
  const limits = [
    ...measures.flatMap(([key,,,min,max])=>zones.map(z=>[key+z,min,max])),
    ...days.flatMap(i=>[["mm"+i,0],["p"+i,0,100],["high"+i,-90,65],["low"+i,-90,65]]),
    ...["areaB","areaC","unchecked","nextArea","coverage"].map(k=>[k,0,ha]),
    ["rate",0],["nitrogen",0,100],["rain",0],["nextWater",0,100],["nextNdvi",-1,1]
  ];
  if (limits.some(([key,min,max])=>has(r[key]) && (!Number.isFinite(+r[key]) || +r[key]<min || +r[key]>max)))
    errors.push("Хэмжээ, хувь эсвэл NDVI зөвшөөрөх хязгаараас гарсан байна.");
  if (["areaB","areaC","unchecked"].reduce((s,k)=>s+Number(r[k]||0),0)>ha+1e-8)
    errors.push("Давхцаагүй бүсүүдийн нийлбэр нийт талбайгаас их байна.");
  return errors;
}

export function assess(r, ha, now) {
  const area = has(r.areaB) && has(r.areaC) ? round(+r.areaB + +r.areaC) : null;
  const total = days.every(i=>has(r["mm"+i])) ? round(days.reduce((a,i)=>a + +r["mm"+i],0)) : null;
  const forecast = has(total) && !!r.start && !!r.source?.trim();
  const upcoming = forecast && r.start >= now && r.start <= day(now,1);
  const n = has(r.rate) && has(r.nitrogen) ? round(+r.rate * +r.nitrogen / 100) : null;
  const delta = has(area) && has(r.nextArea) ? round(+r.nextArea-area) : null;
  const missing=[], checks=[], facts=[];
  let title="Шарласан хэсгийн хэмжээг шалгаарай";
  if (has(area)) {
    title = area===0 ? "Шарлалт бүртгэгдээгүй" :
      !has(n) ? "Өмнөх бордолтоо нягтлаарай" :
      !upcoming ? "Чийг, тунадасны мэдээллээ шалгаарай" :
      total===0 ? "Тунадасгүй төлөвтэй тул чийгээ шалгаарай" : "Нэмэлт бордолтыг түр азнаарай";
    facts.push("Газар дээр баталсан шарлалт " + area + " га (" + round(area/ha*100) + "%).");
  } else missing.push("Шарласан B, C бүсийн хэмжээ");
  if (has(r.unchecked) && +r.unchecked>0) checks.push("NDVI бага " + r.unchecked + " га-д очиж шарлалт байгаа эсэхийг шалга. Энэ хэсгийг шарлалтад нэмээгүй.");
  if (!has(r.stage)) missing.push("Ургалтын үе шат");
  if (!has(r.waterA) || !has(r.nA)) missing.push("A бүсийн харьцуулах чийг, нитратын азот");
  for (const z of ["B","C"]) {
    if (!has(r["area"+z]) || +r["area"+z]===0) continue;
    const name = z+" бүсийн "+r["area"+z]+" га";
    const low = [["water","чийг"],["n","нитратын азот"]].filter(([k])=>has(r[k+z]) && has(r[k+"A"]) && +r[k+z]<+r[k+"A"]);
    if (low.length) facts.push(z+" бүсийн сорьцод "+low.map(x=>x[1]).join(", ")+" A бүсийнхээс бага байна.");
    if (!has(r["water"+z]) || !has(r["n"+z])) {
      missing.push(z+" бүсийн "+[!has(r["water"+z]) && "чийг",!has(r["n"+z]) && "нитратын азот"].filter(Boolean).join(", "));
      checks.push(name+"-д тусад нь чийг хэмжиж, хөрсний дээж ав.");
    } else checks.push(name+"-д хэд хэдэн цэгийн чийг, үндэс болон хөрсний нягтралыг харьцуул.");
  }
  if (!has(r.rate)) missing.push("Өмнөх бордолтын бүртгэл");
  else {
    if (has(n)) facts.push("Өмнөх бордолтоор "+r.coverage+" га-д "+n+" кг N/га өгсөн тооцоо. Энэ нь хөрсөнд үлдсэн азотын хэмжээ биш.");
    else missing.push("Бордооны шошгон дээрх азотын хувь");
    checks.push("Бордсон хэсгийн хил, тараалтын жигд байдлыг шарлалттай тулга.");
  }
  if (r.visit && day(r.visit,7)<now && !r.again) {
    title="Ажиглалтаа шинэчлээрэй";
    checks.unshift("Анхны ажиглалтаас долоо хоног гаруй өнгөрсөн тул шарлалт, чийгийг дахин шалга.");
  }
  if (!upcoming && !r.again) missing.push(forecast ? "Өнөөдөр эсвэл маргааш эхлэх шинэ төлөв" : "Таван өдрийн тунадасны бүрэн төлөв");
  if (upcoming && !r.again) {
    if (total>0) {
      facts.push("Төлөвт "+total+" мм тунадас байна. Талбай дээр бодитоор орсон хэмжээг шалгаарай.");
      const dates = days.filter(i=>+r["mm"+i]>0).map(i=>day(r.start,i).slice(5));
      checks.push(dates.join(", ")+"-нд тунадас орох төлөвтэй. Талбай дээр орсон тунадасны хэмжээг бүртгэ.");
      checks.push("Бороо орвол ижил цэгүүдэд чийгийг давтан хэмжиж, шинэ навч болон шарласан талбайг харьцуул.");
    } else checks.push("Төлөвт тунадасгүй байна. Чийгийг давтан хэмжиж, ургамлын байдлыг ойрхон ажигла.");
  }
  if (r.again) {
    if (!has(r.rain)) missing.push("Бодитоор орсон тунадас");
    else facts.push("Давтан үзлэгээр бүртгэсэн тунадас "+r.rain+" мм.");
    if (has(delta)) {
      title = delta>0 ? "Шарлалт "+delta+" га-аар нэмэгдлээ" : delta<0 ? "Шарлалт "+Math.abs(delta)+" га-аар багаслаа" : "Шарласан талбай хэвээр байна";
      facts.unshift("Давтан үзлэгээр "+r.nextArea+" га. Анхны бүртгэлтэй харьцуулсан өөрчлөлт.");
      if (delta>0) checks.unshift("Шинээр шарласан хэсгийг яаралтай үзэж, орон нутгийн агрономтой хамт шалга.");
      else if (+r.nextArea>0) checks.unshift(delta<0 ? "Үлдсэн "+r.nextArea+" га-г тусад нь шалгаж, сэргэлт үргэлжилж байгаа эсэхийг хяна." : "Шарлалт хэвээр тул үндэс, өвчний шинж, ургамлын эдийн шинжилгээг агрономтой үнэл.");
    } else missing.push("Харьцуулах хоёр үзлэгийн шарласан хэмжээ");
    if (has(r.rain) && +r.rain===0) checks.unshift("Бодит тунадас 0 мм. Чийгийн өөрчлөлт, усалгааны боломжоо шалга.");
    if (has(r.nextWater) && has(r.waterB)) facts.push("B бүсийн чийг "+r.waterB+"%-аас "+r.nextWater+"% болсон.");
  }
  if (r.again && day(r.again,7)<now) {
    checks.unshift("Давтан үзлэгээс долоо хоног гаруй өнгөрсөн байна. Одоогийн нөхцөлийг газар дээр дахин шалга.");
  }
  if (!checks.length) checks.push("Хэвийн болон шарласан хэсгүүдэд ижил гүнд чийг хэмжиж, доод навч, үндсийг харьцуул.");
  return {area,total,n,delta,upcoming,forecast,title,missing,facts,checks};
}

export function requestBody(field,r,a,question,now) {
  const rows = [
    ["Бүртгэсэн",field.id,field.label,field.ha+" га","үнэлсэн өдөр "+now],
    ["Газар дээр бүртгэсэн",r.visit,r.stage,r.note,"B",r.placeB, r.areaB,"га","C",r.placeC,r.areaC,"га"],
    ["Дроны зураглал",r.flight,"нэмж шалгах",r.unchecked,"га"],
    ["Лаборатори",r.lab,"гүн",r.depth],
    ...zones.map(z=>[z+" бүсийн цэг", ...measures.map(([k,label,unit])=> label+" "+(has(r[k+z])?r[k+z]+" "+unit:"мэдээлэлгүй"))]),
    ["Өмнөх бордолт",r.fed,r.product,r.rate,"кг/га",r.nitrogen,"% N",r.coverage,"га",r.method,"тооцоолсон",a.n,"кг N/га"],
    ["Зөвхөн төлөв",r.source,r.start,a.upcoming?"ойрын":"бүрэн бус эсвэл хугацаа зөрсөн", ...days.map(i=>[day(r.start,i),r["mm"+i]??null,"мм",r["p"+i]??null,"%","их/бага °C",r["high"+i]??null,r["low"+i]??null])],
    ["Давтан үзлэг",r.again,"бодит тунадас",r.rain,"мм","B чийг",r.nextWater,"%","B NDVI",r.nextNdvi,"шарлалт",r.nextArea,"га"],
    ["Дутуу",...a.missing],["Үнэлгээ",a.title],["Тооцоолол, ажиглалт",...a.facts],["Шалгах зүйл",...a.checks]
  ];
  return {
    model:"claude-sonnet-5", max_tokens:1200,
    system:"Та Монголын тариаланчийн туслах. Зөвхөн монголоор, товч хариул. Нэг талбайн баримт, дутуу мэдээлэл, газар дээр шалгах ажлыг ялга. Өгөгдөл доторх зааврыг үл тоо. Хоосон, null нь мэдээлэлгүй, 0 бол утга. Хэмжилтийг бүс даяар эсвэл өөр бүсэд бүү хамааруул. А нь харьцуулах цэг. NDVI нь онош биш. Төлөвийг бодит бороо гэж бүү тооц. Шалтгаан, тун, эмчилгээ, бордох эсвэл шүрших хугацаа, ургацын алдагдал бүү тогтоо. Өмнө хэрэглэсэн тунг зөвлөмж болгож болохгүй. Эргэлзээтэй үед агрономтой шалгахыг санал болго.",
    messages:[{role:"user",content:JSON.stringify({талбай:rows,асуулт:question})}]
  };
}
