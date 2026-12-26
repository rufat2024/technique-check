/* NookFit 5.32: копии состояния на сервере и журнал правок ИИ с отменой.
   state_hist — версии состояния: с телефона не чаще одной на 10 минут, от ИИ каждая; хранятся 30 дней: свежие телефона,
   ИИ и «перед заменой» (по KEEP_LAST каждых) и по одной на каждый день. Фото прогресса в версии не кладутся.
   ai_edits — что изменила каждая правка ИИ через MCP: было → стало по записям; ai_info — готовые строки списка и снимок еды к ней. */
import { packFor, unpackFor, sealText, openText } from './seal.js';
import { dtNightly } from './delta.js';
import { bondNightly } from './bond.js';
const DAY = 864e5, KEEP_DAYS = 30, KEEP_LAST = 15, PIC_DAYS = 3;
const low = t => String(t || '').toLowerCase().replace(/ё/g, 'е').trim();
const keyH = h => h.id || (h.ts ? String(h.ts) : h.date + '|' + h.title);
/* день дневника: настоящая дата ГГГГ-ММ-ДД. Любая другая строка в роли ключа может задеть общие объекты сервера */
export const okDay = d => { if (typeof d !== 'string' || !/^(19|20|21)\d{2}-\d{2}-\d{2}$/.test(d)) return false; const t = new Date(d + 'T00:00:00Z'); return !isNaN(t) && t.toISOString().slice(0, 10) === d; };
/* разбор присланного и сохранённого JSON без служебного ключа __proto__; полный проход только если он в тексте есть (в том числе записанный кодами \\uXXXX) */
export const PROTO = /__proto__|\\u00(5f|70|72|6f|74)/i;
export const safeParse = t => (PROTO.test(t) ? JSON.parse(t, (k, v) => (k === '__proto__' ? undefined : v)) : JSON.parse(t));
const J = x => JSON.stringify(x === undefined ? null : x);
/* одинаковы ли две записи по смыслу: порядок полей не важен, отметки правки и то, что телефон дописывает сам (id тренировки,
   расчётные калории, решение про кардио wc), не считаются. Иначе после первой же синхронизации запись ИИ выглядела изменённой человеком */
const MARKS = { h: ['mt', 'id', 'kcalSrc', 'wc'], fr: ['mt', 'ts', 'id'], fs: ['mt', 'ts', 'id', 'ai'], sp: ['mt', 'ts', 'ai'], sn: ['mt', 'data', 'pic'], ap: ['mt', 'data', 'pic'] };
const sorted = (x, skip) => (Array.isArray(x) ? x.map(q => sorted(q, skip)) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).filter(k => !(skip && skip.includes(k))).sort().map(k => [k, sorted(x[k], k === 'i' ? ['mt'] : null)])) : x);
/* точное равенство без сборки текста: почти все записи при правке ИИ не меняются, а текст собирать дорого */
const eq = (a, b) => { if (a === b) return true; if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false; const k = Object.keys(a); if (k.length !== Object.keys(b).length) return false; for (const x of k) if (!eq(a[x], b[x])) return false; return true; };
function same(t, a, b) {
  if (a === undefined || b === undefined || a === null || b === null) return a === b || (a == null && b == null && t !== 'w');
  if (eq(a, b) || J(a) === J(b)) return true;
  let skip = MARKS[t] || ['mt']; if (t === 'h' && !a.kcalMan && !b.kcalMan) skip = skip.concat('kcal');
  return J(sorted(a, skip)) === J(sorted(b, skip));
}

