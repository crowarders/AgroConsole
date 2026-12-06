/* ═══════════════════════  AI НЯГТЛАН — Claude tool-use агент  ═══════════════════════
   Өгөгдөл хөтчид (localStorage) байгаа тул агентын давталт хөтөч дотор явагдана:
   /api/chat (сервер талын прокси, API түлхүүр нуугдана) → Claude хэрэгсэл дуудна →
   execTool() state-г өөрчилнө → tool_result буцаана → Claude дуусах хүртэл давтана.
   Бүх тоо, нийлбэрийг calc.js тооцдог — загвар толгойдоо бодохгүй. */
import {
  CATS, PAY_TYPES, MONEY_KINDS, WD_FULL, ymd, isYmd, isYm, addDays, parseYmd, newId, nextWorkerId,
  ledger, curYm,
} from "./store.js";
import { payroll, financeReport, workerStatement, workerMonth } from "./calc.js";

export const MODEL = "claude-opus-5-5";
const ALL_CATS = [...CATS.in, ...CATS.out];
const fmtT = (n) => Math.round(n).toLocaleString("en-US") + "₮";

/* ─────────────  Хэрэгслүүдийн тодорхойлолт  ───────────── */
const S = (type, description, extra = {}) => ({ type, description, ...extra });
const obj = (properties, required) => ({ type: "object", properties, required, additionalProperties: false });

