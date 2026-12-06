/* ═══════════════════════  АЖИЛЧИД · САНХҮҮ — тооцооллын хөдөлгүүр  ═══════════════════════
   Цэвэр функцууд: state → цалин, үлдэгдэл, санхүүгийн тайлан. UI болон AI агент хоёулаа
   эндээс тооцоолно — агент тоог толгойдоо бодохгүй, эдгээр функцийн дүнг ашиглана. */
import { monthDates, parseYmd, ledger, shiftYm, makeDemo, newId, ymd } from "./store.js";

const R = Math.round;

// ХХОАТ-ын сарын хөнгөлөлт (орлогын шатлалаар) — тохиргоонд унтрааж болно
const PIT_CREDIT = [[500000, 20000], [1000000, 18000], [1500000, 16000], [2000000, 14000],
  [2500000, 12000], [3000000, 10000]];
export const pitCredit = (gross) => (PIT_CREDIT.find(([lim]) => gross <= lim) || [0, 0])[1];

// Сарын ажлын өдрийн норм (сарын цалинг хувааж бодох суурь)
export function normDaysFor(ym, st) {
  if (st.normDays > 0) return st.normDays;
  const six = Number(st.weekDays) === 6;
  return monthDates(ym).filter((d) => { const w = parseYmd(d).getDay(); return w !== 0 && (six || w !== 6); }).length;
}

const dayEq = (h, std) => (h > 0 ? Math.min(1, h / std) : 0);

/* Нэг ажилтны нэг сарын цаг бүртгэл */
export function workerMonth(s, w, ym) {
  const std = s.settings.stdHours || 8;
  let days = 0, hours = 0, ot = 0, worked = 0;
  for (const d of monthDates(ym)) {
    const e = s.att[d]?.[w.id];
    if (!e || !(e.h > 0)) continue;
    worked += 1; hours += e.h; days += dayEq(e.h, std); ot += Math.max(0, e.h - std);
  }
  return { worked, days: +days.toFixed(2), hours: +hours.toFixed(2), ot: +ot.toFixed(2) };
}

/* Нэг сарын цалингийн хүснэгт (өмнөх сарын үлдэгдэлгүй) */
export function payrollMonth(s, ym) {
  const st = s.settings, std = st.stdHours || 8, norm = normDaysFor(ym, st);
  const pay = s.pay[ym] || {};
  const rows = [];
  for (const w of s.workers) {
    const a = workerMonth(s, w, ym);
    const regH = a.hours - a.ot;
    let regular = 0, otRate = 0;
    if (w.payType === "hourly") { regular = regH * w.rate; otRate = w.rate; }
    else if (w.payType === "daily") { regular = a.days * w.rate; otRate = w.rate / std; }
    else if (w.payType === "monthly") { regular = (w.rate * a.days) / norm; otRate = w.rate / norm / std; }
    const otPay = st.otEnabled ? a.ot * otRate * st.otMult : w.payType === "hourly" ? a.ot * w.rate : 0;

    const pw = s.work.filter((x) => x.workerId === w.id && x.date.startsWith(ym));
    const piece = pw.reduce((t, x) => t + x.qty * (x.rate ?? (w.payType === "piece" ? w.rate : 0)), 0);
    const pieceQty = pw.reduce((t, x) => t + x.qty, 0);
    const mm = s.money.filter((x) => x.workerId === w.id && x.date.startsWith(ym));
    const sum = (k) => mm.filter((x) => x.kind === k).reduce((t, x) => t + x.amount, 0);
    const bonus = sum("bonus"), advance = sum("advance"), deduct = sum("deduct");

    const gross = R(regular) + R(otPay) + R(piece) + bonus;
    const taxed = !!w.insured;
    const ndsh = taxed ? R((gross * st.ndshEmp) / 100) : 0;
    const pit = taxed ? Math.max(0, R(((gross - ndsh) * st.pit) / 100 - (st.pitCredit ? pitCredit(gross) : 0))) : 0;
    const erNdsh = taxed ? R((gross * st.ndshEr) / 100) : 0;
    const net = gross - ndsh - pit - advance - deduct;
    const paid = (pay.paid?.[w.id] || []).reduce((t, x) => t + x.amount, 0);
    const active = gross || advance || deduct || paid || a.worked;
    if (!w.active && !active) continue;
    rows.push({ w, ...a, norm, regular: R(regular), otPay: R(otPay), piece: R(piece), pieceQty, bonus,
      gross, ndsh, pit, erNdsh, advance, deduct, net, paid, cost: gross + erNdsh });
  }
  return rows;
}

/* Өгөгдөл орсон хамгийн эртний сар */
export function firstYm(s) {
  let m = null;
  const take = (d) => { if (d && (!m || d.slice(0, 7) < m)) m = d.slice(0, 7); };
  Object.keys(s.att).forEach(take); s.work.forEach((x) => take(x.date)); s.money.forEach((x) => take(x.date));
  Object.keys(s.pay).forEach((k) => take(k + "-01"));
  return m;
}

