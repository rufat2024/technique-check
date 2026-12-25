/* ===== Приглашения и «Вызов с другом» =====
   Связь людей по приглашению (таблицы bond…): кто-то один создаёт её и даёт код, остальные принимают. Вид связи лежит в bond.kind, условия — в bond.info.
   Сейчас вид один, 'duel': вызов на неделю. Другому виду (режим тренера) подойдут те же код, участники, выход и чистка; каждый запрос ниже
   называет свой вид, поэтому связи другого вида в вызовы не попадут.
   Что видят участники: имя, которое человек выбрал для этого вызова, и одно целое число за день. Аккаунт (sid) и почта наружу не уходят, вместо них
   случайный mid, свой в каждом вызове. Когда человек присылал числа, тоже не говорим. Состояния (таблица state) этот файл не читает вовсе:
   числа считает телефон самого участника, сервер проверяет границы, даты и участие. */
import { Buffer } from 'node:buffer';
import { allow, LIMITS } from './rate.js';

const DAY = 864e5, HOUR = 36e5;
/* people: участников в вызове; act: идущих вызовов у человека; code: сколько дней живёт приглашение; keep: через сколько дней после конца вызов стирается */
export const DUEL = { people: 5, act: 5, days: 7, code: 7, keep: 60, name: 24 };
/* показатель → наибольшее правдоподобное число за день: тренировки, минуты активности, шаги, был ли день с движением */
export const DUEL_MAX = { wo: 5, min: 1440, st: 100000, mv: 1 };
/* запросов в минуту на человека: все по вызовам, новые вызовы и приглашения, попытки ввести код */
Object.assign(LIMITS, { bond: 40, bondNew: 6, bondCode: 15 });

/* 32 знака без похожих друг на друга (нет i, l, o, u): 12 знаков это 60 случайных бит. В базе лежит только отпечаток кода */
const AB = '0123456789abcdefghjkmnpqrstvwxyz';
const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => AB[b & 31]).join('');
const codeOf = t => { const c = String(t == null ? '' : t).toLowerCase().replace(/[\s-]/g, '').replace(/o/g, '0').replace(/[il]/g, '1'); return /^[0-9a-hjkmnp-tv-z]{12}$/.test(c) ? c : ''; };
const hashOf = async c => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('bond:' + c))).toString('hex');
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
const isO = o => !!o && typeof o === 'object' && !Array.isArray(o);
/* имя для друзей: одна строка без разметки, невидимых знаков и башен из ударений. Почту не берём: её вписывают по привычке, а видно будет всем.
   Ищем её до обрезки: у длинной почты отрезался хвост со знаком @, и начало адреса уходило друзьям */
function cleanName(v) {
  if (typeof v !== 'string' || v.length > 400) return ''; if (/[@\uff20\ufe6b]/.test(v)) return '';
  const s = v.replace(/[\p{Cf}\u034f\u115f\u1160\u17b4\u17b5\u2800\u3164\uffa0]/gu, '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029<>]/g, ' ').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim().slice(0, DUEL.name).replace(/[\ud800-\udbff]$/, '').trim();
  return /[\p{L}\p{N}]/u.test(s) ? s : '';
}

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
/* вызов по коду приглашения */
async function byCode(env, code, now) {
  const c = codeOf(code); if (!c) return null;
  const r = await env.DB.prepare("SELECT b.id AS id, b.info AS info, b.owner AS owner FROM bond_code c JOIN bond b ON b.id = c.bond WHERE c.hash = ? AND c.until > ? AND b.kind = 'duel'").bind(await hashOf(c), now).first();
  return r ? { id: r.id, owner: r.owner, info: JSON.parse(r.info) } : null;
}
const ACTIVE = "(SELECT COUNT(*) FROM bond_who x JOIN bond y ON y.id = x.bond WHERE x.sid = ? AND y.kind = 'duel' AND y.until > ?)";
const people = (env, id) => env.DB.prepare('SELECT sid, name FROM bond_who WHERE bond = ?').bind(id).all().then(r => r.results);

/* ---------- выход ---------- */
/* человек уходит из связи (id) или из всех сразу (удаление аккаунта): его имя и числа стираются, приглашение от него больше не действует.
   Вызов остаётся остальным, хозяином становится тот, кто пришёл раньше. Связь без участников удаляется, числа уходят вместе с участником (CASCADE) */
export function bondWipe(env, sid, id) {
  const q = (s, w, col) => env.DB.prepare(s + ' WHERE ' + w + (id ? ` AND ${col} = ?` : '')).bind(...[sid].concat(id || []));
  return [q('DELETE FROM bond_code', 'bond IN (SELECT id FROM bond WHERE owner = ?)', 'bond'), q('DELETE FROM bond_who', 'sid = ?', 'bond'),
    q('UPDATE bond SET owner = (SELECT w.sid FROM bond_who w WHERE w.bond = bond.id ORDER BY w.joined, w.rowid LIMIT 1)', "kind = 'duel' AND EXISTS (SELECT 1 FROM bond_who w WHERE w.bond = bond.id) AND owner = ?", 'id'),
    q('DELETE FROM bond', 'owner = ?', 'id')];
}
/* ночная чистка: просроченные приглашения и связи, которые давно кончились (until 0 — бессрочная) */
export async function bondNightly(env, now) {
  const r = await env.DB.batch([env.DB.prepare('DELETE FROM bond_code WHERE until < ?').bind(now), env.DB.prepare('DELETE FROM bond WHERE until > 0 AND until < ?').bind(now - DUEL.keep * DAY)]);
  return r[1].meta.changes;
}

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
const codePut = (env, id, sid, hash, now) => env.DB.prepare('INSERT INTO bond_code (bond, hash, until) SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM bond WHERE id = ? AND owner = ?) ON CONFLICT(bond) DO UPDATE SET hash = excluded.hash, until = excluded.until').bind(id, hash, now + DUEL.code * DAY, id, sid);
/* номер вызова из метки, которую прислал телефон (key): ответ потерялся, человек нажал ещё раз — это тот же вызов, а не второй такой же */
const idOf = async (...a) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('bond-id:' + a.join('|'))))].slice(0, 12).map(x => AB[x & 31]).join('');