/* ---------- что считается отдельной записью ---------- */
const arr = (o, k) => (Array.isArray(o[k]) ? o[k] : (o[k] = []));
const life = s => (s.life = s.life || {});
const food = s => (s.food = s.food || {});
const byKey = (L, key, k) => L.findIndex(x => x && key(x) === k);
function listSpec(t, name, list, key) {
  return {
    t, name, get: s => (list(s, false) || []).filter(x => x && key(x) != null).map(x => [String(key(x)), x]),
    put(s, k, v) { const L = list(s, true); const i = byKey(L, x => String(key(x)), k); if (i >= 0) L[i] = v; else L.push(v); },
    del(s, k) { const L = list(s, true); const i = byKey(L, x => String(key(x)), k); if (i >= 0) L.splice(i, 1); },
  };
}
function fieldSpec(t, name, obj) {
  return { t, name, field: true, get: s => Object.entries(obj(s, false) || {}), put(s, k, v) { obj(s, true)[k] = v; }, del(s, k) { delete obj(s, true)[k]; } };
}
const SECTIONS = {
  cycle: [s => s.life && s.life.cycle, (s, v) => { life(s).cycle = v; }],
  habits: [s => s.habits, (s, v) => { s.habits = v; }],
  himp: [s => s.himp, (s, v) => { s.himp = v; }],
  coachNote: [s => s.coachNote, (s, v) => { s.coachNote = v; }],
  foodGoals: [s => s.food && s.food.goals, (s, v) => { food(s).goals = v; }],
  aiph: [s => s.food && s.food.aiph, (s, v) => { food(s).aiph = v; }],
  snaps: [s => s.food && s.food.snaps, (s, v) => { food(s).snaps = v; }],
  inv: [s => s.inv, (s, v) => { s.inv = v; }],
};
/* с 6.27 эти разделы сравниваются по записям (hb, cp, sn, ap ниже); целиком остаются только в старых строках журнала */
const S_OLD = ['cycle', 'habits', 'aiph', 'snaps', 'foodGoals', 'himp'];
/* загруженная история: тренировка узнаётся так же, как при слиянии на телефоне (app/met.js) */
const himp = s => { const I = s.himp = s.himp || {}; I.days = I.days || {}; I.wo = Array.isArray(I.wo) ? I.wo : []; return I; };
export const hwKey = q => q.d + '|' + (q.s || '') + '|' + q.t + '|' + q.min;
const habD = (s, k, w) => { const i = k.indexOf('|'), d = k.slice(0, i); if (w && !okDay(d)) return {}; const H = w ? (s.habits = s.habits || {}) : s.habits || {}; const D = w ? (H.days = H.days || {}) : H.days || {}; return (w ? (D[d] = D[d] || {}) : D[d]) || {}; };
const cyc = s => { const c = life(s).cycle = life(s).cycle || {}; c.periods = Array.isArray(c.periods) ? c.periods : []; return c; };
/* удалённое начало периода помнится в gone (так читают и старые версии приложения), время удаления в s.tomb['cp:дата'] */
export const goneOut = (c, k) => { if ((c.gone || []).includes(k)) c.gone = c.gone.filter(x => x !== k); };
const goneIn = (c, k) => { c.gone = [...new Set((c.gone || []).concat(k))].slice(-200); };
export const SPECS = [
  listSpec('h', 'тренировка', (s, w) => (w ? arr(s, 'hist') : s.hist), keyH),
  {
    t: 'f', name: 'еда',
    get: s => { const o = []; const D = (s.food && s.food.days) || {}; for (const d in D) ((D[d] && D[d].items) || []).forEach(i => { if (i && i.id) o.push([i.id, { d, i }]); }); return o; },
    put(s, k, v) { if (!okDay(v.d)) return; this.del(s, k); const D = food(s).days = food(s).days || {}; const y = D[v.d] = D[v.d] || { items: [], water: 0 }; (y.items = y.items || []).push(v.i); y.items.sort((a, b) => ((a.t || '') < (b.t || '') ? -1 : 1)); },
    del(s, k) { const D = (s.food && s.food.days) || {}; for (const d in D) if (D[d] && D[d].items) D[d].items = D[d].items.filter(i => i.id !== k); },
  },
  {
    t: 'fd', name: 'вода',
    get: s => Object.entries((s.food && s.food.days) || {}).filter(([d, y]) => y && (y.water > 0 || (y.wl || []).length)).map(([d, y]) => [d, { water: y.water || 0, wl: y.wl, w0: y.w0 }]),
    put(s, k, v) { if (!okDay(k)) return; const D = food(s).days = food(s).days || {}; const y = D[k] = D[k] || { items: [] }; y.water = v.water; if (v.wlx) y.wlx = v.wlx; if (v.wl) y.wl = v.wl; else delete y.wl; if (v.w0 != null) y.w0 = v.w0; else delete y.w0; },
    del(s, k) { const y = ((s.food && s.food.days) || {})[k]; if (y) { y.water = 0; delete y.wl; delete y.w0; } },
  },
  listSpec('m', 'замер', (s, w) => (w ? arr(s, 'meas') : s.meas), x => x.date),
  fieldSpec('p', 'профиль', (s, w) => (w ? (s.profile = s.profile || {}) : s.profile)),
  fieldSpec('s', 'настройка', (s, w) => (w ? (s.settings = s.settings || {}) : s.settings)),
  fieldSpec('w', 'расписание', (s, w) => (w ? (s.week = s.week || {}) : s.week)),
  fieldSpec('fg', 'цель питания', (s, w) => (w ? (food(s).goals = food(s).goals || {}) : s.food && s.food.goals)),
  fieldSpec('n', 'заметка', (s, w) => (w ? (s.notes = s.notes || {}) : s.notes)),
  listSpec('c', 'комплекс', (s, w) => (w ? arr(s, 'cx') : s.cx), x => x.id),
  listSpec('x', 'своё упражнение', (s, w) => (w ? arr(s, 'custom') : s.custom), x => x.id),
  /* 6.35: своя привычка и цель по привычке */
  listSpec('hc', 'своя привычка', (s, w) => (w ? arr((s.habits = s.habits || {}), 'custom') : s.habits && s.habits.custom), x => x.id),
  listSpec('hg', 'цель по привычке', (s, w) => (w ? arr(s, 'habG') : s.habG), x => x.id),
  listSpec('lm', 'самочувствие', (s, w) => (w ? arr(life(s), 'mood') : s.life && s.life.mood), x => x.id),
  listSpec('li', 'близость', (s, w) => (w ? arr(life(s), 'intim') : s.life && s.life.intim), x => x.id),
  listSpec('fr', 'справочник еды', (s, w) => (w ? arr(food(s), 'ref') : s.food && s.food.ref), x => x.n && low(x.n)),
  listSpec('fs', 'избранное еды', (s, w) => (w ? arr(food(s), 'star') : s.food && s.food.star), x => x.n && (x.t || '') + '|' + low(x.n)),
  /* отметка привычки за день; 0 = снята */
  { t: 'hb', name: 'привычка', get: s => { const o = [], D = (s.habits && s.habits.days) || {}; for (const d in D) for (const k in D[d] || {}) if (D[d][k]) o.push([d + '|' + k, D[d][k] === true ? 1 : D[d][k]]); return o; }, put(s, k, v) { habD(s, k, 1)[k.slice(k.indexOf('|') + 1)] = v || 1; }, del(s, k) { habD(s, k, 1)[k.slice(k.indexOf('|') + 1)] = 0; } },
  /* месячные по дате начала */
  { t: 'cp', name: 'месячные', get: s => (((s.life && s.life.cycle) || {}).periods || []).filter(p => p && p.s).map(p => [p.s, p]), put(s, k, v) { const c = cyc(s); c.periods = c.periods.filter(p => p.s !== k).concat(v).sort((a, b) => (a.s < b.s ? -1 : 1)); goneOut(c, k); }, del(s, k) { const c = cyc(s); c.periods = c.periods.filter(p => p.s !== k); goneIn(c, k); } },
  listSpec('sn', 'фото еды на расчёт', (s, w) => (w ? arr(food(s), 'snaps') : s.food && s.food.snaps), x => x.id),
  listSpec('ap', 'фото блюда', (s, w) => (w ? arr(food(s), 'aiph') : s.food && s.food.aiph), x => x.id),
  /* покупки: телефоны складывают списки по id, поэтому убранное не исчезает, а получает del */
  { ...listSpec('sp', 'покупка', (s, w) => (w ? arr(food(s), 'shop') : s.food && s.food.shop), x => x.id), del(s, k) { const x = arr(food(s), 'shop').find(q => q && q.id === k); if (x) x.del = x.ts = Date.now(); } },
  /* загруженная история (6.28): по дням и по тренировкам, а не одним куском */
  { t: 'hd', name: 'день истории', get: s => Object.entries((s.himp && s.himp.days) || {}), put(s, k, v) { if (okDay(k)) himp(s).days[k] = v; }, del(s, k) { delete himp(s).days[k]; } },
  { t: 'hw', name: 'тренировка истории', get: s => ((s.himp && s.himp.wo) || []).filter(Boolean).map(w => [hwKey(w), w]), put(s, k, v) { himp(s).wo.push(v); }, del(s, k) { const I = himp(s); I.wo = I.wo.filter(w => hwKey(w) !== k); } },
  {
    t: 'S', name: 'раздел', get: s => Object.entries(SECTIONS).filter(([k]) => !S_OLD.includes(k)).map(([k, [g]]) => [k, g(s)]).filter(x => x[1] !== undefined),
    put(s, k, v) { SECTIONS[k][1](s, v); }, del(s, k) { SECTIONS[k][1](s, undefined); },
  },
];
const SPEC = Object.fromEntries(SPECS.map(x => [x.t, x]));