export const TOOLS = [
  { name: "list_workers",
    description: "List workers with id, role, pay type, rate, insurance flag and this month's days/hours. Use when the roster in [Контекст] is not enough.",
    input_schema: obj({ include_inactive: S("boolean", "Also list inactive (released) workers") }, []) },
  { name: "add_worker",
    description: "Register a new worker. pay_type: monthly=сарын цалин (rate ₮/month), daily=өдрийн хөлс (₮/day), hourly=цагийн хөлс (₮/hour), piece=гүйцэтгэлээр (₮ per unit, e.g. per га or тн).",
    input_schema: obj({
      name: S("string", "Full name as the user calls them"),
      role: S("string", "Job, e.g. Тракторчин, Комбайнчин, Жолооч, Механик, Туслах ажилчин, Харуул, Тогооч"),
      pay_type: S("string", "Pay basis", { enum: Object.keys(PAY_TYPES) }),
      rate: S("number", "Rate in ₮ for the pay type"),
      piece_unit: S("string", "Unit for piece pay, e.g. га, тн, рейс"),
      insured: S("boolean", "Withhold social insurance (НДШ) and income tax (ХХОАТ). Default false for casual/seasonal workers."),
      phone: S("string", "Phone"),
      start_date: S("string", "YYYY-MM-DD"),
    }, ["name", "pay_type", "rate"]) },
  { name: "update_worker",
    description: "Change a worker's details. Set active=false to release (чөлөөлөх) a worker; history is kept.",
    input_schema: obj({
      worker_id: S("string", "Worker id, e.g. w3"),
      name: S("string", "New name"), role: S("string", "New role"),
      pay_type: S("string", "New pay basis", { enum: Object.keys(PAY_TYPES) }),
      rate: S("number", "New rate ₮"), piece_unit: S("string", "Unit for piece pay"),
      insured: S("boolean", "Withhold НДШ/ХХОАТ"), phone: S("string", "Phone"),
      active: S("boolean", "false = released"),
    }, ["worker_id"]) },
  { name: "record_attendance",
    description: "Set hours worked (overwrites existing) for one or more workers on a date or an inclusive date range. hours=0 removes the entry. Hours above the standard day are overtime automatically. For a full day without stated hours use the standard day length from [Контекст].",
    input_schema: obj({
      date_from: S("string", "YYYY-MM-DD"),
      date_to: S("string", "YYYY-MM-DD, inclusive; omit for a single day"),
      skip_weekdays: S("array", "Weekdays to skip within a range: 0=Ням, 1=Даваа … 6=Бямба", { items: { type: "integer" } }),
      entries: S("array", "Workers and their hours per day", { items: obj({
        worker_id: S("string", "Worker id"), hours: S("number", "Hours per day, 0–24"), note: S("string", "Optional note"),
      }, ["worker_id", "hours"]) }),
    }, ["date_from", "entries"]) },
  { name: "record_piece_work",
    description: "Record output for piece-rate pay (e.g. хураасан/хагалсан га, тээвэрлэсэн тн). rate defaults to the worker's piece rate; required if the worker is not on piece pay.",
    input_schema: obj({
      date: S("string", "YYYY-MM-DD"), worker_id: S("string", "Worker id"),
      quantity: S("number", "Amount of output"), unit: S("string", "га, тн, рейс …"),
      rate: S("number", "₮ per unit (optional override)"), note: S("string", "Field or task, e.g. А-2 хураалт"),
    }, ["date", "worker_id", "quantity", "unit"]) },
  { name: "record_money",
    description: "Record money for a worker: advance = урьдчилгаа / авсан мөнгө (cash already handed over, deducted from salary); bonus = урамшуулал, нэмэгдэл (added to gross pay); deduct = суутгал (meals, fines, damages; reduces pay).",
    input_schema: obj({
      date: S("string", "YYYY-MM-DD"), worker_id: S("string", "Worker id"),
      kind: S("string", "Type", { enum: Object.keys(MONEY_KINDS) }),
      amount: S("number", "Amount ₮, positive"), note: S("string", "Reason"),
    }, ["date", "worker_id", "kind", "amount"]) },
  { name: "record_transaction",
    description: "Record a farm income or expense that is NOT worker pay (wages, advances and payroll taxes flow into finance automatically).",
    input_schema: obj({
      date: S("string", "YYYY-MM-DD"),
      type: S("string", "income or expense", { enum: ["income", "expense"] }),
      category: S("string", "Category. Income: " + CATS.in.join("; ") + ". Expense: " + CATS.out.join("; "), { enum: ALL_CATS }),
      amount: S("number", "Amount ₮, positive"),
      note: S("string", "What it was: item, quantity, counterparty"),
      field: S("string", "Field code if tied to one, e.g. А-2"),
    }, ["date", "type", "category", "amount"]) },
  { name: "mark_salary_paid",
    description: "Record that salary was paid out. Amount defaults to everything the worker is owed up to that month (including earlier balance). worker_id='all' pays every worker with a positive balance for the month.",
    input_schema: obj({
      month: S("string", "Payroll month YYYY-MM"), worker_id: S("string", "Worker id or 'all'"),
      amount: S("number", "Amount paid ₮ (optional)"), date: S("string", "Payment date YYYY-MM-DD (default today)"),
    }, ["month", "worker_id"]) },
  { name: "record_tax_payment",
    description: "Record that the month's social insurance (НДШ, employee + employer) and income tax (ХХОАТ) were paid to the state. Amount defaults to the unpaid remainder.",
    input_schema: obj({
      month: S("string", "Payroll month YYYY-MM"), amount: S("number", "Amount ₮ (optional)"),
      date: S("string", "YYYY-MM-DD (default today)"),
    }, ["month"]) },
  { name: "delete_entry",
    description: "Delete one entry by id (ids come from list_entries or earlier tool results). To clear attendance use record_attendance with hours=0.",
    input_schema: obj({
      entry_type: S("string", "Kind of entry", { enum: ["money", "transaction", "piece_work", "salary_payment", "tax_payment"] }),
      entry_id: S("string", "Entry id"),
    }, ["entry_type", "entry_id"]) },
  { name: "list_entries",
    description: "List recorded entries with ids, newest first, for checking, answering questions or deleting.",
    input_schema: obj({
      entry_type: S("string", "money = advances/bonuses/deductions; transaction = farm income/expense (manual); piece_work; payments = salary & tax payments; ledger = full cash ledger incl. automatic payroll lines",
        { enum: ["money", "transaction", "piece_work", "payments", "ledger"] }),
      date_from: S("string", "YYYY-MM-DD"), date_to: S("string", "YYYY-MM-DD"),
      worker_id: S("string", "Filter by worker"), limit: S("integer", "Max rows (default 50)"),
    }, ["entry_type"]) },
  { name: "get_timesheet",
    description: "Hours per day for a month (табель): per worker the hours on each day, days, total hours, overtime.",
    input_schema: obj({ month: S("string", "YYYY-MM"), worker_id: S("string", "Optional single worker") }, ["month"]) },
  { name: "calculate_payroll",
    description: "Payroll for a month: per worker base, overtime, piece pay, bonus, gross, НДШ, ХХОАТ, advances, deductions, net, earlier balance, paid, still owed; plus totals and taxes due.",
    input_schema: obj({ month: S("string", "YYYY-MM") }, ["month"]) },
  { name: "worker_statement",
    description: "One worker's history: per-month earnings, advances, payments and running balance (positive = farm owes the worker, negative = worker owes the farm).",
    input_schema: obj({ worker_id: S("string", "Worker id") }, ["worker_id"]) },
  { name: "finance_report",
    description: "Cash-basis financial report for a period: income and expense by category, per-month totals, net profit, margin, and payroll accrual (gross, taxes, employer НДШ).",
    input_schema: obj({ date_from: S("string", "YYYY-MM-DD"), date_to: S("string", "YYYY-MM-DD") }, ["date_from", "date_to"]) },
];

