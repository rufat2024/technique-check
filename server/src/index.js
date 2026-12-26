/* Подход: сервер синхронизации, MCP для Claude и ИИ-анализ.
   Многопользовательский: вход через Google, у каждого свои данные и свой MCP-адрес.
   Привязка к платформе минимальная: нужны env.DB с интерфейсом prepare().bind().first()/all()/run() и batch() (D1 или любая SQL-обёртка),
   node:zlib и стандартные fetch/crypto, поэтому код переносится на свой сервер без переписывания логики. */
import { Buffer } from 'node:buffer';
import Anthropic from '@anthropic-ai/sdk';
import { LIB, MUS, EQUIP, EQ_GYM, MACH } from './data.js';
import { CAT } from './cat.js';
import { okDay, safeParse, PROTO, recordVersion, keepBefore, listVersions, getVersion, logAiEdit, listAiEdits, getAiEdit, markUndone, undoChanges, stampChanges, goneOut, wipeHist, nightly } from './hist.js';
import { isTooBig, TooBigError, STATE_MAX, ROW_MAX } from './pack.js';
import { packFor, unpackFor, unpackBytesFor, boxed, sealOn, sealText, openText, mcpPut, mcpGet, mcpFind, sealOld } from './seal.js';
import { dtDiff, dtApply, dtSum, dtLog, dtChain } from './delta.js';
import { allow } from './rate.js';
import { bondWipe } from './bond.js';
import { bondApi, duelPage } from './duel.js';
import { trainerApi, trainerWipe, trainerNightly, trainerPage } from './trainer.js';
import { recoveryPct } from './recov.js';
import { PG_ST, pgDay, pgMon, pgFix, pgCounts, pgWalk, pgWhoOf, pgSch, pgClose, pgSchNow, pgBack } from './progc.js';
import { ffFind } from './find.js';
import { hgView, hgShut, habOwn, hgPlan, hgWrite, habSave, habLog, RULE_TYPES, RULE_NUT, RULE_CAT } from './habit.js';
import { EG_MIN, egFix, egSplit, egCalc, egUnit, egLow } from './exgoalc.js';
import { menuView } from './menu.js';
import { supportApi, supportWipe, supportNightly } from './support.js';
import { linkOpen, linkMine, linkWipe, linkNightly } from './cxlink.js';
import { chat, chatWipe, caution } from './aichat.js';
import { ARGS, PROG, clean, setting, fresh, mergeObj, field, PROFILE, GOALS } from './check.js';
import { backup, BAK_CRON } from './backup.js';
import { errPut, errList, errNightly, isBug, placeOf } from './errs.js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,PUT,POST,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization,Content-Type,Mcp-Session-Id,Mcp-Protocol-Version',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id',
  'Access-Control-Max-Age': '7200', /* без него телефон спрашивал разрешение (OPTIONS) перед каждым запросом */
};
/* запросов слишком много (rate.js): телефон и ИИ попробуют позже сами */
const BUSY = 'Слишком много запросов подряд. Попробуй через минуту.';
const tooMany = () => new Response(JSON.stringify({ error: 'rate', message: BUSY }), { status: 429, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Retry-After': '60', ...CORS } });
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS } });
const DAYN = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
/* дата и время по часовому поясу пользователя: приложение пишет S.tz (например 'Asia/Tashkent'); без него UTC (разбор 5.37, Б1) */
function tzOf(s) { const z = s && typeof s.tz === 'string' ? s.tz : ''; if (z) { try { new Intl.DateTimeFormat('en-CA', { timeZone: z }); return z; } catch (e) {} } return 'UTC'; }
function tzParts(s, t) { const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: tzOf(s), hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(t)).forEach(x => { p[x.type] = x.value; }); return p; }
/* ГГГГ-ММ-ДД у пользователя в момент t (по умолчанию сейчас) */
function ymdIn(s, t) { const p = tzParts(s, t == null ? Date.now() : t); return `${p.year}-${p.month}-${p.day}`; }
/* сдвиг пояса пользователя от UTC в минутах в момент t */
function tzOffMin(s, t) { const p = tzParts(s, t); return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - Math.floor(t / 1000) * 1000) / 6e4); }
/* время hh:mm в дату date у пользователя, в мс */
function localTs(s, date, hh) { const g = Date.parse(date + 'T' + hh + ':00Z'); if (isNaN(g)) return NaN; return g - tzOffMin(s, g) * 6e4; }
/* время снимка еды у пользователя: по нему запись попадает в завтрак или ужин. Пояс неизвестен или снимок добавлен в другой день: пусто */
function snapT(s, x) { if (!x || !(x.ts > 0) || !s.tz || tzOf(s) !== s.tz || ymdIn(s, x.ts) !== x.d) return ''; const p = tzParts(s, x.ts); return `${p.hour}:${p.minute}`; }
/* без прототипа: id вида «constructor» не должен находиться */
const EXMAP = Object.assign(Object.create(null), Object.fromEntries(LIB.map(e => [e.id, e])));

function safeEq(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0;
}

/* ---------- хранилище ---------- */
/* Запись условная: строка меняется, только если её версия (updated) всё ещё та, что прочитали.
   Иначе ConflictError: два телефона или телефон и ИИ не перетрут друг друга молча. */
class ConflictError extends Error { constructor() { super('conflict'); this.conflict = true; } }
/* сжатие и пределы размера в pack.js */
const BASE = new WeakMap(), ORIG = new WeakMap(); /* ORIG: текст состояния, каким его прочитали (для журнала правок ИИ) */
async function loadState(env) {
  if (env.HOLD) return { state: env.HOLD, updated: BASE.get(env.HOLD) || 0 }; /* несколько действий подряд идут по одному состоянию (runActs) */
  const row = await env.DB.prepare('SELECT json, updated FROM state WHERE id = ?').bind(env.SID || 'main').first();
  if (!row) return { state: null, updated: 0 };
  const text = unpackFor(env, env.SID || 'main', row.json), state = safeParse(text); if (state && typeof state === 'object') { state.updated = row.updated; BASE.set(state, row.updated); ORIG.set(state, text); }
  return { state, updated: row.updated };
}
/* то же ответом телефону: состояние уходит готовым текстом, без разбора и новой сборки (на 1,7 МБ это двадцать лишних миллисекунд). more: другие поля ответа */
async function sendState(env, status = 200, more = {}) {
  const row = await env.DB.prepare('SELECT json, updated FROM state WHERE id = ?').bind(env.SID || 'main').first();
  const head = JSON.stringify({ ...more, updated: row ? row.updated : 0 }).slice(0, -1) + ',"state":';
  /* служебное имя __proto__ бывает только в старых несжатых строках: их пропускаем через разбор */
  const body = !row ? 'null' : boxed(row.json) ? unpackBytesFor(env, env.SID || 'main', row.json) : PROTO.test(row.json) ? JSON.stringify(safeParse(row.json)) : row.json;
  return new Response(Buffer.concat([Buffer.from(head), Buffer.from(body), Buffer.from('}')]), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS } });
}
/* 6.29: ответ телефону, который умеет частями (dt). have: версия, что у него есть: та же — отвечаем «без изменений», не читая состояние; parts: у него есть
   и её текст — только отличия, если журнал их помнит. Иначе состояние целиком */
async function sendParts(env, have, parts, status, more) {
  const id = env.SID || 'main', m = { ...more, dt: 1 };
  if (have > 0) { const row = await env.DB.prepare('SELECT updated FROM state WHERE id = ?').bind(id).first(), cur = row ? row.updated : 0; if (cur === have && status === 200) return json({ ...m, updated: cur, same: true });
    const P = parts && cur > have ? await dtChain(env, id, have, cur) : null; if (P) return json({ ...m, updated: cur, ...P }, status); }
  return sendState(env, status, m);
}
/* base: версия, поверх которой пишем (0 = строки ещё нет); null = записать без проверки (только явный выбор пользователя).
   text: состояние уже текстом, как его прислал телефон; part: оно собрано из отличий (само state не разобрано). Ответ: новая версия и насколько занято место в облаке, % */
async function writeState(env, state, base, src, text, part = {}) {
  const id = env.SID || 'main', old = ORIG.get(state), was = base == null ? await keepBefore(env, id) : base, updated = Math.max(Date.now(), (was || 0) + 1); state.updated = updated; const j = text || JSON.stringify(state), raw = part.raw || Buffer.from(j), P = packFor(env, id, j, raw);
  try {
    const r = base == null ? await env.DB.prepare('INSERT INTO state (id, json, updated) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json, updated = excluded.updated').bind(id, P.text, updated).run()
      : base ? await env.DB.prepare('UPDATE state SET json = ?, updated = ? WHERE id = ? AND updated = ?').bind(P.text, updated, id, base).run()
      : await env.DB.prepare('INSERT INTO state (id, json, updated) VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING').bind(id, P.text, updated).run();
    if (base != null && !(r && r.meta && r.meta.changes === 1)) throw new ConflictError();
  } catch (e) { throw isTooBig(e) ? new TooBigError(j.length) : e; }
  BASE.set(state, updated); ORIG.set(state, j); await recordVersion(env, id, j, state, updated, src || 'app', part.info);
  /* правки ИИ и отмена: отличия считаем здесь, телефону не придётся скачивать всё */
  if (part.ops) await dtLog(env, id, updated, base, part.sum, part.ops); else if (old && base) await dtLog(env, id, updated, base, await dtSum(raw), dtDiff(old, j));
  return { updated, fill: P.fill };
}
/* запись из MCP: поверх той версии, которую инструмент прочитал; каждая правка ИИ попадает в журнал с отменой (5.32) */
async function saveState(env, state) {
  if (!(env.TOOL in ARGS)) throw new Error('У инструмента ' + env.TOOL + ' нет проверки полей: добавь его в check.js.');
  if (env.HOLD) return;
  let before = null; try { before = ORIG.has(state) ? safeParse(ORIG.get(state)) : null; } catch (e) {}
  const ch = before ? stampChanges(state, before, Date.now()) : [];
  await writeState(env, state, BASE.has(state) ? BASE.get(state) : 0, 'ai:' + (env.TOOL || ''));
  await logAiEdit(env, env.SID || 'main', env.TOOL || '', ch);
}
/* миниатюры фото еды (150 px): отдельная строка, чтобы не раздувать основное состояние */
async function loadTh(env) { const row = await env.DB.prepare('SELECT json, updated FROM state WHERE id = ?').bind((env.SID || 'main') + ':th').first(); const t = row ? unpackFor(env, (env.SID || 'main') + ':th', row.json) : ''; /* не открылось: ошибка, а не пустой список, иначе он лёг бы поверх настоящего */ let th = {}; try { th = row ? safeParse(t) || {} : {}; } catch (e) {} BASE.set(th, row ? row.updated : 0); return th; }
/* миниатюры тоже пишутся условно (по версии строки), иначе два телефона одновременно затирали фото друг друга */
/* все миниатюры лежат одной строкой: не больше 250 и не больше, чем помещается в базу. Лишние уходят по важности: сначала миниатюры без ссылок, потом старые снимки дневника, фото справочника последними (так же считает телефон, thTrim) */
async function thTrim(env, th) { const ROW = sealOn(env) ? 1700000 : ROW_MAX, K = Object.keys(th), len = k => k.length + String(th[k].d).length + 40; let size = K.reduce((n, k) => n + len(k), 2), left = K.length; if (left <= 250 && size <= ROW) return; const f = ((await loadState(env)).state || {}).food || {}, W = new Map(), put = (L, w) => (Array.isArray(L) ? L : []).forEach(x => { if (x && x.ph) W.set(x.ph, w); });
  Object.values(f.days || {}).forEach(d => put(d && d.items, 1)); (Array.isArray(f.snaps) ? f.snaps : []).forEach(x => { if (x && x.st !== 'del' && !W.has(x.id)) W.set(x.id, 1); }); put(f.star, 1); put(f.fav, 1); put(f.ref, 2);
  /* только что присланная: запись со ссылкой на неё ещё в пути */
  K.forEach(k => { if (!W.has(k) && th[k].ts > Date.now() - 864e5) W.set(k, 1); }); K.sort((a, b) => (W.get(a) || 0) - (W.get(b) || 0) || (th[a].ts || 0) - (th[b].ts || 0)).forEach(k => { if (left > 250 || size > ROW) { size -= len(k); left--; delete th[k]; } }); }
async function saveTh(env, th) { await thTrim(env, th);
  const id = (env.SID || 'main') + ':th', base = BASE.get(th) || 0, updated = Math.max(Date.now(), base + 1), t = JSON.stringify(th), j = sealOn(env) ? packFor(env, id, t).text : t;
  const r = base ? await env.DB.prepare('UPDATE state SET json = ?, updated = ? WHERE id = ? AND updated = ?').bind(j, updated, id, base).run()
    : await env.DB.prepare('INSERT INTO state (id, json, updated) VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING').bind(id, j, updated).run();
  if (!(r && r.meta && r.meta.changes === 1)) throw new ConflictError(); BASE.set(th, updated); }
function imgMime(bytes) { const b = bytes; if (b[0] === 0xFF && b[1] === 0xD8) return 'image/jpeg'; if (b[0] === 0x89 && b[1] === 0x50) return 'image/png'; if (b[0] === 0x47 && b[1] === 0x49) return 'image/gif'; if (b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57) return 'image/webp'; return ''; }
function b64of(bytes) { let t = ''; for (let i = 0; i < bytes.length; i += 0x8000) t += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(t); }
async function needState(env) {
  const { state } = await loadState(env);
  if (!state) throw new Error('В базе пока нет данных. Открой приложение NookFit и включи синхронизацию в разделе «Аккаунт».');
  return state;
}

/* ---------- вычисления (как в приложении) ---------- */
const exOf = (s, id) => EXMAP[id] || (s.custom || []).find(e => e.id === id) || { id, n: id, m: [], m2: [], eq: [] };
/* удалённое своё упражнение лежит в gone: мышцы от него устают так же (EX в app.js) */
function recovery(s) {
  const p = recoveryPct(s, { MUS, ex: id => { const E = exOf(s, id); return E.m.length ? E : (s.gone || {})[id] || E; }, at: h => localTs(s, h.date, '19:00') });
  const r = {}; for (const m in MUS) r[MUS[m].n] = p[m]; return r;
}
/* сон: не длиннее окна от засыпания до подъёма (старые версии приложения могли прислать задвоенные ночи); нет фаз = null, а не 0 */
function sleepOut(n) {
  const span = (Date.parse(n.end) - Date.parse(n.start)) / 6e4 + (+n.nap || 0) /* дневной сон входит в сумму, но не в «заснул – проснулся» */; let min = n.min, f = { deep: n.deep || 0, light: n.light || 0, rem: n.rem || 0, awake: n.awake || 0 };
  const tot = f.deep + f.light + f.rem + f.awake;
  if (span > 0 && Math.max(tot, min) > span * 1.02) { const k = span / Math.max(tot, min); for (const x in f) f[x] = Math.round(f[x] * k); min = Math.min(Math.round(span), tot > 0 ? f.deep + f.light + f.rem : Math.round(min * k)); }
  const st = !!n.staged;
  return { date: n.d, minutes: min, deep: st ? f.deep : null, light: st ? f.light : null, rem: st && f.rem > 0 ? f.rem : null, awake: f.awake, from: n.start, to: n.end, has_stages: st, note: st && !(f.rem > 0) ? 'браслет не передал фазу REM' : undefined };
}
/* пульс покоя: старые версии подставляли минимум по тренировке */
function restOut(x) { const r = x.rest || null; if (!r) return null; if (x.cover == null && (r > 90 || r >= x.avg - 3)) return null; return r; }
/* откуда тренировка перенесена (app/imp.js): первая буква метки */
const IMP_SRC = { s: 'Strong', h: 'Hevy' };
function histView(s, days, to) {
  const from = to ? dayBack(to, days) : ymdIn(s, Date.now() - days * 864e5);
  return (s.hist || []).filter(h => h.date >= from && (!to || h.date <= to)).map(h => ({
    date: h.date, day: DAYN[(new Date(h.date + 'T12:00').getDay() + 6) % 7], title: h.title, note: h.note || undefined, minutes: Math.round((h.dur || 0) / 60), heart_rate_avg: h.hrAvg, heart_rate_max: h.hrMax, kcal: h.kcal || undefined, km: h.km || undefined, imported_from: IMP_SRC[String(h.imp || '')[0]],
    exercises: (h.ex || []).map(e => ({ id: e.id, name: exOf(s, e.id).n, target: e.target, all_sets_clean: !!e.full, programme_stage: e.pg && PG_ST[e.pg.k] ? PG_ST[e.pg.k][0] : undefined, effort_1_10: e.rate, sets: e.sets.map(x => (x.w < 0 ? `${x.reps} (помощь тренажёра ${-x.w}кг)` : x.w ? `${x.reps}×${x.w}кг` : `${x.reps}`) + (x.l >= 0 && x.r >= 0 && x.l !== x.r && (x.l > 0 && x.r > 0 ? Math.min(x.l, x.r) : Math.max(x.l, x.r)) === x.reps ? ` (левой ${x.l}, правой ${x.r})` : '') + (x.rpe ? ` (тяжесть ${x.rpe}/10)` : '')).join(', '), rest_plan_sec: e.rp, rest_after_set_sec: e.sets.some(x => x.rs >= 0) ? e.sets.map(x => x.rs >= 0 ? x.rs : null) : undefined, km: e.km })),
  }));
}
function complexesView(s) {
  return {
    complexes: (s.cx || []).map(c => ({ id: c.id, name: c.name, days: Object.keys(s.week || {}).filter(d => s.week[d] === c.id).map(d => DAYN[d]), items: c.items.map(i => ({ ex: i.ex, name: exOf(s, i.ex).n, sets: i.sets, reps: i.reps, w: i.w, rest: i.rest, ss: i.ss || undefined })), circuit: c.circ ? true : undefined, round_rest: c.circ ? c.circR || 90 : undefined })),
    schedule: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => { const c = (s.cx || []).find(x => x.id === (s.week || {})[d]); return [DAYN[d], c ? c.name : 'отдых']; })),
  };
}
function overview(s) {
  const ws = (s.meas || []).filter(m => m.weight);
  return {
    profile: s.profile, current_weight: ws.length ? ws[ws.length - 1].weight : null, first_weight: ws.length ? ws[0].weight : null,
    /* как в приложении: обрывки короче 3 минут не тренировка */ total_workouts: (s.hist || []).filter(h => !(h.dur > 0 && h.dur < 180)).length, coach_note: s.coachNote || null,
    ...complexesView(s), recovery_percent: recovery(s), last_14_days: histView(s, 14),
  };
}
function snapshotForAI(s) {
  return { today: ymdIn(s), ...overview(s), last_60_days: histView(s, 60), measurements: (s.meas || []).slice(-20) };
}

