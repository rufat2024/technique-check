/* ===== Живой тренер и его ученики =====
   Не путать с подсказками приложения («ИИ-тренер», app/coach.js): здесь два человека с аккаунтами. Связь по приглашению общая с вызовом (bond.js),
   вид 'coach'; кто из двоих тренер, лежит в trainer_link. Приглашение на одного человека: принятый код сразу гаснет.
   Хозяин данных ученик. Тренер получает не состояние, а срез trainerCut: только перечисленные там поля, только из отмеченных учеником разделов, за восемь
   недель. Галочки и отмена читаются из базы тем же запросом, что и данные, поэтому действуют сразу. Раньше данных пишется, что тренер смотрел (trainer_look).
   Цикл, беременность, близость, настроение, фото, заметки, паузы, пульс и почту срез не берёт ни с какой галочкой: таких разделов здесь нет вовсе.
   Тренер ничего у ученика не меняет: комплекс и сообщение лежат входящими, решает ученик на своём телефоне. */
import { Buffer } from 'node:buffer';
import { allow, LIMITS } from './rate.js';
import { DAY, CODE_DAYS, rnd, codeOf, hashOf, idOf, okKey, cleanName, bodyOf, byCode, codePut, invitePage } from './bond.js';
import { unpackFor, sealText, openText } from './seal.js';
import { okDay, safeParse } from './hist.js';
import { pgDay, pgMon, pgCounts } from './progc.js';
import { egFix, egSplit } from './exgoalc.js';
import { text } from './check.js';
import { cxlClean, CXL, Bad } from './cxlink.js';

/* coaches: тренеров у ученика; keep: сколько дней живут сообщения и записи о просмотрах; day: сообщений в сутки от одного человека в одной связи;
   box: сообщений в связи; cx: комплексов без ответа; gap: просмотры чаще этого пишутся одной строкой, мс; looks: сколько просмотров показываем */
export const TRAINER = { coaches: 2, weeks: 8, keep: 90, text: 500, day: 30, box: 200, cx: 10, gap: 6e5, looks: 30, bans: 50 };
/* сколько учеников может вести тренер. Единственное место, где это число можно будет связать с тарифом */
export const studMax = (/* env, sid */) => 30;
/* разделы, которые ученик открывает; первые два включены сразу. lim: только пометка «есть ограничения, спроси», без подробностей */
export const SHARE = ['wo', 'plan', 'goals', 'body', 'food', 'day', 'lim'];
const ADULT = ['body', 'food']; /* только с 18 лет */
Object.assign(LIMITS, { trn: 150, trnNew: 6, trnMsg: 10 });

const ERR = { bad: [400, 'Запрос не принят. Обнови приложение и попробуй ещё раз.'], name: [400, 'Напиши имя: до 24 знаков, без почты.'], code: [404, 'Приглашение не найдено: в коде опечатка, его отозвали, уже приняли или прошло 7 дней.'],
  self: [409, 'Это твоё приглашение. Отправь его другому человеку.'], pair: [409, 'Вы уже связаны.'], studs: [409, 'Учеников уже предел, вместе с приглашениями. Отпишись от кого-нибудь или отмени приглашение.'],
  coaches: [409, `Тренеров может быть до ${TRAINER.coaches}, вместе с приглашениями. Отпишись от одного или отмени приглашение.`], ban: [403, 'Приглашения от этого человека у тебя закрыты. Открыть их можно в «Аккаунте», раздел «Тренер».'],
  parent: [403, 'До 18 лет нужно согласие родителя.'], gone: [404, 'Этой связи больше нет.'], role: [403, 'Это может сделать только другая сторона.'], empty: [400, 'Сообщение пустое.'], long: [400, `Сообщение длинное: до ${TRAINER.text} знаков.`],
  day: [429, 'На сегодня сообщений достаточно. Продолжить можно завтра.'], many: [409, `Без ответа уже ${TRAINER.cx} комплексов. Дождись, пока ученик их посмотрит.`], big: [413, 'Комплекс слишком большой. Сократи описания своих упражнений.'],
  ex: [400, 'В комплексе есть упражнение, которого сервер ещё не знает. Попробуй позже.'], msg: [404, 'Этого сообщения уже нет.'] };