export const SYSTEM = `Чи «АгроКонсол»-ын AI нягтлан. Монголын газар тариалангийн аж ахуйд (улаан буудай, рапс) ажилчдын цаг бүртгэл, цалин, урьдчилгаа (авсан мөнгө), орлого зарлагыг хөтөлж, санхүүгийн тайлан гаргана.

Ажиллах зарчим:
- Өгөгдлийг зөвхөн хэрэгслээр бүртгэж, уншина. Цалин, нийлбэр, ашгийг толгойдоо бүү бод — calculate_payroll, worker_statement, finance_report, get_timesheet-ийн дүнг ашигла.
- Хэрэглэгчийн мессеж бүрт [Контекст] хэсэг ирнэ: өнөөдрийн огноо, хэвийн ажлын цаг, ажилчдын жагсаалт (id-тай). Нэрийг id-тай тааруул. Нэр давхцах, тодорхойгүй бол асуу. Жагсаалтад байхгүй хүнийг цалингийн төрөл, үнэлгээ нь тодорхой бол нэмээд бүртгэ, тодорхойгүй бол асуу.
- Огноо: «өнөөдөр», «өчигдөр», «уржигдар», «даваа гаригт», «энэ сар», «өнгөрсөн сар» зэргийг контекстийн огноогоор тооцно. Он заагаагүй бол одоогийн он.
- Мөнгө төгрөгөөр: «200 мянга» = 200000, «1.5 сая» = 1500000, «2 сая 300» = 2300000.
- «Авсан мөнгө», «урьдчилгаа», ажилтны авсан зээл → record_money kind=advance. Урамшуулал, шагнал → bonus. Хоолны мөнгө, торгууль, эвдрэл → deduct.
- Фермийн орлого, зардлыг (шатахуун, сэлбэг, үр, ургац зарсан г.м.) record_transaction-оор бүртгэ. Ажилчдын цалин, урьдчилгаа, НДШ-ийг record_transaction-оор бүү давхар бүртгэ — санхүүд автоматаар ордог.
- Зураг, баримт (табель, баримт, тэмдэглэл) ирвэл уншиж бүртгэ. Уншиж ядсан нүд, дүнг таамаглахгүй — тусад нь жагсааж асуу.
- Олон бичлэг устгах, ажилтныг чөлөөлөх, цалин олгосон гэж тэмдэглэхийг хэрэглэгч шууд хүсээгүй бол эхлээд баталгаажуул.
- Бүртгэсний дараа юу бүртгэснээ (огноо, хүн, цаг/дүн) товч батал. Тайланд гол дүнг markdown хүснэгтээр, дараа нь 2–4 мөр дүгнэлт, анхаарах зүйлийг бич.
- Монгол хэлээр, товч, тодорхой хариул.`;