/* ---------- программа на недели (расчёт в app/progc.js, один с приложением) ---------- */
/* перенесённое из другого приложения (h.imp) недели идущей программы не двигает: так же считает приложение (pgDays) */
const progDays = s => (s.hist || []).filter(h => h && !(h.imp && h.date >= (((s.settings || {}).prog || {}).cur || {}).s) && pgCounts(h, s.week, id => { const E = exOf(s, id); return E.t === 'stretch' ? 'cardio' : E.k || (E.t === 'cardio' && E.p === 'bike' ? 'cardio' : 'reps'); })).map(h => h.date);
const progPz = s => { const L = ((s.settings || {}).care || {}).pz; return Array.isArray(L) ? L : []; };
function progView(s, hist) {
  const c = (pgFix((s.settings || {}).prog) || {}).cur; if (!c) return undefined; const td = ymdIn(s), D = progDays(s), W = pgWalk(c, D, progPz(s), td), k = pgSchNow(c.n, pgWhoOf(s, td), W, D, td)[W.w - 1];
  const o = { status: { wait: 'ещё не началась', run: 'идёт', fin: 'пройдена' }[W.k], start: c.s, weeks: c.n }; if (W.k !== 'run') return o;
  return { ...o, week: W.w, stage: PG_ST[k][0], stage_changes: PG_ST[k][1], light_week: k === 'L', workouts_this_week: hist ? W.d : undefined, note: 'Неделя без тренировок и на паузе не засчитывается. Числа недели считает приложение, в комплексах лежат обычные.' };
}
/* цели по упражнениям (расчёт в app/exgoalc.js, один с приложением). Прогноза нет там же, где его нет в приложении; почему, ИИ не говорим */
function goalsView(s) {
  const L = egFix(s.exg); if (!L.length) return undefined; const td = ymdIn(s), ws = (s.meas || []).filter(m => m && m.weight), bw = ws.length ? +ws[ws.length - 1].weight : +(s.profile || {}).weight || 75, w = pgWhoOf(s, td), age = +(s.profile || {}).age || 0;
  const ctx = { hist: s.hist, td, bw, lv: +(s.profile || {}).lv || 2, soft: w.soft || age > 0 && age < 18, off: w.off || ((s.med || {}).limits || []).length > 0 };
  const num = (g, v) => g.k === 'w' ? { weight_kg: +Math.max(0, v).toFixed(1), reps: g.r } : g.k === 'a' ? { assistance_kg: +Math.max(0, -v).toFixed(1), reps: g.r } : g.k === 't' ? { seconds: Math.floor(v) } : { reps: Math.floor(v) };
  const S1 = { go: 'идёт к цели', near: 'по расчёту уже рядом', far: 'при таком темпе дольше года', flat: 'стоит на месте', few: 'мало данных: нужны тренировки в ' + EG_MIN + ' разные недели за последние 12', none: 'этого упражнения ещё не было', old: 'давно не делал это упражнение', off: 'без прогноза: нагрузку подбирать по самочувствию' };
  return egSplit(L, s.hist, bw).filter(x => x.st !== 'rep').slice(-40).map(({ g, hit, st }) => { const o = { ex: g.ex, name: (s.gone || {})[g.ex] && exOf(s, g.ex).n === g.ex ? s.gone[g.ex].n : exOf(s, g.ex).n, goal: num(g, g.k === 'w' || g.k === 'a' ? g.w : g.r), set_on: g.at, deadline: g.by || undefined };
    if (st === 'done') return { ...o, status: 'взята', reached_on: hit.d }; const R = egCalc(g, ctx);
    return { ...o, status: S1[R.st], now_estimated: R.cur != null ? egLow(g, R.cur, bw) ? { weight_kg: 0, reps: egLow(g, R.cur, bw) } : num(g, egUnit(g, R.cur, bw)) : undefined, forecast_weeks: R.st === 'go' ? { from: R.lo, to: R.hi || null } : undefined, deadline_check: R.dl ? { past: 'срок прошёл', ok: 'по темпу укладывается', tight: 'впритык', late: 'при нормальном темпе вряд ли успеть' }[R.dl] : undefined }; });
}
/* начать или закончить: settings.prog = {weeks, start} или {stop: true} */
function progSet(s, v) {
  const st = s.settings = s.settings || {}, a = PROG(v, 'prog', { bad: [] }), td = ymdIn(s), p = pgFix(st.prog) || {}, end = () => pgClose(p, p.cur ? progDays(s).filter(d => d >= p.cur.s) : [], progPz(s), td, pgWhoOf(s, td));
  if (a.stop) { if (a.weeks || a.start) throw new Error('prog: передай либо stop, либо weeks и start.'); if (!p.cur) throw new Error('prog: программа сейчас не идёт.'); st.prog = end(); return; }
  if (!a.weeks || !a.start) throw new Error('prog: чтобы начать, нужны weeks (8, 10 или 12) и start; чтобы закончить, stop: true.');
  /* в приложении в это время программу тоже не начать; причину ИИ не называем: она из личного раздела */
  if (pgWhoOf(s, td).off) throw new Error('prog: сейчас программу начать нельзя, нагрузку лучше подбирать по самочувствию.');
  const m = pgMon(td), nx = pgDay(m, 7); if (a.start !== m && a.start !== nx) throw new Error(`prog.start: нужен понедельник этой или следующей недели: ${m} или ${nx}.`);
  if (a.start === m && (p.old || []).some(x => x.e >= m)) throw new Error(`prog.start: на этой неделе уже закончилась прошлая программа, новую можно начать с ${nx}.`);
  if (p.cur && pgWalk(p.cur, progDays(s), progPz(s), td).k !== 'fin') throw new Error('prog: программа уже есть. Сначала закончи её: stop: true.');
  if (!Object.values(s.week || {}).some(id => (s.cx || []).some(c => c && c.id === id && (c.items || []).length))) throw new Error('prog: сначала нужен план на неделю (save_complex и set_schedule).');
  st.prog = { ...end(), cur: { id: uid(), s: a.start, n: a.weeks } };
}

/* ---------- изменения ---------- */
const uid = () => Math.random().toString(36).slice(2, 9);
function cleanItems(s, items) {
  if (!items.length) throw new Error('items: нужен непустой список упражнений');
  return items.map(i => {
    if (!exOf(s, i.ex).m.length && !EXMAP[i.ex]) throw new Error(`Неизвестное упражнение «${i.ex}». Посмотри list_exercises.`);
    const n = (v, d) => (v == null ? d : v);
    return { ex: i.ex, sets: n(i.sets, 3), reps: n(i.reps, 12), w: EXMAP[i.ex] && EXMAP[i.ex].asst ? -Math.abs(n(i.w, 0)) || 0 : Math.max(0, n(i.w, 0)), rest: n(i.rest, 90), step: n(i.step, EXMAP[i.ex] && EXMAP[i.ex].eq.includes('bb') ? 2.5 : 1), ss: /^[a-z0-9]{1,12}$/i.test(i.ss || '') ? i.ss : undefined };
  });
}
/* личный раздел (самочувствие, цикл, близость): нужна галочка доступа и включённый раздел в приложении. Раздел выключили — доступ закрыт,
   даже если галочка осталась. Старые версии приложения список разделов могли не присылать, тогда решает галочка */
/* «Близость»: intimW открывает её своему ИИ по MCP, intimN — встроенному (6.35). Галочки разные: доступ, данный одному, другому не достаётся. До 18 лет встроенному ИИ раздел закрыт всегда */
const LIFE_MOD = { mood: 'mood', cycle: 'cycle', intimW: 'intim', intimN: 'intim' };
function lifeOpen(s, k) { if (!(s.share && s.share[k])) return false; if (k === 'intimN') { const a = +(s.profile || {}).age; if (a > 0 && a < 18) return false; } const m = (s.settings || {}).mods; return !m || typeof m !== 'object' ? true : k === 'mood' ? m.mood !== false : !!m[LIFE_MOD[k]]; }
/* самочувствие: приложение хранит название состояния, ИИ говорит оценками 1–5. В старых записях ИИ лежит само число */
const MOOD_KEY = { 5: 'great', 4: 'happy', 3: 'ok', 2: 'tired', 1: 'sad' };
const MOOD_V = { great: [5, 'отлично'], energy: [5, 'полон сил'], love: [5, 'влюблён'], happy: [4, 'хорошо'], calm: [4, 'спокойно'], focus: [4, 'собран'], ok: [3, 'нормально'], hungry: [3, 'голоден'], tired: [2, 'устал'], sleepy: [2, 'сонный'], stress: [2, 'напряжён'], anx: [2, 'тревожно'], sad: [1, 'грустно'], angry: [1, 'злюсь'], sick: [1, 'болею'], pain: [1, 'болит'] };
const moodOut = m => (Object.prototype.hasOwnProperty.call(MOOD_V, m) ? { mood: MOOD_V[m][0], state: MOOD_V[m][1] } : { mood: +m >= 1 && +m <= 5 ? Math.round(+m) : null });
/* для проверки «посильно ли» (habgc.js): вес, рост, пол и запрет снижать вес, причину которого ИИ не узнаёт */
const whoOf = (s, open) => { const sh = s.share || {}, p = s.profile || {}, W = (Array.isArray(s.meas) ? s.meas : []).filter(m => m && +m.weight > 0 && typeof m.date === 'string').sort((a, b) => (a.date < b.date ? -1 : 1)); /* ответ уйдёт модели: по названному темпу она вычислила бы закрытые вес и рост */ return { w: W.length && (open || sh.meas !== false) ? +W[W.length - 1].weight : 0, h: open || sh.profile !== false ? +p.height || 0 : 0, f: p.sex === 'f', nodef: caution(s, { ymdIn }).nodef }; };
/* сводка привычек готовится на телефоне одним списком: пункты из скрытых разделов ИИ не показываем (раздел → названия из app/habits.js) */
const HAB_SEC = { food: ['Вода по норме', 'Белок по норме', 'Дневник питания', 'Перебор калорий', 'Еда поздно ночью', 'Сладкая газировка', 'Алкоголь', 'Энергетик', 'Фастфуд', 'Много сладкого'], sleep: ['Сон от 7 часов', 'Мало сна'], steps: ['Шаги по цели'], hist: ['Тренировка', 'Пропуск тренировки'], meas: ['Взвешивание'] };
/* эти человек мог отметить и сам: тогда это запись раздела «Привычки», а не дневника питания */
const HAB_OWN = { Алкоголь: 'alc', Энергетик: 'energy', Фастфуд: 'fast', 'Много сладкого': 'sweet' };
function habView(s, sh) {
  const L = Array.isArray(s.habSum) ? s.habSum : [], hide = new Set(Object.keys(HAB_SEC).filter(k => sh[k] === false).flatMap(k => HAB_SEC[k])); if (!hide.size) return L;
  const D = (s.habits || {}).days || {}, ok = (d, n) => !hide.has(n) || !!(HAB_OWN[n] && (D[d] || {})[HAB_OWN[n]]);
  return L.map(x => { const good = (x.good || []).filter(n => ok(x.d, n)), bad = (x.bad || []).filter(n => ok(x.d, n)); return { d: x.d, good, bad, pts: good.length - bad.reduce((q, n) => q + (n === 'Алкоголь' ? 2 : 1), 0) }; });
}

