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
  fieldSpec('n', 'заметка', (s, w) => (w ? (s.notes = s.notes || {}) : s.notes)),
  listSpec('c', 'комплекс', (s, w) => (w ? arr(s, 'cx') : s.cx), x => x.id),
  listSpec('x', 'своё упражнение', (s, w) => (w ? arr(s, 'custom') : s.custom), x => x.id),
  listSpec('lm', 'самочувствие', (s, w) => (w ? arr(life(s), 'mood') : s.life && s.life.mood), x => x.id),
  listSpec('li', 'близость', (s, w) => (w ? arr(life(s), 'intim') : s.life && s.life.intim), x => x.id),
  listSpec('fr', 'справочник еды', (s, w) => (w ? arr(food(s), 'ref') : s.food && s.food.ref), x => x.n && low(x.n)),
  listSpec('fs', 'избранное еды', (s, w) => (w ? arr(food(s), 'star') : s.food && s.food.star), x => x.n && (x.t || '') + '|' + low(x.n)),
  {
    t: 'S', name: 'раздел', get: s => Object.entries(SECTIONS).map(([k, [g]]) => [k, g(s)]).filter(x => x[1] !== undefined),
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
      if (J(b) !== J(a)) out.push({ t: sp.t, k, b, a });
    }
  }
  return out;
}
const cur = (s, t, k) => new Map(SPEC[t].get(s)).get(k);
const SET_MT = new Set(['h', 'm', 'c', 'x', 'lm', 'li', 'fr', 'fs']);
const FMT = new Set(['p', 's', 'w']);
/* отменить правку: каждая запись возвращается к «было», только если сейчас она такая, какой её сделал ИИ.
   Отметки mt, fmt и tomb ставятся так, чтобы телефоны при слиянии приняли отмену, а не вернули правку ИИ */
export function undoChanges(s, changes, now) {
  let done = 0, skipped = 0; s.tomb = s.tomb || {}; s.fmt = s.fmt || {};
  for (const c of changes) {
    const sp = SPEC[c.t]; if (!sp) { skipped++; continue; }
    const nowV = cur(s, c.t, c.k);
    if (J(nowV) !== J(c.a)) { skipped++; continue; }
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
    if (FMT.has(c.t)) s.fmt[c.t + ':' + c.k] = now;
    if (c.t === 'n') { s.nmt = s.nmt || {}; s.nmt[c.k] = now; }
    done++;
  }
  return { done, skipped };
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
    if (c.t === 'w') return `расписание ${DN[+c.k] || c.k}: ${short(c.b)} → ${short(c.a)}`;
    if (c.t === 'fd') return `вода ${c.k}: ${(c.b && c.b.water) || 0} → ${(c.a && c.a.water) || 0} мл`;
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
export async function logAiEdit(env, sid, tool, before, after) {
  try {
    const ch = recDiff(before, after).filter(c => !(c.t === 's' && c.k === 'updated'));
    if (!ch.length) return;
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