/* разница двух состояний по записям: [{t, k, b (было), a (стало)}] */
export function recDiff(before, after) {
  const out = [];
  for (const sp of SPECS) {
    const B = new Map(sp.get(before || {})), A = new Map(sp.get(after || {}));
    for (const k of new Set([...B.keys(), ...A.keys()])) {
      const b = B.get(k), a = A.get(k);
      if (sp.t === 'ap' && a === undefined) continue; /* старые картинки чистит сервер, это не правка ИИ */
      if (!same(sp.t, b, a)) out.push({ t: sp.t, k, b, a });
    }
  }
  return out;
}
const cur = (s, t, k) => (t === 'S' ? SECTIONS[k] && SECTIONS[k][0](s) : new Map(SPEC[t].get(s)).get(k));
/* где лежит отметка правки: в самой записи (mt) или в s.fmt['вид:ключ']; ключи те же, что в app/rv.js (rvList, RV_LISTS, RV_FIELDS) */
const SET_MT = new Set(['h', 'm', 'c', 'x', 'hc', 'hg', 'lm', 'li', 'fr', 'fs', 'cp', 'sn']);
const FMT = new Set(['p', 's', 'w', 'hb', 'fg']), FMT_S = ['inv'];
const FR_TS = new Set(['fr', 'sp']); /* их телефон сливает ещё и по ts */
const NO_TOMB = new Set(['S', 'sn', 'ap', 'sp', 'fd', 'n']);
/* загруженная история: своих отметок у дней нет, телефон сверяет время раздела (himp.ts) с отметкой удаления или правки дня */
const HIMP = new Set(['hd', 'hw']);
/* отметки изменения, чтобы телефон с неотправленными правками принял его при слиянии, а не вернул прежнее (6.27).
   Ставятся здесь для любого инструмента по разнице «было → стало», поэтому забыть их в новом инструменте нельзя */