/* ---------- MCP ---------- */
/* личный раздел: инструменты видны и работают только при включённой пользователем галочке */
const TOOL_INTIM_R = { name: 'get_intimacy', description: 'Записи личного раздела «Близость» за период (по умолчанию 90 дней): дата, время, тип, счёт, оценка, длительность, заметка. Используй только когда пользователь сам об этом просит.', inputSchema: { type: 'object', properties: { days: { type: 'number' } } } };
const TOOL_INTIM = { name: 'log_intimacy', description: 'Добавить записи в личный раздел «Близость» по просьбе пользователя. Передай entries: массив записей. Поля записи: date (ГГГГ-ММ-ДД, обязательно), time (ЧЧ:ММ, если известно), type: "sex" (с партнёром) или "solo", my_count и partner_count (числа, если известны), feel (1–5, если известно), duration_min, note (короткая заметка). Не выдумывай значения: чего нет в словах пользователя, не передавай.', inputSchema: { type: 'object', properties: { entries: { type: 'array', items: { type: 'object', properties: { date: { type: 'string' }, time: { type: 'string' }, type: { type: 'string', enum: ['sex', 'solo'] }, my_count: { type: 'number' }, partner_count: { type: 'number' }, feel: { type: 'number' }, duration_min: { type: 'number' }, note: { type: 'string' } }, required: ['date'] } } }, required: ['entries'] } };
const TOOL_MOOD_R = { name: 'get_mood', description: 'Записи раздела «Самочувствие» за период (по умолчанию 30 дней): дата, время, оценка 1–5, заметка.', inputSchema: { type: 'object', properties: { days: { type: 'number' } } } };
const TOOL_MOOD_W = { name: 'log_mood', description: 'Добавить запись самочувствия по просьбе пользователя: mood 1–5 (1 плохо, 5 отлично), date (ГГГГ-ММ-ДД, по умолчанию сегодня), time (ЧЧ:ММ), note.', inputSchema: { type: 'object', properties: { mood: { type: 'number' }, date: { type: 'string' }, time: { type: 'string' }, note: { type: 'string' } }, required: ['mood'] } };
const TOOL_CYCLE_R = { name: 'get_cycle', description: 'Раздел «Цикл»: периоды (начало и конец), отметки по дням (боль, выделения, симптомы), настройки длины. Прогноз приблизительный, это не медицинское заключение и не способ контрацепции.', inputSchema: { type: 'object', properties: {} } };
const TOOL_CYCLE_W = { name: 'log_cycle_periods', description: 'Записать в раздел «Цикл» прошлые или новые месячные по просьбе пользователя (например, история из таблицы). periods: массив { start: ГГГГ-ММ-ДД, end: ГГГГ-ММ-ДД (последний день, если известен) }. Начало ближе 10 дней к уже записанному считается тем же периодом: у него только дописывается конец, если его не было. remove: массив дат начала, которые надо удалить. Прогноз в приложении пересчитается сам.', inputSchema: { type: 'object', properties: { periods: { type: 'array', items: { type: 'object', properties: { start: { type: 'string' }, end: { type: 'string' } }, required: ['start'] } }, remove: { type: 'array', items: { type: 'string' } } } } };
/* блоки настроек: ключ галочки → ключи S.settings; ИИ меняет только блоки, разрешённые пользователем */
const SET_BLK = { set_wo: ['rest', 'bikeModes', 'bikeWarm', 'bikeWarmMin', 'coach', 'pip', 'pipA', 'pipKind', 'quickSet', 'qlog', 'restLog', 'sides', 'breath', 'circ', 'skl', 'sklSt', 'warm', 'cool', 'noJump', 'careDl', 'care', 'prog', 'progNo', 'rate', 'awake', 'sound', 'vibro', 'duck', 'm3dSex'], set_cam: ['camDelay', 'camFace', 'camSet', 'camVoice', 'camIn'], set_voice: ['vc', 'voice'], set_rem: ['rem', 'remind'], set_look: ['mode', 'theme', 'swipe', 'hrLine', 'font'], set_prof: ['goalWeight', 'hgoals'], set_food: ['favN', 'nut', 'fast', 'foodAdapt'], set_life: ['mods', 'cyc', 'intimKcal'], set_dev: ['hrDevice', 'hrName', 'scaleName', 'hrBg', 'hrDay'] };
/* w=false: блоки, разрешённые на чтение; w=true: разрешённые на запись */
const setKeys = (sh, w) => { const o = Object.create(null); for (const b in SET_BLK) if (sh && sh[(w ? 'w_' : '') + b]) SET_BLK[b].forEach(k => o[k] = b); return o; };
const TOOL_SET_R = { name: 'get_app_settings', description: 'Настройки приложения (settings: ключ → значение) и профиль (имя, возраст, рост, пол, цель, тренировок в неделю, опыт). Видны только блоки, которые пользователь разрешил читать.', inputSchema: { type: 'object', properties: {} } };
const TOOL_SET_W = { name: 'set_app_settings', description: 'Поменять настройки приложения и профиль по просьбе пользователя. settings: объект ключ → новое значение (только ключи, которые вернул get_app_settings, тот же тип; у вложенного объекта меняются переданные поля). profile (блок «Профиль и цели»): name, age, height, sex (m|f), goal (lose|muscle|keep|strength), freq (1–7), lv. food_goals (блок «Питание»): kcal, p, f, c, water (0 = расчёт приложения). Программа тренировок на 8–12 недель (блок set_wo): settings.prog = { weeks: 8, 10 или 12, start: дата понедельника этой или следующей недели } начинает её поверх плана недели, { stop: true } заканчивает идущую. Других полей у prog не меняй, а подходы и веса комплексов под неделю программы не переписывай: их каждую неделю меняет само приложение. Доступы к данным для ИИ так поменять нельзя: их включает только сам пользователь.', inputSchema: { type: 'object', properties: { settings: { type: 'object' }, profile: { type: 'object' }, food_goals: { type: 'object' } } } };
const TOOLS = [
  { name: 'get_habits', description: 'Привычки пользователя по дням за 30 дней: полезные (тренировка, шаги, вода, белок, сон, дневник питания, свои) и вредные (алкоголь, энергетики, газировка, фастфуд, поздняя еда, перебор калорий, пропуск тренировки, мало сна, свои), баланс очков. Считает приложение.', inputSchema: { type: 'object', properties: {} } },
  { name: 'get_overview', description: 'Сводка: профиль, текущий вес, комплексы и расписание недели, программа на 8–12 недель (programme: какая неделя, этап и что он меняет; нет поля — программы нет), восстановление мышц в %, тренировки за 14 дней, заметка тренера, цели по упражнениям (exercise_goals: цель, расчётный уровень сейчас, прогноз в неделях от и до; to: null значит «не раньше чем через from»; это ориентир, не обещание, ставит цели сам пользователь в карточке упражнения). Во время программы в тренировках другие подходы, повторы и вес, чем в комплексах: это по плану недели, а не прогресс или спад.', inputSchema: { type: 'object', properties: {} } },
  { name: 'get_history', description: 'История тренировок за N дней: упражнения, подходы, веса, минуты. to: показать дни до этой даты включительно (для продолжения, если в ответе есть next_to).', inputSchema: { type: 'object', properties: { days: { type: 'integer', minimum: 1, maximum: 3650, default: 30 }, to: { type: 'string', description: 'YYYY-MM-DD' } } } },
  { name: 'get_measurements', description: 'Замеры тела: вес, жир %, грудь, талия, бёдра, бицепс (см).', inputSchema: { type: 'object', properties: {} } },
  { name: 'get_health', description: 'Данные с браслета и весов (Health Connect, Bluetooth): шаги и км по дням за 14 дней, пульс по дням (средний, мин, макс, в покое), сон по ночам (минуты, глубокий, лёгкий, REM, пробуждения), кислород, вес и жир по дням, время последнего обновления.', inputSchema: { type: 'object', properties: {} } },
  { name: 'get_progress_photos', description: 'Фото прогресса тела (последние, уменьшенные) с датой и ракурсом. Доступно, только если пользователь включил передачу фото.', inputSchema: { type: 'object', properties: { limit: { type: 'integer', minimum: 1, maximum: 12, default: 6 } } } },
  { name: 'list_exercises', description: 'Библиотека упражнений. id нужны для save_complex. Без фильтров возвращает краткий список (id, название, основная мышца); id на a_ — спорт и занятия (плавание, футбол, йога: в log_workout sets [{reps: минуты}]), на s_ — растяжка; с фильтром muscle, equipment, search или mine у каждого есть мышцы, оборудование и уровень. В конце списка свои упражнения пользователя (custom: true): их добавил он сам или ИИ через save_exercise. mine=true вернёт только свои.', inputSchema: { type: 'object', properties: { search: { type: 'string', description: 'часть названия, например «жим лёжа»' }, muscle: { type: 'string', description: 'мышца: id или название, например chest или Грудь' }, equipment: { type: 'string', description: 'db, bb, ez, kb, bench, none, bike, bar, grav, cable, mach, smith, dipbar, tread, ellip, rower' }, mine: { type: 'boolean', description: 'только свои упражнения пользователя' } } } },
  { name: 'save_exercise', description: 'Добавить своё упражнение пользователя или изменить его (по id или по точному названию). Нужно, когда нужного упражнения нет в list_exercises: сначала проверь библиотеку. Упражнения общей библиотеки менять нельзя. При изменении передавай только то, что меняется. Вернёт id, его можно сразу использовать в save_complex и log_workout.', inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'id своего упражнения, чтобы изменить его' }, name: { type: 'string', description: 'название по-русски, до 60 символов; обязательно для нового' }, muscles: { type: 'array', items: { type: 'string' }, description: 'основные мышцы, обязательно для нового: chest, shoulders, triceps, biceps, forearms, lats, traps, lowback, abs, obliques, glutes, quads, hams, calves' }, secondary: { type: 'array', items: { type: 'string' }, description: 'мышцы, которые помогают' }, equipment: { type: 'array', items: { type: 'string' }, description: 'id оборудования как в list_exercises: db гантели, bb штанга, ez EZ-гриф, kb гиря, bench скамья, none свой вес, bike велотренажёр, bar турник, grav гравитрон, cable блоки, mach тренажёры, smith Смит, dipbar брусья, tread дорожка, ellip эллипс, rower гребля; по умолчанию none' }, type: { type: 'string', enum: ['strength', 'cardio', 'core'] }, kind: { type: 'string', enum: ['reps', 'time', 'minutes'], description: 'что считать в подходе: reps повторы (по умолчанию), time секунды (планка), minutes минуты (кардио)' }, weight_mode: { type: 'string', enum: ['single', 'each_hand', 'per_side'], description: 'single: один снаряд, вес как записан; each_hand: две гантели, пишется вес одной, в объём идут обе; per_side: по очереди на каждую сторону, повторы на одну сторону' }, level: { type: 'integer', minimum: 1, maximum: 3 }, animation: { type: 'string', description: 'на какое движение похожа схема: squat, lunge, hinge, bridge, calf, pushup, bench, fly, row, shrug, pullup, ohp, lateral, curl, tri, crunch, legraise, plank, bike, jack' }, tips: { type: 'array', items: { type: 'string' }, description: 'как делать, до 8 коротких советов' }, mistakes: { type: 'array', items: { type: 'string' }, description: 'частые ошибки, до 8' } } } },
  { name: 'delete_exercise', description: 'Удалить своё упражнение пользователя по id. Оно уйдёт из комплексов, записи в истории останутся. Только по прямой просьбе пользователя.', inputSchema: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } } },
  { name: 'save_complex', description: 'Создать или изменить комплекс (тренировку). Без id создаёт новый. Вес w в кг (0 = без веса); у упражнений в гравитроне (assist: true в list_exercises) w — помощь тренажёра, хранится с минусом (−30 = помогает на 30 кг, меньше помощь = тяжелее), можно передать 30 или −30. reps для планки в секундах, для велотренажёра в минутах. ss — суперсет: у соседних упражнений (2–3 подряд) одинаковый короткий код, они делаются по кругу без отдыха. circuit: true — круговая тренировка: все упражнения комплекса по кругу, отдых round_rest секунд (по умолчанию 90) только после круга; false снимает пометку.', inputSchema: { type: 'object', required: ['name', 'items'], properties: { id: { type: 'string' }, name: { type: 'string' }, items: { type: 'array', items: { type: 'object', required: ['ex'], properties: { ex: { type: 'string' }, sets: { type: 'integer' }, reps: { type: 'integer' }, w: { type: 'number' }, rest: { type: 'integer' }, step: { type: 'number' }, ss: { type: 'string' } } } }, circuit: { type: 'boolean' }, round_rest: { type: 'integer' } } } },
  { name: 'delete_complex', description: 'Удалить комплекс по id.', inputSchema: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } } },
  { name: 'set_schedule', description: 'Назначить комплекс на день недели (или null = отдых).', inputSchema: { type: 'object', required: ['day'], properties: { day: { description: '0–6 (0 = понедельник) или Пн…Вс' }, complex_id: { type: ['string', 'null'] } } } },
  { name: 'add_measurement', description: 'Записать замер (дата по умолчанию сегодня, не из будущего): вес 20–400 кг, жир 1–75 %, обхваты 10–300 см. Меняются только переданные числа.', inputSchema: { type: 'object', properties: { date: { type: 'string', description: 'YYYY-MM-DD' }, weight: { type: 'number' }, fat: { type: 'number' }, chest: { type: 'number' }, waist: { type: 'number' }, hips: { type: 'number' }, arm: { type: 'number' }, neck: { type: 'number' }, shoulders: { type: 'number' }, forearm: { type: 'number' }, thigh: { type: 'number' }, calf: { type: 'number' } } } },
  { name: 'update_profile', description: 'Изменить профиль: цель (lose|muscle|keep|strength), тренировок в неделю, возраст, рост, оборудование, место тренировок (place: home дома, gym в зале) и какие тренажёры есть в зале (machines, ключи: ' + Object.entries(MACH).map(([k, n]) => k + ' ' + n).join(', ') + '; пустой список не принимается, null = есть все).', inputSchema: { type: 'object', properties: { goal: { type: 'string', enum: ['lose', 'muscle', 'keep', 'strength'] }, freq: { type: 'integer', minimum: 1, maximum: 7 }, age: { type: 'integer' }, height: { type: 'integer' }, equip: { type: 'array', items: { type: 'string' }, description: 'id оборудования как в list_exercises' }, place: { type: 'string', enum: ['home', 'gym'] }, machines: { type: ['array', 'null'], items: { type: 'string' } } } } },
  { name: 'get_nutrition', description: 'Дневник питания по дням за N дней: калории, белки, жиры, углеводы (г), вода (мл), записи еды, а также цели на день. Если пользователь включил учёт клетчатки, сахара и соли, у дня есть fiber_g, sugar_g, salt_g (no_data_items = записи без этих данных) и настройки голодания (fasting). menu: меню на ближайшие дни, если пользователь его собрал (план по приёмам, eaten = уже записано в дневник). Пользователь ведёт дневник вручную.', inputSchema: { type: 'object', properties: { days: { type: 'integer', minimum: 1, maximum: 3650, default: 14 }, to: { type: 'string', description: 'YYYY-MM-DD: показать дни до этой даты включительно, для продолжения, если в ответе есть next_to' } } } },
  { name: 'get_food_photos', description: 'Фото еды, которые пользователь снял в приложении и просит посчитать. Возвращает снимки с id и датой. Оцени по каждому фото блюда, вес порций, калории и БЖУ и запиши результат через log_food с photo_id (по одной записи на блюдо). Если на фото не еда или ничего не разобрать, вызови log_food с photo_id и note без kcal.', inputSchema: { type: 'object', properties: {} } },
  { name: 'get_debug_log', description: 'Журнал отладки, который пользователь сам отправил из приложения (Настройки → Отладка → Отправить в облако): версия, устройство, ошибки, замеры камеры при проверке техники. Нужен, чтобы разобрать, почему не считались повторы или что сломалось.', inputSchema: { type: 'object', properties: {} } },
  { name: 'log_food', description: 'Записать еду или воду в дневник питания (дата по умолчанию сегодня). Для еды: name и kcal, по желанию protein_g, fat_g, carbs_g, grams. Для воды: water_ml (отрицательное число уменьшает). Для еды с фото из get_food_photos укажи photo_id: фото отметится как посчитанное, дата возьмётся из фото; note = короткий комментарий пользователю.', inputSchema: { type: 'object', properties: { date: { type: 'string', description: 'YYYY-MM-DD' }, name: { type: 'string' }, kcal: { type: 'number' }, protein_g: { type: 'number' }, fat_g: { type: 'number' }, carbs_g: { type: 'number' }, fiber_g: { type: 'number', description: 'клетчатка в этой порции, г' }, sugar_g: { type: 'number', description: 'все сахара в этой порции, г' }, salt_g: { type: 'number', description: 'соль в этой порции, г' }, grams: { type: 'number' }, water_ml: { type: 'number' }, time: { type: 'string', description: 'HH:MM, время приёма по местному времени пользователя' }, photo_id: { type: 'string' }, note: { type: 'string' } } } },
  { name: 'get_food_reference', description: 'Личный справочник еды пользователя: его собственные и изменённые позиции (калории и БЖУ на 100 г или мл, обычная порция), избранное и то, что он записывает чаще всего. Общая база продуктов встроена в приложение и сюда не входит.', inputSchema: { type: 'object', properties: {} } },
  { name: 'update_shopping_list', description: 'Список покупок пользователя (раздел «Питание» → 🛒). add: [{name, amount}] добавить (amount текстом, например «1 кг» или «2 шт»); done: [названия] отметить купленным; remove: [названия] убрать. Текущий список отдаёт get_food_reference (shopping_list).', inputSchema: { type: 'object', properties: { add: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, amount: { type: 'string' } } } }, done: { type: 'array', items: { type: 'string' } }, remove: { type: 'array', items: { type: 'string' } } } } },
  { name: 'save_food_item', description: 'Добавить позицию в личный справочник еды пользователя или изменить существующую (по названию). Значения на 100 г (для напитков на 100 мл). Для новой позиции нужны name и kcal_100; у существующей меняется только переданное. favorite=true добавит её и в избранное. При следующем выборе этой позиции в приложении подставятся эти значения.', inputSchema: { type: 'object', required: ['name'], properties: { name: { type: 'string' }, kcal_100: { type: 'number' }, protein_100: { type: 'number' }, fat_100: { type: 'number' }, carbs_100: { type: 'number' }, fiber_100: { type: 'number', description: 'клетчатка на 100 г' }, sugar_100: { type: 'number', description: 'все сахара на 100 г' }, salt_100: { type: 'number', description: 'соль на 100 г' }, portion_g: { type: 'number', description: 'обычная порция, г или мл' }, kind: { type: 'string', description: 'product | dish | drink' }, favorite: { type: 'boolean' } } } },
  { name: 'set_food_photo', description: 'Поставить фото блюду, напитку или продукту: позиции справочника пользователя и его записям в дневнике с таким названием (за date или за последние дни). Картинка: image_url (https-ссылка на jpeg, png или webp до 400 КБ, лучше уменьшенная, 300–600 px) или image_base64. Телефон пользователя уменьшит её до миниатюры при следующей синхронизации.', inputSchema: { type: 'object', required: ['name'], properties: { name: { type: 'string', description: 'название как в справочнике или дневнике' }, image_url: { type: 'string' }, image_base64: { type: 'string' }, date: { type: 'string', description: 'YYYY-MM-DD, если фото только для записей этого дня' } } } },
  { name: 'log_workout', description: 'Записать выполненную тренировку в историю (в том числе за прошлые даты, например из архива). exercises необязательны; id упражнений из list_exercises. У упражнений в гравитроне (assist: true) weight — помощь тренажёра в кг. Для кардио достаточно title и minutes.', inputSchema: { type: 'object', required: ['date', 'minutes'], properties: { date: { type: 'string', description: 'YYYY-MM-DD' }, start: { type: 'string', description: 'ISO время начала, если известно' }, title: { type: 'string' }, minutes: { type: 'number' }, kcal: { type: 'number' }, hr_avg: { type: 'number' }, hr_max: { type: 'number' }, km: { type: 'number' }, exercises: { type: 'array', items: { type: 'object', required: ['id'], properties: { id: { type: 'string' }, sets: { type: 'array', items: { type: 'object', properties: { reps: { type: 'number' }, weight: { type: 'number' } } } } } } } } } },
  { name: 'set_habit_goal', description: 'Поставить, изменить или снять цель по привычке: сколько дней набрать. Не больше трёх идущих целей. Что считать, одно из: habit — goal_id готовой цели (чтобы изменить или снять), готовая привычка (полезные: steps шаги, water вода, prot белок, sleep сон, diary дневник питания, skip тренировки по плану; вредные, где засчитываются дни БЕЗ неё: sweet сладкое, fast фастфуд, soda газировка, late еда поздно ночью, alc алкоголь, energy энергетики, smoke курение) или id своей; name и bad — новая своя привычка, её человек отмечает сам, название это действие на сегодня, а не результат; rule — цель по записям с пределом. rule.type: workout (value минут), exercise (id из list_exercises, measure reps|sets|minutes|seconds, value), complex (id), nutrient (nutrient sugar|salt|fiber|protein|fat|carbs|kcal|water, op min|max, value г, ккал или мл), product (product слово из названия, op, value г; max и 0 = совсем нет), food_type (food_type sweet|fast|soda|alc|energy, value, measure g|kcal), steps, sleep (value часов), wake (time ЧЧ:ММ, проснуться не позже), bedtime (time, уснуть не позже; для wake и bedtime нужны данные сна с часов или браслета, иначе manual: true), distance (value км), active (value минут активности), active_kcal (value), count (число, которое отмечает человек: для своей привычки или smoke). op max = не больше: день засчитан, если предел не превышен. manual: true — отмечает человек, записи не смотрим. days 3–365, по умолчанию 66; weekdays 0–6 (0 = понедельник), у вредной в остальные дни не считается, пустой список — каждый день; misses_per_week 0–6, null = сколько угодно, по умолчанию 1; restart: при превышении путь с начала; remind ЧЧ:ММ или null; stop: true снимает цель. Цель должна быть посильной: 21 дня обычно мало, чаще нужно около двух месяцев, у всех по-разному. Голодовку и подобное инструмент отклонит.', inputSchema: { type: 'object', properties: { habit: { type: 'string' }, name: { type: 'string' }, bad: { type: 'boolean' }, rule: { type: 'object', required: ['type'], properties: { type: { type: 'string', enum: RULE_TYPES }, id: { type: 'string' }, nutrient: { type: 'string', enum: RULE_NUT }, product: { type: 'string' }, food_type: { type: 'string', enum: RULE_CAT }, time: { type: 'string' }, measure: { type: 'string' }, op: { type: 'string', enum: ['min', 'max'] }, value: { type: 'number' } } }, manual: { type: 'boolean' }, days: { type: 'number' }, weekdays: { type: 'array', items: { type: 'number' } }, misses_per_week: { type: ['number', 'null'] }, restart: { type: 'boolean' }, remind: { type: ['string', 'null'] }, stop: { type: 'boolean' } } } },
  { name: 'save_habit', description: 'Своя привычка пользователя: добавить (name, bad: true для вредной), изменить (id и новые поля) или убрать (id, delete: true; её цель снимется). Список с id в get_habits.', inputSchema: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' }, bad: { type: 'boolean' }, delete: { type: 'boolean' } } } },
  { name: 'log_habit', description: 'Отметить или снять привычку за день. habit: alc (алкоголь), energy (энергетик), smoke (курение), sweet (много сладкого), fast (фастфуд), id своей привычки или goal_id цели, которую человек отмечает сам. У вредной отметка означает, что она была; clean: true — день обошёлся без неё; отмечать чистые дни не обязательно, день без отметки и так считается чистым. value: сколько раз (для целей с числом, например сигарет). on=false снимает отметку. То, что считается по записям, так не отмечают: запиши саму еду или тренировку.', inputSchema: { type: 'object', required: ['habit'], properties: { date: { type: 'string', description: 'YYYY-MM-DD, по умолчанию сегодня' }, habit: { type: 'string' }, on: { type: 'boolean' }, clean: { type: 'boolean' }, value: { type: 'number' } } } },
  { name: 'import_health_history', description: 'Загрузить в приложение старую историю показателей по дням (например из архива приложения браслета или часов): шаги, сон, пульс, калории, активные минуты, а также тренировки. Можно за любые даты, до 400 дней за один вызов; повторный вызов дополняет и обновляет те же даты. Данные появятся в графиках и трендах после синхронизации приложения. Свежие дни, которые приложение само читает с устройства, не затираются.', inputSchema: { type: 'object', properties: { days: { type: 'array', items: { type: 'object', required: ['date'], properties: { date: { type: 'string', description: 'YYYY-MM-DD' }, steps: { type: 'number' }, km: { type: 'number' }, sleep_min: { type: 'number', description: 'сон за ночь, минут' }, hr_rest: { type: 'number' }, hr_avg: { type: 'number' }, hr_min: { type: 'number' }, hr_max: { type: 'number' }, kcal_total: { type: 'number', description: 'расход за день всего, ккал' }, active_min: { type: 'number' } } } }, workouts: { type: 'array', items: { type: 'object', required: ['date'], properties: { date: { type: 'string' }, start: { type: 'string', description: 'ISO время начала' }, type: { type: 'string', description: 'бег, ходьба, велосипед, силовая и т.п.' }, minutes: { type: 'number' }, kcal: { type: 'number' }, km: { type: 'number' }, hr_avg: { type: 'number' }, hr_max: { type: 'number' } } } } } } },
  { name: 'get_health_history', description: 'Длинная история показателей по дням (до 3 лет): шаги, сон, пульс покоя и диапазон, расход, активные минуты, включая загруженное через import_health_history. Параметры from и to (YYYY-MM-DD) необязательны.', inputSchema: { type: 'object', properties: { from: { type: 'string' }, to: { type: 'string' } } } },
  { name: 'set_coach_note', description: 'Оставить сообщение от тренера; оно появится в приложении в карточке «ИИ-тренер». Пустой текст убирает сообщение. Нужно разрешение менять комплексы и расписание.', inputSchema: { type: 'object', required: ['text'], properties: { text: { type: 'string' } } } },
];
/* упражнение для ИИ; у своего custom: true и кто добавил */
const mName = m => MUS[m] ? MUS[m].n : m;
const exView = (e, own) => ({ id: e.id, name: e.n, muscles: (e.m || []).map(mName), secondary: (e.m2 || []).map(mName), equipment: (e.eq || []).map(x => EQUIP[x] || x), machine: e.mc ? MACH[e.mc] : undefined, level: e.lv || 1, kind: own && e.k === 'cardio' ? 'minutes' : e.k || 'reps', assist: e.asst ? true : undefined,
  ...(own ? { custom: true, added_by: e.src === 'ai' ? 'ai' : 'user', type: e.t, weight_mode: e.alt ? 'per_side' : (e.eq || []).includes('db') && !e.one ? 'each_hand' : 'single', animation: e.p, tips: e.tips && e.tips.length ? e.tips : undefined, mistakes: e.bad && e.bad.length ? e.bad : undefined } : {}) });