/* ---------- срез состояния ученика ---------- */
const arr = x => (Array.isArray(x) ? x : []), obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
/* число в границах или undefined; k знаков после запятой */
const num = (v, lo, hi, k = 0) => { if (v == null || v === '' || typeof v === 'boolean') return undefined; v = +v; if (!Number.isFinite(v) || v < lo || v > hi) return undefined; const q = 10 ** k; return Math.round(v * q) / q; };
const line = max => { const f = text(max, { name: true }); return v => (typeof v === 'string' ? f(v.slice(0, 1000), '') : ''); }, NAME = line(80);
const adult = s => +obj(obj(s).profile).age >= 18, teen = s => { const a = +obj(obj(s).profile).age; return a > 0 && a < 18; };
const kindE = E => (E.t === 'stretch' ? 'cardio' : E.k || (E.t === 'cardio' && E.p === 'bike' ? 'cardio' : 'reps'));
const nameE = E => (E.n && E.n !== E.id ? NAME(E.n) : '') || 'Упражнение';
const BODY = ['weight', 'fat', 'chest', 'waist', 'hips', 'arm', 'neck', 'shoulders', 'forearm', 'thigh', 'calf'];
/* s: состояние ученика, share: открытые разделы, x: {td сегодня у ученика, exOf, sent: названия комплексов, которые прислал этот тренер}.
   Новое поле сюда попадает только руками, ни один объект состояния целиком не копируется */