function mark(s, t, k, now, v) {
  const id = t + ':' + k; s.tomb = s.tomb || {}; s.fmt = s.fmt || {};
  /* период, который человек когда-то удалял, лежит у телефона в списке gone: отметка 1 («удаляли давно») даёт новой записи победить */
  if (v === undefined) { if (!NO_TOMB.has(t)) s.tomb[id] = now; } else if (t === 'cp') s.tomb[id] = 1; else delete s.tomb[id];
  if (v && typeof v === 'object') { if (SET_MT.has(t)) v.mt = now; if (t === 'f') v.i.mt = now; if (FR_TS.has(t)) v.ts = now; if (t === 'S' && k === 'himp') v.ts = now; }
  if (FMT.has(t) || (t === 'S' && FMT_S.includes(k))) s.fmt[id] = now;
  if (t === 'n') { s.nmt = s.nmt || {}; s.nmt[k] = now; }
  /* убранная настройка: отметка правки позже отметки удаления, иначе телефон при слиянии сочтёт её лишней и вернёт своё значение */
  if (t === 's' && v === undefined) s.fmt[id] = now + 1;
}
export function stampChanges(s, before, now) { const ch = recDiff(before, s); for (const c of ch) mark(s, c.t, c.k, now, c.a); return ch; }
/* отмена внутри вложенной настройки: возвращаются только те поля, что менял ИИ и которые с тех пор не трогали. Телефон мог дописать туда свои умолчания */
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
function undoObj(now, b, a) { let n = 0; for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) { if (J(b[k]) === J(a[k])) continue; if (isObj(b[k]) && isObj(a[k]) && isObj(now[k])) n += undoObj(now[k], b[k], a[k]); else if (J(sorted(now[k])) === J(sorted(a[k]))) { if (b[k] === undefined) delete now[k]; else now[k] = JSON.parse(J(b[k])); n++; } } return n; }
/* вода: убираются только записи, добавленные ИИ, выпитое человеком позже остаётся. null = нечего убирать */
function undoWater(s, k, b, a) {
  const y = ((s.food && s.food.days) || {})[k], had = new Set(((b && b.wl) || []).map(q => q.id)), add = ((a && a.wl) || []).map(q => q.id).filter(x => !had.has(x));
  if (!y || !add.length || !(y.wl || []).some(q => add.includes(q.id)) || ((b && b.wl) || []).some(q => !(a.wl || []).some(z => z.id === q.id))) return null;
  y.wl = y.wl.filter(q => !add.includes(q.id)); y.wlx = [...new Set((y.wlx || []).concat(add))].slice(-300); y.water = Math.max(0, Math.round((y.w0 || 0) + y.wl.reduce((q, w) => q + (+w.ml || 0), 0))); return true;
}
/* отменить правку: каждая запись возвращается к «было», только если сейчас она такая, какой её сделал ИИ.
   Отметки mt, fmt и tomb ставятся так, чтобы телефоны при слиянии приняли отмену, а не вернули правку ИИ */
/* back: как вернуть программу на недели (pgBack из progc.js; файл собирается, поэтому приходит из index.js) */
export function undoChanges(s, changes, now, back = was => was) {
  let done = 0, skipped = 0, was = 0, lost = 0; s.tomb = s.tomb || {}; s.fmt = s.fmt || {};
  /* загруженных тренировок бывает до 3000: ищем их по одной карте, а не строим её заново на каждую запись */
  const W = changes.some(c => c.t === 'hw') ? new Map(SPEC.hw.get(s)) : null;
  for (const c of changes) {
    const sp = SPEC[c.t]; if (!sp) { skipped++; continue; }
    const nowV = W && c.t === 'hw' ? W.get(c.k) : c.t === 'hd' ? ((s.himp && s.himp.days) || {})[c.k] : cur(s, c.t, c.k);
    /* снимок еды в журнале живёт три дня: без него возвращать фото «на расчёт» незачем, считать было бы нечего */
    if (c.t === 'sn' && c.b && c.b.pic) continue;
    if (HIMP.has(c.t)) {
      if (!same(c.t, nowV, c.a)) { if (same(c.t, nowV, c.b)) was++; else if (nowV === undefined) lost++; skipped++; continue; }
      const v = c.b === undefined ? undefined : JSON.parse(J(c.b)); if (c.t === 'hw') { if (v) W.set(c.k, v); else W.delete(c.k); } else if (v) sp.put(s, c.k, v); else sp.del(s, c.k);
      const id = c.t + ':' + c.k; if (v) { delete s.tomb[id]; s.fmt[id] = now; } else s.tomb[id] = now; himp(s).ts = now; done++; continue;
    }
    if (c.t === 'fd' && undoWater(s, c.k, c.b, c.a)) { done++; continue; }
    /* программа на недели (6.31) — одно значение: поля двух разных программ не смешиваем. Менял позже — не трогаем */
    const prog = c.t === 's' && c.k === 'prog';
    if (prog && same(c.t, nowV, c.a)) { sp.put(s, c.k, back(c.b === undefined ? undefined : JSON.parse(J(c.b)), nowV, 'u' + now.toString(36))); mark(s, c.t, c.k, now, cur(s, c.t, c.k)); done++; continue; }
    if (!same(c.t, nowV, c.a)) {
      if (!prog && (c.t === 's' || c.t === 'S') && isObj(nowV) && isObj(c.b) && isObj(c.a) && undoObj(nowV, c.b, c.a)) { mark(s, c.t, c.k, now, nowV); done++; continue; }
      if (same(c.t, nowV, c.b)) was++; else if (nowV === undefined || (c.t === 'sp' && nowV.del)) lost++; skipped++; continue;
    }
    if (c.b === undefined) { sp.del(s, c.k); s.tomb[c.t + ':' + c.k] = now;
      if (c.t === 'fd') { const y = ((s.food || {}).days || {})[c.k]; const ids = ((c.a && c.a.wl) || []).map(q => q.id); if (y && ids.length) y.wlx = [...new Set((y.wlx || []).concat(ids))].slice(-300); } }
    else {
      let v = JSON.parse(J(c.b));
      if (SET_MT.has(c.t) && v && typeof v === 'object') v.mt = now;
      if (c.t === 'f') v.i.mt = now;
      if (c.t === 'S' && c.k === 'himp' && v) v.ts = now;
      if (c.t === 'S' && c.k === 'cycle' && v) { const keep = new Set((v.periods || []).map(p => p.s)); const gone = ((c.a && c.a.periods) || []).map(p => p.s).filter(x => !keep.has(x)); if (gone.length) v.gone = [...new Set((v.gone || []).concat(gone))].slice(-200); }
      /* вода записями: телефоны объединяют записи воды, поэтому убранные отмечаем в wlx, иначе вернутся */
      if (c.t === 'fd') { const keep = new Set(((v && v.wl) || []).map(q => q.id)); const del = ((c.a && c.a.wl) || []).map(q => q.id).filter(x => !keep.has(x)); if (del.length) { const y = (((s.food || {}).days || {})[c.k]) || {}; v.wlx = [...new Set((y.wlx || []).concat(del))].slice(-300); } }
      sp.put(s, c.k, v); delete s.tomb[c.t + ':' + c.k];
    }
    /* созданное ИИ упражнение или комплекс: в комплексах и расписании не должно остаться ссылок в никуда */
    if (c.t === 'x') { s.gone = s.gone || {}; if (c.b === undefined) { s.gone[c.k] = { ...c.a, gone: 1 }; (s.cx || []).forEach(q => { const n = (q.items || []).length; q.items = (q.items || []).filter(i => i.ex !== c.k); if (q.items.length !== n) q.mt = now; }); } else delete s.gone[c.k]; }
    if (c.t === 'c' && c.b === undefined) for (const d in s.week || {}) if (s.week[d] === c.k) { s.week[d] = null; s.fmt['w:' + d] = now; }
    mark(s, c.t, c.k, now, cur(s, c.t, c.k)); done++;
  }
  if (W) himp(s).wo = [...W.values()].sort((p, q) => (p.d + (p.s || '') < q.d + (q.s || '') ? -1 : 1));
  /* why: почему ничего не вернулось; тогда правка не считается отменённой */
  return done ? { done, skipped } : { done, skipped, why: changes.length && changes.every(c => c.t === 'sn') ? 'Снимок уже не хранится, пересчитать его нельзя' : changes.length && changes.every(c => c.t === 'ap') ? 'Фото уже стоит на телефоне, убери его у блюда' : was && was === skipped ? 'Уже как было до правки ИИ' : lost && lost + was === skipped ? 'Этого уже нет: ты удалил сам' : 'Ты менял это позже, оставлено как есть' };
}