const lowRu = t => String(t == null ? '' : t).toLowerCase().replace(/ё/g, 'е').trim();
const textList = v => v.filter(Boolean).slice(0, 8);
/* длинный список по дням: столько, сколько программы ИИ принимают целиком (около 15 тысяч токенов). Остаются последние дни, next_to: с какой даты просить дальше */
const PAGE = 45000;
function page(L, day) {
  let n = 0, i = L.length; while (i > 0) { n += JSON.stringify(L[i - 1]).length + 1; if (n > PAGE && i < L.length) break; i--; } if (!i) return { list: L };
  /* день не делится между страницами: разрезанный уходит на следующую, а единственный остаётся целиком */
  const d = day(L[i - 1]); let j = i; while (j < L.length && day(L[j]) === d) j++; if (j === L.length) { j = i; while (j > 0 && day(L[j - 1]) === d) j--; if (!j) return { list: L }; }
  return { list: L.slice(j), next_to: day(L[j - 1]), more: 'Показаны последние дни. Более ранние: тот же вызов с to = next_to.' };
}
const dayBack = (to, n) => new Date(Date.parse(to + 'T00:00:00Z') - n * 864e5).toISOString().slice(0, 10);
async function callTool(env, name, a = {}) {
  if (name === 'list_exercises') {
    a = clean(name, a, {});
    /* свои упражнения пользователя идут в конце с пометкой custom, если он не выключил «Свои упражнения» → «Читать» */
    let mine = []; try { const { state } = await loadState(env); if (state && (state.share || {}).ex !== false) mine = (Array.isArray(state.custom) ? state.custom : []).filter(e => e && e.id && e.n); } catch (e) {}
    const w = lowRu(a.search).split(/\s+/).filter(Boolean), f = e => (!a.muscle || (e.m || []).concat(e.m2 || []).includes(a.muscle)) && (!a.equipment || (e.eq || []).includes(a.equipment)) ;
    /* сначала по точности, как в приложении (формы слов, вторые имена, опечатки), потом совпадения внутри слова */
    const byQ = L => { L = L.filter(f); if (!w.length) return L; const R = ffFind(a.search, L.map(e => ({ n: String(e.n), al: String(e.aka || '').split(',').join(';') + (e.sy ? ';' + e.sy : ''), e })), { ex: 1, soft: false }).map(x => x.e), S = new Set(R);
      return R.concat(L.filter(e => !S.has(e) && w.every(q => lowRu(e.n + ' ' + (e.aka || '') + ' ' + (e.sy || '')).includes(q)))); };
    /* без фильтра кратко: полный список это почти 100 КБ, программы ИИ такие ответы обрезают */
    const any = a.muscle || a.equipment || w.length, brief = e => ({ id: e.id, name: e.n, /* у спорта и занятий мышца не нужна: краткий список остаётся в пределах 60 КБ */ muscle: e.t === 'act' ? undefined : mName((e.m || [])[0]), assist: e.asst ? true : undefined });
    return (a.mine ? [] : byQ(LIB).map(e => (any ? exView(e) : brief(e)))).concat(byQ(mine).map(e => exView(e, true)));
  }
  const s = await needState(env);
  /* что Rufat разрешил показывать Claude (галочки в приложении) */
  const sh = Object.assign({ hist: true, plan: true, meas: true, profile: true, steps: true, sleep: true, hr: true, spo2: true, inv: true, ex: true, med: false, food: true, photos: false, edit: true }, s.share || {});
  const OFF = 'Пользователь отключил передачу этих данных (приложение → Аккаунт → Облако и ИИ → «Что видит ИИ»).';
  const hh = s.health || {};
  const v = { ...s, hist: sh.hist ? s.hist : [], meas: sh.meas ? s.meas : [], cx: sh.plan ? s.cx : [], week: sh.plan ? s.week : {}, profile: {}, coachNote: sh.plan ? s.coachNote : null, inv: sh.inv ? s.inv : undefined, med: sh.med ? s.med : undefined,
    health: { last: hh.last, steps: sh.steps ? hh.steps : [], sleep: sh.sleep ? hh.sleep : [], hr: sh.hr ? hh.hr : [], spo2: sh.spo2 ? hh.spo2 : null, kcal: sh.steps ? hh.kcal : [], wo: sh.hist ? hh.wo : [] } };
  if (!sh.hr) v.hist = v.hist.map(h => ({ ...h, hrAvg: undefined, hrMax: undefined }));
  const hidden = Object.keys(sh).filter(k => !sh[k] && k !== 'edit' && k !== 'photos' && !(env.NF && Object.prototype.hasOwnProperty.call(LIFE_MOD, k.replace(/^w_/, '')))); /* встроенный ИИ о закрытых личных разделах не знает */
  const need = (k) => { if (!sh[k]) throw new Error(OFF); };
  /* запись: у каждого пункта своя галочка w_<пункт>; старые версии приложения её не знают, тогда действует общая «edit» (а у личных разделов галочка чтения) */
  const canW = k => sh[k] === false ? false /* скрытое от ИИ он и не меняет */ : LIFE_MOD[k] && !lifeOpen(s, k) ? false : sh['w_' + k] !== undefined ? !!sh['w_' + k] : k === 'ex' ? false : (LIFE_MOD[k] ? !!sh[k] : !!sh.edit);
  const OFFW = 'Пользователь не разрешил ИИ менять эти данные (приложение → Аккаунт → Облако и ИИ → «Доступ ИИ», тумблер «Менять»).';
  const needW = (...ks) => { if (!ks.some(canW)) throw new Error(OFFW); };
  /* NF: 1 — встроенный ИИ, согласие новое; 2 — согласие прежней версии приложения, где «Близость» обещана закрытой */
  const IK = env.NF === 1 ? 'intimN' : env.NF ? '' : 'intimW';
  { const W = { save_complex: ['plan'], delete_complex: ['plan'], save_exercise: ['ex'], delete_exercise: ['ex'], set_schedule: ['plan'], add_measurement: ['meas'], import_health_history: ['steps', 'sleep', 'hr', 'hist'], log_workout: ['hist'], log_habit: ['habits'], set_habit_goal: ['habits'], save_habit: ['habits'], log_food: ['food'], set_coach_note: ['plan'], save_food_item: ['food'], update_shopping_list: ['food'], set_food_photo: ['food'], log_mood: ['mood'], log_cycle_periods: ['cycle'], log_intimacy: [IK] }[name];
    if (W && (W[0] === '' || (LIFE_MOD[W[0]] && !lifeOpen(s, W[0])))) throw new Error('Неизвестный инструмент: ' + name); if (W) needW(...W); }
  /* параметры: дальше только проверенные значения (check.js). «Сегодня» — у пользователя; если пояс неизвестен, запас в один день */
  const ctx = { today: ymdIn(s, tzOf(s) === 'UTC' ? Date.now() + 864e5 : undefined), bad: [] }; a = clean(name, a, ctx);
  const why = () => (ctx.bad.length ? ctx.bad.slice(0, 10).concat(ctx.bad.length > 10 ? ['и ещё ' + (ctx.bad.length - 10)] : []) : undefined);
  /* профиль для ответа: только разделы, открытые для чтения */
  const profOut = () => { const p = s.profile || {}, o = sh.profile ? { ...p } : {}; delete o.equip; delete o.place; if (sh.inv) { o.equip = p.equip; o.place = p.place; } return o; };
  if (name === 'update_profile') { if (!Object.keys(a).length) throw new Error('Нечего менять: передай хотя бы одно поле.'); if (a.equip != null || a.place != null || a.machines !== undefined) needW('inv'); if (['goal', 'freq', 'age', 'height'].some(k => a[k] != null)) needW('profile'); }
  v.profile = profOut();
  switch (name) {
    case 'get_overview': return { ...overview(v), programme: sh.plan ? progView(s, sh.hist) : undefined, exercise_goals: sh.hist ? goalsView(s) : undefined, inventory: v.inv ? { ...v.inv, note_units: 'кг; plates: w=вес блина, n=штук; dbHandle/bbBar=вес грифа' } : undefined, injuries_and_conditions: v.med, hidden_by_user: hidden };
    case 'get_history': { need('hist'); const L = histView(v, a.days || 30, a.to), P = page(L, x => x.date); return P.next_to ? { next_to: P.next_to, more: P.more, workouts: P.list } : L; }
    case 'get_measurements': need('meas'); return v.meas || [];
    case 'get_progress_photos': { need('photos'); const ph = (s.photos || []).slice(-(a.limit || 6));
      if (!ph.length) return { note: 'Фото пока нет: в приложении нужно добавить фото прогресса и дождаться синхронизации.' };
      const content = []; ph.forEach(x => { const m = /^data:(image\/\w+);base64,(.+)$/.exec(x.data || ''); if (!m) return;
        content.push({ type: 'text', text: `${x.date}, ракурс: ${x.pose}` }); content.push({ type: 'image', data: m[2], mimeType: m[1] }); });
      return { __content: content }; }
    case 'get_health': { const h = v.health; const s = v;
      if (!h.last && !(s.meas || []).length) return { hidden_by_user: hidden, note: 'Данных пока нет: в приложении нужно подключить Health Connect (Аккаунт → Здоровье) и нажать «Обновить».' };
      return { hidden_by_user: hidden, updated: (h.read || h.last) ? new Date(h.read || h.last).toISOString() : null, no_access: h.noAcc ? 'У приложения нет доступа к Health Connect: шаги, сон и вес не обновляются, числа могут быть старыми' : undefined, steps_by_day: (h.steps || []).map(x => ({ date: x.d, steps: x.v, km: x.km })),
        heart_rate_note: 'resting = null значит, что браслет передал пульс только за короткие отрезки (обычно тренировки) и пульса покоя в данных нет; avg/min/max тогда относятся к этим отрезкам, а не ко всему дню.',
        heart_rate_by_day: (h.hr || []).map(x => ({ date: x.d, avg: x.avg, min: x.min, max: x.max, resting: restOut(x), zone_minutes: x.zmin ? { rest: x.zmin[0], fat_burn: x.zmin[1], cardio: x.zmin[2], hard: x.zmin[3], max: x.zmin[4] } : undefined, zones_percent: x.zones ? { rest: x.zones[0], fat_burn: x.zones[1], cardio: x.zones[2], hard: x.zones[3], max: x.zones[4] } : undefined })),
        calories_by_day: (h.kcal || []).map(x => ({ date: x.d, active: x.act, total: x.total })), band_workouts: (h.wo || []).map(x => ({ type: x.t, start: x.s, minutes: x.min, kcal: x.kcal, km: x.km })),
        sleep_by_night: (h.sleep || []).map(sleepOut),
        spo2: h.spo2 || null, weight_by_day: (s.meas || []).filter(m => m.weight || m.fat).slice(-60).map(m => ({ date: m.date, weight: m.weight, fat: m.fat })),
        workouts_heart_rate: (s.hist || []).filter(x => x.hrAvg).slice(-20).map(x => ({ date: x.date, title: x.title, avg: x.hrAvg, max: x.hrMax })) }; }
    case 'save_complex': {
      const items = cleanItems(s, a.items); s.cx = s.cx || []; const nm = a.name || ''; let c = a.id && s.cx.find(x => x.id === a.id);
      if (!nm && !c) throw new Error('name: нужно название комплекса (1–60 символов)');
      if (c) { c.name = nm || c.name; c.items = items; /* комплекс из плана поправлен по просьбе человека: он теперь свой, следующий план его не удалит */if (c.gen) { delete c.gen; c.user = true; } } else { c = { id: uid(), name: nm, user: true, items }; s.cx.push(c); }
      /* круговая: все упражнения по кругу, отдых после круга; без поля circuit пометка комплекса не меняется */
      if (a.circuit === true) { c.circ = 1; c.circR = a.round_rest != null ? a.round_rest : c.circR || 90; } else if (a.circuit === false) { delete c.circ; }
      await saveState(env, s); return { ok: true, id: c.id, name: c.name };
    }
    case 'save_exercise': {
      s.custom = Array.isArray(s.custom) ? s.custom : []; const nm = a.name || '';
      let X = a.id ? s.custom.find(x => x.id === a.id) : nm ? s.custom.find(x => lowRu(x.n) === lowRu(nm)) : null;
      if (a.id && !X) throw new Error(EXMAP[a.id] ? 'Это упражнение из общей библиотеки, его менять нельзя. Чтобы сделать свой вариант, вызови save_exercise без id с другим названием.' : 'Нет своего упражнения с таким id: смотри list_exercises с mine=true.');
      if (!X && !nm) throw new Error('name: нужно название упражнения (1–60 символов)');
      if (nm) { const d = LIB.find(e => lowRu(e.n) === lowRu(nm)); if (d) throw new Error(`Такое упражнение уже есть в библиотеке: id ${d.id}. Используй его или дай своему другое название.`);
        const d2 = s.custom.find(x => x !== X && lowRu(x.n) === lowRu(nm)); if (d2) throw new Error(`Своё упражнение с таким названием уже есть: id ${d2.id}.`); }
      const N = X ? { ...X } : { id: 'u' + uid(), custom: true, src: 'ai', t: 'strength', k: 'reps', eq: ['none'], m: [], m2: [], lv: 1, p: 'squat', tips: [], bad: [] };
      if (nm) N.n = nm;
      if (a.type != null) N.t = a.type;
      if (a.kind != null) N.k = { reps: 'reps', time: 'time', seconds: 'time', minutes: 'cardio', cardio: 'cardio' }[a.kind];
      if (a.muscles != null) N.m = a.muscles;
      if (a.secondary != null) N.m2 = a.secondary;
      N.m2 = (N.m2 || []).filter(m => !N.m.includes(m));
      if (!N.m.length) throw new Error('muscles: нужна хотя бы одна основная мышца. Можно: ' + Object.keys(MUS).join(', ') + '.');
      if (a.equipment != null) { const r = a.equipment.filter(x => x !== 'none'); N.eq = r.length ? r : ['none']; }
      if (a.level != null) N.lv = a.level;
      if (a.animation != null) N.p = a.animation;
      if (a.tips != null) N.tips = textList(a.tips);
      if (a.mistakes != null) N.bad = textList(a.mistakes);
      const db = N.eq.includes('db'); let wm = a.weight_mode != null ? a.weight_mode : X && a.equipment == null ? (X.alt ? 'per_side' : db && !X.one ? 'each_hand' : 'single') : (N.alt ? 'per_side' : db ? 'each_hand' : 'single');
      if (wm === 'each_hand' && !db) throw new Error('weight_mode each_hand подходит только для гантелей (equipment: db).');
      delete N.one; delete N.alt; if ((N.k || 'reps') === 'reps') { if (wm !== 'each_hand') N.one = true; if (wm === 'per_side') N.alt = true; }
      N.w = db ? 'db' : N.eq.includes('bb') ? 'bb' : undefined; N.custom = true; N.mt = Date.now();
      if (X) Object.assign(X, N); else { if (s.custom.length >= 200) throw new Error('Своих упражнений уже 200, это предел. Удали ненужные через delete_exercise.'); s.custom.push(N); if (s.gone) delete s.gone[N.id]; }
      if (X) { delete X.one; delete X.alt; if (N.one) X.one = true; if (N.alt) X.alt = true; if (N.w === undefined) delete X.w; }
      await saveState(env, s); return { ok: true, created: !X, exercise: exView(X || N, true), note: 'id можно сразу ставить в save_complex и log_workout. Упражнение появится в приложении после синхронизации.' };
    }
    case 'delete_exercise': {
      s.custom = Array.isArray(s.custom) ? s.custom : []; const X = s.custom.find(x => x.id === a.id);
      if (!X) throw new Error(EXMAP[a.id] ? 'Упражнения из общей библиотеки удалить нельзя.' : 'Нет своего упражнения с таким id: смотри list_exercises с mine=true.');
      /* как в приложении: название остаётся для истории, из комплексов упражнение уходит */
      s.gone = s.gone || {}; s.gone[X.id] = { ...X, gone: 1 }; delete s.gone[X.id].ph; s.custom = s.custom.filter(x => x !== X); s.recent = (s.recent || []).filter(x => x !== X.id);
      const cx = []; (s.cx || []).forEach(c => { const n = (c.items || []).length; c.items = (c.items || []).filter(i => i.ex !== X.id); if (c.items.length !== n) cx.push(c.name); });
      await saveState(env, s); return { ok: true, removed_from_complexes: cx, note: 'Записи в истории тренировок остались.' };
    }
    case 'delete_complex': {
      s.cx = Array.isArray(s.cx) ? s.cx : []; const n = s.cx.length; s.cx = s.cx.filter(x => x.id !== a.id); if (n === s.cx.length) throw new Error('Нет комплекса с таким id');
      for (const d in s.week) if (s.week[d] === a.id) s.week[d] = null; await saveState(env, s); return { ok: true };
    }
    case 'set_schedule': {
      const d = a.day; s.week = s.week || {}; if (a.complex_id && !(s.cx || []).find(x => x.id === a.complex_id)) throw new Error('Нет комплекса с таким id');
      s.week[d] = a.complex_id || null; await saveState(env, s); return { ok: true, schedule: complexesView(s).schedule };
    }
    case 'get_food_reference': { need('food'); const f = s.food || {}; const KN = { p: 'product', d: 'dish', n: 'drink' };
      return { my_items: (f.ref || []).map(x => (x.auto ? { name: x.n, kind: KN[x.kind] || undefined, kcal_per_serving: x.k, protein_g: x.p, fat_g: x.f, carbs_g: x.c, fiber_g: x.fb ?? undefined, sugar_g: x.sg ?? undefined, salt_g: x.sl ?? undefined, note: 'вес порции неизвестен, значения на одну порцию' } : { name: x.n, kind: KN[x.kind] || undefined, kcal_100: x.k, protein_100: x.p, fat_100: x.f, carbs_100: x.c, fiber_100: x.fb ?? undefined, sugar_100: x.sg ?? undefined, salt_100: x.sl ?? undefined, portion_g: x.g, barcode: x.bc || undefined, recipe: Array.isArray(x.rc) && x.rc.length ? { ingredients: x.rc.map(q => ({ name: q.n, grams: q.g })), cooked_weight_g: x.out, portions: x.por } : undefined })), shopping_list: (f.shop || []).filter(x => x && !x.del).map(x => ({ name: x.n, amount: x.g ? x.g + (x.dr ? ' мл' : ' г') : (x.q || undefined), bought: !!x.done })), calorie_norm_by_weight: /* расчёт по весу: закрыты замеры — закрыт и он */sh.meas && f.adapt && f.adapt.calc && f.adapt.calc.tdee ? { real_expenditure_kcal: f.adapt.calc.tdee, avg_intake_kcal: f.adapt.calc.avg, weight_change_kg_per_week: f.adapt.calc.wk, accepted_norm_kcal: f.adapt.kcal || undefined, suggested_norm_kcal: f.adapt.sug || undefined, computed: f.adapt.d } : undefined, favorites: (f.star || []).map(x => x.t === 'p' && (f.ref || []).some(r => r.auto && lowRu(r.n) === lowRu(x.n)) ? { name: x.n, kcal_per_serving: x.k, protein_g: x.p, fat_g: x.f, carbs_g: x.c } : x.t === 'p' ? { name: x.n, kcal_100: x.k, protein_100: x.p, fat_100: x.f, carbs_100: x.c, portion_g: x.g } : { name: x.n, kcal_per_serving: x.kcal, protein_g: x.p, fat_g: x.f, carbs_g: x.c, grams: x.g }), frequent: (f.fav || []).slice(0, 30).map(x => ({ name: x.n, kcal_per_serving: x.kcal, protein_g: x.p, fat_g: x.f, carbs_g: x.cb, times: x.c })) }; }
    case 'update_shopping_list': { need('food'); const f = s.food = s.food || {}; f.shop = Array.isArray(f.shop) ? f.shop : []; const nrm = (t) => String(t).toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim(); const now = Date.now(); const live = () => f.shop.filter(x => x && !x.del);
      let added = 0, marked = 0, removed = 0;
      for (const it of a.add || []) { const n = it.name; if (n.length < 2) continue; let x = live().find(z => !z.done && nrm(z.n) === nrm(n)); if (!x) { x = { id: 'ai' + now.toString(36) + Math.floor(Math.random() * 1e6), n }; f.shop.unshift(x); added++; } if (it.amount) { x.q = it.amount; delete x.g; } x.ts = now; x.ai = 1; }
      for (const n of a.done || []) live().filter(z => nrm(z.n) === nrm(n)).forEach(z => { z.done = 1; z.ts = now; marked++; });
      for (const n of a.remove || []) live().filter(z => nrm(z.n) === nrm(n)).forEach(z => { z.del = now; z.ts = now; removed++; });
      await saveState(env, s); return { ok: true, added, marked_bought: marked, removed, list: live().map(x => ({ name: x.n, amount: x.g ? x.g + (x.dr ? ' мл' : ' г') : (x.q || undefined), bought: !!x.done })) }; }
    case 'save_food_item': { need('food'); const nm = a.name; if (nm.length < 2) throw new Error('name: нужно название, хотя бы 2 буквы.');
      const f = s.food = s.food || {}; f.days = f.days || {}; f.ref = Array.isArray(f.ref) ? f.ref : []; const nrm = (t) => String(t).toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim(); const num0 = v => Math.round(v * 10) / 10;
      let r = f.ref.find(x => nrm(x.n) === nrm(nm)); const isNew = !r; if (!r) { if (a.kcal_100 == null) throw new Error('kcal_100: для новой позиции нужны калории на 100 г.'); r = { id: 'ai' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), n: nm }; f.ref.unshift(r); }
      /* позиция без веса порции (auto): её числа на порцию. Узнали вес или калории на 100 г — остальное пересчитываем на 100 г, как на телефоне (refEdit) */
      if (r.auto && ['portion_g', 'kcal_100', 'protein_100', 'fat_100', 'carbs_100', 'fiber_100', 'sugar_100', 'salt_100'].some(k => a[k] != null)) {
        const m = a.portion_g != null ? 100 / a.portion_g : a.kcal_100 > 0 && r.k > 0 ? a.kcal_100 / r.k : 0; if (!m) throw new Error('У этой позиции значения на порцию, а вес порции неизвестен: передай portion_g.');
        for (const q of ['k', 'p', 'f', 'c']) r[q] = num0((+r[q] || 0) * m); for (const q of ['fb', 'sg', 'sl']) if (r[q] != null) r[q] = Math.round(r[q] * m * 100) / 100; r.g = Math.round(100 / m) || 100; delete r.auto;
      }
      /* меняется только присланное: раньше правка одних калорий обнуляла белки, жиры и углеводы */
      for (const [q, w] of [['k', 'kcal_100'], ['p', 'protein_100'], ['f', 'fat_100'], ['c', 'carbs_100']]) r[q] = a[w] != null ? num0(a[w]) : +r[q] || 0;
      r.g = a.portion_g != null ? Math.round(a.portion_g) : r.g || 100; r.ts = Date.now(); const kd = { product: 'p', dish: 'd', drink: 'n' }[a.kind]; if (kd) r.kind = kd;
      /* клетчатка, сахар, соль: меняем только присланное, остальное остаётся как было */
      for (const [q, w] of [['fb', 'fiber_100'], ['sg', 'sugar_100'], ['sl', 'salt_100']]) { if (a[w] != null) r[q] = Math.round(a[w] * 100) / 100; }
      if (a.favorite) { f.star = Array.isArray(f.star) ? f.star : []; f.star = f.star.filter(x => !(x.t === 'p' && nrm(x.n) === nrm(nm))); f.star.unshift({ id: 'ai' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), ai: 1, mt: Date.now(), t: 'p', n: r.n, k: r.k, p: r.p, f: r.f, c: r.c, g: r.g }); }
      await saveState(env, s); const per = r.auto ? { kcal_per_serving: r.k, protein_g: r.p, fat_g: r.f, carbs_g: r.c, note: 'вес порции неизвестен, значения на одну порцию' } : null; return { ok: true, created: isNew, item: per ? { name: r.n, ...per } : { name: r.n, kcal_100: r.k, protein_100: r.p, fat_100: r.f, carbs_100: r.c, fiber_100: r.fb ?? undefined, sugar_100: r.sg ?? undefined, salt_100: r.sl ?? undefined, portion_g: r.g }, favorite: !!a.favorite }; }
    case 'set_food_photo': { need('food'); const nm = a.name; if (nm.length < 2) throw new Error('name: нужно название, хотя бы 2 буквы.'); let bytes = null; const MAX = 400 * 1024;
      if (a.image_base64) { const raw = String(a.image_base64).replace(/^data:[^,]*,/, '').replace(/\s+/g, ''); if (raw.length > MAX * 1.4) throw new Error('Картинка больше 400 КБ: уменьши её.'); try { const bin = atob(raw); bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); } catch (e) { throw new Error('image_base64 не читается как base64.'); } }
      else if (a.image_url) { if (!/^https:\/\//i.test(String(a.image_url))) throw new Error('Нужна ссылка https.'); let r; try { r = await fetch(String(a.image_url), { headers: { 'User-Agent': 'Mozilla/5.0 (food-photo)', 'Accept': 'image/*' } }); } catch (e) { throw new Error('Не получилось скачать картинку по ссылке.'); }
        if (!r.ok) throw new Error('Ссылка вернула ошибку ' + r.status + ': дай другую.'); if (Number(r.headers.get('content-length')) > MAX) throw new Error('Картинка больше 400 КБ: дай ссылку на уменьшенную (300–600 px).'); bytes = new Uint8Array(await r.arrayBuffer()); }
      else throw new Error('Нужна картинка: image_url или image_base64.');
      if (bytes.length > MAX) throw new Error('Картинка больше 400 КБ: дай ссылку на уменьшенную (300–600 px).'); const mime = imgMime(bytes); if (!mime) throw new Error('Это не jpeg, png, webp или gif.');
      const f = s.food = s.food || {}; f.days = f.days || {}; const old = Date.now() - 7 * 864e5; f.aiph = (Array.isArray(f.aiph) ? f.aiph : []).filter(x => x.st === 'wait' || (x.ts || 0) > old); const wait = f.aiph.filter(x => x.st === 'wait'); if (wait.length >= 4) { const drop = wait[0]; f.aiph = f.aiph.filter(x => x !== drop); }
      const id = 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e4); f.aiph.push({ id, n: nm, d: a.date, st: 'wait', ts: Date.now(), data: 'data:' + mime + ';base64,' + b64of(bytes) });
      await saveState(env, s); return { ok: true, name: nm, note: 'Фото принято. Оно появится у позиции после того, как приложение на телефоне синхронизируется.' }; }
    case 'log_workout': {
      const min = a.minutes, noon = localTs(s, a.date, '12:00'), t0 = !/\d\d:\d\d/.test(a.start || '') ? noon : /(Z|[+-]\d\d:?\d\d)$/.test(a.start) ? Date.parse(a.start) : localTs(s, a.start.slice(0, 10), a.start.slice(11, 16)); /* время без пояса — время пользователя, а не UTC */ if (Math.abs(t0 - noon) > 36 * 36e5) throw new Error('start: не совпадает с date.'); s.hist = s.hist || []; let ts = t0; while (s.hist.some(h => h.ts === ts)) ts++;
      const ex = (a.exercises || []).map(e => { const E = EXMAP[e.id] || (s.custom || []).find(q => q.id === e.id) || (/^x_[a-z0-9_]+$/.test(String(e.id)) ? { k: 'reps' } : null); if (!E) throw new Error('Нет упражнения с id ' + e.id + ': смотри list_exercises.'); const sets = (e.sets || []).map(x => ({ reps: x.reps || 0, w: E.asst ? -Math.abs(x.weight || 0) || 0 : x.weight || 0, done: true })); if (E.k !== 'time' && sets.some(x => x.reps > 1000)) throw new Error('reps: не больше 1000 повторов в подходе.'); return { id: e.id, kind: E.k || 'reps', sets: sets.length ? sets : [{ reps: 0, w: 0, done: true }], full: true }; });
      const rec = { id: String(ts), date: a.date, ts, title: a.title || 'Тренировка', dur: Math.round(min * 60), ex, src: 'ai' }; if (a.kcal > 0) { rec.kcal = Math.round(a.kcal); rec.kcalMan = 1; } if (a.hr_avg) rec.hrAvg = Math.round(a.hr_avg); if (a.hr_max) rec.hrMax = Math.round(a.hr_max);
      /* путь приложение хранит у кардио-упражнения; без него — у самой тренировки */
      if (a.km > 0) (ex.find(e => e.kind === 'cardio') || rec).km = a.km;
      s.hist.push(rec); s.hist.sort((p, q) => (p.ts || Date.parse(p.date)) - (q.ts || Date.parse(q.date))); await saveState(env, s); return { ok: true, saved: { date: rec.date, start: new Date(rec.ts).toISOString(), title: rec.title, minutes: min, km: a.km || undefined, exercises: ex.length } };
    }
    case 'log_habit': { const r = habLog(s, a, a.date || ymdIn(s)); await saveState(env, s); return r; }
    case 'set_habit_goal': { const td = ymdIn(s), p = hgPlan(s, a, { td, exOf, who: whoOf(s) }); if (p.R && p.R.no) throw new Error(p.R.t); hgWrite(s, p, td); await saveState(env, s);
      if (hgShut(p.stop ? p.cur : p.g, sh)) return { ok: true }; return p.stop ? { ok: true, stopped: true, goal_id: p.cur.id } : { ok: true, goal_id: p.g.id, name: p.name, days: p.g.n, from: p.g.from, misses_per_week: p.g.sk < 0 ? null : p.g.sk, note: [p.bad ? 'Засчитываются дни без этого или в пределах.' : '', p.R ? p.R.t : ''].filter(Boolean).join(' ') || undefined }; }
    case 'save_habit': { const r = habSave(s, a, ymdIn(s), whoOf(s)); await saveState(env, s); return r; }
    case 'import_health_history': {
      const I = s.himp = s.himp || {}; I.days = I.days || {}; I.wo = I.wo || [];
      const MAP = { steps: 'st', km: 'km', sleep_min: 'sl', hr_rest: 'rh', hr_avg: 'ha', hr_min: 'hn', hr_max: 'hx', kcal_total: 'kc', active_min: 'mn' }; let nd = 0, nw = 0, bad = 0;
      /* у каждого показателя своя галочка «Менять»: чего нельзя, то не записываем и говорим об этом */
      const SEC = { steps: 'steps', km: 'steps', kcal_total: 'steps', sleep_min: 'sleep', hr_rest: 'hr', hr_avg: 'hr', hr_min: 'hr', hr_max: 'hr', active_min: 'hist' }, off = new Set(), may = (k, w) => { if (canW(w)) return true; off.add(k); return false; };
      const days = a.days || [], wos = a.workouts || [];
      for (const x of days) { if (!x) { bad++; continue; } const o = {}; let any = false; for (const k in MAP) if (x[k] != null && !(SEC[k] === 'hr' && !x[k]) && may(k, SEC[k])) { o[MAP[k]] = Math.round(x[k] * 100) / 100; any = true; } if (any) { I.days[x.date] = Object.assign(I.days[x.date] || {}, o); nd++; } else bad++; }
      for (const x of wos) { if (!x || !may('workouts', 'hist')) { bad++; continue; } const hr = (x.hr_avg || x.hr_max) && may('hr_avg', 'hr'); const w = { d: x.date, s: x.start, t: x.type || 'тренировка', min: x.minutes || 0, kcal: x.kcal || undefined, km: x.km || undefined, ha: hr && x.hr_avg || undefined, hx: hr && x.hr_max || undefined };
        const key = (q) => q.d + '|' + (q.s || '') + '|' + q.t + '|' + q.min; const i = I.wo.findIndex(q => key(q) === key(w)); if (i >= 0) I.wo[i] = w; else I.wo.push(w); nw++; }
      I.wo.sort((p, q) => (p.d + (p.s || '')) < (q.d + (q.s || '')) ? -1 : 1); if (I.wo.length > 3000) I.wo = I.wo.slice(-3000); I.ts = Date.now();
      const ks = Object.keys(I.days).sort(); if (ks.length > 1100) for (const d of ks.slice(0, ks.length - 1100)) delete I.days[d];
      if (!nd && !nw && off.size) throw new Error(OFFW);
      if (!nd && !nw) throw new Error((ctx.bad.length ? why().join(' ') + ' ' : '') + 'Нечего загружать: нужен массив days (date и хотя бы один показатель) или workouts (date, minutes).');
      await saveState(env, s); const all = Object.keys(I.days).sort(); return { ok: true, days_saved: nd, workouts_saved: nw, skipped: bad, skipped_why: why(), not_allowed: off.size ? [...off].join(', ') + ': пользователь не разрешил менять' : undefined, history_days_total: all.length, from: all[0] || null, to: all[all.length - 1] || null, note: 'Появится в графиках приложения после синхронизации (потянуть экран вниз).' };
    }
    case 'get_health_history': {
      const A = (s.health || {}).arc || {}, I = (s.himp || {}).days || {}, out = Object.create(null); const put = (d, k, val) => { if (val == null || !okDay(d)) return; if (a.from && d < a.from) return; if (a.to && d > a.to) return; (out[d] = out[d] || { date: d })[k] = val; };
      const N = { st: ['steps', 'steps'], sl: ['sleep_min', 'sleep'], rh: ['hr_rest', 'hr'], ha: ['hr_avg', 'hr'], hn: ['hr_min', 'hr'], hx: ['hr_max', 'hr'], kc: ['kcal_total', 'steps'], mn: ['active_min', 'hist'], km: ['km', 'steps'] };
      for (const k in N) { if (!sh[N[k][1]]) continue; for (const d in (A[k] || {})) put(d, N[k][0], A[k][d]); for (const d in I) if (I[d][k] != null && (out[d] || {})[N[k][0]] == null) put(d, N[k][0], I[d][k]); }
      const L = Object.values(out).sort((p, q) => p.date < q.date ? -1 : 1); const P = page(L, x => x.date), first = P.next_to ? P.list[0].date : a.from; return { hidden_by_user: hidden, days: L.length, from: L[0] ? L[0].date : null, to: L.length ? L[L.length - 1].date : null, next_to: P.next_to, more: P.more, by_day: P.list, imported_workouts: sh.hist ? page(((s.himp || {}).wo || []).filter(w => (!first || w.d >= first) && (!a.to || w.d <= a.to)), w => w.d).list.map(w => ({ date: w.d, start: w.s, type: w.t, minutes: w.min, kcal: w.kcal, km: w.km, hr_avg: sh.hr ? w.ha : undefined, hr_max: sh.hr ? w.hx : undefined })) : [] };
    }
    case 'add_measurement': {
      const date = a.date || ymdIn(s), KS = ['weight', 'fat', 'chest', 'waist', 'hips', 'arm', 'neck', 'shoulders', 'forearm', 'thigh', 'calf']; if (!KS.some(k => a[k] != null)) throw new Error('Нужно хотя бы одно число: ' + KS.join(', ') + '.');
      s.meas = Array.isArray(s.meas) ? s.meas : []; let m = s.meas.find(x => x.date === date); if (!m) { m = { date }; s.meas.push(m); }
      for (const k of KS) if (a[k] != null) m[k] = a[k];
      s.meas.sort((x, y) => x.date < y.date ? -1 : 1); await saveState(env, s); return { ok: true, measurement: m, skipped_why: why() };
    }
    case 'update_profile': {
      s.profile = s.profile || {}; for (const k of ['goal', 'freq', 'age', 'height', 'equip']) if (a[k] != null) s.profile[k] = a[k];
      if (a.equip && !a.equip.length) s.profile.equip = ['none'];
      /* место тренировок (6.05): как placeSet в приложении, у каждого места свой набор оборудования */
      if (a.place != null || a.machines !== undefined) s.inv = s.inv || { dbHandle: 0, dbCount: 2, bbBar: 0, plates: [], dbFixed: [], kb: [], incline: false, note: '' };
      if (a.place != null) {
        const eq = s.profile.equip || [], cur = s.profile.place === 'gym' || s.profile.place === 'home' ? s.profile.place : eq.some(x => x === 'mach' || x === 'cable' || x === 'smith') ? 'gym' : 'home';
        if (a.place !== cur) {
          const sets = s.inv.sets = s.inv.sets || {};
          if (a.equip == null) { sets[cur] = { eq: eq.slice(), mach: Array.isArray(s.inv.mach) ? s.inv.mach.slice() : null }; const n = sets[a.place] || { eq: a.place === 'gym' ? EQ_GYM.concat('none') : ['none'], mach: null }; s.profile.equip = n.eq.slice(); s.inv.mach = Array.isArray(n.mach) ? n.mach.slice() : null; }
          delete sets[a.place];
        }
        s.profile.place = a.place;
      }
      if (a.machines !== undefined) {
        if (a.machines === null) s.inv.mach = null;
        else {
          if (!a.machines.length) throw new Error('machines: непустой список ключей тренажёров или null (есть все).');
          s.inv.mach = a.machines; s.profile.equip = s.profile.equip || ['none']; if (!s.profile.equip.includes('mach')) s.profile.equip.push('mach');
        }
      }
      await saveState(env, s); return { ok: true, profile: profOut(), machines: !sh.inv ? undefined : s.inv && Array.isArray(s.inv.mach) ? s.inv.mach : 'все' };
    }
    case 'get_nutrition': { need('food'); const f = s.food || {}; const from = a.to ? dayBack(a.to, a.days || 14) : ymdIn(s, Date.now() - (a.days || 14) * 864e5);
      const all = Object.keys(f.days || {}).filter(d => d >= from && (!a.to || d <= a.to)).sort().map(d => { const x = f.days[d]; const it = x.items || [];
        return { date: d, kcal: Math.round(it.reduce((q, i) => q + (+i.kcal || 0), 0)), protein_g: Math.round(it.reduce((q, i) => q + (+i.p || 0), 0)), fat_g: Math.round(it.reduce((q, i) => q + (+i.f || 0), 0)), carbs_g: Math.round(it.reduce((q, i) => q + (+i.c || 0), 0)), water_ml: (x.water || 0) + Math.round(it.reduce((q, i) => q + (/^(чай|кофе|капучино|латте|эспрессо|американо|раф|какао|сок|компот|морс|кола|лимонад|квас|энергетик|смузи|молочный коктейль|кефир|молоко|айран|вода|изотоник|холодный чай|тан|кисель|матча|бабл-ти|цикорий|горячий шоколад|кумыс|шубат|простокваша|снежок|йогурт (высокобелковый )?питьевой|протеиновый коктейль|пиво безалк[а-яё]*)(?![а-яё])/i.test(String(i.n || '').trim()) ? (+i.g || 0) : 0), 0)), fiber_g: x.nx ? x.nx.fb : undefined, sugar_g: x.nx ? x.nx.sg : undefined, salt_g: x.nx ? x.nx.sl : undefined, no_data_items: x.nx && x.nx.un ? x.nx.un : undefined, items: it.map(i => ({ time: i.t, name: i.n, kcal: i.kcal, protein_g: i.p || 0, fat_g: i.f, carbs_g: i.c, grams: i.g })) }; });
      const fs = (s.settings || {}).fast, P = page(all, x => x.date), days = P.list;
      return { goals_per_day: f.goals && (f.goals.kcal || f.goals.p || f.goals.water) ? { kcal: f.goals.kcal || null, protein_g: f.goals.p || null, fat_g: f.goals.f || null, carbs_g: f.goals.c || null, water_ml: f.goals.water || null, note: 'null = считает приложение из профиля' } : 'считает приложение из профиля', menu: a.to ? undefined : menuView(f, ymdIn(s)), fasting: fs && fs.on ? { fast_hours: fs.h || 16, eating_window_start: fs.s || '12:00', eating_window_hours: 24 - (fs.h || 16) } : undefined, next_to: P.next_to, more: P.more, days, note: days.length ? undefined : 'Записей пока нет: дневник ведётся в приложении (Главная → Питание).' }; }
    case 'get_habits': { if (s.share && s.share.habits === false) throw new Error(OFF); const L = habView(s, sh), goals = hgView(s, sh, exOf, ymdIn(s)), own = habOwn(s); return { goals: goals.length ? goals : undefined, own_habits: own.length ? own : undefined, ...(L.length ? { days: L, note: 'pts: +1 за полезную, −1 за вредную (алкоголь −2). У цели по вредной привычке засчитываются дни без неё или в пределах.' } : { empty: true, hint: 'Дней пока нет: приложение начнёт считать привычки после обновления и синхронизации.' }) }; }
    case 'get_debug_log': { if (s.share && s.share.dbg === false) throw new Error(OFF); if (!s.dbgLog || !s.dbgLog.data) return { empty: true, hint: 'Журнала нет. В приложении: Аккаунт → Настройки → Отладка, включить режим, повторить проблему, нажать «Отправить в облако».' }; return { sent_utc: new Date(s.dbgLog.ts || 0).toISOString(), log: s.dbgLog.data }; }
    case 'get_food_photos': { need('food'); const sn = ((s.food || {}).snaps || []).filter(x => x.st === 'wait' && x.data);
      if (!sn.length) { const all = (s.food || {}).snaps || []; const last = all.filter(x => x.st === 'done').sort((p, q) => (q.done || 0) - (p.done || 0))[0];
        return { note: 'Фото на расчёт нет. Пользователь снимает еду в приложении: Питание → «По фото».', app_last_sync_utc: s.updated ? new Date(s.updated).toISOString() : null, already_counted: all.filter(x => x.st === 'done').length, last_counted_utc: last && last.done ? new Date(last.done).toISOString() : null,
          hint: 'Если пользователь только что отправил фото, а его здесь нет, сравни app_last_sync_utc с текущим временем. Если синхронизация давняя, этот коннектор, скорее всего, подключён к другому аккаунту: попроси пользователя открыть в приложении Аккаунт → Облако и ИИ, скопировать адрес MCP и заменить им адрес этого коннектора.' }; }
      const content = [{ type: 'text', text: 'Фото еды на расчёт. По каждому: оцени блюда, вес порций, калории и БЖУ, затем вызови log_food с photo_id (одна запись на блюдо).' }];
      sn.forEach(x => { const m = /^data:(image\/\w+);base64,(.+)$/.exec(x.data); if (!m) return; content.push({ type: 'text', text: `photo_id: ${x.id}, дата: ${x.d}${snapT(s, x) ? ', снято в ' + snapT(s, x) : ''}` }); content.push({ type: 'image', data: m[2], mimeType: m[1] }); });
      return { __content: content }; }
    case 'log_food': { need('food'); const f = s.food = s.food || {}; f.days = f.days || {}; let snap = null;
      if (a.photo_id) { snap = (f.snaps || []).find(q => q.id === a.photo_id); if (!snap || snap.st === 'del') throw new Error('Фото с таким photo_id нет: вызови get_food_photos.'); }
      if (!snap && !a.name && a.kcal == null && !a.water_ml) throw new Error('Нечего записывать: нужны name и kcal или water_ml.');
      const date = (snap && snap.d) || a.date || ymdIn(s); if (!okDay(date)) throw new Error('Дата в виде YYYY-MM-DD.'); const kc = Math.round(a.kcal || 0), t = a.time || snapT(s, snap), x = f.days[date] = f.days[date] || { items: [], water: 0 };
      if (snap) { snap.st = 'done'; delete snap.data; snap.done = Date.now(); snap.kcal = (snap.kcal || 0) + kc; snap.n = (snap.n || 0) + (a.kcal != null || a.name ? 1 : 0); if (a.note) snap.note = a.note; }
      if (a.water_ml) { const ml = Math.round(a.water_ml); if (!x.wl) { x.wl = []; x.w0 = Math.max(0, x.water || 0); } if (ml > 0) x.wl.push({ id: 'wai' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), t, ml, src: 'ai' }); else x.w0 = Math.max(0, (x.w0 || 0) + ml); x.water = Math.max(0, Math.round(x.w0 + x.wl.reduce((q, w) => q + (+w.ml || 0), 0))); }
      if (a.kcal != null || a.name) { const it = { id: 'ai' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), t, n: a.name || 'Еда', kcal: kc, p: Math.round(a.protein_g || 0) };
        if (a.fat_g != null) it.f = Math.round(a.fat_g); if (a.carbs_g != null) it.c = Math.round(a.carbs_g); if (a.grams) it.g = Math.round(a.grams); for (const [q, w] of [['fb', 'fiber_g'], ['sg', 'sugar_g'], ['sl', 'salt_g']]) if (a[w] != null) it[q] = Math.round(a[w] * 10) / 10; if (snap) it.ph = snap.id; x.items.push(it); }
      await saveState(env, s); return { ok: true, date, kcal: Math.round(x.items.reduce((q, i) => q + (+i.kcal || 0), 0)), water_ml: x.water }; }
    case 'get_mood': { if (!lifeOpen(s, 'mood')) throw new Error('Неизвестный инструмент: ' + name);
      const from = ymdIn(s, Date.now() - (a.days || 30) * 864e5); const L = ((s.life || {}).mood || []).filter(x => x.d >= from);
      return { count: L.length, entries: L.map(x => ({ date: x.d, time: x.t || undefined, ...moodOut(x.m), note: x.note || undefined })) }; }
    case 'log_mood': {
      const d = a.date || ymdIn(s), L = s.life = s.life || {}; L.mood = L.mood || [];
      /* в запись идёт название состояния, как у приложения: число роняло экран «Самочувствие» */
      L.mood.push({ id: 'ai' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ts: Date.now(), d, t: a.time || '', m: MOOD_KEY[a.mood], note: a.note || '', src: 'ai' }); await saveState(env, s); return { ok: true, date: d, mood: a.mood }; }
    case 'get_cycle': { if (!lifeOpen(s, 'cycle')) throw new Error('Неизвестный инструмент: ' + name);
      const c = (s.life || {}).cycle || {}; return { periods: (c.periods || []).map(p => ({ start: p.s, end: p.e || null })), days: c.days || {}, cycle_length_days: c.len || null, period_length_days: c.dur || null, note: 'Прогноз приблизительный: не медицинское заключение и не способ контрацепции.' }; }
    case 'log_cycle_periods': {
      const L = s.life = s.life || {}; const c = L.cycle = L.cycle || {}; c.periods = c.periods || []; const dd = (a, b) => Math.abs((new Date(a) - new Date(b)) / 864e5);
      const today = ymdIn(s); let added = 0, updated = 0, removed = 0, skipped = 0;
      for (const r of a.remove || []) { if (!r) { skipped++; continue; } const n0 = c.periods.length; c.periods = c.periods.filter(p => p.s !== r); if (c.periods.length < n0) { removed++; c.gone = (c.gone || []).concat(r).slice(-200); } }
      for (const e of a.periods || []) { if (!e) { skipped++; continue; } const st = e.start, en = e.end || null;
        if (st > today || (en && (en < st || dd(en, st) > 14))) { skipped++; continue; }
        const ex = c.periods.find(p => dd(p.s, st) < 10); if (ex) { if (en && !ex.e) { ex.e = en; updated++; } else skipped++; continue; }
        c.periods.push({ s: st, e: en, src: 'ai' }); goneOut(c, st); added++; }
      c.periods.sort((x, y) => x.s < y.s ? -1 : 1); if (added || updated || removed) await saveState(env, s);
      return { ok: true, added, updated, removed, skipped, total_periods: c.periods.length, skipped_why: why(), note: skipped ? 'Пропущены неверные даты, будущие начала, периоды длиннее 14 дней и повторы.' : undefined }; }
    case 'get_app_settings': { const K = setKeys(s.share); if (!Object.keys(K).length) throw new Error('Неизвестный инструмент: ' + name);
      const st = s.settings || {}, o = {}; for (const k in K) if (k in st) o[k] = st[k]; const p = s.profile || {}, fg = (s.food || {}).goals || {};
      return { readable_blocks: Object.keys(SET_BLK).filter(b => sh[b]), writable_blocks: Object.keys(SET_BLK).filter(b => sh['w_' + b]), settings: o, profile: sh.set_prof ? { name: p.name, age: p.age, height: p.height, sex: p.sex, goal: p.goal, freq: p.freq, lv: p.lv } : undefined, food_goals: sh.set_food ? fg : undefined }; }
    case 'set_app_settings': { const K = setKeys(s.share, true);
      const st = s.settings = s.settings || {}; const ch = [], bad = [];
      for (const [k, v] of Object.entries(a.settings && typeof a.settings === 'object' ? a.settings : {})) {
        if (!K[k]) { bad.push(k + ': блок не разрешён или настройки нет'); continue; }
        if (k === 'prog') { try { if (JSON.stringify(st.prog) !== JSON.stringify(v)) progSet(s, v); ch.push(k); } catch (e) { bad.push(e.message); } continue; }
        try { const shut = Object.keys(LIFE_MOD).filter(q => s.share[q] && !lifeOpen(s, q)); const w = fresh(st[k], v); if (w !== undefined) st[k] = mergeObj(st[k], setting(k, w, st[k])); ch.push(k);
          /* раздел был выключен, а галочка осталась: включение раздела не должно заодно открыть доступ, его даёт только сам пользователь */
          shut.filter(q => lifeOpen(s, q)).forEach(q => { s.fmt = s.fmt || {}; for (const w of [q, 'w_' + q]) { s.share[w] = false; s.fmt['sh:' + w] = Date.now(); } });
        } catch (e) { bad.push(e.message); } }
      const pe = Object.entries(a.profile && typeof a.profile === 'object' ? a.profile : {}); if (pe.length && !(sh.w_set_prof || canW('profile'))) bad.push('profile: менять профиль не разрешено'); else if (pe.length) { const P = s.profile = s.profile || {};
        for (const [k, v] of pe) { try { P[k] = field(PROFILE, k, v, 'profile.' + k); ch.push('profile.' + k); } catch (e) { bad.push(e.message); } } }
      const fe = Object.entries(a.food_goals && typeof a.food_goals === 'object' ? a.food_goals : {}); if (fe.length && !(sh.w_set_food || canW('food'))) bad.push('food_goals: менять питание не разрешено'); else if (fe.length) { const F = s.food = s.food || {}; const G = F.goals = F.goals || {};
        for (const [k, v] of fe) { try { G[k] = Math.round(field(GOALS, k, v, 'food_goals.' + k)); ch.push('food_goals.' + k); } catch (e) { bad.push(e.message); } } }
      if (ch.length) await saveState(env, s); return { ok: !!ch.length, changed: ch, rejected: bad.length ? bad : undefined, note: 'Телефон подхватит изменения при следующей синхронизации.' }; }
    case 'get_intimacy': { if (!IK || !lifeOpen(s, IK)) throw new Error('Неизвестный инструмент: ' + name);
      const from = ymdIn(s, Date.now() - (a.days || 90) * 864e5); const L = ((s.life || {}).intim || []).filter(x => x.d >= from);
      return { count: L.length, entries: L.map(x => ({ date: x.d, time: x.t || undefined, type: x.type, my_count: x.n, partner_count: x.pn, feel: x.feel, duration_min: x.dur, note: x.note || undefined })) }; }
    case 'log_intimacy': {
      const L = s.life = s.life || {}; L.intim = L.intim || []; const E = a.entries; let added = 0, skipped = 0;
      for (const e of E) { if (!e) { skipped++; continue; } const d = e.date, t = e.time || '', type = e.type || 'sex';
        const it = { id: 'ai' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), d, t, type, src: 'ai' }; const n = e.my_count, pn = e.partner_count, feel = e.feel, dur = Math.round(e.duration_min || 0);
        if (n != null) it.n = n; if (pn != null && type === 'sex') it.pn = pn; if (feel) it.feel = feel; if (dur) it.dur = dur; if (e.note) it.note = e.note;
        if (L.intim.some(q => q.d === d && (q.t || '') === t && q.type === type && (q.n ?? null) === (it.n ?? null) && (q.pn ?? null) === (it.pn ?? null))) { skipped++; continue; }
        L.intim.push(it); added++; }
      L.intim.sort((x, y) => (x.d + (x.t || '')) < (y.d + (y.t || '')) ? -1 : 1); if (added) await saveState(env, s); return { ok: added > 0 || !ctx.bad.length, added, skipped, skipped_why: why(), note: skipped ? 'Пропущены повторы и записи без даты ГГГГ-ММ-ДД.' : undefined }; }
    case 'set_coach_note': {
      s.coachNote = a.text ? { text: a.text, ts: Date.now() } : null; await saveState(env, s); return { ok: true };
    }
  }
  throw new Error('Неизвестный инструмент ' + name);
}
/* 6.34: предложение встроенного ИИ целиком: все действия по одному состоянию, одна запись и одна строка в «Правках ИИ», поэтому и отмена одна.
   Ошибка в любом действии — не записано ничего. dry: только проверить */