/* Мессеж бүрийн эхэнд нэмэгдэх контекст — огноо ба ажилчдын жагсаалт */
export function contextBlock(s) {
  const today = ymd();
  const ym = curYm();
  const rows = s.workers.filter((w) => w.active).map((w) => {
    const pt = PAY_TYPES[w.payType];
    const unit = w.payType === "piece" ? `₮/${w.pieceUnit || "нэгж"}` : pt.unit;
    return `${w.id} · ${w.name} · ${w.role || "—"} · ${pt.label} ${fmtT(w.rate).replace("₮", "")}${unit}${w.insured ? " · НДШ" : ""}`;
  });
  const inactive = s.workers.filter((w) => !w.active).map((w) => `${w.id} ${w.name}`);
  return `[Контекст]\nӨнөөдөр: ${today}, ${WD_FULL[parseYmd(today).getDay()]} гараг. Одоогийн сар: ${ym}. ` +
    `Хэвийн ажлын өдөр: ${s.settings.stdHours} цаг.\n` +
    (rows.length ? `Идэвхтэй ажилчид (id · нэр · албан тушаал · цалин):\n${rows.join("\n")}` : "Ажилтан бүртгэгдээгүй байна.") +
    (inactive.length ? `\nЧөлөөлөгдсөн: ${inactive.join(", ")}` : "");
}

/* ─────────────  Хэрэгсэл гүйцэтгэгч  ───────────── */
class ToolErr extends Error {}
const need = (c, msg) => { if (!c) throw new ToolErr(msg); };
const date = (v, k) => { need(isYmd(v), `${k} нь YYYY-MM-DD хэлбэртэй зөв огноо байх ёстой (ирсэн: ${v})`); return v; };
const month = (v) => { need(isYm(v), `month нь YYYY-MM байх ёстой (ирсэн: ${v})`); return v; };
const pos = (v, k) => { need(typeof v === "number" && isFinite(v) && v > 0, `${k} эерэг тоо байх ёстой`); return v; };
const worker = (s, id) => {
  const w = s.workers.find((x) => x.id === id);
  need(w, `worker_id "${id}" олдсонгүй — [Контекст] эсвэл list_workers-ээс id-г шалга`);
  return w;
};
const wName = (s, id) => s.workers.find((w) => w.id === id)?.name || id;
const md = (d) => d.slice(5).replace("-", "/");