export function trainerCut(s, share, x) {
  s = { ...s, custom: arr(s.custom).filter(e => e && typeof e === 'object') };
  const on = new Set(share.filter(k => SHARE.includes(k) && (!ADULT.includes(k) || adult(s)))), mon = pgMon(x.td), from = pgDay(mon, -7 * (TRAINER.weeks - 1)), inW = d => okDay(d) && d >= from && d <= x.td;
  const E = id => (typeof id === 'string' ? obj(s.gone)[id] && !arr(s.custom).some(e => e && e.id === id) ? obj(s.gone)[id] : x.exOf(s, id) : {}), out = { from, to: x.td, open: SHARE.filter(k => on.has(k) && k !== 'lim'), sum: {} };
  /* по датам: задним числом вписанная тренировка лежит в истории последней */
  const H = arr(s.hist).filter(h => h && inW(h.date)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)), cnt = H.filter(h => pgCounts({ ...h, ex: arr(h.ex).filter(Boolean) }, obj(s.week), id => kindE(E(id)))), days = [...new Set(cnt.map(h => h.date))].sort();
  const F = f => num(f, 1, 7) || 3, norms = obj(s.norms), NK = Object.keys(norms).sort(), freq = w => { if (w >= mon) return F(obj(s.profile).freq); const k = NK.filter(q => q <= pgDay(w, 6)).pop(); return F(k ? obj(norms[k]).f : obj(s.profile).freq); };
  if (on.has('wo') || on.has('plan')) { out.sum.last = days[days.length - 1] || null; out.sum.n = days.filter(d => d >= mon).length; }
  if (on.has('plan')) {
    out.sum.f = freq(mon); const cx = new Set(arr(s.cx).filter(c => c && arr(c.items).length).map(c => c.id));
    out.plan = { weeks: Array.from({ length: TRAINER.weeks }, (_, i) => { const w = pgDay(from, 7 * i), e = pgDay(w, 6); return { w, n: days.filter(d => d >= w && d <= e).length, f: freq(w) }; }),
      want: [0, 1, 2, 3, 4, 5, 6].filter(d => cx.has(obj(s.week)[d])), done: days.filter(d => d >= mon).map(d => (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7) };
  }
  /* подход: [повторы, секунды или минуты; вес]. Название тренировки ученик пишет сам, и там бывает личное: отдаём вид, а имя только у комплекса, который прислал сам тренер */
  if (on.has('wo')) out.wo = H.filter(h => h.log || !(h.dur > 0 && h.dur < 180)).slice(-80).map(h => { const L = arr(h.ex).slice(0, 40).filter(e => e && typeof e.id === 'string'), t = L.map(e => E(e.id).t), all = q => t.length > 0 && t.every(v => v === q);
    const sent = arr(x.sent).find(n => n === NAME(h.title).replace(/ \(\d+\)$/, '')), min = num(h.dur / 60, 1, 1440);
    return { d: h.date, t: sent || (h.log ? 'Запись' : all('stretch') ? 'Растяжка' : all('act') ? 'Занятие' : L.length && L.every(e => kindE(E(e.id)) === 'cardio') ? 'Кардио' : 'Силовая'), ...(min ? { min } : {}),
      ex: L.map(e => { const S = arr(e.sets).slice(0, 20).filter(q => q && q.done !== false).map(q => [num(q.reps, 0, 3600) || 0, num(q.w, -300, 500, 2) || 0]), R = arr(e.sets).map(q => num(obj(q).rpe, 1, 10)).filter(Boolean), r = num(e.rate, 1, 10) || (R.length ? Math.round(R.reduce((a, b) => a + b, 0) / R.length) : 0);
        const E0 = E(e.id); return { n: nameE(E0), k: E0.k === 'time' ? 'time' : kindE(E0) === 'cardio' ? E0.t === 'stretch' ? 'time' : 'cardio' : 'reps', s: S, ...(r ? { r } : {}) }; }).filter(e => e.s.length) }; });
  /* цели без прогноза: по его отсутствию было бы видно беременность и ограничения */
  if (on.has('goals')) { const G = (g, r, w) => (g.k === 'w' || g.k === 'a' ? { r, w } : { r }), str = (g, r, w) => (g.k === 'w' || g.k === 'a' ? (g.k === 'a' ? 300 + w : w) * (1 + Math.min(r, 15) / 30) : r);
    out.goals = egSplit(egFix(s.exg), arr(s.hist).filter(h => h && okDay(h.date)), 75).filter(q => q.st === 'cur' || (q.st === 'done' && inW(q.hit.d))).slice(-30).map(({ g, hit, st }) => { let b = null;
      H.forEach(h => arr(h.ex).forEach(e => { if (e && e.id === g.ex) arr(e.sets).forEach(q => { if (!q || q.done === false) return; const r = num(q.reps, 1, 3600), w = num(q.w, -300, 500, 2) || 0; if (r && (!b || str(g, r, w) > str(g, b.r, b.w))) b = { r, w }; }); }));
      return { n: nameE(E(g.ex)), k: g.k, to: G(g, g.r, g.w), ...(b ? { best: G(g, b.r, b.w) } : {}), ...(g.by ? { by: g.by } : {}), ...(st === 'done' ? { done: hit.d } : {}) }; }); }
  if (on.has('body')) out.body = arr(s.meas).filter(m => m && inW(m.date)).slice(-60).map(m => { const o = { d: m.date }; BODY.forEach(k => { const v = num(m[k], 1, 500, 1); if (v) o[k] = v; }); return o; }).filter(o => Object.keys(o).length > 1);
  if (on.has('food')) { const D = obj(obj(s.food).days); out.food = Object.keys(D).filter(inW).sort().map(d => { const I = arr(obj(D[d]).items), sum = k => num(I.reduce((a, i) => a + (+obj(i)[k] || 0), 0), 0, 30000) || 0; return { d, kcal: sum('kcal'), p: sum('p'), f: sum('f'), c: sum('c') }; }).filter(o => o.kcal > 0); }
  if (on.has('day')) { const h = obj(s.health), A = obj(h.arc), I = obj(obj(s.himp).days), M = {}, put = (d, k, v) => { v = num(v, 1, k === 'st' ? 200000 : 1440); if (v && inW(d)) (M[d] = M[d] || { d })[k] = v; };
    for (const k of ['st', 'sl']) { Object.keys(I).forEach(d => put(d, k, obj(I[d])[k])); Object.keys(obj(A[k])).forEach(d => put(d, k, A[k][d])); } arr(h.steps).forEach(q => put(obj(q).d, 'st', obj(q).v)); arr(h.sleep).forEach(q => put(obj(q).d, 'sl', obj(q).min)); out.day = Object.values(M).sort((a, b) => (a.d < b.d ? -1 : 1)); }
  if (on.has('lim') && arr(obj(s.med).limits).length) out.lim = 1;
  return out;
}