/* номер предложения: claim занимает его до записи. Ответ: 'new' — пишем мы; список правок — уже записано; 'wait' — пишет другой запрос. Запрос оборвался на полпути (номер старше минуты) — смотрим в журнал правок */
const DO = { async look(env, key) { const r = await env.DB.prepare('SELECT ids, ts FROM ai_do WHERE sid = ? AND key = ?').bind(env.SID || 'main', key).first(); if (!r) return null; if (r.ids) return JSON.parse(r.ids); if (r.ts > Date.now() - 6e4) return 'wait';
  const e = await env.DB.prepare('SELECT id FROM ai_edits WHERE sid = ? AND tool = ? ORDER BY id').bind(env.SID || 'main', 'chat:' + key).all(), L = ((e && e.results) || []).map(x => x.id); if (L.length) { await DO.done(env, key, L); return L; } await DO.free(env, key); return null; },
async claim(env, key) { for (let n = 0; n < 12; n++) { const was = await DO.look(env, key); if (Array.isArray(was)) return was; if (!was && (await env.DB.prepare('INSERT INTO ai_do (sid, key, ts) VALUES (?, ?, ?) ON CONFLICT(sid, key) DO NOTHING').bind(env.SID || 'main', key, Date.now()).run()).meta.changes === 1) return 'new'; await new Promise(q => setTimeout(q, 250)); } return 'wait'; },
done: (env, key, ids) => env.DB.prepare('UPDATE ai_do SET ids = ? WHERE sid = ? AND key = ?').bind(JSON.stringify(ids), env.SID || 'main', key).run(),
free: (env, key) => env.DB.prepare('DELETE FROM ai_do WHERE sid = ? AND key = ? AND ids IS NULL').bind(env.SID || 'main', key).run() };
async function runActs(env, acts, { dry, key } = {}) {
  for (let n = 0; ; n++) {
    const { state } = await loadState(env); if (!state) throw new Error('В аккаунте пока нет данных.'); const before = safeParse(ORIG.get(state)), e = Object.create(env), out = []; e.HOLD = state;
    for (const a of acts) { e.TOOL = a.tool; const r = await callTool(e, a.tool, a.args); 
      /* часть отклонена или пропущена: на карточке обещано всё, поэтому не пишем ничего */
      const why = r && [].concat(r.rejected || [], r.skipped_why || []); if (r && (r.ok === false || why.length || r.skipped)) throw new Error(why.length ? why.join(' ') : 'часть записей повторяет то, что уже есть, или с неверными датами.'); out.push(r);
      /* дни правленого комплекса это полный список: с остальных он уходит */
      if (a.days && a.args.id) for (let d = 0; d < 7; d++) if ((state.week || {})[d] === r.id && !a.days.includes(d)) { e.TOOL = 'set_schedule'; await callTool(e, 'set_schedule', { day: d, complex_id: null }); }
      for (const d of a.days || []) { e.TOOL = 'set_schedule'; await callTool(e, 'set_schedule', { day: d, complex_id: r.id }); } }
    if (dry) return { out }; const ch = stampChanges(state, before, Date.now()); if (!ch.length) return { out, ids: [] };
    try { const { updated } = await writeState(env, state, BASE.get(state), 'ai:chat'); return { out, updated, ids: await logAiEdit(env, env.SID || 'main', key ? 'chat:' + key : 'chat', ch) }; } catch (x) { if (!x.conflict || n >= 4) throw x; }
  }
}
async function mcp(req, env) {
  if (req.method === 'GET') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST', ...CORS } });
  if (req.method === 'DELETE') return new Response(null, { status: 204, headers: CORS });
  let msg; try { msg = await req.json(); } catch { return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400); }
  const one = async m => {
    if (m.id === undefined || m.id === null) return null; /* уведомление */
    const ok = result => ({ jsonrpc: '2.0', id: m.id, result });
    try {
      switch (m.method) {
        case 'initialize': return ok({
          protocolVersion: (m.params && m.params.protocolVersion) || '2025-06-18', capabilities: { tools: { listChanged: false } },
          serverInfo: { name: 'podhod', title: 'NookFit: тренировки', version: '1.0.0' },
          instructions: 'Данные тренировок пользователя из приложения NookFit. Начинай с get_overview, данные браслета и весов (шаги, сон, пульс, вес) в get_health. Меняй план через save_complex и set_schedule, используя id из list_exercises. Если нужного упражнения нет, добавь его через save_exercise. Отвечай по-русски.',
        });
        case 'ping': return ok({});
        case 'tools/list': { let extra = []; try { const s0 = await needState(env); const q = s0.share || {}; if (lifeOpen(s0, 'intimW')) extra.push(TOOL_INTIM_R, TOOL_INTIM); if (lifeOpen(s0, 'mood')) extra.push(TOOL_MOOD_R, TOOL_MOOD_W); if (lifeOpen(s0, 'cycle')) extra.push(TOOL_CYCLE_R, TOOL_CYCLE_W); if (Object.keys(SET_BLK).some(b => q[b])) extra.push(TOOL_SET_R); if (Object.keys(SET_BLK).some(b => q['w_' + b]) || q.w_profile || q.w_food) extra.push(TOOL_SET_W); } catch (e) {} return ok({ tools: TOOLS.concat(extra) }); }
        case 'tools/call': {
          if (!allow('ai', env.SID)) return ok({ content: [{ type: 'text', text: 'Ошибка: ' + BUSY }], isError: true });
          try { env.TOOL = String(m.params.name || ''); let r; for (let i = 0; ; i++) { try { r = await callTool(env, m.params.name, m.params.arguments || {}); break; } catch (e) { if (!e.conflict || i >= 4) throw e; } } return ok({ content: r && r.__content ? r.__content : [{ type: 'text', text: JSON.stringify(r) }] }); }
          catch (e) { if (isBug(e)) await errPut(env, 'mcp ' + (TOOLS.some(x => x.name === m.params.name) ? m.params.name : '…'), e); return ok({ content: [{ type: 'text', text: 'Ошибка: ' + e.message }], isError: true }); }
        }
        default: return { jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Method not found: ' + m.method } };
      }
    } catch (e) { return { jsonrpc: '2.0', id: m.id, error: { code: -32603, message: e.message } }; }
  };
  /* пакет выполняется по очереди: вызовы пишут одно состояние и имя инструмента в env.TOOL (разбор 5.37, Б5) */
  if (Array.isArray(msg)) { const r = []; for (const x of msg.slice(0, 50)) { const y = await one(x); if (y) r.push(y); } return r.length ? json(r) : new Response(null, { status: 202, headers: CORS }); }
  const r = await one(msg); return r ? json(r) : new Response(null, { status: 202, headers: CORS });
}