/* понятные строки для экрана «Правки ИИ» */
const PROF = { name: 'имя', age: 'возраст', height: 'рост', sex: 'пол', goal: 'цель', freq: 'тренировок в неделю', equip: 'оборудование', place: 'место тренировок' };
const DN = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
const short = v => { const t = Array.isArray(v) ? v.join(', ') : v && typeof v === 'object' ? '…' : String(v == null ? '—' : v); return t.length > 40 ? t.slice(0, 39) + '…' : t; };
function what(t, k, v) {
  if (!v) return '';
  if (t === 'h') return `${v.date} «${v.title || 'Тренировка'}», ${Math.round((v.dur || 0) / 60)} мин`;
  if (t === 'f') return `«${v.i.n || 'Еда'}» ${v.i.kcal || 0} ккал, ${v.d}`;
  if (t === 'm') return k + ': ' + Object.entries(v).filter(([q]) => !['date', 'mt'].includes(q)).map(([q, x]) => q + ' ' + x).join(', ');
  if (t === 'c') return `«${v.name || ''}»`;
  if (t === 'lm') return `${v.d} ${v.t || ''}`;
  if (t === 'li') return `${v.d}`;
  if (t === 'fr' || t === 'fs') return `«${v.n}»`;
  if (t === 'x' || t === 'hc') return `«${v.n || ''}»`;
  if (t === 'hg') return `${v.n} дн.${v.st === 'stop' ? ', снята' : ''}`;
  return '';
}
export function describe(all) {
  /* загруженную историю показываем одной строкой: в ней сотни дней */
  const H = all.filter(c => c.t === 'hd'), HW = all.filter(c => c.t === 'hw').length, D = H.map(c => c.k).sort(), changes = all.filter(c => !HIMP.has(c.t));
  return (H.length || HW ? ['старая история: ' + [H.length ? `дней ${H.length} (${D[0]}${D.length > 1 ? ' – ' + D[D.length - 1] : ''})` : '', HW ? `тренировок ${HW}` : ''].filter(Boolean).join(', ')] : []).concat(changes.slice(0, 30).map(c => {
    const sp = SPEC[c.t]; if (!sp) return '';
    if (c.t === 'p' || c.t === 's') return `${sp.name}: ${c.t === 'p' ? (PROF[c.k] || c.k) : c.k} ${short(c.b)} → ${short(c.a)}`;
    if (c.t === 'fg') return `цель питания: ${{ kcal: 'калории', p: 'белки', f: 'жиры', c: 'углеводы', water: 'вода' }[c.k] || 'другое'} ${short(c.b)} → ${short(c.a)}`;
    if (c.t === 'w') return `расписание ${DN[+c.k] || c.k}: ${short(c.b)} → ${short(c.a)}`;
    if (c.t === 'fd') return `вода ${c.k}: ${(c.b && c.b.water) || 0} → ${(c.a && c.a.water) || 0} мл`;
    if (c.t === 'hb') { const i = c.k.indexOf('|'), q0 = c.k.slice(i + 1), ok = q0.startsWith('ok_'), q = ok ? q0.slice(3) : q0; return `${c.a ? '+' : '−'} ${ok ? 'день без привычки' : 'привычка'}${c.a > 1 ? ' ' + c.a + '×' : ''} ${{ alc: 'алкоголь', energy: 'энергетик', smoke: 'курение', sweet: 'много сладкого', fast: 'фастфуд' }[q] || 'своя'}, ${c.k.slice(0, i)}`; }
    if (c.t === 'cp') { const q = c.a || c.b; return `${!c.b ? '+' : !c.a ? '−' : 'изменено:'} месячные ${q.s}${q.e ? ' – ' + q.e : ''}`; }
    if (c.t === 'sn') return 'фото еды посчитано'; if (c.t === 'ap') return `фото блюда «${(c.a || c.b).n || ''}»`;
    if (c.t === 'sp') { const q = c.a || c.b; return `${!c.b ? '+ покупка' : q.del ? '− покупка' : q.done && !c.b.done ? 'куплено:' : 'изменено: покупка'} «${q.n || ''}»`; }
    if (c.t === 'S') return `изменён раздел «${{ cycle: 'цикл', habits: 'привычки', himp: 'старая история', coachNote: 'сообщение тренера', foodGoals: 'цели питания', aiph: 'фото блюд', snaps: 'фото еды на расчёт', inv: 'инвентарь' }[c.k] || c.k}»`;
    if (c.t === 'n') return `заметка ${c.k}`;
    if (c.b === undefined) return `+ ${sp.name} ${what(c.t, c.k, c.a)}`;
    if (c.a === undefined) return `− ${sp.name} ${what(c.t, c.k, c.b)}`;
    return `изменено: ${sp.name} ${what(c.t, c.k, c.a)}`;
  }).filter(Boolean)).concat(changes.length > 30 ? [`и ещё ${changes.length - 30}`] : []);
}

