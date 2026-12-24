/* NookFit 5.32: копии состояния на сервере и журнал правок ИИ с отменой.
   state_hist — версии состояния: с телефона не чаще одной на 10 минут, от ИИ каждая; хранятся 30 дней
   (последние 40 и по одной на каждый день). ai_edits — что изменила каждая правка ИИ через MCP: было → стало по записям. */
const DAY = 864e5, KEEP_DAYS = 30, KEEP_LAST = 40;
const low = t => String(t || '').toLowerCase().replace(/ё/g, 'е').trim();
const keyH = h => h.id || (h.ts ? String(h.ts) : h.date + '|' + h.title);
/* день дневника: настоящая дата ГГГГ-ММ-ДД. Любая другая строка в роли ключа может задеть общие объекты сервера */
export const okDay = d => { if (typeof d !== 'string' || !/^(19|20|21)\d{2}-\d{2}-\d{2}$/.test(d)) return false; const t = new Date(d + 'T00:00:00Z'); return !isNaN(t) && t.toISOString().slice(0, 10) === d; };
/* разбор присланного и сохранённого JSON без служебного ключа __proto__; полный проход только если он в тексте есть (в том числе записанный кодами \\uXXXX) */
export const safeParse = t => (/__proto__|\\u00(5f|70|72|6f|74)/i.test(t) ? JSON.parse(t, (k, v) => (k === '__proto__' ? undefined : v)) : JSON.parse(t));
const J = x => JSON.stringify(x === undefined ? null : x);
/* одинаковы ли две записи по смыслу: порядок полей не важен, отметки правки и то, что телефон дописывает сам (id тренировки,
   расчётные калории), не считаются. Иначе после первой же синхронизации запись ИИ выглядела изменённой человеком */