/* ---------- ИИ ---------- */
const PLAN_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['summary', 'complexes'],
  properties: {
    summary: { type: 'string' },
    complexes: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['name', 'days', 'items'], properties: {
      name: { type: 'string' }, days: { type: 'array', items: { type: 'integer' } },
      items: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['ex', 'sets', 'reps', 'w', 'rest'], properties: { ex: { type: 'string' }, sets: { type: 'integer' }, reps: { type: 'integer' }, w: { type: 'number' }, rest: { type: 'integer' } } } },
    } } },
  },
};
async function ai(req, env) {
  /* Платный API не используется (решение владельца 15.12): маршрут выключен, пока на сервере явно не задано AI_ROUTE=on */
  if (env.AI_ROUTE !== 'on') return json({ error: 'disabled', message: 'Встроенный ИИ выключен. Подключи свой ИИ по MCP в разделе «Облако и ИИ».' }, 501);
  if (!env.ANTHROPIC_API_KEY) return json({ error: 'no_key', message: 'На сервере не задан ключ Anthropic API (секрет ANTHROPIC_API_KEY).' }, 501);
  const body = await req.json().catch(() => ({})); const mode = ['analyze', 'plan', 'ask'].includes(body.mode) ? body.mode : 'analyze';
  const s = await needState(env);
  const lib = LIB.map(e => `${e.id}: ${e.n} [${e.eq.join(',')}] ${e.k === 'time' ? '(reps = секунды)' : e.k === 'cardio' ? '(reps = минуты, sets = 1)' : ''}`).join('\n');
  const system = `Ты персональный тренер в приложении NookFit. Пиши по-русски, коротко и конкретно, на «ты». Учитывай цель, вес, оборудование и восстановление мышц. Не давай медицинских диагнозов; при боли советуй врача.
Упражнения, доступные в приложении (id: название [оборудование]):
${lib}`;
  const data = 'Данные пользователя (JSON):\n' + JSON.stringify(snapshotForAI(s));
  const task = mode === 'plan'
    ? `Составь недельный план тренировок под его цель, оборудование и уровень, с учётом истории и текущих рабочих весов. Используй только id упражнений из списка. days: 0 = понедельник … 6 = воскресенье. w в кг (0 = без веса). В summary в 3–6 предложениях объясни, что и почему поменял. ${body.question ? 'Пожелание: ' + String(body.question).slice(0, 1000) : ''}`
    : mode === 'ask' ? String(body.question || '').slice(0, 2000)
    : 'Проанализируй последние тренировки и замеры: что идёт хорошо, что мешает прогрессу, где пора прибавить вес, как скорректировать питание и кардио для похудения. До 250 слов, списком, в конце 3 конкретных шага на неделю.';
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const params = {
    model: 'claude-opus-5-5', max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    output_config: mode === 'plan' ? { effort: 'medium', format: { type: 'json_schema', schema: PLAN_SCHEMA } } : { effort: 'medium' },
    system, messages: [{ role: 'user', content: [{ type: 'text', text: data }, { type: 'text', text: task }] }],
  };
  let resp;
  try { resp = await client.beta.messages.create(params); }
  catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return json({ error: 'auth', message: 'Ключ Anthropic API не подошёл.' }, 502);
    if (e instanceof Anthropic.RateLimitError) return json({ error: 'rate', message: 'Слишком много запросов, попробуй через минуту.' }, 429);
    if (e instanceof Anthropic.APIError) return json({ error: 'api', message: 'Ошибка ИИ: ' + e.message }, 502);
    throw e;
  }
  if (resp.stop_reason === 'refusal') return json({ error: 'refusal', message: 'ИИ отказался отвечать на этот запрос.' }, 422);
  const text = resp.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
  const out = { mode, text };
  if (mode === 'plan') {
    try { const p = JSON.parse(text); p.complexes.forEach(c => { c.items = c.items.filter(i => EXMAP[i.ex]); c.days = c.days.filter(d => d >= 0 && d <= 6); }); out.plan = p; out.text = p.summary; }
    catch { return json({ error: 'parse', message: 'ИИ вернул план в неверном формате, попробуй ещё раз.' }, 502); }
  }
  /* вопросы и ответы больше не записываются в ai_log: это личный текст без привязки к аккаунту, удалить его по аккаунту нельзя */
  return json(out);
}