/* h: {json, tooMany} из index.js. sid: кто вошёл */
export async function bondApi(url, req, env, sid, h) {
  const p = url.pathname, M = req.method, now = Date.now(), fail = k => h.json({ error: k, message: ERR[k][1] }, ERR[k][0]);
  if (!allow('bond', sid)) return h.tooMany();
  const all = async (more = {}) => h.json({ ...more, bonds: await list(env, sid, now) });
  if (p === '/api/bond' && M === 'GET') return all();
  let b = {}; if (M === 'POST' || M === 'PUT') { const t = await req.text(); if (t.length > 8000) return fail('bad'); try { b = JSON.parse(t || '{}'); } catch (e) { b = null; } if (!isO(b)) return fail('bad'); }
  if (p === '/api/bond/days' && M === 'PUT') { const skip = await putDays(env, sid, b, now); return skip ? all({ skip }) : fail('bad'); }

  if (p === '/api/bond' && M === 'POST') {
    if (!allow('bondNew', sid)) return h.tooMany();
    if (typeof b.metric !== 'string' || !Object.prototype.hasOwnProperty.call(DUEL_MAX, b.metric) || !okTz(b.tz)) return fail('bad'); const name = cleanName(b.name); if (!name) return fail('name');
    const td = ymd(now + b.tz * 6e4); if (!okDate(b.start) || !(b.start === td || (b.start > td && b.start <= shift(td, 7) && new Date(b.start + 'T00:00:00Z').getUTCDay() === 1))) return fail('start');
    const key = typeof b.key === 'string' && /^[0-9a-z]{12}$/.test(b.key) ? b.key : '', id = key ? await idOf(sid, key, b.metric, b.start) : rnd(12), code = rnd(12), info = { m: b.metric, s: b.start, n: DUEL.days };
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

/* ---------- страница приглашения для браузера: /d#<код> ----------
   Код стоит после решётки: эту часть адреса браузер на сервер не отправляет. Поэтому страница одна для всех, а код вписывает её скрипт, только текстом и только верного вида */
const CSS = ':root{--b:#f4f5f8;--t:#1c1f26;--m:#5d6470;--a:#4a57d6}@media(prefers-color-scheme:dark){:root{--b:#0e1013;--t:#eef0f3;--m:#9aa1ab;--a:#a5aeff}}*{box-sizing:border-box}body{margin:0;background:var(--b);color:var(--t);font:16px/1.45 system-ui,sans-serif}main{max-width:560px;margin:0 auto;padding:20px 16px 40px}h1{font-size:1.5rem;line-height:1.2;margin:4px 0 8px}.m{color:var(--m)}.b{display:block;text-align:center;text-decoration:none;background:var(--a);color:var(--b);font-weight:700;border-radius:14px;padding:14px;margin:18px 0}.k{font:700 1.4rem ui-monospace,monospace;user-select:all}a{color:var(--a)}[hidden]{display:none}';
const JS = "var c=(location.hash||'').slice(1).toLowerCase().replace(/-/g,'');if(/^[0-9a-hjkmnp-tv-z]{12}$/.test(c)){document.getElementById('k').textContent=c.match(/.{4}/g).join('-');document.getElementById('go').href='nookfit://d/'+c;document.getElementById('ok').hidden=false;document.getElementById('no').hidden=true}";
export function duelPage(rel) {
  const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64'), apk = rel && /^https:\/\/github\.com\/[\w./-]+$/.test(rel.url) ? `<p class="m">Нет приложения? <a href="${rel.url}" rel="noreferrer">Скачать NookFit для Android</a></p>` : '';
  return new Response(`<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="color-scheme" content="light dark"><title>Вызов с другом · NookFit</title><meta property="og:title" content="Вызов с другом в NookFit"><meta property="og:description" content="Неделя движения вместе"><style nonce="${nonce}">${CSS}</style></head><body><main><div class="m"><b>NookFit</b></div><h1>Тебя зовут провести неделю вместе</h1><p class="m">В приложении видно, что именно увидят друзья: имя, которое ты выберешь, и одно число за день. Без твоего согласия ничего не отправится.</p><div id="ok" hidden><a class="b" id="go" href="#">Открыть в NookFit</a><p class="m">Кнопка не сработала? В приложении открой «Тренировки», меню «⋯», «Вызов с другом», нажми «Есть код» и введи:</p><p class="k" id="k"></p></div><p id="no">В ссылке нет кода приглашения. Попроси друга прислать её ещё раз.</p>${apk}</main><script nonce="${nonce}">${JS}</script></body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`, 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' } });
}