/* Сарын цалин + өмнөх саруудын үлдэгдэл (carry). due = carry + net − paid */
export function payroll(s, ym) {
  const carry = {};
  const f = firstYm(s);
  if (f) for (let m = f; m < ym; m = shiftYm(m, 1)) {
    for (const r of payrollMonth(s, m)) carry[r.w.id] = (carry[r.w.id] || 0) + r.net - r.paid;
  }
  const rows = payrollMonth(s, ym).map((r) => ({ ...r, carry: carry[r.w.id] || 0 }));
  // Энэ сард хөдөлгөөнгүй ч өмнөх үлдэгдэлтэй ажилтныг харуулна
  for (const [wid, c] of Object.entries(carry)) {
    if (c === 0 || rows.some((r) => r.w.id === wid)) continue;
    const w = s.workers.find((x) => x.id === wid);
    if (w) rows.push({ w, worked: 0, days: 0, hours: 0, ot: 0, norm: normDaysFor(ym, s.settings), regular: 0,
      otPay: 0, piece: 0, pieceQty: 0, bonus: 0, gross: 0, ndsh: 0, pit: 0, erNdsh: 0, advance: 0, deduct: 0,
      net: 0, paid: 0, cost: 0, carry: c });
  }
  rows.forEach((r) => { r.due = r.carry + r.net - r.paid; });
  const tot = rows.reduce((t, r) => {
    for (const k of ["gross", "ndsh", "pit", "erNdsh", "advance", "deduct", "net", "paid", "carry", "due", "cost",
      "regular", "otPay", "piece", "bonus", "hours", "days"]) t[k] = (t[k] || 0) + r[k];
    return t;
  }, {});
  const taxDue = (tot.ndsh || 0) + (tot.erNdsh || 0) + (tot.pit || 0);
  const taxPaid = (s.pay[ym]?.tax || []).reduce((t, x) => t + x.amount, 0);
  return { ym, rows, tot, taxDue, taxPaid };
}

/* Ажилтны хуулга — сар бүрийн цалин, урьдчилгаа, олголт, үлдэгдэл */
export function workerStatement(s, wid) {
  const w = s.workers.find((x) => x.id === wid);
  if (!w) return null;
  const f = firstYm(s);
  const months = [];
  let bal = 0;
  if (f) for (let m = f; m <= ymd().slice(0, 7); m = shiftYm(m, 1)) {
    const r = payrollMonth(s, m).find((x) => x.w.id === wid);
    if (!r) continue;
    bal += r.net - r.paid;
    months.push({ ym: m, days: r.days, hours: r.hours, gross: r.gross, ndsh: r.ndsh, pit: r.pit, bonus: r.bonus,
      advance: r.advance, deduct: r.deduct, net: r.net, paid: r.paid, balance: bal });
  }
  const moves = [
    ...s.money.filter((x) => x.workerId === wid).map((x) => ({ date: x.date, kind: x.kind, amount: x.amount, note: x.note })),
    ...Object.entries(s.pay).flatMap(([ym, p]) => (p.paid?.[wid] || []).map((x) => ({ date: x.date, kind: "salary",
      amount: x.amount, note: ym + " сарын цалин" }))),
  ].sort((a, b) => (a.date < b.date ? -1 : 1));
  return { w, months, moves, balance: bal };
}

/* Санхүүгийн тайлан (мөнгөн гүйлгээний суурьтай) */
export function financeReport(s, from, to) {
  const L = ledger(s).filter((x) => x.date >= from && x.date <= to);
  const byIn = {}, byOut = {}, byMonth = {};
  let income = 0, expense = 0;
  for (const x of L) {
    const m = (byMonth[x.date.slice(0, 7)] ||= { in: 0, out: 0 });
    if (x.type === "in") { income += x.amount; byIn[x.cat] = (byIn[x.cat] || 0) + x.amount; m.in += x.amount; }
    else { expense += x.amount; byOut[x.cat] = (byOut[x.cat] || 0) + x.amount; m.out += x.amount; }
  }
  const months = [];
  for (let m = from.slice(0, 7); m <= to.slice(0, 7); m = shiftYm(m, 1)) {
    const v = byMonth[m] || { in: 0, out: 0 };
    months.push({ ym: m, in: v.in, out: v.out, net: v.in - v.out });
  }
  // Хугацааны цалингийн хуримтлал (accrual)
  const pr = { gross: 0, ndsh: 0, pit: 0, erNdsh: 0, net: 0, paid: 0, cost: 0, advance: 0 };
  for (const m of months) for (const r of payrollMonth(s, m.ym)) for (const k in pr) pr[k] += r[k];
  const sortObj = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([cat, amount]) => ({ cat, amount }));
  return { from, to, income, expense, net: income - expense, margin: income ? (income - expense) / income : null,
    byIn: sortObj(byIn), byOut: sortObj(byOut), months, payroll: pr, entries: L };
}

/* Нийт цалингийн өглөг (одоогийн байдлаар) */
export const owedNow = (s) => payroll(s, ymd().slice(0, 7)).tot.due || 0;

/* Жишээ өгөгдөл — эхний 2 сарын цалин, татварыг олгосон гэж тэмдэглэнэ */
export function demoState() {
  const s = makeDemo();
  const f = firstYm(s);
  for (let k = 0; k < 2; k++) {
    const ym = shiftYm(f, k);
    const P = payroll(s, ym);
    const date = `${shiftYm(ym, 1)}-05`;
    const pay = (s.pay[ym] ||= { paid: {}, tax: [] });
    for (const r of P.rows) if (r.due > 0) pay.paid[r.w.id] = [{ id: newId("s"), date, amount: r.due }];
    pay.tax.push({ id: newId("x"), date: `${shiftYm(ym, 1)}-10`, amount: P.taxDue });
  }
  return s;
}