/* ---------- маршруты ---------- */
/* ---------- аккаунты ---------- */
const rnd = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map(b => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[b % 62]).join(''); };
async function sha(t) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join(''); }
const googleIds = env => String(env.GOOGLE_CLIENT_ID || '').split(',').map(x => x.trim()).filter(Boolean);
/* служебное имя __proto__ бывает только в старых строках: оно уходит при шифровании */
const SEALH = { parse: t => { try { return safeParse(t); } catch (e) { return null; } }, fix: t => (PROTO.test(t) ? JSON.stringify(safeParse(t)) : t) };
const withUser = (env, sid) => { const e = Object.create(env); e.SID = sid; return e; };
/* содержимое токена Google без проверки подписи: чужой и просроченный отклоняем сразу, не тревожа Google */
function jwtPeek(t) { const p = t.split('.'); if (p.length !== 3) return null; try { return JSON.parse(Buffer.from(p[1], 'base64url').toString('utf8')); } catch (e) { return null; } }
/* проверка входа Google: токен проверяет сам Google, мы сверяем, что он выдан именно нашему приложению */
async function verifyGoogle(env, idToken) {
  if (typeof idToken !== 'string' || idToken.length < 100 || idToken.length > 4096) throw new Error('bad_token');
  const q = jwtPeek(idToken); if (!q || typeof q !== 'object') throw new Error('bad_token'); if (!googleIds(env).includes(q.aud)) throw new Error('wrong_audience'); if (!(+q.exp * 1000 > Date.now())) throw new Error('expired');
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken));
  if (!r.ok) throw new Error('google_rejected');
  const t = await r.json();
  if (!googleIds(env).includes(t.aud)) throw new Error('wrong_audience');
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(t.iss)) throw new Error('wrong_issuer');
  if (!(+t.exp * 1000 > Date.now())) throw new Error('expired');
  if (!t.sub) throw new Error('no_subject');
  return { sub: String(t.sub), email: t.email_verified === 'true' || t.email_verified === true ? t.email : null, name: t.name || t.given_name || '' };
}
async function authGoogle(req, env) {
  let g; try { const b = await req.json(); g = await verifyGoogle(env, b.idToken); } catch (e) { return json({ error: 'auth_failed', reason: e.message }, 401); }
  let u = await env.DB.prepare('SELECT sub, mcp FROM users WHERE sub = ?').bind(g.sub).first();
  if (!u) {
    /* два телефона могут войти первый раз одновременно: второй берёт адрес MCP, который записал первый */
    await env.DB.prepare('INSERT INTO users (sub, email, name, mcp, created) VALUES (?, ?, ?, ?, ?) ON CONFLICT(sub) DO NOTHING').bind(g.sub, sealText(env, 'acc:' + g.sub, g.email), sealText(env, 'acc:' + g.sub, g.name), mcpPut(env, g.sub, rnd(40)), Date.now()).run();
    u = await env.DB.prepare('SELECT sub, mcp FROM users WHERE sub = ?').bind(g.sub).first();
  }
  else await env.DB.prepare('UPDATE users SET email = ?, name = ? WHERE sub = ?').bind(sealText(env, 'acc:' + g.sub, g.email), sealText(env, 'acc:' + g.sub, g.name), g.sub).run();
  const token = rnd(48), h = await sha(token), now = Date.now(); await env.DB.batch([env.DB.prepare('INSERT INTO sessions (hash, sub, created) VALUES (?, ?, ?)').bind(h, g.sub, now), devPut(env, h, g.sub, now, req)]);
  const st = await env.DB.prepare('SELECT updated FROM state WHERE id = ?').bind('u:' + g.sub).first();
  return json({ token, mcp: mcpGet(env, g.sub, u.mcp), user: { email: g.email, name: g.name }, hasState: !!st, updated: st ? st.updated : 0 });
}
/* ---------- где выполнен вход (6.28) ---------- */
/* «Android 14, SM-S918B» из подписи браузера; Chrome вместо модели пишет «K» */
function devName(req) { const u = String(req.headers.get('User-Agent') || ''), a = /Android ([\d.]+)(?:; ([^;)]+?))?(?: Build\/[^;)]*)?[;)]/.exec(u); if (a) return (a[2] && a[2] !== 'K' ? a[2].slice(0, 40) + ', ' : '') + 'Android ' + a[1]; return /iPhone|iPad/.test(u) ? 'iPhone или iPad' : /Windows/.test(u) ? 'Компьютер, Windows' : /Mac OS/.test(u) ? 'Компьютер, Mac' : /Linux/.test(u) ? 'Компьютер, Linux' : ''; }
/* first у сессий, начатых до 6.28, неизвестно: пишется null */
const devPut = (env, h, sub, first, req) => env.DB.prepare('INSERT INTO session_info (hash, sub, first, dev) VALUES (?, ?, ?, ?) ON CONFLICT(hash) DO UPDATE SET dev = excluded.dev').bind(h, sub, first, devName(req));
/* наружу уходит начало хеша: по нему устройство можно закрыть, но нельзя войти */
const SID = 16;
async function sessList(env, who) {
  const L = (await env.DB.prepare('SELECT s.hash AS hash, s.created AS created, i.first AS first, i.dev AS dev FROM sessions s LEFT JOIN session_info i ON i.hash = s.hash WHERE s.sub = ? AND s.created > ? ORDER BY s.created DESC LIMIT 100').bind(who.sub, Date.now() - SESSION_TTL).all()).results || [];
  /* обращения записываются с 6.28; о более ранних говорит журнал правок ИИ */
  const m = await env.DB.prepare('SELECT MAX(t) AS seen FROM (SELECT seen AS t FROM session_info WHERE hash = ? UNION ALL SELECT MAX(ts) FROM ai_edits WHERE sid = ?)').bind('mcp:' + who.sub, 'u:' + who.sub).first();
  return { sessions: L.map(x => ({ id: x.hash.slice(0, SID), cur: x.hash === who.hash, seen: x.created, first: x.first || null, dev: x.dev || '' })).sort((a, b) => b.cur - a.cur), mcpSeen: m ? m.seen : null };
}
/* закрыть одно устройство (id) или все, кроме того, с которого пришёл запрос */
async function sessClose(env, who, id) {
  const w = id ? ' AND substr(hash, 1, ' + SID + ') = ?' : '', a = [who.sub, who.hash].concat(id || []);
  const r = await env.DB.batch([env.DB.prepare('DELETE FROM sessions WHERE sub = ? AND hash <> ?' + w).bind(...a), env.DB.prepare("DELETE FROM session_info WHERE sub = ? AND hash NOT LIKE 'mcp:%' AND hash NOT IN (SELECT hash FROM sessions WHERE sub = ?)").bind(who.sub, who.sub)]);
  return r[0].meta.changes;
}
/* кто пришёл: общий токен владельца (старое подключение) или сессия пользователя */
const SESSION_TTL = 90 * 864e5;
async function whoByToken(env, tok, req) {
  if (!tok) return null;
  if (env.PODHOD_TOKEN && safeEq(tok, env.PODHOD_TOKEN)) return { sid: 'main' };
  if (!/^[A-Za-z0-9]{48}$/.test(tok)) return null; /* не похоже на нашу сессию: в базу не идём */
  const h = await sha(tok); const row = await env.DB.prepare('SELECT sub, created FROM sessions WHERE hash = ?').bind(h).first();
  if (!row) return null;
  /* сессия живёт 90 дней с последнего использования; created сдвигается не чаще раза в сутки (разбор 5.37, Б3) */
  const now = Date.now(), age = now - (+row.created || 0);
  if (age > SESSION_TTL) { await env.DB.batch(['sessions', 'session_info'].map(t => env.DB.prepare(`DELETE FROM ${t} WHERE hash = ?`).bind(h))); return null; }
  if (age > 864e5) await env.DB.batch([env.DB.prepare('UPDATE sessions SET created = ? WHERE hash = ?').bind(now, h), devPut(env, h, row.sub, null, req)]);
  return { sid: 'u:' + row.sub, sub: row.sub, hash: h };
}
async function whoByMcp(env, tok) {
  if (env.PODHOD_TOKEN && safeEq(tok, env.PODHOD_TOKEN)) return { sid: 'main' };
  if (!/^[A-Za-z0-9]{40}$/.test(tok)) return null;
  const row = await env.DB.prepare("SELECT u.sub AS sub, i.seen AS seen FROM users u LEFT JOIN session_info i ON i.hash = 'mcp:' || u.sub WHERE u.mcp = ? OR (u.mcp >= ? AND u.mcp < ?)").bind(...mcpFind(tok)).first(); if (!row) return null;
  /* когда ИИ обращался последний раз, видно в «Где выполнен вход»; пишем не чаще раза в час */
  const now = Date.now(); if (!(now - row.seen < 36e5)) { try { await env.DB.prepare('INSERT INTO session_info (hash, sub, seen) VALUES (?, ?, ?) ON CONFLICT(hash) DO UPDATE SET seen = excluded.seen').bind('mcp:' + row.sub, row.sub, now).run(); } catch (e) {} }
  return row.sub === OWNER ? { sid: 'main' } : { sid: 'u:' + row.sub, sub: row.sub };
}
/* свой адрес MCP у владельца старого подключения (6.28): строка users с этим sub (у Google sub из одних цифр). Раньше адресом служил
   сам токен сервера, и вместе с адресом ИИ получал право на всё. Прежний адрес продолжает работать. fresh: выдать новый вместо старого */
const OWNER = 'main';
async function ownerMcp(env, fresh) {
  await env.DB.prepare('INSERT INTO users (sub, email, name, mcp, created) VALUES (?, NULL, ?, ?, ?) ON CONFLICT(sub) DO ' + (fresh ? 'UPDATE SET mcp = excluded.mcp' : 'NOTHING')).bind(OWNER, '', mcpPut(env, OWNER, rnd(40)), Date.now()).run();
  return mcpGet(env, OWNER, (await env.DB.prepare('SELECT mcp FROM users WHERE sub = ?').bind(OWNER).first()).mcp);
}

/* ===== Свежая версия приложения (5.96) =====
   Сборка APK после выпуска сообщает сюда номер, адрес файла и его отпечаток SHA-256 (только владелец, PODHOD_TOKEN).
   Телефон читает запись без входа и ставит файл, только если отпечаток сошёлся. Адрес нужен версиям до 6.35: они качают с GitHub.
   С 6.36 телефон берёт файл по номеру сборки с нашего сайта (site/) и на адрес не смотрит. */