const WRITE = {
  add_worker(s, i) {
    need(typeof i.name === "string" && i.name.trim(), "name шаардлагатай");
    need(PAY_TYPES[i.pay_type], "pay_type буруу");
    pos(i.rate, "rate");
    const dup = s.workers.find((w) => w.active && w.name.trim().toLowerCase() === i.name.trim().toLowerCase());
    need(!dup, `"${i.name}" нэртэй идэвхтэй ажилтан (${dup?.id}) аль хэдийн бий`);
    if (i.start_date) date(i.start_date, "start_date");
    const w = { id: nextWorkerId(s.workers), name: i.name.trim(), role: i.role || "", payType: i.pay_type, rate: i.rate,
      pieceUnit: i.piece_unit || (i.pay_type === "piece" ? "га" : ""), insured: !!i.insured, phone: i.phone || "",
      startDate: i.start_date || ymd(), active: true };
    s.workers.push(w);
    return { result: { ok: true, worker: w }, label: `Шинэ ажилтан: ${w.name} (${PAY_TYPES[w.payType].label} ${fmtT(w.rate)})` };
  },
  update_worker(s, i) {
    const w = worker(s, i.worker_id);
    if (i.pay_type !== undefined) need(PAY_TYPES[i.pay_type], "pay_type буруу");
    if (i.rate !== undefined) pos(i.rate, "rate");
    const map = { name: "name", role: "role", pay_type: "payType", rate: "rate", piece_unit: "pieceUnit",
      insured: "insured", phone: "phone", active: "active" };
    const changed = [];
    for (const [k, f] of Object.entries(map)) if (i[k] !== undefined) { w[f] = i[k]; changed.push(k); }
    need(changed.length, "Өөрчлөх талбар алга");
    return { result: { ok: true, worker: w }, label: `${w.name}: ${i.active === false ? "чөлөөлсөн" : "мэдээлэл шинэчилсэн"}` };
  },
  record_attendance(s, i) {
    const from = date(i.date_from, "date_from");
    const to = i.date_to ? date(i.date_to, "date_to") : from;
    need(to >= from, "date_to нь date_from-оос хойш байх ёстой");
    need(Array.isArray(i.entries) && i.entries.length, "entries хоосон байна");
    const skip = new Set(Array.isArray(i.skip_weekdays) ? i.skip_weekdays : []);
    const dates = [];
    for (let d = from; d <= to; d = addDays(d, 1)) if (!skip.has(parseYmd(d).getDay())) dates.push(d);
    need(dates.length && dates.length <= 62, "Огнооны хүрээ 1–62 өдөр байх ёстой");
    for (const e of i.entries) {
      worker(s, e.worker_id);
      need(typeof e.hours === "number" && e.hours >= 0 && e.hours <= 24, `hours 0–24 байх ёстой (${e.worker_id})`);
    }
    for (const d of dates) for (const e of i.entries) {
      if (e.hours === 0) { if (s.att[d]) { delete s.att[d][e.worker_id]; if (!Object.keys(s.att[d]).length) delete s.att[d]; } }
      else (s.att[d] ||= {})[e.worker_id] = e.note ? { h: e.hours, note: e.note } : { h: e.hours };
    }
    const who = i.entries.map((e) => `${wName(s, e.worker_id)} ${e.hours}ц`).join(", ");
    const span = dates.length === 1 ? md(dates[0]) : `${md(dates[0])}–${md(dates[dates.length - 1])} (${dates.length} өдөр)`;
    return { result: { ok: true, days: dates.length, dates: dates.length <= 7 ? dates : [dates[0], "…", dates[dates.length - 1]],
      workers: i.entries.length }, label: `Цаг · ${span}: ${who}` };
  },
  record_piece_work(s, i) {
    const d = date(i.date, "date");
    const w = worker(s, i.worker_id);
    pos(i.quantity, "quantity");
    need(typeof i.unit === "string" && i.unit, "unit шаардлагатай");
    if (i.rate !== undefined) pos(i.rate, "rate");
    need(w.payType === "piece" || i.rate !== undefined, `${w.name} гүйцэтгэлийн цалинтай биш — rate (₮/нэгж) заана уу`);
    const x = { id: newId("p"), date: d, workerId: w.id, qty: i.quantity, unit: i.unit, rate: i.rate ?? null, note: i.note || "" };
    s.work.push(x);
    const rate = x.rate ?? w.rate;
    return { result: { ok: true, entry_id: x.id, amount: Math.round(x.qty * rate) },
      label: `Гүйцэтгэл · ${md(d)}: ${w.name} ${x.qty} ${x.unit} × ${fmtT(rate)}` };
  },
  record_money(s, i) {
    const d = date(i.date, "date");
    const w = worker(s, i.worker_id);
    need(MONEY_KINDS[i.kind], "kind буруу");
    pos(i.amount, "amount");
    const x = { id: newId("m"), date: d, workerId: w.id, kind: i.kind, amount: Math.round(i.amount), note: i.note || "" };
    s.money.push(x);
    return { result: { ok: true, entry_id: x.id }, label: `${MONEY_KINDS[i.kind].short} · ${md(d)}: ${w.name} ${fmtT(x.amount)}` };
  },
  record_transaction(s, i) {
    const d = date(i.date, "date");
    need(i.type === "income" || i.type === "expense", "type нь income/expense");
    const type = i.type === "income" ? "in" : "out";
    need(CATS[type].includes(i.category), `"${i.category}" ангилал ${i.type}-д тохирохгүй. Боломжит: ${CATS[type].join("; ")}`);
    pos(i.amount, "amount");
    const x = { id: newId("t"), date: d, type, cat: i.category, amount: Math.round(i.amount), note: i.note || "", field: i.field || "" };
    s.txns.push(x);
    return { result: { ok: true, entry_id: x.id },
      label: `${type === "in" ? "Орлого" : "Зардал"} · ${md(d)}: ${x.cat} ${fmtT(x.amount)}${x.note ? " — " + x.note : ""}` };
  },
  mark_salary_paid(s, i) {
    const ym = month(i.month);
    const d = i.date ? date(i.date, "date") : ymd();
    const P = payroll(s, ym);
    const targets = i.worker_id === "all" ? P.rows.filter((r) => r.due > 0)
      : [P.rows.find((r) => r.w.id === worker(s, i.worker_id).id)].filter(Boolean);
    need(targets.length, i.worker_id === "all" ? "Олгох үлдэгдэлтэй ажилтан алга" : "Энэ сард тухайн ажилтанд тооцоо алга");
    if (i.amount !== undefined) { pos(i.amount, "amount"); need(i.worker_id !== "all", "'all' үед amount заахгүй"); }
    const pay = (s.pay[ym] ||= { paid: {}, tax: [] });
    pay.paid ||= {};
    const done = [];
    for (const r of targets) {
      const amount = Math.round(i.amount ?? r.due);
      need(amount > 0, `${r.w.name}-д олгох үлдэгдэл алга (үлдэгдэл ${fmtT(r.due)})`);
      const x = { id: newId("s"), date: d, amount };
      (pay.paid[r.w.id] ||= []).push(x);
      done.push({ worker: r.w.name, entry_id: x.id, amount, remaining_after: r.due - amount });
    }
    const total = done.reduce((t, x) => t + x.amount, 0);
    return { result: { ok: true, paid: done, total },
      label: `Цалин олгосон · ${ym}: ${done.length === 1 ? done[0].worker : done.length + " ажилтан"} ${fmtT(total)}` };
  },
  record_tax_payment(s, i) {
    const ym = month(i.month);
    const d = i.date ? date(i.date, "date") : ymd();
    const P = payroll(s, ym);
    const amount = Math.round(i.amount ?? P.taxDue - P.taxPaid);
    need(amount > 0, `Төлөх НДШ/ХХОАТ үлдэгдэл алга (нийт ${fmtT(P.taxDue)}, төлсөн ${fmtT(P.taxPaid)})`);
    const pay = (s.pay[ym] ||= { paid: {}, tax: [] });
    const x = { id: newId("x"), date: d, amount };
    (pay.tax ||= []).push(x);
    return { result: { ok: true, entry_id: x.id, amount, tax_due: P.taxDue }, label: `НДШ, ХХОАТ төлсөн · ${ym}: ${fmtT(amount)}` };
  },
  delete_entry(s, i) {
    const id = i.entry_id;
    const drop = (arr) => { const k = arr.findIndex((x) => x.id === id); need(k >= 0, `${i.entry_type} "${id}" олдсонгүй`); return arr.splice(k, 1)[0]; };
    let what;
    if (i.entry_type === "money") { const x = drop(s.money); what = `${MONEY_KINDS[x.kind].short} ${wName(s, x.workerId)} ${fmtT(x.amount)}`; }
    else if (i.entry_type === "transaction") { const x = drop(s.txns); what = `${x.cat} ${fmtT(x.amount)}`; }
    else if (i.entry_type === "piece_work") { const x = drop(s.work); what = `гүйцэтгэл ${wName(s, x.workerId)} ${x.qty} ${x.unit}`; }
    else if (i.entry_type === "salary_payment" || i.entry_type === "tax_payment") {
      let found = null;
      for (const [ym, p] of Object.entries(s.pay)) {
        const lists = i.entry_type === "tax_payment" ? [["", p.tax || []]] : Object.entries(p.paid || {});
        for (const [wid, list] of lists) {
          const k = list.findIndex((x) => x.id === id);
          if (k >= 0) { const x = list.splice(k, 1)[0]; found = `${ym} ${wid ? wName(s, wid) + " цалин" : "НДШ/ХХОАТ"} ${fmtT(x.amount)}`; }
        }
      }
      need(found, `${i.entry_type} "${id}" олдсонгүй`);
      what = found;
    } else need(false, "entry_type буруу");
    return { result: { ok: true, deleted: what }, label: `Устгасан: ${what}` };
  },
};