/* ---------- версии ---------- */
const info = s => { const D = (s.food && s.food.days) || {}; return { hist: (s.hist || []).length, meas: (s.meas || []).length, food: Object.values(D).filter(d => d && (d.items || []).length).length, cx: (s.cx || []).length }; };
/* копия, спасённая перед «Заменить в аккаунте». Подпись видна человеку как есть: старые версии приложения показывают её без перевода */
export const BEFORE = 'Перед заменой данных';
const PRUNE = `DELETE FROM state_hist WHERE sid = ? AND (updated <= ? OR updated NOT IN (SELECT updated FROM (SELECT updated,
  ROW_NUMBER() OVER (PARTITION BY CASE WHEN src LIKE 'ai:%' THEN 1 WHEN src = '${BEFORE}' THEN 2 ELSE 0 END ORDER BY updated DESC) AS n,
  ROW_NUMBER() OVER (PARTITION BY updated / 86400000 ORDER BY updated DESC) AS d FROM state_hist WHERE sid = ?) WHERE n <= ${KEEP_LAST} OR d = 1))`;
/* текст состояния без фото прогресса: в копиях они не нужны (возврат копии фото не трогает), а снятая галочка обещает их убрать */
function noPhotos(state, j) {
  const p = ',"photos":' + JSON.stringify(state.photos), i = j.indexOf(p); if (i > 0) return j.slice(0, i) + j.slice(i + p.length);
  const o = { ...state }; delete o.photos; return JSON.stringify(o);
}
const insVer = (env, sid, updated, src, inf, text) => env.DB.prepare('INSERT INTO state_hist (sid, updated, src, bucket, info, json) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(sid, updated) DO UPDATE SET src = excluded.src').bind(sid, updated, src, Math.floor(updated / 6e5), inf, text);
/* z: копия нового вида, без фото; по нему ночная чистка узнаёт старые */
const infoZ = s => JSON.stringify({ ...info(s), z: 1 });
/* inf: счётчики для списка копий, если состояние не разбирали (отправка частями).
   j: только что записанный текст состояния. Без фото копию делает сама база из строки state: второй раз слать полтора мегабайта не нужно */