/* ---------- база ---------- */
const COACHES = '(SELECT COUNT(*) FROM trainer_link q WHERE q.stud = ?) < ?', STUDS = '(SELECT COUNT(*) FROM trainer_link q WHERE q.coach = ?) < ?';
const shareOf = t => { try { const L = JSON.parse(t); return SHARE.filter(k => L.includes(k)); } catch (e) { return []; } };
const stateOf = async (env, sid) => { const r = await env.DB.prepare('SELECT json FROM state WHERE id = ?').bind(sid).first(); return r ? obj(safeParse(unpackFor(env, sid, r.json))) : {}; };
/* свои связи: роль, имена, для ученика ещё галочки и просмотры. Чужой sid не выбираем вовсе */
async function list(env, sid, now) {
  const [B, K, X] = (await env.DB.batch([
    env.DB.prepare(`SELECT b.id AS id, b.owner = m.sid AS mine, m.name AS me, l.stud IS m.sid AS stud, l.share AS share, w.name AS name, MAX(m.joined, COALESCE(w.joined, 0)) AS since, c.until AS code,
      (SELECT COUNT(*) FROM trainer_msg g WHERE g.bond = b.id AND g.ts > ? AND g.seen = 0 AND g.stud <> (l.stud IS m.sid)) AS fresh
      FROM bond_who m JOIN bond b ON b.id = m.bond JOIN trainer_link l ON l.bond = b.id LEFT JOIN bond_who w ON w.bond = b.id AND w.sid <> m.sid LEFT JOIN bond_code c ON c.bond = b.id AND c.until > ? WHERE m.sid = ? AND b.kind = 'coach' ORDER BY b.created, b.id`).bind(now - TRAINER.keep * DAY, now, sid),
    /* предел у каждого тренера свой: частые просмотры одного не вытесняют другого */
    env.DB.prepare('SELECT k.bond AS bond, k.ts AS ts, k.k AS k FROM trainer_link l JOIN trainer_look k ON k.bond = l.bond WHERE l.stud = ? AND (SELECT COUNT(*) FROM trainer_look z WHERE z.bond = k.bond AND z.ts > k.ts) < ? ORDER BY k.ts DESC').bind(sid, TRAINER.looks),
    env.DB.prepare('SELECT id, name FROM trainer_ban WHERE sid = ? ORDER BY ts DESC').bind(sid),
  ])).map(r => r.results);
  return { bonds: B.map(b => ({ id: b.id, role: b.stud ? 'stud' : 'coach', me: b.me, name: b.name || '', on: b.name != null, share: shareOf(b.share).filter(k => b.stud || k !== 'lim'), fresh: b.fresh, ...(b.name != null ? { since: b.since } : b.mine ? { invite: b.code || 0 } : {}),
    ...(b.stud ? { looks: K.filter(k => k.bond === b.id).slice(0, TRAINER.looks).map(k => ({ ts: k.ts, k: k.k })) } : {}) })), bans: X, max: { studs: studMax(env, sid), coaches: TRAINER.coaches } };
}
/* удаление аккаунта: связь без одного из двоих не нужна, уходит целиком вместе с сообщениями и просмотрами (CASCADE) */
export const trainerWipe = (env, sid) => [env.DB.prepare("DELETE FROM bond WHERE kind = 'coach' AND id IN (SELECT bond FROM bond_who WHERE sid = ?)").bind(sid), env.DB.prepare('DELETE FROM trainer_ban WHERE sid = ? OR who = ?').bind(sid, sid)];
/* ночью: старые сообщения и просмотры, приглашения, которые никто не принял (код уже стёр bondNightly) */
export async function trainerNightly(env, now) {
  try { const old = now - TRAINER.keep * DAY, r = await env.DB.batch([env.DB.prepare('DELETE FROM trainer_msg WHERE ts <= ?').bind(old), env.DB.prepare('DELETE FROM trainer_look WHERE ts <= ?').bind(old),
    env.DB.prepare("DELETE FROM bond WHERE kind = 'coach' AND id IN (SELECT l.bond FROM trainer_link l LEFT JOIN bond_code c ON c.bond = l.bond AND c.until > ? WHERE (l.coach IS NULL OR l.stud IS NULL) AND c.bond IS NULL)").bind(now)]); return r.map(x => x.meta.changes); } catch (e) { return 'ошибка: ' + e.message; }
}

