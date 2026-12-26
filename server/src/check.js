/* NookFit 6.27: одна проверка всего, что пишет ИИ через MCP.
   Таблица ARGS описывает поля каждого пишущего инструмента. callTool прогоняет через неё параметры до работы с данными, поэтому
   инструмент видит только чистые значения: числа конечные и в границах, даты настоящие, строки без управляющих символов.
   Неверное или незнакомое поле — понятная ошибка с его именем. В длинных списках (история, периоды, записи) неверная строка
   пропускается, причина попадает в ответ. Новый пишущий инструмент обязан появиться в таблице: иначе он не запустится. */
import { MUS, EQUIP, MACH } from './data.js';
import { okDay } from './hist.js';
import { RULE_TYPES, RULE_NUT, RULE_CAT } from './habit.js';

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const show = v => { let t; try { t = typeof v === 'string' ? v : JSON.stringify(v); } catch (e) { t = String(v); } t = String(t); return '«' + (t.length > 40 ? t.slice(0, 39) + '…' : t) + '»'; };
const bad = (p, t) => { throw new Error(p + ': ' + t); };

/* ---------- виды значений: (значение, путь для ошибки, окружение) → чистое значение ---------- */
/* число: настоящее или строкой, в том числе с запятой («82,5») */
export const num = (lo, hi) => (v, p) => {
  const x = typeof v === 'number' ? v : typeof v === 'string' && /^\s*-?\d+([.,]\d+)?\s*$/.test(v) ? Number(v.trim().replace(',', '.')) : NaN;
  if (!Number.isFinite(x) || x < lo || x > hi) bad(p, `нужно число от ${lo} до ${hi}, пришло ${show(v)}.`); return x;
};
export const int = (lo, hi) => (v, p) => { const x = num(lo, hi)(v, p); if (!Number.isInteger(x)) bad(p, `нужно целое число от ${lo} до ${hi}, пришло ${show(v)}.`); return x; };
export const oneOf = L => (v, p) => { if (typeof v !== 'string' || !L.includes(v)) bad(p, `не знаю ${show(v)}. Можно: ${L.filter(Boolean).join(', ')}.`); return v; };
export const bool = () => (v, p) => { if (v === true || v === 1 || v === 'true') return true; if (v === false || v === 0 || v === 'false') return false; return bad(p, `нужно true или false, пришло ${show(v)}.`); };
/* настоящая дата ГГГГ-ММ-ДД; past: не позже сегодняшнего дня пользователя */
export const day = o => (v, p, c) => { if (!okDay(v)) bad(p, `нужна дата в виде ГГГГ-ММ-ДД, пришло ${show(v)}.`); if (o && o.past && c && c.today && v > c.today) bad(p, `дата ${v} ещё не наступила.`); return v; };
export const time = () => (v, p) => { const m = typeof v === 'string' && /^\s*(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*$/.exec(v); if (!m || +m[1] > 23 || +m[2] > 59) bad(p, `нужно время ЧЧ:ММ, пришло ${show(v)}.`); return m[1].padStart(2, '0') + ':' + m[2]; };
/* момент начала: ISO, например 2026-01-31T18:30 */
export const iso = () => (v, p) => { const s = typeof v === 'string' ? v.trim() : ''; if (!/^\d{4}-\d\d-\d\d([T ]\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:?\d\d)?)?$/.test(s) || !okDay(s.slice(0, 10)) || isNaN(Date.parse(s))) bad(p, `нужно время начала в виде 2026-01-31T18:30, пришло ${show(v)}.`); return s; };
/* короткий текст: без управляющих и невидимых символов; line: можно переносы строк; name: название, без угловых скобок */
export const text = (max, o) => {
  const f = (v, p) => {
    if (typeof v === 'number' && Number.isFinite(v)) v = String(v); if (typeof v !== 'string') bad(p, `нужен текст, пришло ${show(v)}.`);
    let s = v.replace(/\r\n?/g, '\n').replace(/[\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, '');
    s = o && o.line ? s.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, ' ') : s.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/ {2,}/g, ' ');
    if (o && o.name) s = s.replace(/[<>]/g, '').replace(/ {2,}/g, ' ');
    return s.trim().slice(0, max).replace(/[\ud800-\udbff]$/, '').trim();
  };
  f.empty = true; return f; /* пустая строка — тоже значение */
};
export const name = max => text(max, { name: true });
export const id = () => (v, p) => { const s = typeof v === 'number' ? String(v) : v; if (typeof s !== 'string' || !/^[\w.:|-]{1,60}$/.test(s)) bad(p, `это не похоже на id: ${show(v)}.`); return s; };
/* день недели: 0–6 (0 = понедельник) или Пн…Вс */
const DAYN = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'], DAYF = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];
export const weekday = () => (v, p) => { const s = String(v == null ? '' : v).trim().toLowerCase(); if (/^[0-6]$/.test(s) && typeof v !== 'object') return +s; const i = DAYN.indexOf(s) >= 0 ? DAYN.indexOf(s) : DAYF.findIndex(d => d === s || d === s.replace(/у$/, 'а')); if (i < 0) bad(p, `не понял день ${show(v)}. Используй 0–6 (0 = понедельник) или Пн…Вс.`); return i; };
/* id или русское название из справочника (мышцы, оборудование) → id */
const lowRu = t => String(t == null ? '' : t).toLowerCase().replace(/ё/g, 'е').trim();
export const dict = D => (v, p) => { const q = lowRu(v), k = Object.keys(D).find(k => k === q || lowRu(D[k].n || D[k]) === q); if (!k) bad(p, `не знаю ${show(v)}. Можно: ${Object.keys(D).join(', ')}.`); return k; };
/* список с пределом; soft: неверная строка становится null (инструмент считает её пропущенной), причина в c.bad; one: одно значение вместо списка тоже годится */
export const list = (f, max, o) => (v, p, c) => {
  if (!Array.isArray(v)) bad(p, `нужен список, пришло ${show(v)}.`); if (v.length > max) bad(p, `не больше ${max} за один вызов, раздели на части.`);
  const L = v.map((x, i) => { const q = `${p}[${i}]`; if (!(o && o.soft)) { if (x == null) bad(q, 'пустое значение.'); return f(x, q, c); } try { if (x == null) bad(q, 'пустое значение.'); return f(x, q, c); } catch (e) { c.bad.push(e.message); return null; } });
  return o && o.uniq ? [...new Set(L)] : L;
};
/* пометки поля: обязательное; null как значение; неверное не роняет запись, а отбрасывается с причиной */
const req = f => Object.assign((v, p, c) => f(v, p, c), { empty: f.empty, req: true });
const nul = f => Object.assign((v, p, c) => (v === null ? null : f(v, p, c)), { nul: true });
/* 0 у пульса, веса и жира значит «нет данных»: поле не прислали */
const zero = f => (v, p, c) => (v === 0 || v === '0' ? undefined : f(v, p, c));
const soft = f => (v, p, c) => { try { return f(v, p, c); } catch (e) { c.bad.push(e.message); return undefined; } };
/* объект: только известные поля. null и пустая строка у необязательного поля = поле не прислали. skip: поля, которые ИИ повторяет из чтения, они не нужны */
export const obj = (F, o) => (v, p, c) => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) bad(p || 'параметры', `нужен объект, пришло ${show(v)}.`);
  const at = k => (p ? p + '.' + k : k), out = {};
  for (const k of Object.keys(v)) if (!own(F, k) && !(o && (o.loose || (o.skip || []).includes(k)))) bad(at(k), `такого поля нет. Можно: ${Object.keys(F).join(', ')}.`);
  for (const k in F) { const f = F[k], x = own(v, k) ? v[k] : undefined; if (x === undefined || (x === null && !f.nul) || (x === '' && !f.empty)) { if (f.req) bad(at(k), 'обязательное поле, его нет.'); continue; } const y = f(x, at(k), c); if (y !== undefined) out[k] = y; }
  return out;
};