const APK_URL = /^https:\/\/github\.com\/rufat2024\/technique-check\/releases\/download\/podhod-\d+\/podhod\.apk$/;
function relClean(b) {
  b = b || {}; const code = +b.code, size = +b.size;
  if (!Number.isInteger(code) || code < 1) return { error: 'code' };
  if (!/^\d+(\.\d+){1,2}$/.test(String(b.ver || ''))) return { error: 'ver' };
  if (!APK_URL.test(String(b.url || ''))) return { error: 'url' };
  if (!/^[0-9a-f]{64}$/.test(String(b.sha256 || ''))) return { error: 'sha256' };
  if (!Number.isInteger(size) || size < 1e6 || size > 3e8) return { error: 'size' };
  const notes = (Array.isArray(b.notes) ? b.notes : []).map(x => String(x).replace(/\s+/g, ' ').trim().slice(0, 200)).filter(Boolean).slice(0, 6);
  return { rel: { code, ver: String(b.ver), url: String(b.url), sha256: String(b.sha256), size, notes, ts: Date.now() } };
}
async function relGet(env) { const r = await env.DB.prepare('SELECT json FROM pub WHERE id = ?').bind('app').first(); try { return r ? JSON.parse(r.json) : null; } catch (e) { return null; } }
async function relHist(env) { const r = await env.DB.prepare('SELECT json FROM pub WHERE id = ?').bind('apphist').first(); try { const a = r ? JSON.parse(r.json) : []; return Array.isArray(a) ? a : []; } catch (e) { return []; } }
async function relPut(req, env) {
  const c = relClean(await req.json().catch(() => null)); if (c.error) return json({ error: 'bad_' + c.error }, 400);
  const old = await relGet(env); if (old && old.code > c.rel.code) return json({ error: 'older', code: old.code }, 409);
  /* номер сборки стоит и в адресе файла; скачок на сотни номеров вперёд заблокировал бы все следующие выпуски */
  if (!c.rel.url.includes('/podhod-' + c.rel.code + '/') || (old && c.rel.code > old.code + 500)) return json({ error: 'bad_code' }, 400);
  await env.DB.prepare('INSERT INTO pub (id, json, updated) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json, updated = excluded.updated').bind('app', JSON.stringify(c.rel), c.rel.ts).run();
  /* описания прошлых версий (6.20): телефон показывает, что изменилось в установленной и в пропущенных */
  const hist = [{ code: c.rel.code, ver: c.rel.ver, notes: c.rel.notes, ts: c.rel.ts }].concat((await relHist(env)).filter(x => x.code !== c.rel.code)).slice(0, 40);
  await env.DB.prepare('INSERT INTO pub (id, json, updated) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json, updated = excluded.updated').bind('apphist', JSON.stringify(hist), c.rel.ts).run();
  return json({ ok: true, rel: c.rel });
}

/* 6.29: правка частями. Всё, что не сошлось (версия, сумма, вид запроса), меняет только ответ: 409 — обычный конфликт, 4xx — телефон пришлёт состояние целиком.
   Само состояние не разбираем: это половина работы сервера, а сумма подтверждает, что текст тот же, что собрал телефон */
const cnt = x => Math.min(1e6, Math.max(0, Math.floor(+x) || 0));
async function putDelta(req, env) {
  const b = safeParse(await req.text()), base = b && +b.base; if (!(base > 0) || !Array.isArray(b.d) || typeof b.sum !== 'string') return json({ error: 'bad_delta' }, 400);
  const clash = () => sendParts(env, base, true, 409, { error: 'conflict' });
  const row = await env.DB.prepare('SELECT json FROM state WHERE id = ? AND updated = ?').bind(env.SID || 'main', base).first(); if (!row) return clash();
  const text = dtApply(unpackFor(env, env.SID || 'main', row.json), b.d, STATE_MAX), raw = text && text.startsWith('{"') && text.endsWith('}') && !PROTO.test(text) ? Buffer.from(text) : null;
  if (!raw || await dtSum(raw) !== b.sum) return json({ error: 'mismatch' }, 422);
  const n = Array.isArray(b.n) ? b.n : [], part = { raw, ops: b.d, sum: b.sum, info: { hist: cnt(n[0]), meas: cnt(n[1]), food: cnt(n[2]), cx: cnt(n[3]) } };
  /* фото прогресса в копии не кладутся: чтобы их вырезать, состояние всё же разбираем */
  const state = text.includes('"photos":[') ? safeParse(text) : {};
  try { return json({ ...await writeState(env, state, base, 'app', text, part), dt: 1 }); }
  catch (e) { if (e.tooBig) return json({ error: 'too_big', size: e.size, max: STATE_MAX, message: e.message }, 413); if (!e.conflict) throw e; return clash(); }
}
/* ===== Общие справочники (5.99): питание, упражнения, комплексы =====
   Читают все без входа. Телефон присылает отпечатки своих копий (have=food:…,ex:…,cx:…); при get=1 в ответ кладутся
   только те справочники, что изменились. Менять справочники из приложения нельзя: они собираются из репозитория при выкладке. */
function catAnswer(have, get) {
  const mine = {}; String(have || '').split(',').forEach(x => { const i = x.indexOf(':'); if (i > 0) mine[x.slice(0, i)] = x.slice(i + 1); });
  const out = { fmt: CAT.fmt, v: CAT.v, n: CAT.n };
  if (get) { out.items = {}; const named = Object.keys(mine).length > 0; /* телефон назвал свои справочники: отдаём только их, старые версии про новые виды не знают */
    Object.keys(CAT.v).forEach(k => { if (named && !(k in mine)) return; if (mine[k] !== CAT.v[k]) out.items[k] = CAT.items[k]; }); }
  return out;
}

export default {
  /* любая ошибка уходит ответом JSON с CORS: иначе Cloudflare отдаёт свою страницу, а телефон видит «Нет связи с сервером» */
  async fetch(req, env, ctx) {
    try { return await route(req, env, ctx); } catch (e) { const p = errPut(env, placeOf(req.method, new URL(req.url).pathname), e); if (ctx && ctx.waitUntil) ctx.waitUntil(p); else await p; return json({ error: 'server', message: e.message }, 500); }
  },
  /* раз в сутки (wrangler.toml, triggers): старые копии, журнал и просроченные входы у всех, в том числе у тех, кто давно не заходил */
  async scheduled(ev, env) {
    /* 6.37: копия базы идёт своим запуском: у неё свои пределы времени, и сбой чистки ей не мешает */
    if (ev && ev.cron === BAK_CRON) { try { const r = await backup(env, Date.now()); if (!r.ok) throw new Error(r.error); console.log('копия базы', JSON.stringify(r)); } catch (e) { await errPut(env, 'копия базы', e); throw e; } return; }
    try { await cleanAll(env); } catch (e) { await errPut(env, 'ночная чистка', e); throw e; }
  },
};
async function cleanAll(env) { console.log('чистка', JSON.stringify({ ...await nightly(env, Date.now(), SESSION_TTL, sealOn(env) && (() => sealOld(env, SEALH, {}, 3, 1000000))), links: await linkNightly(env, Date.now()), trainer: await trainerNightly(env, Date.now()), support: await supportNightly(env, Date.now()), errs: await errNightly(env, Date.now()) })); }
async function route(req, env, ctx) {
  const url = new URL(req.url);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (+req.headers.get('Content-Length') > 2e7) return json({ error: 'too_big', max: STATE_MAX, message: 'Слишком большой запрос.' }, 413);
  const ip = req.headers.get('CF-Connecting-IP') || '';
  if (url.pathname === '/' ) return new Response('NookFit: сервер работает', { headers: { 'Content-Type': 'text/plain; charset=utf-8', ...CORS } });
  const m = url.pathname.match(/^\/mcp\/([^/]+)\/?$/);
  if (m) { const w = await whoByMcp(env, m[1]); if (!w) return json({ error: 'unauthorized' }, 401); if (!allow('user', w.sid)) return tooMany(); return mcp(req, withUser(env, w.sid)); }
  if (url.pathname === '/api/auth/google' && req.method === 'POST') return allow('login', ip) ? authGoogle(req, env) : tooMany();
  if (/^\/api\/(app\/latest|cat)$/.test(url.pathname) && !allow('open', ip)) return tooMany();
  if (url.pathname === '/api/app/latest' && req.method === 'GET') return json({ rel: await relGet(env), hist: await relHist(env) });
  if (url.pathname === '/api/cat' && req.method === 'GET') return json(catAnswer(url.searchParams.get('have'), url.searchParams.get('get') === '1'));
  const LK = { json, tooMany, rel: relGet }; { const r = await linkOpen(url, req, env, ip, LK); if (r) return r; } /* комплекс по ссылке */
  if (/^\/d\/?$/.test(url.pathname) && req.method === 'GET') { if (!allow('open', ip)) return tooMany(); return duelPage(await relGet(env).catch(() => null)); } /* приглашение в вызов */
  if (/^\/t\/?$/.test(url.pathname) && req.method === 'GET') { if (!allow('open', ip)) return tooMany(); return trainerPage(await relGet(env).catch(() => null)); } /* приглашение тренера или ученика */
  const tok = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const who = await whoByToken(env, tok, req);
  if (!who) return json({ error: 'unauthorized' }, 401);
  if (!allow('user', who.sid) || (req.method === 'PUT' && !allow('write', who.sid))) return tooMany();
  const top = env; env = withUser(top, who.sid);
  if (url.pathname === '/api/app/release' && req.method === 'POST') return who.sid === 'main' ? relPut(req, top) : json({ error: 'forbidden' }, 403);
  /* 6.35: зашифровать записанное раньше, порциями (seal.js). Зовёт выкладка сервера */
  if (url.pathname === '/api/seal' && req.method === 'POST') return who.sid === 'main' ? json(await sealOld(top, SEALH, (await req.json().catch(() => null)) || {})) : json({ error: 'forbidden' }, 403);
  /* 6.37: копия базы сейчас (зовёт выкладка) и журнал ошибок */
  if (url.pathname === '/api/backup' && req.method === 'POST') { if (who.sid !== 'main') return json({ error: 'forbidden' }, 403); const r = await backup(top, Date.now()); return json(r, r.ok ? 200 : 503); }
  if (url.pathname === '/api/errs' && req.method === 'GET') return who.sid === 'main' ? json({ errs: await errList(top) }) : json({ error: 'forbidden' }, 403);
  if (url.pathname === '/api/me' && req.method === 'GET') { const u = who.sub ? await top.DB.prepare('SELECT email, name, mcp FROM users WHERE sub = ?').bind(who.sub).first() : null; return json({ user: u ? { email: openText(env, 'acc:' + who.sub, u.email), name: openText(env, 'acc:' + who.sub, u.name) } : null, mcp: u ? mcpGet(env, who.sub, u.mcp) : who.sid === 'main' ? await ownerMcp(top) : null, owner: who.sid === 'main' }); }
  if (url.pathname === '/api/auth/logout' && req.method === 'POST') { if (who.hash) await top.DB.batch(['sessions', 'session_info'].map(t => top.DB.prepare(`DELETE FROM ${t} WHERE hash = ?`).bind(who.hash))); return json({ ok: true }); }
  /* 6.28: где выполнен вход; закрыть потерянный телефон или все устройства, кроме этого */
  if (url.pathname === '/api/sessions' && req.method === 'GET' && who.sub) return json(await sessList(top, who));
  if (url.pathname === '/api/auth/logout-all' && req.method === 'POST' && who.sub) return json({ ok: true, closed: await sessClose(top, who) });
  { const ms = url.pathname.match(/^\/api\/sessions\/([0-9a-f]{16})$/); if (ms && req.method === 'DELETE' && who.sub) return json({ ok: true, closed: await sessClose(top, who, ms[1]) }); }
  if (url.pathname === '/api/mcp/rotate' && req.method === 'POST' && who.sid === 'main') return json({ mcp: await ownerMcp(top, true) });
  if (url.pathname === '/api/mcp/rotate' && req.method === 'POST' && who.sub) { const mcpTok = rnd(40); await top.DB.prepare('UPDATE users SET mcp = ? WHERE sub = ?').bind(mcpPut(env, who.sub, mcpTok), who.sub).run(); return json({ mcp: mcpTok }); }
  if (/^\/api\/bond(\/|$)/.test(url.pathname)) { const r = await bondApi(url, req, top, who.sid, { json, tooMany }); if (r) return r; } /* вызов с другом (duel.js) */
  if (/^\/api\/trainer(\/|$)/.test(url.pathname)) { const r = await trainerApi(url, req, top, who.sid, { json, tooMany, exOf, ymdIn }); if (r) return r; } /* живой тренер (trainer.js) */
  if (/^\/api\/support(\/|$)/.test(url.pathname)) { const r = await supportApi(url, req, top, who, { json, tooMany }); if (r) return r; } /* техподдержка (support.js) */
  /* удаление аккаунта со всеми данными: обязательное право пользователя */
  if (url.pathname === '/api/account' && req.method === 'DELETE' && who.sub) {
    /* одной транзакцией: сбой посередине раньше стирал вход, а копии оставлял, и повторить было нельзя */
    await top.DB.batch(wipeHist(top, who.sid).concat(linkWipe(top, who.sid), trainerWipe(top, who.sid), bondWipe(top, who.sid), ...supportWipe(top, who.sid), ...chatWipe(top, who.sid), top.DB.prepare('DELETE FROM state WHERE id IN (?, ?)').bind(who.sid, who.sid + ':th'), ['session_info', 'sessions', 'users'].map(t => top.DB.prepare(`DELETE FROM ${t} WHERE sub = ?`).bind(who.sub)))); return json({ ok: true });
  }
  if (url.pathname.startsWith('/api/cxlink')) { const r = await linkMine(url, req, top, who.sid, LK); if (r) return r; }
  const dt = url.searchParams.get('dt') === '1'; /* телефон умеет обмен частями (6.29); прежние версии получают прежние ответы */
  if (url.pathname === '/api/state' && req.method === 'GET') return dt ? sendParts(env, +url.searchParams.get('have') || 0, url.searchParams.get('parts') === '1', 200, {}) : sendState(env);
  /* 5.32: копии в облаке и правки ИИ */
  if (url.pathname === '/api/versions' && req.method === 'GET') return json({ versions: await listVersions(top, who.sid) });
  if (url.pathname === '/api/versions' && req.method === 'DELETE') { await top.DB.batch(wipeHist(top, who.sid)); return json({ ok: true }); }
  { const mv = url.pathname.match(/^\/api\/versions\/(\d+)$/); if (mv && req.method === 'GET') { const st = await getVersion(top, who.sid, +mv[1]); return st ? json({ state: st, updated: +mv[1] }) : json({ error: 'not_found' }, 404); } }
  if (url.pathname === '/api/ai-edits' && req.method === 'GET') return json({ edits: await listAiEdits(top, who.sid) });
  { const mu = url.pathname.match(/^\/api\/ai-edits\/(\d+)\/undo$/); if (mu && req.method === 'POST') {
    const ed = await getAiEdit(top, who.sid, +mu[1]); if (!ed) return json({ error: 'not_found' }, 404); if (ed.undone) return json({ ok: true, already: true });
    for (let i = 0; ; i++) { const { state } = await loadState(env); if (!state) return json({ error: 'no_state' }, 409);
      const res = undoChanges(state, ed.changes, Date.now(), pgBack);
      /* ничего не вернулось: правка остаётся в списке неотменённой, телефон покажет причину (why) */
      if (!res.done) return json({ ok: true, ...res });
      try { const { updated } = await writeState(env, state, BASE.get(state), 'undo'); await markUndone(top, who.sid, ed.id); return json({ ok: true, ...res, updated }); }
      catch (e) { if (!e.conflict || i >= 4) throw e; } } } }
  if (url.pathname === '/api/state' && req.method === 'PUT') {
    const t = await req.text(), b = safeParse(t); if (!b || !b.state || typeof b.state !== 'object') return json({ error: 'bad_state' }, 400);
    /* force: пользователь сам выбрал «заменить в аккаунте»; иначе запись только поверх той версии, что видел телефон */
    /* телефон шлёт {"state":…,"base":N,"force":…}: берём состояние готовым куском, а не собираем полтора мегабайта заново */
    const tail = `,"base":${+b.base || 0},"force":${!!b.force}}`, text = t.startsWith('{"state":{') && t.endsWith('}' + tail) && Object.keys(b).length === 3 && !PROTO.test(t) ? t.slice(9, -tail.length) : null;
    /* dt в ответе: в базе лежит ровно присланный текст, от него телефон может считать отличия */
    try { return json({ ...await writeState(env, b.state, b.force ? null : (+b.base || 0), 'app', text), ...(dt && text ? { dt: 1 } : {}) }); }
    catch (e) { if (e.tooBig) return json({ error: 'too_big', size: e.size, max: STATE_MAX, message: e.message }, 413); if (!e.conflict) throw e; return dt ? sendParts(env, 0, false, 409, { error: 'conflict' }) : sendState(env, 409, { error: 'conflict' }); }
  }
  if (url.pathname === '/api/state/delta' && req.method === 'PUT') return putDelta(req, env);
  if (url.pathname === '/api/thumbs' && req.method === 'GET') { const th = await loadTh(env); const keys = (url.searchParams.get('keys') || '').split(',').filter(Boolean).slice(0, 60); const out = {}; keys.forEach(k => { if (th[k]) out[k] = th[k].d; }); return json({ th: out, count: Object.keys(th).length }); }
  if (url.pathname === '/api/thumbs' && req.method === 'PUT') { const b = await req.json();
    /* при конфликте версии перечитываем строку и применяем те же изменения ещё раз; keys — какие миниатюры реально приняты */
    for (let i = 0; ; i++) { const th = await loadTh(env); const keys = [];
      Object.entries(b.set || {}).slice(0, 60).forEach(([k, d]) => { if (/^[\w-]{1,40}$/.test(k) && k !== '__proto__' && typeof d === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(d) && d.length <= 40000) { th[k] = { d, ts: Date.now() }; keys.push(k); } });
      (Array.isArray(b.del) ? b.del : []).forEach(k => { delete th[k]; });
      try { await saveTh(env, th); const kept = keys.filter(k => th[k]); return json({ ok: true, saved: kept.length, keys: kept, count: Object.keys(th).length }); } catch (e) { if (!e.conflict || i >= 5) throw e; } } }
  if (url.pathname === '/api/ai' && req.method === 'POST') return ai(req, env);
  /* 6.33: встроенный ИИ (aichat.js) */
  if (url.pathname === '/api/chat' && (req.method === 'POST' || req.method === 'GET')) { const nf = Object.create(env); nf.NF = 1; /* спрашивает встроенный ИИ: у «Близости» для него своя галочка */ const r = chat(req, nf, who.sid, { json, CORS, EXMAP, hgView, hgPlan, whoOf, loadState, ymdIn, exOf, recovery, lifeOpen, moodOut, restOut, progView, cleanItems, callTool, runActs, DO, allow, hold: p => { if (ctx && ctx.waitUntil) ctx.waitUntil(p.catch(() => {})); } });
    /* человек нажал «Отменить»: Cloudflare бросил бы запрос на полпути, и в счёте осталась бы верхняя оценка вместо настоящего расхода */
    if (ctx && ctx.waitUntil) ctx.waitUntil(r.catch(() => {})); return r; }
  return json({ error: 'not_found' }, 404);
}