/* ---------- маршруты /api/trainer ---------- */
const rowOut = (env, bond, m) => ({ id: m.id, stud: !!m.stud, ts: m.ts, text: openText(env, bond, m.text), ...(m.n ? { cx: { name: m.name, n: m.n }, st: m.st } : {}) });
/* h: {json, tooMany, exOf, ymdIn} из index.js. sid: кто вошёл */
export async function trainerApi(url, req, env, sid, h) {
  const p = url.pathname, M = req.method, now = Date.now(), fail = k => h.json({ error: k, message: ERR[k][1] }, ERR[k][0]), DB = env.DB, q = (s, ...a) => DB.prepare(s).bind(...a);
  if (!allow('trn', sid)) return h.tooMany();
  const all = async (more = {}) => h.json({ ...more, ...await list(env, sid, now) }), mk = () => (allow('trnNew', sid) ? null : h.tooMany());
  if (p === '/api/trainer' && M === 'GET') return all();
  let b = {}; if (M === 'POST' || M === 'PUT') { b = await bodyOf(req, CXL.size * 3); if (!b) return fail('bad'); }
  /* что ученик открывает: только известные разделы. До 18 лет вес и питание не записываем, чтобы они не открылись сами в день рождения; без возраста в профиле тоже */
  const shareIn = async () => { if (!Array.isArray(b.share) || b.share.length > 20) return { err: 'bad' }; let L = SHARE.filter(k => b.share.includes(k)); const s = await stateOf(env, sid); if (!adult(s)) L = L.filter(k => !ADULT.includes(k)); return { L: JSON.stringify(L), teen: teen(s) }; };
  /* согласие ученика: разделы и, если он младше 18, согласие родителя */
  const agree = async () => { const r = await shareIn(); return r.err ? r : r.teen && b.parent !== true ? { err: 'parent' } : r; };

  if (p === '/api/trainer' && M === 'POST') {
    const no = mk(); if (no) return no; const stud = b.role === 'stud'; if (!stud && b.role !== 'coach') return fail('bad'); const name = cleanName(b.name); if (!name) return fail('name');
    const A = stud ? await agree() : { L: '[]' }; if (A.err) return fail(A.err); const key = okKey(b.key), id = key ? await idOf('coach', sid, key, b.role) : rnd(12), code = rnd(12);
    /* пределы считает сама база в том же запросе: два телефона разом их не обойдут. Повтор ученика после сбоя связи приносит его последние галочки */
    const r = await DB.batch([q(`INSERT INTO bond (id, kind, owner, info, created, until) SELECT ?, 'coach', ?, '{}', ?, 0 WHERE ${stud ? COACHES : STUDS} ON CONFLICT(id) DO NOTHING`, id, sid, now, sid, stud ? TRAINER.coaches : studMax(env, sid)),
      q('INSERT INTO trainer_link (bond, coach, stud, share) SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM bond WHERE id = ? AND owner = ?) ON CONFLICT(bond) DO UPDATE SET share = excluded.share WHERE trainer_link.stud = excluded.stud', id, stud ? null : sid, stud ? sid : null, A.L, id, sid),
      q('INSERT INTO bond_who (mid, bond, sid, name, joined) SELECT ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM bond WHERE id = ? AND owner = ?) ON CONFLICT(sid, bond) DO UPDATE SET name = excluded.name', rnd(12), id, sid, name, now, id, sid),
      q('INSERT INTO bond_code (bond, hash, until) SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM trainer_link WHERE bond = ? AND (coach IS NULL OR stud IS NULL) AND ? IN (coach, stud)) ON CONFLICT(bond) DO UPDATE SET hash = excluded.hash, until = excluded.until', id, await hashOf(code), now + CODE_DAYS * DAY, id, sid)]);
    return r[2].meta.changes ? all({ id, ...(r[3].meta.changes ? { code } : {}) }) : fail(stud ? 'coaches' : 'studs');
  }
  /* код приходит в теле запроса, а не в адресе: адреса попадают в журналы */
  if (['/api/trainer/look', '/api/trainer/join', '/api/trainer/ban'].includes(p) && M === 'POST') {
    if (!allow('bondCode', sid)) return h.tooMany(); const c = await byCode(env, 'coach', b.code, now); if (!c) return fail('code'); if (c.owner === sid) return fail('self');
    const l = await q('SELECT l.coach AS coach, l.stud AS stud, l.share AS share, w.name AS name FROM trainer_link l JOIN bond_who w ON w.bond = l.bond WHERE l.bond = ? AND w.sid = ?', c.id, c.owner).first(); if (!l || (l.coach && l.stud)) return fail('code');
    const stud = !l.stud, him = l.coach || l.stud, coach = stud ? him : sid, st = stud ? sid : him;
    if (p === '/api/trainer/ban') { if (!stud) return fail('role'); await DB.batch(ban(env, sid, him, l.name, now)); return all(); }
    /* закрытые приглашения: ученику говорим прямо, человеку, от которого он закрылся, как о неверном коде */
    if (await q('SELECT 1 AS x FROM trainer_ban WHERE sid = ? AND who = ?', st, coach).first()) return fail(stud ? 'ban' : 'code');
    if (await q('SELECT 1 AS x FROM trainer_link WHERE coach = ? AND stud = ?', coach, st).first()) return fail('pair');
    if (p === '/api/trainer/look') return h.json({ role: stud ? 'stud' : 'coach', from: l.name, ...(stud ? {} : { share: shareOf(l.share).filter(k => k !== 'lim') }) });
    const name = cleanName(b.name); if (!name) return fail('name'); const A = stud ? await agree() : {}; if (A.err) return fail(A.err);
    const r = await DB.batch([/* галочки ставит только ученик: тренер, принимая, их не переписывает */q(`UPDATE trainer_link SET ${stud ? 'stud = ?, share = ?' : 'coach = ?'} WHERE bond = ? AND ${stud ? 'stud' : 'coach'} IS NULL AND EXISTS (SELECT 1 FROM bond_code c WHERE c.bond = trainer_link.bond AND c.hash = ?) AND ${stud ? COACHES : STUDS}
        AND NOT EXISTS (SELECT 1 FROM trainer_link z WHERE z.coach = ? AND z.stud = ?) AND NOT EXISTS (SELECT 1 FROM trainer_ban x WHERE x.sid = ? AND x.who = ?)`, ...[sid].concat(stud ? A.L : [], c.id, await hashOf(codeOf(b.code)), sid, stud ? TRAINER.coaches : studMax(env, sid), coach, st, st, coach)),
      q('INSERT INTO bond_who (mid, bond, sid, name, joined) SELECT ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM trainer_link WHERE bond = ? AND ? IN (coach, stud)) ON CONFLICT DO NOTHING', rnd(12), c.id, sid, name, now, c.id, sid),
      q('DELETE FROM bond_code WHERE bond = ? AND EXISTS (SELECT 1 FROM trainer_link WHERE bond = ? AND coach IS NOT NULL AND stud IS NOT NULL)', c.id, c.id)]);
    if (r[0].meta.changes) return all({ id: c.id });
    const n = await q(`SELECT COUNT(*) AS n FROM trainer_link WHERE ${stud ? 'stud' : 'coach'} = ?`, sid).first(); return fail(n.n >= (stud ? TRAINER.coaches : studMax(env, sid)) ? (stud ? 'coaches' : 'studs') : 'code');
  }
  { const m = p.match(/^\/api\/trainer\/ban\/([0-9a-z]{12})$/); if (m && M === 'DELETE') { await q('DELETE FROM trainer_ban WHERE id = ? AND sid = ?', m[1], sid).run(); return all(); } }

  const m = p.match(/^\/api\/trainer\/([0-9a-z]{12})(?:\/(code|msg|read)(?:\/([0-9a-z]{12}))?)?$/); if (!m) return null; const [, id, what, mid] = m;
  const me = await q("SELECT b.owner AS owner, l.coach AS coach, l.stud AS stud FROM trainer_link l JOIN bond b ON b.id = l.bond AND b.kind = 'coach' WHERE l.bond = ? AND ? IN (l.coach, l.stud)", id, sid).first();
  if (!me) return fail('gone'); const stud = me.stud === sid, on = !!(me.coach && me.stud), I = stud ? 1 : 0;
  if (!what && M === 'DELETE') { const no = stud && on && url.searchParams.get('ban') === '1'; let nm = ''; if (no) nm = ((await q('SELECT name FROM bond_who WHERE bond = ? AND sid = ?', id, me.coach).first()) || {}).name || 'Тренер';
    await DB.batch((no ? ban(env, sid, me.coach, nm, now) : []).concat(q('DELETE FROM bond WHERE id = ? AND EXISTS (SELECT 1 FROM trainer_link WHERE bond = ? AND ? IN (coach, stud))', id, id, sid))); return all(); }
  if (!what && M === 'PUT') { const L = []; if (b.name !== undefined) { const name = cleanName(b.name); if (!name) return fail('name'); L.push(q('UPDATE bond_who SET name = ? WHERE sid = ? AND bond = ?', name, sid, id)); }
    if (b.share !== undefined) { if (!stud) return fail('role'); const r = await shareIn(); if (r.err) return fail(r.err); L.push(q('UPDATE trainer_link SET share = ? WHERE bond = ? AND stud = ?', r.L, id, sid)); }
    /* set: {раздел: открыть или закрыть}. Остальные галочки не трогаем: их мог только что поменять другой телефон ученика. До 18 лет вес и питание не открываем */
    if (b.set !== undefined) { if (!stud) return fail('role'); const K = Object.keys(obj(b.set)); if (!K.length || K.some(k => !SHARE.includes(k) || typeof b.set[k] !== 'boolean')) return fail('bad');
      const ok = K.some(k => b.set[k] && ADULT.includes(k)) && adult(await stateOf(env, sid));
      for (const k of K) if (!b.set[k]) L.push(q('UPDATE trainer_link SET share = (SELECT json_group_array(value) FROM json_each(trainer_link.share) WHERE value <> ?) WHERE bond = ? AND stud = ?', k, id, sid));
        else if (ok || !ADULT.includes(k)) L.push(q("UPDATE trainer_link SET share = json_insert(share, '$[#]', ?) WHERE bond = ? AND stud = ? AND NOT EXISTS (SELECT 1 FROM json_each(trainer_link.share) WHERE value = ?)", k, id, sid, k)); if (!L.length) return all(); }
    if (!L.length) return fail('bad'); await DB.batch(L); return all(); }
  if (what === 'code' && M === 'POST') { const no = mk(); if (no) return no; if (me.owner !== sid) return fail('role'); if (on) return fail('pair'); const code = rnd(12); await codePut(env, id, sid, await hashOf(code), now).run(); return all({ id, code }); }
  if (!on) return fail('gone');
  if (!what && M === 'GET') return stud ? fail('role') : see(env, url, id, sid, now, h, fail);

  if (what === 'read' && M === 'PUT') { const t = num(b.ts, 1, 1e14); if (!t) return fail('bad'); await q('UPDATE trainer_msg SET seen = 1 WHERE bond = ? AND stud <> ? AND ts <= ? AND seen = 0', id, I, t).run(); return h.json({ ok: true }); }
  if (what === 'msg' && !mid && M === 'GET') return h.json({ msgs: (await q('SELECT id, stud, ts, text, name, n, st FROM trainer_msg WHERE bond = ? AND ts > ? ORDER BY ts DESC, rowid DESC LIMIT 100', id, now - TRAINER.keep * DAY).all()).results.reverse().map(m => rowOut(env, id, m)) });
  if (what === 'msg' && !mid && M === 'POST') {
    if (!allow('trnMsg', sid)) return h.tooMany(); if (b.text != null && (typeof b.text !== 'string' || b.text.length > 4000)) return fail(typeof b.text === 'string' ? 'long' : 'bad');
    const t = b.text ? text(4000, { line: true })(b.text, '').replace(/\n{3,}/g, '\n\n') : ''; if (t.length > TRAINER.text) return fail('long'); let cx = null;
    /* тот же проверенный снимок, что у ссылки на комплекс. Ученик комплексы тренеру не шлёт */
    if (b.cx != null) { if (stud) return fail('role'); try { cx = cxlClean(b.cx); } catch (e) { if (!(e instanceof Bad)) throw e; return fail(e.message === 'ex' ? 'ex' : 'bad'); } } if (!t && !cx) return fail('empty');
    const j = cx ? JSON.stringify(cx) : null; if (j && Buffer.byteLength(j) > CXL.size) return fail('big'); const key = okKey(b.key), g = key ? await idOf('msg', id, sid, key) : rnd(12);
    const r = await DB.batch([q(`INSERT INTO trainer_msg (id, bond, stud, ts, text, cx, name, n, st, seen) SELECT ?, ?, ?, ?, ?, ?, ?, ?, '', 0 WHERE EXISTS (SELECT 1 FROM trainer_link WHERE bond = ? AND coach IS NOT NULL AND stud IS NOT NULL) AND (SELECT COUNT(*) FROM trainer_msg WHERE bond = ? AND stud = ? AND ts > ?) < ?
        ${cx ? "AND (SELECT COUNT(*) FROM trainer_msg WHERE bond = ? AND n > 0 AND st = '') < ?" : ''} ON CONFLICT(id) DO NOTHING`, ...[g, id, I, now, sealText(env, id, t), sealText(env, id, j), cx ? cx.name : '', cx ? cx.items.length : 0, id, id, I, now - DAY, TRAINER.day].concat(cx ? [id, TRAINER.cx] : [])),
      q('DELETE FROM trainer_msg WHERE bond = ? AND rowid NOT IN (SELECT rowid FROM trainer_msg WHERE bond = ? ORDER BY ts DESC, rowid DESC LIMIT ?)', id, id, TRAINER.box)]);
    if (!r[0].meta.changes && !(await q('SELECT 1 AS x FROM trainer_msg WHERE id = ? AND bond = ?', g, id).first())) { const n = await q('SELECT COUNT(*) AS n FROM trainer_msg WHERE bond = ? AND stud = ? AND ts > ?', id, I, now - DAY).first(); return fail(n.n >= TRAINER.day ? 'day' : cx ? 'many' : 'gone'); }
    return h.json({ ok: true, id: g });
  }
  if (what === 'msg' && mid) { const x = await q('SELECT id, stud, ts, text, cx, name, n, st FROM trainer_msg WHERE id = ? AND bond = ? AND ts > ?', mid, id, now - TRAINER.keep * DAY).first(); if (!x) return fail('msg');
    if (M === 'GET') return h.json({ msg: { ...rowOut(env, id, x), ...(x.cx ? { link: JSON.parse(openText(env, id, x.cx)) } : {}) } });
    /* ответ ученика на комплекс: добавлен или не нужен. Что и куда он поставил, тренер не узнаёт */
    if (M === 'PUT') { if (!stud || !x.n) return fail('role'); if (b.st !== 'add' && b.st !== 'no') return fail('bad'); await q('UPDATE trainer_msg SET st = ?, seen = 1 WHERE id = ? AND bond = ?', b.st, mid, id).run(); return h.json({ ok: true }); }
    if (M === 'DELETE') { if (!!x.stud !== stud) return fail('role'); await q('DELETE FROM trainer_msg WHERE id = ? AND bond = ?', mid, id).run(); return h.json({ ok: true }); } }
  return null;
}
/* закрыть приглашения от человека; старые записи сверх предела уходят */
const ban = (env, sid, who, name, now) => [env.DB.prepare('INSERT INTO trainer_ban (id, sid, who, name, ts) VALUES (?, ?, ?, ?, ?) ON CONFLICT(sid, who) DO UPDATE SET ts = excluded.ts').bind(rnd(12), sid, who, name, now),
  env.DB.prepare('DELETE FROM trainer_ban WHERE sid = ? AND id NOT IN (SELECT id FROM trainer_ban WHERE sid = ? ORDER BY ts DESC LIMIT ?)').bind(sid, sid, TRAINER.bans)];
