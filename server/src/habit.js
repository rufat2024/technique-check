/* 6.35: привычки для ИИ, своего (MCP) и встроенного: что видно и что можно менять. Правила, названия и запреты общие с приложением (app/habgc.js → habgc.js).
   Счёт пути ведёт телефон (habGSum, по номеру цели): сервер только складывает его с самими целями. Причину цели («зачем») не отдаём никому. */
import { HG_MAX, HG_GOOD, HG_BAD, HG_NUT, HG_CAT, HG_KEEP, HG_HAND, hgOwnK, hgRule, hgFix, hgBad, hgByHand, hgKey, hgName, hgSec, hgCheck, hgSame, HG_EXK, hgIsT, hgTm, hgMin, hgApart } from './habgc.js';
const arr = x => (Array.isArray(x) ? x.filter(q => q && typeof q === 'object') : []), low = t => String(t == null ? '' : t).toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim(), rid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
/* правило в словах инструмента ↔ в записи цели */
const T = { workout: 'wo', exercise: 'ex', complex: 'cx', nutrient: 'nut', product: 'prod', food_type: 'cat', steps: 'steps', sleep: 'sleep', wake: 'up', bedtime: 'bed', distance: 'km', active: 'act', active_kcal: 'burn', count: 'cnt' }, B = Object.fromEntries(Object.entries(T).map(x => x.reverse()));
const NUTN = { sugar: 'sg', salt: 'sl', fiber: 'fb', protein: 'p', fat: 'f', carbs: 'c', kcal: 'kcal', water: 'water' }, NUTB = Object.fromEntries(Object.entries(NUTN).map(x => x.reverse())), EXN = { reps: 'reps', sets: 'sets', minutes: 'min', seconds: 'sec' }, EXB = Object.fromEntries(Object.entries(EXN).map(x => x.reverse()));
export const RULE_TYPES = Object.keys(T), RULE_NUT = Object.keys(NUTN), RULE_CAT = Object.keys(HG_CAT);
const ruleOut = r => (r ? { type: B[r.t], ...(r.t === 'nut' ? { nutrient: NUTB[r.id] } : r.t === 'cat' ? { food_type: r.id } : r.t === 'prod' ? { product: r.q } : r.id ? { id: r.id } : {}), ...(r.t === 'ex' ? { measure: EXB[r.m] } : r.t === 'cat' && r.m === 'kcal' ? { measure: 'kcal' } : {}), ...(hgIsT(r) ? { time: hgTm(r.v).padStart(5, '0') } : { op: r.op, value: r.v }) } : undefined);
const names = (s, exOf, open = true) => ({ ex: id => { const e = exOf(s, id), own = arr(s.custom).some(x => x.id === id); return own && !open ? 'Своё упражнение' : e && e.n !== id ? e.n : ''; }, cx: id => (arr(s.cx).find(c => c.id === id) || {}).name || '' });
const customs = s => arr((s.habits || {}).custom).filter(c => typeof c.id === 'string' && c.n), sums = s => new Map(arr(s.habGSum).map(x => [x.id, x]));

/* счёт этого дня: вчерашняя сводка о сегодняшнем ничего не говорит */
const exKind = e => e.k || (e.t === 'cardio' && e.p === 'bike' ? 'cardio' : 'reps');
/* цель стоит на данных раздела, закрытого от ИИ */
export const hgShut = (g, sh) => { const k = hgSec(g); return !!(k && sh[k] === false) || !!(g.r && g.r.t === 'cx' && sh.plan === false) || /* расход складывается из тренировок и шагов */ !!(g.r && g.r.t === 'burn' && sh.steps === false); };
/* что видит ИИ. Цель по данным закрытого раздела не видна целиком: сам счёт выдал бы дневник */
export function hgView(s, sh, exOf, td) {
  const C = customs(s), M = sums(s), F = names(s, exOf, sh.ex !== false);
  return hgFix(s.habG).filter(g => !hgShut(g, sh)).slice(-15).map(g => { const own = C.find(c => c.id === g.k), q = M.get(g.id) || {}, now = q.at === td, name = hgName(g, own, F) || g.nm; if (!name) return null; const n = v => (Number.isFinite(+v) && v != null ? +v : null);
    return { goal_id: g.id, habit: g.k === 'data' ? undefined : g.k, name: String(name).slice(0, 80), harmful: hgBad(g, own) || undefined, counted: hgByHand(g, own) || (g.r && g.r.t === 'cnt') ? 'отмечает сам' : 'по записям', rule: ruleOut(g.r), goal_days: g.n, done_days: g.st ? undefined : n(q.ok), in_a_row: g.st ? undefined : n(q.run), today: g.st || !now ? undefined : q.td === 1 ? 'засчитан' : q.td === 0 ? 'не по плану' : 'ещё идёт', today_value: g.st || !now || n(q.v) == null ? undefined : hgIsT(g.r) ? hgTm(n(q.v)) : n(q.v), days_without_mark: g.st || !q.mu ? undefined : n(q.mu), misses_this_week: g.st ? undefined : n(q.wk), misses_per_week: g.sk < 0 ? null : g.sk, restart: !!g.rs, weekdays: g.wd || undefined, remind: g.tm || null, from: g.from, status: g.st === 'done' ? 'закончена' : g.st === 'stop' ? 'снята' : q.hit ? 'набрана, человек решает, продолжать ли' : 'идёт' }; }).filter(Boolean);
}
export const habOwn = s => customs(s).slice(0, 40).map(c => ({ id: c.id, name: String(c.n).slice(0, 60), harmful: !!c.bad }));