const MARKS = { h: ['mt', 'id', 'kcalSrc'], fr: ['mt', 'ts', 'id'], fs: ['mt', 'ts', 'id', 'ai'], sp: ['mt', 'ts', 'ai'] };
const sorted = (x, skip) => (Array.isArray(x) ? x.map(q => sorted(q, skip)) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).filter(k => !(skip && skip.includes(k))).sort().map(k => [k, sorted(x[k], k === 'i' ? ['mt'] : null)])) : x);
function same(t, a, b) {
  if (a === undefined || b === undefined || a === null || b === null) return a === b || (a == null && b == null && t !== 'w');
  if (J(a) === J(b)) return true;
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
const S_OLD = ['cycle', 'habits', 'aiph', 'snaps', 'foodGoals'];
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
  listSpec('lm', 'самочувствие', (s, w) => (w ? arr(life(s), 'mood') : s.life && s.life.mood), x => x.id),
  listSpec('li', 'близость', (s, w) => (w ? arr(life(s), 'intim') : s.life && s.life.intim), x => x.id),
  listSpec('fr', 'справочник еды', (s, w) => (w ? arr(food(s), 'ref') : s.food && s.food.ref), x => x.n && low(x.n)),
  listSpec('fs', 'избранное еды', (s, w) => (w ? arr(food(s), 'star') : s.food && s.food.star), x => x.n && (x.t || '') + '|' + low(x.n)),
  /* отметка привычки за день; 0 = снята */
  { t: 'hb', name: 'привычка', get: s => { const o = [], D = (s.habits && s.habits.days) || {}; for (const d in D) for (const k in D[d] || {}) if (D[d][k]) o.push([d + '|' + k, 1]); return o; }, put(s, k) { habD(s, k, 1)[k.slice(k.indexOf('|') + 1)] = 1; }, del(s, k) { habD(s, k, 1)[k.slice(k.indexOf('|') + 1)] = 0; } },
  /* месячные по дате начала */
  { t: 'cp', name: 'месячные', get: s => (((s.life && s.life.cycle) || {}).periods || []).filter(p => p && p.s).map(p => [p.s, p]), put(s, k, v) { const c = cyc(s); c.periods = c.periods.filter(p => p.s !== k).concat(v).sort((a, b) => (a.s < b.s ? -1 : 1)); goneOut(c, k); }, del(s, k) { const c = cyc(s); c.periods = c.periods.filter(p => p.s !== k); goneIn(c, k); } },
  listSpec('sn', 'фото еды на расчёт', (s, w) => (w ? arr(food(s), 'snaps') : s.food && s.food.snaps), x => x.id),
  listSpec('ap', 'фото блюда', (s, w) => (w ? arr(food(s), 'aiph') : s.food && s.food.aiph), x => x.id),
  /* покупки: телефоны складывают списки по id, поэтому убранное не исчезает, а получает del */
  { ...listSpec('sp', 'покупка', (s, w) => (w ? arr(food(s), 'shop') : s.food && s.food.shop), x => x.id), del(s, k) { const x = arr(food(s), 'shop').find(q => q && q.id === k); if (x) x.del = x.ts = Date.now(); } },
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
const SET_MT = new Set(['h', 'm', 'c', 'x', 'lm', 'li', 'fr', 'fs', 'cp']);
const FMT = new Set(['p', 's', 'w', 'hb', 'fg']), FMT_S = ['inv'];
const FR_TS = new Set(['fr', 'sp']); /* их телефон сливает ещё и по ts */
const NO_TOMB = new Set(['S', 'sn', 'ap', 'sp', 'fd', 'n']);
/* отметки изменения, чтобы телефон с неотправленными правками принял его при слиянии, а не вернул прежнее (6.27).
   Ставятся здесь для любого инструмента по разнице «было → стало», поэтому забыть их в новом инструменте нельзя */
function mark(s, t, k, now) {
  const v = cur(s, t, k), id = t + ':' + k; s.tomb = s.tomb || {}; s.fmt = s.fmt || {};
  /* период, который человек когда-то удалял, лежит у телефона в списке gone: отметка 1 («удаляли давно») даёт новой записи победить */
  if (v === undefined) { if (!NO_TOMB.has(t)) s.tomb[id] = now; } else if (t === 'cp') s.tomb[id] = 1; else delete s.tomb[id];
  if (v && typeof v === 'object') { if (SET_MT.has(t)) v.mt = now; if (t === 'f') v.i.mt = now; if (FR_TS.has(t)) v.ts = now; if (t === 'S' && k === 'himp') v.ts = now; }
  if (FMT.has(t) || (t === 'S' && FMT_S.includes(k))) s.fmt[id] = now;
  if (t === 'n') { s.nmt = s.nmt || {}; s.nmt[k] = now; }
}
export function stampChanges(s, before, now) { const ch = recDiff(before, s); for (const c of ch) mark(s, c.t, c.k, now); return ch; }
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
export function undoChanges(s, changes, now) {
  let done = 0, skipped = 0, was = 0, lost = 0; s.tomb = s.tomb || {}; s.fmt = s.fmt || {};
  for (const c of changes) {
    const sp = SPEC[c.t]; if (!sp) { skipped++; continue; }
    const nowV = cur(s, c.t, c.k);
    if (c.t === 'fd' && undoWater(s, c.k, c.b, c.a)) { done++; continue; }
    if (!same(c.t, nowV, c.a)) {
      if ((c.t === 's' || c.t === 'S') && isObj(nowV) && isObj(c.b) && isObj(c.a) && undoObj(nowV, c.b, c.a)) { mark(s, c.t, c.k, now); done++; continue; }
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
    mark(s, c.t, c.k, now); done++;
  }
  /* why: почему ничего не вернулось; тогда правка не считается отменённой */
  return done ? { done, skipped } : { done, skipped, why: changes.length && changes.every(c => c.t === 'ap') ? 'Фото уже стоит на телефоне, убери его у блюда' : was && was === skipped ? 'Уже как было до правки ИИ' : lost && lost + was === skipped ? 'Этого уже нет: ты удалил сам' : 'Ты менял это позже, оставлено как есть' };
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
  if (t === 'x') return `«${v.n || ''}»`;
  return '';
}
export function describe(changes) {
  return changes.slice(0, 30).map(c => {
    const sp = SPEC[c.t]; if (!sp) return '';
    if (c.t === 'p' || c.t === 's') return `${sp.name}: ${c.t === 'p' ? (PROF[c.k] || c.k) : c.k} ${short(c.b)} → ${short(c.a)}`;
    if (c.t === 'fg') return `цель питания: ${{ kcal: 'калории', p: 'белки', f: 'жиры', c: 'углеводы', water: 'вода' }[c.k] || 'другое'} ${short(c.b)} → ${short(c.a)}`;
    if (c.t === 'w') return `расписание ${DN[+c.k] || c.k}: ${short(c.b)} → ${short(c.a)}`;
    if (c.t === 'fd') return `вода ${c.k}: ${(c.b && c.b.water) || 0} → ${(c.a && c.a.water) || 0} мл`;
    if (c.t === 'hb') { const i = c.k.indexOf('|'), q = c.k.slice(i + 1); return `${c.a ? '+' : '−'} привычка ${{ alc: 'алкоголь', energy: 'энергетик', smoke: 'курение', sweet: 'много сладкого', fast: 'фастфуд' }[q] || 'своя'}, ${c.k.slice(0, i)}`; }
    if (c.t === 'cp') { const q = c.a || c.b; return `${!c.b ? '+' : !c.a ? '−' : 'изменено:'} месячные ${q.s}${q.e ? ' – ' + q.e : ''}`; }
    if (c.t === 'sn') return 'фото еды посчитано'; if (c.t === 'ap') return `фото блюда «${(c.a || c.b).n || ''}»`;
    if (c.t === 'sp') { const q = c.a || c.b; return `${!c.b ? '+ покупка' : q.del ? '− покупка' : q.done && !c.b.done ? 'куплено:' : 'изменено: покупка'} «${q.n || ''}»`; }
    if (c.t === 'S') return `изменён раздел «${{ cycle: 'цикл', habits: 'привычки', himp: 'старая история', coachNote: 'сообщение тренера', foodGoals: 'цели питания', aiph: 'фото блюд', snaps: 'фото еды на расчёт', inv: 'инвентарь' }[c.k] || c.k}»`;
    if (c.t === 'n') return `заметка ${c.k}`;
    if (c.b === undefined) return `+ ${sp.name} ${what(c.t, c.k, c.a)}`;
    if (c.a === undefined) return `− ${sp.name} ${what(c.t, c.k, c.b)}`;
    return `изменено: ${sp.name} ${what(c.t, c.k, c.a)}`;
  }).filter(Boolean).concat(changes.length > 30 ? [`и ещё ${changes.length - 30}`] : []);
}

/* ---------- версии ---------- */
const info = s => { const D = (s.food && s.food.days) || {}; return { hist: (s.hist || []).length, meas: (s.meas || []).length, food: Object.values(D).filter(d => d && (d.items || []).length).length, cx: (s.cx || []).length }; };
export async function recordVersion(env, sid, json, state, updated, src) {
  try {
    const bucket = Math.floor(updated / 6e5);
    if (src === 'app') await env.DB.prepare("DELETE FROM state_hist WHERE sid = ? AND src = 'app' AND bucket = ?").bind(sid, bucket).run();
    await env.DB.prepare('INSERT INTO state_hist (sid, updated, src, bucket, info, json) VALUES (?, ?, ?, ?, ?, ?)').bind(sid, updated, src, bucket, JSON.stringify(info(state)), json).run();
    /* прореживание: 30 дней, последние 40 и последняя версия каждого дня */
    const rows = ((await env.DB.prepare('SELECT updated FROM state_hist WHERE sid = ? ORDER BY updated DESC').bind(sid).all()).results) || [];
    const lim = updated - KEEP_DAYS * DAY, days = new Set(), drop = [];
    rows.forEach((r, i) => { const d = Math.floor(r.updated / DAY); const keep = r.updated > lim && (i < KEEP_LAST || !days.has(d)); days.add(d); if (!keep) drop.push(r.updated); });
    for (const u of drop) await env.DB.prepare('DELETE FROM state_hist WHERE sid = ? AND updated = ?').bind(sid, u).run();
  } catch (e) { /* копия не должна мешать основной записи */ }
}
export async function listVersions(env, sid) {
  const r = await env.DB.prepare('SELECT updated, src, info FROM state_hist WHERE sid = ? ORDER BY updated DESC LIMIT 100').bind(sid).all();
  return ((r && r.results) || []).map(x => ({ updated: x.updated, src: x.src, info: JSON.parse(x.info || '{}') }));
}
export async function getVersion(env, sid, updated) {
  const r = await env.DB.prepare('SELECT json FROM state_hist WHERE sid = ? AND updated = ?').bind(sid, updated).first();
  return r ? safeParse(r.json) : null;
}

/* ---------- правки ИИ ---------- */
export async function logAiEdit(env, sid, tool, ch) {
  try {
    if (!ch || !ch.length) return;
    const now = Date.now();
    await env.DB.prepare('INSERT INTO ai_edits (sid, ts, tool, changes, undone) VALUES (?, ?, ?, ?, 0)').bind(sid, now, tool, JSON.stringify(ch)).run();
    await env.DB.prepare('DELETE FROM ai_edits WHERE sid = ? AND ts < ?').bind(sid, now - KEEP_DAYS * DAY).run();
  } catch (e) { /* журнал не должен мешать записи */ }
}
export async function listAiEdits(env, sid) {
  const r = await env.DB.prepare('SELECT id, ts, tool, changes, undone FROM ai_edits WHERE sid = ? ORDER BY ts DESC LIMIT 100').bind(sid).all();
  return ((r && r.results) || []).map(x => { const ch = JSON.parse(x.changes || '[]'); return { id: x.id, ts: x.ts, tool: x.tool, undone: !!x.undone, count: ch.length, lines: describe(ch) }; });
}
export async function getAiEdit(env, sid, id) {
  const r = await env.DB.prepare('SELECT id, changes, undone FROM ai_edits WHERE sid = ? AND id = ?').bind(sid, id).first();
  return r ? { id: r.id, changes: safeParse(r.changes || '[]'), undone: !!r.undone } : null;
}
export async function markUndone(env, sid, id) { await env.DB.prepare('UPDATE ai_edits SET undone = 1 WHERE sid = ? AND id = ?').bind(sid, id).run(); }
export async function wipeHist(env, sid) {
  await env.DB.prepare('DELETE FROM state_hist WHERE sid = ?').bind(sid).run();
  await env.DB.prepare('DELETE FROM ai_edits WHERE sid = ?').bind(sid).run();
}