export async function recordVersion(env, sid, j, state, updated, src, inf) {
  try {
    const z = inf ? JSON.stringify({ ...inf, z: 1 }) : infoZ(state), bucket = Math.floor(updated / 6e5), L = [];
    L.push(state.photos ? insVer(env, sid, updated, src, z, packFor(env, sid, noPhotos(state, j)).text)
      : env.DB.prepare('INSERT INTO state_hist (sid, updated, src, bucket, info, json) SELECT id, updated, ?, ?, ?, json FROM state WHERE id = ? AND updated = ?').bind(src, bucket, z, sid, updated));
    /* прежняя копия телефона из тех же 10 минут уходит, только когда новая легла */
    if (src === 'app') L.push(env.DB.prepare("DELETE FROM state_hist WHERE sid = ? AND src = 'app' AND bucket = ? AND updated < ? AND EXISTS (SELECT 1 FROM state_hist WHERE sid = ? AND updated = ?)").bind(sid, bucket, updated, sid, updated));
    L.push(env.DB.prepare(PRUNE).bind(sid, updated - KEEP_DAYS * DAY, sid)); await env.DB.batch(L);
  } catch (e) { /* копия не должна мешать основной записи */ }
}
/* перед записью «заменить в аккаунте»: прежние данные остаются отдельной копией, чистка 10-минутного окна её не заденет. Ответ: версия прежних данных */
export async function keepBefore(env, sid) {
  const was = await env.DB.prepare('SELECT updated FROM state WHERE id = ?').bind(sid).first(); if (!was) return 0;
  try {
    const r = await env.DB.prepare('UPDATE state_hist SET src = ? WHERE sid = ? AND updated = ?').bind(BEFORE, sid, was.updated).run(); if (r.meta.changes) return was.updated;
    const row = await env.DB.prepare('SELECT json, updated FROM state WHERE id = ?').bind(sid).first();
    const s = safeParse(unpackFor(env, sid, row.json)); if (s) await insVer(env, sid, row.updated, BEFORE, infoZ(s), packFor(env, sid, noPhotos(s, JSON.stringify(s))).text).run();
  } catch (e) { if (e.seal) throw e; /* прежние данные не открылись ключом: не затираем их */ /* копия не должна мешать основной записи */ }
  return was.updated;
}
export async function listVersions(env, sid) {
  const r = await env.DB.prepare('SELECT updated, src, info FROM state_hist WHERE sid = ? ORDER BY updated DESC LIMIT 100').bind(sid).all();
  return ((r && r.results) || []).map(x => { const i = JSON.parse(x.info || '{}'); delete i.z; return { updated: x.updated, src: x.src, info: i }; });
}
export async function getVersion(env, sid, updated) {
  const r = await env.DB.prepare('SELECT json FROM state_hist WHERE sid = ? AND updated = ?').bind(sid, updated).first();
  const s = r ? safeParse(unpackFor(env, sid, r.json)) : null; if (s) delete s.photos; return s;
}