/* ---------- настройки и профиль (set_app_settings, update_profile) ---------- */
export const PROFILE = { name: name(40), age: int(10, 100), height: num(100, 250), sex: oneOf(['m', 'f']), goal: oneOf(['lose', 'muscle', 'keep', 'strength']), freq: int(1, 7), lv: int(1, 3) };
export const GOALS = { kcal: num(0, 6000), p: num(0, 400), f: num(0, 300), c: num(0, 800), water: num(0, 8000) };
/* вложенная настройка без своего описания: простые значения, без разметки, не глубже пяти уровней */
const plain = (n = 0) => (v, p) => {
  if (n > 5) bad(p, 'слишком глубокая вложенность.'); if (typeof v === 'boolean' || v === null) return v; if (typeof v === 'number') { if (!Number.isFinite(v)) bad(p, 'нужно число.'); return v; }
  if (typeof v === 'string') { if (v.length > 200 || /[<>"'`&\u0000-\u001f]/.test(v)) bad(p, `такой текст здесь не годится: ${show(v)}.`); return v; }
  if (Array.isArray(v)) { if (v.length > 200) bad(p, 'слишком длинный список.'); return v.map((x, i) => plain(n + 1)(x, `${p}[${i}]`)); }
  if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) { if (!/^[\w.:-]{1,60}$/.test(k) || k === '__proto__') bad(p, `неверное имя поля ${show(k)}.`); o[k] = plain(n + 1)(v[k], p + '.' + k); } return o; }
  return bad(p, 'неверное значение.');
};
const B = bool(), TM = time();
export const SETTINGS = Object.assign(Object.create(null), {
  rest: int(10, 600), bikeWarmMin: int(0, 30), pipA: num(10, 100), camDelay: int(0, 60), favN: int(0, 99), /* 99 — «Все» */ goalWeight: nul(num(30, 250)), /* null — цели нет */
  pipKind: oneOf(['pip', 'float']), duck: oneOf(['duck', 'pause', '']), m3dSex: oneOf(['m', 'f']), camFace: oneOf(['environment', 'user']), mode: oneOf(['light', 'dark', 'auto']), theme: oneOf(['light', 'dark']), foodAdapt: oneOf(['auto', 'ask', 'off']),
  font: oneOf(['', 'Manrope', 'Inter', 'Nunito', 'Rubik', 'Golos Text', 'Montserrat']),
  remind: obj({ on: B, time: TM }),
  rem: obj({ food: obj({ on: B, hint: B, late: int(0, 240), t: list(TM, 6) }), water: obj({ on: B, every: int(30, 720), from: TM, to: TM }), weigh: obj({ on: B, wd: int(0, 6), time: TM }), mood: obj({ on: B, time: TM }), week: obj({ on: B, time: TM }) }),
  hgoals: obj({ kcal: num(0, 5000), steps: num(0, 100000), min: num(0, 600) }), fast: obj({ on: B, h: int(12, 18), s: TM }),
  mods: obj({ mood: B, cycle: B, intim: B, partner: B, cycleAsked: B }), cyc: obj({ wo: B, food: B, weight: B, fc: B, mode: Object.assign(oneOf(['', 'preg', 'post']), { empty: true }), due: day(), birth: day(), bf: B }),
  coach: obj({ hr: B, zone: oneOf(['auto', 'own', 'fat', 'cardio']), lo: int(30, 250), hi: int(30, 250), every: int(10, 3600), ok: B, pct: B, step: int(1, 100) }),
});
for (const k of ['bikeWarm', 'quickSet', 'qlog', 'restLog', 'sides', 'breath', 'circ', 'skl', 'warm', 'cool', 'noJump', 'careDl', 'progNo', 'rate', 'awake', 'sound', 'vibro', 'pip', 'camSet', 'camVoice', 'camIn', 'vc', 'voice', 'swipe', 'hrLine', 'nut', 'intimKcal', 'hrBg', 'hrDay']) SETTINGS[k] = B;
/* 6.31: программа на недели: начать (weeks, start) или закончить (stop). Сам объект prog ИИ не пишет: неделю считает приложение (progSet в index.js) */
export const PROG = obj({ weeks: (v, p) => { const n = int(8, 12)(v, p); if (![8, 10, 12].includes(n)) bad(p, `программа бывает на 8, 10 или 12 недель, пришло ${show(v)}.`); return n; }, start: day(), stop: B });
/* одно значение настройки; старое нужно только настройкам без своего описания: вид значения должен совпасть */
const kind = v => (Array.isArray(v) ? 'список' : v === null ? 'пусто' : { string: 'текст', number: 'число', boolean: 'да или нет', object: 'объект' }[typeof v]);
export function setting(k, v, old) {
  if (v === undefined || (v === null && !(SETTINGS[k] && SETTINGS[k].nul))) bad(k, 'пустое значение.'); if (SETTINGS[k]) return SETTINGS[k](v, k, { bad: [] });
  if (old !== undefined && old !== null && kind(old) !== kind(v)) bad(k, `нужен другой вид значения: ${kind(old)}.`); return plain()(v, k);
}
/* что в присланной настройке действительно новое. ИИ читает её целиком и целиком возвращает: поле, которое уже стоит (в том числе новое поле
   приложения, о котором таблица ещё не знает), проверять незачем, и из-за него не должна отклоняться вся правка. undefined: менять нечего */
export function fresh(cur, v) {
  if (JSON.stringify(cur) === JSON.stringify(v)) return undefined; const O = x => !!x && typeof x === 'object' && !Array.isArray(x); if (!O(cur) || !O(v)) return v;
  const o = Object.create(null); for (const k of Object.keys(v)) { const x = own(cur, k) ? fresh(cur[k], v[k]) : v[k]; if (x !== undefined) o[k] = x; } return Object.keys(o).length ? { ...o } : undefined;
}
/* вложенный объект: меняются только переданные поля, на любой глубине */
export function mergeObj(cur, v) { if (!cur || typeof cur !== 'object' || Array.isArray(cur) || !v || typeof v !== 'object' || Array.isArray(v)) return v; const o = { ...cur }; for (const k of Object.keys(v)) o[k] = own(cur, k) ? mergeObj(cur[k], v[k]) : v[k]; return o; }

/* ---------- таблица пишущих инструментов ---------- */
export const EX_PATS = ['squat', 'lunge', 'hinge', 'bridge', 'calf', 'pushup', 'bench', 'fly', 'row', 'shrug', 'pullup', 'ohp', 'lateral', 'curl', 'tri', 'crunch', 'legraise', 'plank', 'bike', 'jack'];
const PAST = day({ past: true }), GR = num(0, 2000), G100 = num(0, 100), LEN = zero(num(10, 300)), HR = zero(num(30, 250)), raw = v => v;
export const ARGS = Object.assign(Object.create(null), {
  save_exercise: obj({ id: id(), name: name(60), muscles: list(dict(MUS), 14, { uniq: true }), secondary: list(dict(MUS), 14, { uniq: true }), equipment: list(dict(EQUIP), 40, { uniq: true }), type: oneOf(['strength', 'cardio', 'core']), kind: oneOf(['reps', 'time', 'minutes', 'seconds', 'cardio']), weight_mode: oneOf(['single', 'each_hand', 'per_side']), level: int(1, 3), animation: oneOf(EX_PATS), tips: list(text(200), 20), mistakes: list(text(200), 20) }, { skip: ['custom', 'added_by', 'machine', 'assist'] }),
  delete_exercise: obj({ id: req(id()) }),
  save_complex: obj({ id: id(), name: name(60), items: req(list(obj({ ex: req(id()), sets: int(1, 10), reps: int(1, 600), w: num(-300, 400), rest: int(0, 600), step: num(.5, 20), ss: id() }, { skip: ['name'] }), 60)), circuit: bool(), round_rest: int(0, 600) }, { skip: ['days'] }),
  delete_complex: obj({ id: req(id()) }),
  set_schedule: obj({ day: req(weekday()), complex_id: nul(id()) }),
  add_measurement: obj({ date: PAST, weight: zero(num(20, 400)), fat: zero(num(1, 75)), chest: LEN, waist: LEN, hips: LEN, arm: LEN, neck: LEN, shoulders: LEN, forearm: LEN, thigh: LEN, calf: LEN }),
  update_profile: obj({ goal: PROFILE.goal, freq: PROFILE.freq, age: PROFILE.age, height: PROFILE.height, equip: list(dict(EQUIP), 60, { uniq: true }), place: oneOf(['home', 'gym']), machines: nul(list((v, p) => (typeof v === 'string' && own(MACH, v) ? v : bad(p, `нет такого тренажёра: ${show(v)}. Ключи: ${Object.keys(MACH).join(', ')}.`)), 200, { uniq: true })) }),
  log_food: obj({ date: PAST, name: name(60), kcal: num(0, 10000), protein_g: GR, fat_g: GR, carbs_g: GR, fiber_g: num(0, 500), sugar_g: num(0, 500), salt_g: num(0, 500), grams: num(0, 10000), water_ml: num(-10000, 10000), time: time(), photo_id: id(), note: text(300) }),
  save_food_item: obj({ name: req(name(60)), kcal_100: num(0, 1000), protein_100: G100, fat_100: G100, carbs_100: G100, fiber_100: G100, sugar_100: G100, salt_100: G100, portion_g: num(1, 10000), kind: oneOf(['product', 'dish', 'drink']), favorite: bool() }),
  update_shopping_list: obj({ add: list(obj({ name: req(name(60)), amount: text(20, { name: true }) }), 60), done: list(name(60), 100), remove: list(name(60), 100) }),
  set_food_photo: obj({ name: req(name(60)), image_url: raw, image_base64: raw, date: PAST }),
  log_workout: obj({ date: req(PAST), start: iso(), title: name(60), minutes: req(num(1, 1439)), kcal: num(0, 10000), hr_avg: HR, hr_max: HR, km: num(0, 500), exercises: list(obj({ id: req(id()), sets: list(obj({ reps: num(0, 10000), weight: num(-300, 500) }), 100) }, { skip: ['name'] }), 100) }),
  log_habit: obj({ date: PAST, habit: req(id()), on: bool(), clean: bool(), value: num(0, 10000) }),
  save_habit: obj({ id: id(), name: name(40), bad: bool(), delete: bool() }),
  set_habit_goal: obj({ habit: id(), name: name(40), bad: bool(), rule: obj({ type: req(oneOf(RULE_TYPES)), id: id(), nutrient: oneOf(RULE_NUT), product: name(40), food_type: oneOf(RULE_CAT), time: time(), measure: oneOf(['reps', 'sets', 'minutes', 'seconds', 'g', 'kcal']), op: oneOf(['min', 'max']), value: num(0, 100000) }), manual: bool(), days: int(3, 365), weekdays: list(weekday(), 7, { uniq: true }), misses_per_week: nul(int(0, 6)), restart: bool(), remind: nul(time()), stop: bool() }),
  import_health_history: obj({
    days: list(obj({ date: req(PAST), steps: soft(num(0, 200000)), km: soft(num(0, 500)), sleep_min: soft(num(0, 1440)), hr_rest: soft(num(0, 250)), hr_avg: soft(num(0, 250)), hr_min: soft(num(0, 250)), hr_max: soft(num(0, 250)), kcal_total: soft(num(0, 20000)), active_min: soft(num(0, 1440)) }), 400, { soft: true }),
    workouts: list(obj({ date: req(PAST), start: soft(iso()), type: name(40), minutes: num(0, 1440), kcal: soft(num(0, 20000)), km: soft(num(0, 1000)), hr_avg: soft(num(0, 250)), hr_max: soft(num(0, 250)) }), 400, { soft: true }) }),
  log_mood: obj({ mood: req(int(1, 5)), date: PAST, time: time(), note: text(200) }),
  log_cycle_periods: obj({ periods: list(obj({ start: req(PAST), end: day() }), 200, { soft: true }), remove: list(day(), 200, { soft: true }) }),
  log_intimacy: obj({ entries: req(list(obj({ date: req(PAST), time: soft(time()), type: oneOf(['sex', 'solo']), my_count: int(0, 20), partner_count: int(0, 20), feel: int(0, 5), duration_min: num(0, 600), note: text(200) }), 500, { soft: true })) }),
  /* значения внутри проверяются по одному (setting, PROFILE, GOALS): неверные попадают в rejected, остальные записываются */
  set_app_settings: obj({ settings: raw, profile: raw, food_goals: raw }),
  set_coach_note: obj({ text: req(text(2000, { line: true })) }),
});
/* читающие инструменты: только то, что попадает в расчёты; лишнее молча отбрасывается */
const DAYS = obj({ days: int(1, 3650) }, { loose: true });
export const READ = Object.assign(Object.create(null), { get_history: obj({ days: int(1, 3650), to: day() }, { loose: true }), get_nutrition: obj({ days: int(1, 3650), to: day() }, { loose: true }), get_mood: DAYS, get_intimacy: DAYS, get_progress_photos: obj({ limit: int(1, 12) }, { loose: true }), get_health_history: obj({ from: day(), to: day() }, { loose: true }), list_exercises: obj({ search: text(60), muscle: dict(MUS), equipment: dict(EQUIP), mine: bool() }, { loose: true }) });

/* чистые параметры; bad: что пропущено в длинных списках */
export function clean(tool, args, c) { const f = ARGS[tool] || READ[tool]; c.bad = c.bad || []; return f ? f(args == null ? {} : args, '', c) : {}; }
/* одно поле профиля или целей питания; незнакомое — ошибка */
export function field(T, k, v, p) { if (!own(T, k)) bad(p, 'такого поля нет, менять нельзя.'); if (v === null || v === undefined || v === '') bad(p, 'пустое значение.'); return T[k](v, p, { bad: [] }); }