/* тренер смотрит ученика. s=1: коротко, для списка. have: метка среза, что уже есть на телефоне; она меняется от новых данных, галочек и смены дня */
async function see(env, url, id, sid, now, h, fail) {
  const k = url.searchParams.get('s') === '1' ? 'l' : 'c', DB = env.DB;
  /* сначала запись о просмотре, без неё данные не отдаём */
  await DB.prepare('INSERT INTO trainer_look (bond, ts, k) SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM trainer_link WHERE bond = ? AND coach = ? AND stud IS NOT NULL) AND NOT EXISTS (SELECT 1 FROM trainer_look WHERE bond = ? AND k = ? AND ts > ?) ON CONFLICT DO NOTHING').bind(id, now, k, id, sid, id, k, now - TRAINER.gap).run();
  const tag = async r => (r ? (await hashOf([id, k, r.share, r.updated || 0, Math.floor(now / 36e5)].join('|'))).slice(0, 16) : ''), have = url.searchParams.get('have') || '', Q = more => DB.prepare(`SELECT l.share AS share, l.stud AS who, s.updated AS updated${more} FROM trainer_link l LEFT JOIN state s ON s.id = l.stud WHERE l.bond = ? AND l.coach = ? AND l.stud IS NOT NULL`).bind(id, sid).first();
  if (have) { const r = await Q(''); if (!r) return fail('gone'); if (await tag(r) === have) return h.json({ same: true, tag: have }); }
  const r = await Q(', s.json AS json'); if (!r) return fail('gone'); const share = shareOf(r.share); if (!r.json) return h.json({ tag: await tag(r), cut: { empty: 1, open: share.filter(x => x !== 'lim'), sum: {} } });
  const s = obj(safeParse(unpackFor(env, r.who, r.json))), sent = k === 'c' ? (await DB.prepare('SELECT DISTINCT name FROM trainer_msg WHERE bond = ? AND n > 0 AND stud = 0').bind(id).all()).results.map(x => x.name) : [];
  const c = trainerCut(s, share, { td: h.ymdIn(s), exOf: h.exOf, sent }); return h.json({ tag: await tag(r), cut: k === 'l' ? { open: c.open, sum: c.sum, from: c.from, to: c.to } : c });
}

/* страница приглашения для браузера: /t#<код> */
export const trainerPage = rel => invitePage({ k: 't', title: 'Тренер и ученик', og: 'Приглашение в NookFit', od: 'Тренер и ученик в одном приложении', h1: 'Тебя зовут заниматься вместе',
  lead: 'В приложении будет видно, кто зовёт и что откроется тренеру. Ученик сам отмечает разделы и может закрыть их в любой момент.',
  how: 'Кнопка не сработала? В приложении открой «Аккаунт», «Тренер», нажми «Есть код» и введи:', none: 'В ссылке нет кода приглашения. Попроси прислать её ещё раз.' }, rel);