/* подъём и отбой берутся из данных сна: без часов или браслета такая цель не наберётся никогда */
const noSleep = (s, g) => { if (!hgIsT(g.r) || g.mn) return null; const h = s.health || {}, A = h.arc || {}; return arr(h.sleep).some(n => n.start && n.end) || Object.keys(A.up || {}).length ? null : { t: 'Данных сна пока нет. Без часов или браслета день не засчитается, тогда лучше отмечать самому (manual: true).', alt: [] }; };
/* разобрать просьбу: какую привычку, цель и условия она меняет. Ничего не пишет. Ошибка — текстом.
   Ответ: {g цель как станет, cur прежняя или null, own своя привычка, add: её ещё нет, bad, R: замечание hgCheck} */
export function hgPlan(s, a, { td, exOf, who }) {
  const C = customs(s), M = sums(s), L = hgFix(s.habG), /* цель на убранную привычку места не занимает */ live = L.filter(g => !g.st && (g.k === 'data' || hgOwnK(HG_GOOD, g.k) || hgOwnK(HG_BAD, g.k) || C.some(c => c.id === g.k))), act = live.filter(g => !(M.get(g.id) || {}).hit), list = () => 'Можно: ' + Object.keys(HG_GOOD).concat(Object.keys(HG_BAD)).join(', ') + (C.length ? ' или свои: ' + C.map(c => c.id + ' (' + c.n + ')').join(', ') : '') + '.';
  let cur = a.habit ? live.find(g => g.id === a.habit) : null, k = cur ? cur.k : '', own = null, add = false, r = cur ? cur.r : null, nm = a.name, bad = a.bad;
  if (nm && /^без\s+«(.+)»$/i.test(nm)) { nm = /^без\s+«(.+)»$/i.exec(nm)[1]; bad = true; }
  if (!cur && a.habit) { k = a.habit; own = C.find(c => c.id === k); if (!own && !hgOwnK(HG_GOOD, k) && !hgOwnK(HG_BAD, k)) throw new Error('habit: не знаю такую привычку. ' + list() + ' Для новой своей передай name и bad.'); }
  else if (cur) own = C.find(c => c.id === k) || null;
  else if (nm) { const same = C.filter(c => low(c.n) === low(nm)); own = same.find(c => bad == null || !!c.bad === !!bad) || null; if (!own && same.length) throw new Error('Привычка «' + same[0].n + '» уже есть, она ' + (same[0].bad ? 'вредная' : 'полезная') + ': укажи её id ' + same[0].id + '.'); if (!own) { if (a.stop) throw new Error('Такой привычки нет.'); own = { id: rid('h'), n: nm, bad: !!bad }; add = true; } k = own.id; }
  if (a.rule) {
    const q = a.rule, t = T[q.type], ex = q.id && exOf(s, q.id);
    if (t === 'ex' && !(q.id && ex && ex.n && ex.n !== q.id)) throw new Error('rule.id: такого упражнения нет, возьми id из list_exercises.'); if (t === 'cx' && !arr(s.cx).some(c => c.id === q.id)) throw new Error('rule.id: такого комплекса нет.');
    if (t === 'ex') { const can = HG_EXK[exKind(ex)], m = EXN[q.measure]; if (q.measure && !can.includes(m)) throw new Error('rule.measure: для этого упражнения подходит ' + can.map(x => EXB[x]).join(' или ') + '.'); q.measure = EXB[m || can[0]]; }
    r = hgRule({ t, id: t === 'nut' ? NUTN[q.nutrient] : t === 'cat' ? q.food_type : q.id, q: q.product, m: t === 'ex' ? EXN[q.measure] || 'reps' : q.measure, op: q.op || (t === 'cnt' ? (own ? own.bad : HG_HAND.includes(k)) ? 'max' : 'min' : undefined), v: t === 'cx' ? 1 : hgIsT({ t }) ? hgMin(q.time, t) : q.value });
    if (!r) throw new Error('rule: не хватает поля или число вне границ. Для nutrient нужны nutrient, op, value; для product — product, op, value; для food_type — food_type, value; для exercise — id, measure, value; для wake (подъём, 03:00–14:00) и bedtime (отбой, 19:00–04:00) — time ЧЧ:ММ; для workout, steps, sleep, distance, active, active_kcal, count — value.');
    if (t === 'cnt') { if (!own && !HG_HAND.includes(k)) throw new Error('rule count: отмечать числом можно свою привычку или smoke. Передай habit или name.'); r.op = (own ? own.bad : true) ? 'max' : 'min'; }
    else { if (own) throw new Error('rule: своя привычка отмечается человеком, ей подходит только type count. Для цели по данным name не нужен.'); const k1 = t === 'cat' ? r.id : t === 'steps' ? 'steps' : t === 'sleep' ? 'sleep' : t === 'nut' && r.op === 'min' && r.id === 'water' ? 'water' : t === 'nut' && r.op === 'min' && r.id === 'p' ? 'prot' : 'data'; if (!cur) k = k1; else if (cur.k !== k1 || !hgSame(cur, { k: k1, r })) throw new Error('Это уже другая цель: сними прежнюю и поставь новую.'); }
  }
  if (!k) throw new Error('Нужна habit, name новой привычки или rule. ' + list());
  if (!cur) cur = live.find(g => hgSame(g, { k, r }) && !hgApart(g, { r, wd: a.weekdays && a.weekdays.length ? a.weekdays : null })) || null; if (cur && !a.rule) r = cur.r;
  const hit = !!cur && !!(M.get(cur.id) || {}).hit;
  if (a.stop) { if (!cur) throw new Error('Цели по этой привычке нет.'); return { cur, own, stop: true, hit, name: hgName(cur, own, names(s, exOf)) }; }
  if ((!cur || (hit && a.days > cur.n)) && act.length >= HG_MAX) throw new Error('Уже ' + HG_MAX + ' цели по привычкам. Сначала закончи или сними одну.');
  const g = cur ? { ...cur } : { id: rid('g'), k, n: 66, from: td, sk: 1, rs: 0, wd: null, tm: '20:00', why: '', st: '' };
  if (r) g.r = r; else delete g.r; if (a.manual != null && !(r && r.t === 'cnt')) { if (a.manual) g.mn = 1; else delete g.mn; } bad = hgBad(g, own);
  if (a.days != null) g.n = a.days; if (a.weekdays) g.wd = a.weekdays.length && a.weekdays.length < 7 ? a.weekdays.slice().sort((x, y) => x - y) : null;
  if (a.misses_per_week !== undefined) g.sk = a.misses_per_week === null ? -1 : a.misses_per_week; if (a.restart != null) g.rs = a.restart ? 1 : 0; if (g.sk < 0) g.rs = 0; if (a.remind !== undefined) g.tm = a.remind || '';
  if (k === 'skip' && !g.mn) g.wd = null;
  if (cur && a.weekdays && act.some(x => x.id !== g.id && hgIsT(g.r) && hgSame(x, g) && !hgApart(x, g))) throw new Error('На эти дни такая цель уже есть: выбери другие дни или сними её.');
  if (hit && g.n > cur.n) g.dn = Math.max(cur.dn || 0, cur.n);
  /* условия другие: прошлое по ним не пересуживаем. Путь считает телефон, и его сводка бывает вчерашней: кладём прежние условия, он досчитает сам */
  if (cur && cur.from < td) { const C1 = z => JSON.stringify([z.k, z.r || 0, z.mn || 0, z.sk, z.rs, z.wd]), P0 = { r: cur.r, mn: cur.mn, sk: cur.sk, rs: cur.rs, wd: cur.wd, c: cur.c, o: cur.o }; if (C1(cur) !== C1(g) && !(cur.c >= td) && !cur.pv) { g.pv = P0; g.c = td; delete g.o; } }
  return { g: hgFix([g])[0], cur, own, add, bad, hand: hgByHand(g, own) || !!(r && r.t === 'cnt'), name: hgName(g, own, names(s, exOf)), R: hgCheck(g, own, who) || noSleep(s, g) };
}
/* записать разобранное. Отказ (R.no) проверяет тот, кто зовёт: текст уходит разным людям */
export function hgWrite(s, p, td) {
  const H = s.habits = s.habits || {}; H.custom = Array.isArray(H.custom) ? H.custom : []; if (!H.since) H.since = td; s.habG = Array.isArray(s.habG) ? s.habG : [];
  if (p.stop) { const g = s.habG.find(x => x && x.id === p.cur.id); g.st = p.hit ? 'done' : 'stop'; g.end = td; if (p.hit) g.dn = Math.max(g.dn || 0, g.n); if (p.name) g.nm = p.name.slice(0, 80); if (hgBad(g, p.own)) g.b = 1; return; }
  if (p.add) H.custom.push(p.own); const i = s.habG.findIndex(x => x && x.id === p.g.id); if (i < 0) s.habG.push(p.g); else s.habG[i] = { ...p.g, why: s.habG[i].why || '' };
}
/* своя привычка: добавить, переименовать, убрать. Вместе с убранной снимаются её цели */
export function habSave(s, a, td, who) {
  const H = s.habits = s.habits || {}; H.custom = Array.isArray(H.custom) ? H.custom : []; if (!H.since) H.since = td; const c = a.id ? H.custom.find(x => x && x.id === a.id) : null; if (a.id && !c) throw new Error('Своей привычки с таким id нет.' + (H.custom.length ? ' Есть: ' + H.custom.map(x => x.id + ' (' + x.n + ')').join(', ') + '.' : ''));
  if (a.delete) { if (!c) throw new Error('Чтобы убрать привычку, нужен её id.'); for (const g of arr(s.habG)) if (g.k === c.id && !g.st) { g.st = 'stop'; g.end = td; g.nm = c.n; if (c.bad) g.b = 1; } H.custom = H.custom.filter(x => x !== c); return { ok: true, deleted: c.id }; }
  const n = a.name || (c && c.n); if (!n) throw new Error('name: нужно название.'); const bad = a.bad != null ? a.bad : !!(c && c.bad), R = hgCheck({ n: 66 }, { n, bad }, who); if (R && R.no) throw new Error(R.t);
  const twin = H.custom.find(x => x && x !== c && low(x.n) === low(n)); if (twin) throw new Error('Такая привычка уже есть: ' + twin.id + '.'); if (!c && H.custom.length >= 40) throw new Error('Своих привычек уже сорок: сначала убери лишние.');
  if (c) { c.n = n; if (a.bad != null) c.bad = bad; } else H.custom.push({ id: rid('h'), n, bad }); const x = c || H.custom[H.custom.length - 1]; return { ok: true, id: x.id, name: x.n, harmful: !!x.bad, note: R ? R.t : undefined };
}
/* отметка дня: сделано или было (on), обошлось без вредной (clean), сколько (value) */
export function habLog(s, a, date) {
  const H = s.habits = s.habits || {}; H.days = H.days || {}; H.custom = Array.isArray(H.custom) ? H.custom : []; if (!H.since || H.since > date) H.since = date; const C = customs(s), g = hgFix(s.habG).find(x => x.id === a.habit && !x.st), own = C.find(c => c.id === (g ? g.k : a.habit)), goal = g || hgFix(s.habG).find(x => !x.st && x.k === a.habit);
  if (g && !hgByHand(g, own) && !(g.r && g.r.t === 'cnt') && !a.clean) throw new Error(['steps', 'sleep', 'up', 'bed', 'km', 'act', 'burn'].includes(g.r ? g.r.t : g.k) ? 'Эта цель считается по данным телефона или браслета, вручную её не отмечают. Чтобы человек отмечал сам, вызови set_habit_goal с этим habit и manual: true.' : 'Эта цель считается по записям: вместо отметки запиши саму еду или тренировку.');
  if (!g && !own && !HG_KEEP.includes(a.habit)) throw new Error('Неизвестная привычка. Можно: ' + HG_KEEP.join(', ') + (C.length ? ' или свои: ' + C.map(c => c.id + ' (' + c.n + ')').join(', ') : '') + ', или goal_id цели, которую человек отмечает сам.');
  /* готовую вредную, названную своим именем, дневник привычек и серии читают под этим именем, какая бы цель по ней ни стояла */ const k = goal && !(!g && HG_KEEP.includes(a.habit) && !a.clean) ? hgKey(goal, own) : a.habit, d = H.days[date] = H.days[date] || {}, bad = goal ? hgBad(goal, own) : own ? !!own.bad : true; if (a.clean && !bad) throw new Error('clean: только для вредной привычки.');
  if (a.clean) { d['ok_' + k] = a.on === false ? 0 : 1; if (a.on !== false) d[k] = 0; } else { d[k] = a.on === false ? 0 : a.value != null ? a.value : 1; if (d[k] && bad) d['ok_' + k] = 0; } return { ok: true, date, habit: a.habit, on: a.on !== false, clean: a.clean || undefined, value: a.value };
}