/* ---------- правки ИИ ---------- */
/* предел журнала на человека: столько правок и столько символов в них; старшие уходят первыми */
const EDITS_MAX = 1000, EDITS_SIZE = 10e6;
export async function logAiEdit(env, sid, tool, ch) {
  try {
    if (!ch || !ch.length) return [];
    /* картинки в журнал не идут. Снимок еды, который ИИ посчитал, лежит рядом три дня: с ним отмена вернёт фото «на расчёт» */
    const pics = {}, cut = (x, k) => { if (!x || !x.data) return x; if (k) pics[k] = x.data; const o = { ...x, pic: 1 }; delete o.data; return o; };
    const L = ch.map(c => (c.t === 'sn' ? { ...c, b: cut(c.b, c.k), a: cut(c.a) } : c.t === 'ap' ? { ...c, b: cut(c.b), a: cut(c.a) } : c)), text = JSON.stringify(L);
    /* правка больше строки базы делится пополам: раньше она молча не записывалась, и отменить её было нельзя */
    if (text.length > 6e5 && ch.length > 1) { const h = ch.length >> 1; const A = await logAiEdit(env, sid, tool, ch.slice(0, h)); return A.concat(await logAiEdit(env, sid, tool, ch.slice(h))); }
    const now = Date.now(), r = await env.DB.prepare('INSERT INTO ai_edits (sid, ts, tool, changes, undone) VALUES (?, ?, ?, ?, 0)').bind(sid, now, tool, sealText(env, sid, text)).run(), id = r.meta.last_row_id;
    await env.DB.batch([
      env.DB.prepare('INSERT INTO ai_info (eid, sid, ts, n, size, lines, pics) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, sid, now, L.length, text.length, sealText(env, sid, JSON.stringify(describe(L))), Object.keys(pics).length ? sealText(env, sid, JSON.stringify(pics)) : null),
      env.DB.prepare('UPDATE ai_info SET pics = NULL WHERE sid = ? AND ts < ? AND pics IS NOT NULL').bind(sid, now - PIC_DAYS * DAY),
      env.DB.prepare('DELETE FROM ai_edits WHERE sid = ? AND ts < ?').bind(sid, now - KEEP_DAYS * DAY),
      env.DB.prepare(`DELETE FROM ai_edits WHERE sid = ? AND id IN (SELECT eid FROM (SELECT eid, SUM(size) OVER (ORDER BY eid DESC) AS s, ROW_NUMBER() OVER (ORDER BY eid DESC) AS k FROM ai_info WHERE sid = ?) WHERE s > ${EDITS_SIZE} OR k > ${EDITS_MAX})`).bind(sid, sid),
      env.DB.prepare('DELETE FROM ai_info WHERE sid = ? AND eid NOT IN (SELECT id FROM ai_edits WHERE sid = ?)').bind(sid, sid),
    ]);
    return [id];
  } catch (e) { return []; /* журнал не должен мешать записи */ }
}
/* список берёт готовые строки. У правок, записанных до 6.28, их нет: небольшие описываем на месте, тяжёлые (с фото внутри) не читаем */
export async function listAiEdits(env, sid) {
  const r = await env.DB.prepare(`SELECT e.id AS id, e.ts AS ts, e.tool AS tool, e.undone AS undone, i.n AS n, i.lines AS lines, CASE WHEN i.eid IS NULL AND length(e.changes) < 100000 THEN e.changes END AS changes
    FROM ai_edits e LEFT JOIN ai_info i ON i.eid = e.id WHERE e.sid = ? ORDER BY e.ts DESC, e.id DESC LIMIT 100`).bind(sid).all();
  return ((r && r.results) || []).map(x => {
    const o = { id: x.id, ts: x.ts, tool: String(x.tool).replace(/^chat:.*/, 'chat'), undone: !!x.undone }; if (x.lines) return { ...o, count: x.n, lines: JSON.parse(openText(env, sid, x.lines)) };
    const ch = x.changes ? JSON.parse(openText(env, sid, x.changes)) : null; return { ...o, count: ch ? ch.length : 1, lines: ch ? describe(ch) : ['большая правка, подробности не показаны'] };
  });
}
export async function getAiEdit(env, sid, id) {
  const r = await env.DB.prepare('SELECT e.id AS id, e.changes AS changes, e.undone AS undone, i.pics AS pics FROM ai_edits e LEFT JOIN ai_info i ON i.eid = e.id WHERE e.sid = ? AND e.id = ?').bind(sid, id).first(); if (!r) return null;
  const changes = safeParse(openText(env, sid, r.changes) || '[]'), P = r.pics ? JSON.parse(openText(env, sid, r.pics)) : {};
  for (const c of changes) if (c.t === 'sn' && c.b && c.b.pic && P[c.k]) { delete c.b.pic; c.b.data = P[c.k]; }
  return { id: r.id, changes, undone: !!r.undone };
}
export async function markUndone(env, sid, id) { await env.DB.prepare('UPDATE ai_edits SET undone = 1 WHERE sid = ? AND id = ?').bind(sid, id).run(); }
/* стереть копии и журнал: по кнопке и при удалении аккаунта */
export const wipeHist = (env, sid) => ['state_hist', 'ai_edits', 'ai_info', 'state_log'].map(t => env.DB.prepare(`DELETE FROM ${t} WHERE sid = ?`).bind(sid));

/* ---------- ночная чистка по всем аккаунтам (6.28) ----------
   Раньше старое уходило только при следующей записи того же человека: кто бросил приложение, оставлял копии навсегда.
   Удаляем частями: одно удаление сотен мегабайт база не успеет */
/* бесплатный тариф даёт на один запуск 50 обращений к базе: что не успели, доделает следующая ночь */
async function lots(max, run) { let n = 0; for (let i = 0; i < max; i++) { const c = (await run()).meta.changes; n += c; if (!c) break; } return n; }
export async function nightly(env, now, sessionTtl, seal) {
  const out = {}, old = now - KEEP_DAYS * DAY, step = async (k, f) => { try { out[k] = await f(); } catch (e) { out[k] = 'ошибка: ' + e.message; } };
  await step('versions', () => lots(12, () => env.DB.prepare('DELETE FROM state_hist WHERE rowid IN (SELECT rowid FROM state_hist WHERE updated <= ? LIMIT 50)').bind(old).run()));
  await step('edits', () => lots(6, () => env.DB.prepare('DELETE FROM ai_edits WHERE id IN (SELECT id FROM ai_edits WHERE ts < ? LIMIT 200)').bind(old).run()));
  await step('info', async () => { await env.DB.prepare('UPDATE ai_info SET pics = NULL WHERE ts < ? AND pics IS NOT NULL').bind(now - PIC_DAYS * DAY).run(); return (await env.DB.prepare('DELETE FROM ai_info WHERE ts < ?').bind(old).run()).meta.changes; });
  await step('chat', async () => (await env.DB.prepare('DELETE FROM ai_do WHERE ts < ?').bind(now - 7 * DAY).run(), await env.DB.prepare('DELETE FROM ai_use WHERE day < ?').bind(new Date(now - 7 * DAY).toISOString().slice(0, 10)).run()).meta.changes); /* счётчики вопросов встроенному ИИ */
  await step('log', async () => (await dtNightly(env, now)).meta.changes);
  await step('bonds', () => bondNightly(env, now));
  await step('sessions', async () => { const n = (await env.DB.prepare('DELETE FROM sessions WHERE created < ?').bind(now - sessionTtl).run()).meta.changes; await env.DB.prepare("DELETE FROM session_info WHERE hash NOT LIKE 'mcp:%' AND hash NOT IN (SELECT hash FROM sessions)").run(); return n; });
  /* копии, записанные до 6.28, хранили и фото прогресса: убираем их оттуда. Через месяц таких копий не останется */
  await step('photos', () => lots(20, () => env.DB.prepare(`UPDATE state_hist SET json = CASE WHEN json_valid(json) THEN json_remove(json, '$.photos') ELSE json END, info = json_set(COALESCE(info, '{}'), '$.z', 1) WHERE rowid IN (SELECT rowid FROM state_hist WHERE info IS NULL OR info NOT LIKE '%"z":%' LIMIT 5)`).run()));
  if (seal) await step('seal', seal);
  return out;
}
