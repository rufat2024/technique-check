/* ===== «Вызов с другом» =====
   Неделя вместе по приглашению. Код, участники, выход и чистка общие для всех связей (bond.js), вид связи здесь 'duel', условия лежат в bond.info.
   Что видят участники: имя, которое человек выбрал для этого вызова, и одно целое число за день. Аккаунт (sid) и почта наружу не уходят, вместо них
   случайный mid, свой в каждом вызове. Когда человек присылал числа, тоже не говорим. Состояния (таблица state) этот файл не читает вовсе:
   числа считает телефон самого участника, сервер проверяет границы, даты и участие. */
import { allow, LIMITS } from './rate.js';
import { DAY, NAME_MAX, CODE_DAYS, rnd, hashOf, idOf, okKey, isO, cleanName, bodyOf, byCode as codeBond, codePut, bondWipe, invitePage } from './bond.js';

const HOUR = 36e5;
/* people: участников в вызове; act: идущих вызовов у человека; days: сколько дней идёт */
export const DUEL = { people: 5, act: 5, days: 7, code: CODE_DAYS, name: NAME_MAX };
/* показатель → наибольшее правдоподобное число за день: тренировки, минуты активности, шаги, был ли день с движением */
export const DUEL_MAX = { wo: 5, min: 1440, st: 100000, mv: 1 };
/* запросов в минуту на человека: все по вызовам, новые вызовы и приглашения */
Object.assign(LIMITS, { bond: 40, bondNew: 6 });

const ymd = t => new Date(t).toISOString().slice(0, 10), shift = (d, n) => ymd(Date.parse(d + 'T00:00:00Z') + n * DAY);
const okDate = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d + 'T00:00:00Z')) && shift(d, 0) === d;
/* смещение пояса в минутах присылает телефон; «сегодня» считаем по своим часам, поэтому сдвинуть дату дальше соседней не выйдет */
const okTz = z => Number.isInteger(z) && z >= -720 && z <= 840;
const endOf = i => shift(i.s, i.n - 1);
/* последний день в самом западном поясе кончается через 12 часов, и ещё сутки его можно поправить */
const LATE = 36 * HOUR, untilOf = i => Date.parse(endOf(i) + 'T00:00:00Z') + DAY + LATE;
const over = (i, now) => endOf(i) < ymd(now - 12 * HOUR);

const ERR = { bad: [400, 'Запрос не принят. Обнови приложение и попробуй ещё раз.'], name: [400, 'Напиши имя для друзей: до 24 знаков, без почты.'], start: [400, 'Начать можно сегодня или с ближайшего понедельника. Проверь дату на телефоне.'],
  code: [404, 'Приглашение не найдено: в коде опечатка, его отозвали или прошло 7 дней.'], ended: [410, 'Этот вызов уже закончился.'], full: [409, `Мест больше нет: в вызове до ${DUEL.people} человек.`], act: [409, `Идёт уже ${DUEL.act} вызовов, это предел. Дождись конца или выйди из лишнего.`],
  gone: [404, 'Этого вызова у тебя уже нет.'], own: [403, 'Это может сделать только тот, кто создал вызов.'] };

/* ---------- чтение: только вызовы, где человек сам участвует ---------- */
async function list(env, sid, now) {
  const [W, D] = (await env.DB.batch([
    env.DB.prepare(`SELECT b.id AS id, b.info AS info, b.owner = m.sid AS mine, m.mid AS me, w.mid AS mid, w.name AS name, c.until AS code FROM bond_who m JOIN bond b ON b.id = m.bond JOIN bond_who w ON w.bond = b.id
      LEFT JOIN bond_code c ON c.bond = b.id AND c.until > ? WHERE m.sid = ? AND b.kind = 'duel' ORDER BY b.created DESC, b.id, w.joined, w.rowid`).bind(now, sid),
    env.DB.prepare("SELECT d.mid AS mid, d.d AS d, d.v AS v FROM bond_who m JOIN bond b ON b.id = m.bond JOIN bond_who w ON w.bond = b.id JOIN bond_day d ON d.mid = w.mid WHERE m.sid = ? AND b.kind = 'duel' ORDER BY d.d").bind(sid),
  ])).map(r => r.results);
  const days = {}, L = new Map(); D.forEach(x => { (days[x.mid] = days[x.mid] || {})[x.d] = x.v; });
  W.forEach(x => { let b = L.get(x.id); if (!b) { const i = JSON.parse(x.info); L.set(x.id, b = { id: x.id, metric: i.m, start: i.s, days: i.n, mine: !!x.mine, me: x.me, people: [] }); if (x.mine && x.code) b.invite = x.code; }
    b.people.push({ id: x.mid, name: x.name, days: days[x.mid] || {} }); });
  return [...L.values()];
}
const byCode = (env, code, now) => codeBond(env, 'duel', code, now);
const ACTIVE = "(SELECT COUNT(*) FROM bond_who x JOIN bond y ON y.id = x.bond WHERE x.sid = ? AND y.kind = 'duel' AND y.until > ?)";
const people = (env, id) => env.DB.prepare('SELECT sid, name FROM bond_who WHERE bond = ?').bind(id).all().then(r => r.results);