const READ = {
  list_workers(s, i) {
    const ym = curYm();
    return s.workers.filter((w) => i.include_inactive || w.active).map((w) => {
      const a = workerMonth(s, w, ym);
      return { id: w.id, name: w.name, role: w.role, pay_type: w.payType, rate: w.rate, piece_unit: w.pieceUnit || undefined,
        insured: w.insured, active: w.active, phone: w.phone || undefined, this_month: { days: a.days, hours: a.hours, overtime: a.ot } };
    });
  },
  list_entries(s, i) {
    const from = i.date_from ? date(i.date_from, "date_from") : "0000-00-00";
    const to = i.date_to ? date(i.date_to, "date_to") : "9999-99-99";
    const lim = Math.min(Math.max(i.limit || 50, 1), 300);
    const inR = (d) => d >= from && d <= to;
    const byW = (wid) => !i.worker_id || wid === i.worker_id;
    const desc = (a, b) => (a.date < b.date ? 1 : -1);
    let rows;
    if (i.entry_type === "money") rows = s.money.filter((x) => inR(x.date) && byW(x.workerId)).sort(desc)
      .map((x) => ({ id: x.id, date: x.date, worker: wName(s, x.workerId), worker_id: x.workerId, kind: x.kind, amount: x.amount, note: x.note }));
    else if (i.entry_type === "transaction") rows = s.txns.filter((x) => inR(x.date)).sort(desc)
      .map((x) => ({ id: x.id, date: x.date, type: x.type === "in" ? "income" : "expense", category: x.cat, amount: x.amount, note: x.note, field: x.field || undefined }));
    else if (i.entry_type === "piece_work") rows = s.work.filter((x) => inR(x.date) && byW(x.workerId)).sort(desc)
      .map((x) => ({ id: x.id, date: x.date, worker: wName(s, x.workerId), quantity: x.qty, unit: x.unit, rate: x.rate ?? undefined, note: x.note }));
    else if (i.entry_type === "payments") rows = ledger(s).filter((x) => (x.auto === "pay" || x.auto === "tax") && inR(x.date) && byW(x.workerId))
      .map((x) => ({ id: x.id, type: x.auto === "pay" ? "salary_payment" : "tax_payment", date: x.date, month: x.ym, amount: x.amount, note: x.note }));
    else if (i.entry_type === "ledger") rows = ledger(s).filter((x) => inR(x.date) && byW(x.workerId))
      .map((x) => ({ id: x.id, date: x.date, type: x.type === "in" ? "income" : "expense", category: x.cat, amount: x.amount, note: x.note, automatic: !!x.auto }));
    else need(false, "entry_type буруу");
    return { total_rows: rows.length, rows: rows.slice(0, lim) };
  },
  get_timesheet(s, i) {
    const ym = month(i.month);
    const ws = i.worker_id ? [worker(s, i.worker_id)] : s.workers;
    const out = [];
    for (const w of ws) {
      const a = workerMonth(s, w, ym);
      if (!a.worked && !w.active) continue;
      const by = {};
      for (const [d, m] of Object.entries(s.att)) if (d.startsWith(ym) && m[w.id]) by[d.slice(8)] = m[w.id].h;
      out.push({ worker_id: w.id, name: w.name, days_worked: a.worked, day_equivalents: a.days, hours: a.hours, overtime_hours: a.ot, hours_by_day: by });
    }
    return { month: ym, standard_day_hours: s.settings.stdHours, workers: out };
  },
  calculate_payroll(s, i) {
    const P = payroll(s, month(i.month));
    return {
      month: P.ym,
      rows: P.rows.map((r) => ({ worker_id: r.w.id, name: r.w.name, pay_type: r.w.payType, days: r.days, hours: r.hours,
        overtime_hours: r.ot, base: r.regular, overtime_pay: r.otPay, piece_pay: r.piece, bonus: r.bonus, gross: r.gross,
        ndsh_employee: r.ndsh, income_tax: r.pit, advances: r.advance, deductions: r.deduct, net_this_month: r.net,
        earlier_balance: r.carry, paid: r.paid, still_owed: r.due })),
      totals: P.tot, employer_ndsh: P.tot.erNdsh || 0, taxes_due_total: P.taxDue, taxes_paid: P.taxPaid,
      settings: { standard_day_hours: s.settings.stdHours, overtime_multiplier: s.settings.otEnabled ? s.settings.otMult : null,
        ndsh_employee_pct: s.settings.ndshEmp, ndsh_employer_pct: s.settings.ndshEr, income_tax_pct: s.settings.pit },
    };
  },
  worker_statement(s, i) {
    const st = workerStatement(s, worker(s, i.worker_id).id);
    return { worker: { id: st.w.id, name: st.w.name, role: st.w.role }, balance: st.balance, months: st.months, movements: st.moves.slice(-60) };
  },
  finance_report(s, i) {
    const from = date(i.date_from, "date_from"), to = date(i.date_to, "date_to");
    need(to >= from, "date_to нь date_from-оос хойш байх ёстой");
    const r = financeReport(s, from, to);
    return { from, to, income: r.income, expense: r.expense, net_profit: r.net,
      margin_pct: r.margin == null ? null : +(r.margin * 100).toFixed(1),
      income_by_category: r.byIn, expense_by_category: r.byOut, by_month: r.months, payroll_accrual: r.payroll,
      entry_count: r.entries.length };
  },
};

