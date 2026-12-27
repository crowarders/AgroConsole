import assert from 'node:assert/strict';
import {assess,validate,requestBody,example,scenarios,day,today} from './assessment.mjs';
import test from 'node:test';

test("sample 100 ha, then three field follow-ups",()=>{
  for(const [i,[,extra]] of scenarios.entries()){
    const r={...example,...extra}, now=r.again||"2026-06-18";
    assert.deepEqual(validate(r,100,now),[]);
    const a=assess(r,100,now);
    assert.equal(a.n,23);
    assert.equal(a.area,18);
    assert.equal(a.total,20);
    assert.equal(a.delta,[null,-10,0,8][i]);
    assert.equal(a.upcoming,i===0);
  }
});
test("no seed or derived measurements, or other fields, in chat",()=>{
  const field={id:"Т-1",ha:100,label:"Буудай",weed:25,ndvi:0.65,moist:50,recN:60,lat:49.66};
  const body=requestBody(field,{},assess({},100,today()),"Үзлэг",today());
  assert.doesNotMatch(body.messages[0].content,/0\.65|49\.66|N-дутагдал|чийг 50|хог 25/);
  assert.match(body.messages[0].content,/мэдээлэлгүй/);
});
test("missing, rainfall of zero, and stale forecast are distinct",()=>{
  const clear={...example,mm2:0,mm3:0,rain:0,again:"2026-06-23",nextArea:0};
  assert.equal(assess(clear,100,"2026-06-23").total,0);
  assert.equal(assess(clear,100,"2026-06-23").delta,-18);
  assert.equal(assess({...clear,mm1:""},100,"2026-06-18").total,null);
  assert.equal(assess({...example,areaC:undefined},100,"2026-06-18").area,null);
  assert.equal(assess(example,100,"2026-06-22").upcoming,false);
  assert.equal(day("2026-12-31",1),"2027-01-01");
});
test("invalid observations and missing provenance",()=>{
  for (const patch of [{areaB:98},{waterA:101},{ndviB:-1.01},{rate:-1},{coverage:0},{coverage:101},{lab:""},{flight:""},{visit:""},{source:""},{p0:101},{again:"2026-01-01"},{rain:0},{fed:"2027-01-01"}]) {
    assert.ok(validate({...example,...patch},100,"2026-06-18").length,JSON.stringify(patch));
  }
});
test("temperature, forecast and observation dates affect guidance",()=>{
  assert.ok(validate({...example,low0:30},100,"2026-06-18").length);
  assert.match(assess(example,100,"2026-06-18").title,/түр азна/);
  assert.match(assess({...example,mm2:0,mm3:0},100,"2026-06-18").title,/Тунадасгүй/);
  assert.match(assess(example,100,"2026-06-25").title,/шинэчлээрэй/);
});