/* ---------- маршруты ---------- */
/* числа за дни: {tz, set: {<вызов>: {<дата>: число}}}. Принимаем сегодня и вчера (по поясу человека) внутри срока вызова; остальное возвращаем в skip */
async function putDays(env, sid, b, now) {
  if (!okTz(b.tz) || !isO(b.set)) return null; const ids = Object.keys(b.set); if (ids.length > 20) return null;
  const my = new Map((await env.DB.prepare("SELECT b.id AS id, b.info AS info, m.mid AS mid FROM bond_who m JOIN bond b ON b.id = m.bond WHERE m.sid = ? AND b.kind = 'duel'").bind(sid).all()).results.map(r => [r.id, r]));
  const td = ymd(now + b.tz * 6e4), yd = shift(td, -1), skip = [], Q = [];
  for (const id of ids) { const r = my.get(id), V = b.set[id]; if (!r || !isO(V)) { skip.push({ id: String(id).slice(0, 20), why: 'bond' }); continue; } const i = JSON.parse(r.info);
    for (const d of Object.keys(V).slice(0, 10)) { const v = V[d], why = (d !== td && d !== yd) || d < i.s || d > endOf(i) ? 'day' : !Number.isInteger(v) || v < 0 || v > DUEL_MAX[i.m] ? 'value' : '';
      if (why) skip.push({ id, d: d.slice(0, 10), why });
      else Q.push(env.DB.prepare('INSERT INTO bond_day (mid, d, v) SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM bond_who WHERE mid = ?) ON CONFLICT(mid, d) DO UPDATE SET v = excluded.v WHERE v <> excluded.v').bind(r.mid, d, v, r.mid)); } }
  if (Q.length) await env.DB.batch(Q); return skip;
}
/* h: {json, tooMany} из index.js. sid: кто вошёл */
export async function bondApi(url, req, env, sid, h) {
  const p = url.pathname, M = req.method, now = Date.now(), fail = k => h.json({ error: k, message: ERR[k][1] }, ERR[k][0]);
  if (!allow('bond', sid)) return h.tooMany();
  const all = async (more = {}) => h.json({ ...more, bonds: await list(env, sid, now) });
  if (p === '/api/bond' && M === 'GET') return all();
  let b = {}; if (M === 'POST' || M === 'PUT') { b = await bodyOf(req, 8000); if (!b) return fail('bad'); }
  if (p === '/api/bond/days' && M === 'PUT') { const skip = await putDays(env, sid, b, now); return skip ? all({ skip }) : fail('bad'); }

  if (p === '/api/bond' && M === 'POST') {
    if (!allow('bondNew', sid)) return h.tooMany();
    if (typeof b.metric !== 'string' || !Object.prototype.hasOwnProperty.call(DUEL_MAX, b.metric) || !okTz(b.tz)) return fail('bad'); const name = cleanName(b.name); if (!name) return fail('name');
    const td = ymd(now + b.tz * 6e4); if (!okDate(b.start) || !(b.start === td || (b.start > td && b.start <= shift(td, 7) && new Date(b.start + 'T00:00:00Z').getUTCDay() === 1))) return fail('start');
    const key = okKey(b.key), id = key ? await idOf(sid, key, b.metric, b.start) : rnd(12), code = rnd(12), info = { m: b.metric, s: b.start, n: DUEL.days };
    /* предел считает сама база в том же запросе: два телефона разом его не обойдут */
    const r = await env.DB.batch([env.DB.prepare(`INSERT INTO bond (id, kind, owner, info, created, until) SELECT ?, 'duel', ?, ?, ?, ? WHERE ${ACTIVE} < ? ON CONFLICT(id) DO NOTHING`).bind(id, sid, JSON.stringify(info), now, untilOf(info), sid, now + LATE, DUEL.act),
      env.DB.prepare('INSERT INTO bond_who (mid, bond, sid, name, joined) SELECT ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM bond WHERE id = ? AND owner = ?) ON CONFLICT(sid, bond) DO UPDATE SET name = excluded.name').bind(rnd(12), id, sid, name, now, id, sid), codePut(env, id, sid, await hashOf(code), now)]);
    return r[1].meta.changes ? all({ id, code }) : fail('act');
  }
  /* код приходит в теле запроса, а не в адресе: адреса попадают в журналы */
  if ((p === '/api/bond/look' || p === '/api/bond/join') && M === 'POST') {
    if (!allow('bondCode', sid)) return h.tooMany(); const x = await byCode(env, b.code, now); if (!x) return fail('code');
    const P = await people(env, x.id), own = P.find(q => q.sid === x.owner), inside = P.some(q => q.sid === sid); if (over(x.info, now)) return fail('ended');
    if (p === '/api/bond/look') return h.json({ metric: x.info.m, start: x.info.s, days: x.info.n, from: own ? own.name : '', n: P.length, max: DUEL.people, full: P.length >= DUEL.people, ...(inside ? { id: x.id } : {}) });
    if (inside) return all({ id: x.id }); const name = cleanName(b.name); if (!name) return fail('name');
    const r = await env.DB.prepare(`INSERT INTO bond_who (mid, bond, sid, name, joined) SELECT ?, id, ?, ?, ? FROM bond WHERE id = ? AND (SELECT COUNT(*) FROM bond_who z WHERE z.bond = bond.id) < ? AND ${ACTIVE} < ? ON CONFLICT DO NOTHING`).bind(rnd(12), sid, name, now, x.id, DUEL.people, sid, now + LATE, DUEL.act).run();
    if (r.meta.changes) return all({ id: x.id }); const Q = await people(env, x.id); return Q.some(q => q.sid === sid) ? all({ id: x.id }) : !Q.length ? fail('code') : fail(Q.length >= DUEL.people ? 'full' : 'act');
  }

  const m = p.match(/^\/api\/bond\/([0-9a-z]{12})(?:\/(name|code|who)(?:\/([0-9a-z]{12}))?)?$/); if (!m) return null; const [, id, what, mid] = m;
  const me = await env.DB.prepare("SELECT b.owner AS owner, b.info AS info FROM bond_who m JOIN bond b ON b.id = m.bond WHERE m.sid = ? AND m.bond = ? AND b.kind = 'duel'").bind(sid, id).first();
  if (!me) return fail('gone'); const owner = me.owner === sid;
  if (!what && M === 'DELETE') { await env.DB.batch(bondWipe(env, sid, id)); return all(); }
  if (what === 'name' && M === 'PUT') { const name = cleanName(b.name); if (!name) return fail('name'); await env.DB.prepare('UPDATE bond_who SET name = ? WHERE sid = ? AND bond = ?').bind(name, sid, id).run(); return all(); }
  if (what === 'code') { if (!owner) return fail('own');
    if (M === 'DELETE') { await env.DB.prepare('DELETE FROM bond_code WHERE bond = ?').bind(id).run(); return all(); }
    if (M === 'POST') { if (!allow('bondNew', sid)) return h.tooMany(); if (over(JSON.parse(me.info), now)) return fail('ended'); const code = rnd(12); await codePut(env, id, sid, await hashOf(code), now).run(); return all({ id, code }); } }
  /* убрать участника: вместе с ним гаснет приглашение, иначе он вернулся бы по тому же коду */
  if (what === 'who' && mid && M === 'DELETE') { if (!owner) return fail('own'); await env.DB.batch([env.DB.prepare('DELETE FROM bond_code WHERE bond = ?').bind(id), env.DB.prepare('DELETE FROM bond_who WHERE mid = ? AND bond = ? AND sid <> ?').bind(mid, id, sid)]); return all(); }
  return null;
}

/* страница приглашения для браузера: /d#<код> */
export const duelPage = rel => invitePage({ k: 'd', title: 'Вызов с другом', og: 'Вызов с другом в NookFit', od: 'Неделя движения вместе', h1: 'Тебя зовут провести неделю вместе',
  lead: 'В приложении видно, что именно увидят друзья: имя, которое ты выберешь, и одно число за день. Без твоего согласия ничего не отправится.',
  how: 'Кнопка не сработала? В приложении открой «Тренировки», меню «⋯», «Вызов с другом», нажми «Есть код» и введи:', none: 'В ссылке нет кода приглашения. Попроси друга прислать её ещё раз.' }, rel);