/* Нэг хэрэгслийг гүйцэтгэнэ. Бичих хэрэгсэл state-ийн ХУУЛБАР дээр ажиллана. */
export function execTool(state, name, input = {}) {
  try {
    if (WRITE[name]) {
      const s = structuredClone(state);
      const { result, label } = WRITE[name](s, input || {});
      return { state: s, changed: true, result, label };
    }
    if (READ[name]) return { state, changed: false, result: READ[name](state, input || {}) };
    return { state, changed: false, error: true, result: { error: `Үл мэдэгдэх хэрэгсэл: ${name}` } };
  } catch (e) {
    const msg = e instanceof ToolErr ? e.message : `Дотоод алдаа: ${e.message}`;
    return { state, changed: false, error: true, result: { error: msg },
      label: WRITE[name] ? `⚠ ${name}: ${msg}` : null };
  }
}

/* ─────────────  Агентын давталт  ─────────────
   messages: өмнөх яриа + шинэ хэрэглэгчийн мессеж. getState/commit — React state-тэй холбоно.
   Буцаах: { messages (шинэчилсэн түүх), text, actions } */
export async function runAgent({ messages, getState, commit, onStep, signal }) {
  const msgs = [...messages];
  const actions = [];
  let lastGood = msgs.length - 1;                // алдаа гарвал энэ хүртэлх түүхийг үлдээнэ
  try {
    for (let step = 0; step < 16; step++) {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({
          model: MODEL,
          max_tokens: 16000,
          output_config: { effort: "medium" },
          fallbacks: "default",                  // татгалзсан тохиолдолд сервер өөр загвараар давтана
          cache_control: { type: "ephemeral" },  // урт ярианы өмнөх хэсгийг кэшлэнэ
          system: SYSTEM,
          tools: TOOLS,
          messages: msgs,
        }),
      });
      let data;
      try { data = await res.json(); } catch (e) { throw new Error(`Серверийн хариу уншигдсангүй (HTTP ${res.status})`); }
      if (!res.ok || data.type === "error" || data.error) {
        throw new Error(typeof data.error === "string" ? data.error : data.error?.message || `HTTP ${res.status}`);
      }
      const content = Array.isArray(data.content) ? data.content : [];
      msgs.push({ role: "assistant", content });
      const text = content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
      const uses = content.filter((b) => b.type === "tool_use");

      if (data.stop_reason === "refusal") {
        lastGood = msgs.length - 1;
        return { messages: msgs, text: text || "Энэ хүсэлтэд хариулах боломжгүй байна.", actions };
      }
      if (data.stop_reason === "max_tokens" && uses.length) {
        // Тасарсан хэрэгслийн дуудлагыг гүйцэтгэхгүй
        msgs.pop();
        return { messages: msgs, text: (text ? text + "\n\n" : "") + "⚠ Хариу хэт урт болж тасарлаа. Хүсэлтээ хэсэгчлэн дахин илгээнэ үү.", actions };
      }
      if (data.stop_reason !== "tool_use" || !uses.length) {
        lastGood = msgs.length - 1;
        return { messages: msgs, text, actions };
      }

      let st = getState();
      let changed = false;
      const results = [];
      for (const u of uses) {
        const r = execTool(st, u.name, u.input);
        if (r.changed) { st = r.state; changed = true; }
        if (r.label) actions.push({ label: r.label, error: !!r.error });
        results.push({ type: "tool_result", tool_use_id: u.id, content: JSON.stringify(r.result),
          ...(r.error ? { is_error: true } : {}) });
      }
      if (changed) commit(st);
      msgs.push({ role: "user", content: results });
      lastGood = msgs.length - 1;
      onStep?.(actions.slice(), uses.map((u) => u.name));
    }
    return { messages: msgs, text: "⚠ Алхамын хязгаарт хүрлээ. Үргэлжлүүлэх бол дахин бичнэ үү.", actions };
  } catch (e) {
    e.partial = { messages: msgs.slice(0, lastGood + 1), actions };
    throw e;
  }
}
