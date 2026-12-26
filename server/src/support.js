/* 6.35: сообщения в техподдержку. Текст и журнал лежат в базе в шифре (seal.js), читает их только владелец приложения.
   GitHub получает номер, вид, версию и «журнал приложен» (support-issues.mjs, задание support.yml): текста человека в issue не бывает.
   st: '' открыто, 'done' решено, 'del' человек удалил сам (строка пустая, живёт до ночной чистки, чтобы дневной предел нельзя было обойти). gh: 1 — issue закрыт, dt: когда ответили или решили */
import { sealText, openText, packFor, unpackFor } from './seal.js';
import { allow } from './rate.js';
export const SUP = { day: 5, all: 100, text: 2000, log: 400000, ans: 1500, keep: 365, done: 90, list: 30 };
const DAY = 864e5, KIND = ['bug', 'idea', 'ask', 'other'], aad = sid => 'sup:' + sid;
const line = (t, n) => String(t == null ? '' : t).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n);
/* владелец: старое подключение по токену или вход Google с почтой из секрета OWNER_EMAIL (почта в базе только подтверждённая) */
export async function supOwner(env, who) {
  if (who.sid === 'main') return true; const m = String(env.OWNER_EMAIL || '').trim().toLowerCase(); if (!m || !who.sub) return false;
  const u = await env.DB.prepare('SELECT email FROM users WHERE sub = ?').bind(who.sub).first(); return !!(u && u.email) && String(openText(env, 'acc:' + who.sub, u.email)).trim().toLowerCase() === m;
}
const out = (env, r) => ({ n: r.n, ts: r.ts, kind: r.kind, ver: r.ver || undefined, text: openText(env, aad(r.sid), r.text) || '', log: !!r.lg, ans: r.ans ? openText(env, aad(r.sid), r.ans) : '', done: r.st === 'done' });
const COL = 'n, sid, ts, kind, ver, text, log IS NOT NULL AS lg, ans, st, seen, issue';
export async function supportApi(url, req, env, who, h) {
  const p = url.pathname, M = req.method, db = (q, ...a) => env.DB.prepare(q).bind(...a), now = Date.now(), fail = (s, e, m) => h.json({ error: e, message: m }, s), body = async () => { const b = await req.json().catch(() => null); return b && typeof b === 'object' ? b : {}; };
  if (p === '/api/support' && M === 'POST') {
    if (!allow('link', who.sid)) return h.tooMany(); if (+req.headers.get('Content-Length') > SUP.log * 4) return fail(413, 'big', 'Журнал слишком большой. Отправь без него.');
    const b = await body(), text = line(b.text, SUP.text), cid = /^[\w-]{6,40}$/.test(b.cid) ? b.cid : null, log = typeof b.log === 'string' && b.log ? b.log : null;
    if (text.length < 5) return fail(400, 'text', 'Напиши хотя бы пару слов.'); if (!cid) return fail(400, 'cid', 'Обнови приложение и попробуй ещё раз.'); if (log && log.length > SUP.log) return fail(413, 'big', 'Журнал слишком большой. Отправь без него.');
    /* ответ потерялся, телефон повторил: это то же сообщение */
    const was = await db('SELECT n FROM support WHERE sid = ? AND cid = ?', who.sid, cid).first(); if (was) return h.json({ ok: true, n: was.n });
    const c = await db('SELECT COUNT(*) AS a, SUM(CASE WHEN sid = ? THEN 1 ELSE 0 END) AS m FROM support WHERE ts > ?', who.sid, now - DAY).first();
    if ((c.m || 0) >= SUP.day) return fail(429, 'day', 'На сегодня сообщений достаточно. Напиши завтра.'); if (c.a >= SUP.all) return fail(429, 'all', 'Сегодня слишком много обращений. Попробуй завтра.');
    await db('INSERT INTO support (sid, cid, ts, kind, ver, text, log, st, seen, gh) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 0) ON CONFLICT(sid, cid) DO NOTHING', who.sid, cid, now, KIND.includes(b.kind) ? b.kind : 'other', /^\d{1,3}(\.\d{1,3}){1,2}$/.test(b.ver) ? b.ver : '', sealText(env, aad(who.sid), text), log ? packFor(env, aad(who.sid), log).text : null, '').run();
    return h.json({ ok: true, n: (await db('SELECT n FROM support WHERE sid = ? AND cid = ?', who.sid, cid).first()).n });
  }
  if (p === '/api/support' && M === 'GET') {
    const own = await supOwner(env, who), open = own ? (await db("SELECT COUNT(*) AS n FROM support WHERE st = '' AND ans IS NULL").first()).n : undefined;
    if (url.searchParams.get('brief') === '1') return h.json({ un: (await db("SELECT COUNT(*) AS n FROM support WHERE sid = ? AND seen = 0 AND st <> 'del'", who.sid).first()).n, owner: own || undefined, open });
    const L = (await db(`SELECT ${COL} FROM support WHERE sid = ? AND st <> 'del' ORDER BY n DESC LIMIT ${SUP.list}`, who.sid).all()).results; if (L.some(r => !r.seen)) await db('UPDATE support SET seen = 1 WHERE sid = ? AND seen = 0', who.sid).run();
    return h.json({ mine: L.map(r => ({ ...out(env, r), fresh: r.seen ? undefined : true })), owner: own || undefined, open });
  }
  /* задание GitHub (support.yml): что завести и что закрыть. Только номер, вид и версия */
  if (p === '/api/support/feed') {
    if (who.sid !== 'main') return fail(403, 'forbidden', 'Нет доступа.');
    if (M === 'GET') return h.json({ items: (await db("SELECT n, kind, ver, log IS NOT NULL AS log, issue, st FROM support WHERE (issue IS NULL AND st = '') OR (issue IS NOT NULL AND gh = 0) ORDER BY (issue IS NOT NULL AND st = ''), n LIMIT 1000").all()).results.map(r => ({ ...r, log: !!r.log })) });
    if (M === 'POST') { const b = await body(), n = +b.n; if (!Number.isInteger(n)) return fail(400, 'n', 'Нужен номер.');
      if (Number.isInteger(b.issue) && b.issue > 0) await db('UPDATE support SET issue = ? WHERE n = ? AND issue IS NULL', b.issue, n).run();
      if (b.closed) await db("UPDATE support SET gh = 1, dt = CASE WHEN st = '' THEN ? ELSE dt END, st = CASE WHEN st = '' THEN 'done' ELSE st END WHERE n = ?", now, n).run(); return h.json({ ok: true }); }
  }
  if (p === '/api/support/all' && M === 'GET') { if (!(await supOwner(env, who))) return fail(403, 'forbidden', 'Нет доступа.');
    return h.json({ all: (await db(`SELECT ${COL} FROM support WHERE st <> 'del' ORDER BY st = 'done', n DESC LIMIT 100`).all()).results.map(r => { try { return { ...out(env, r), issue: r.issue || undefined }; } catch (e) { return { n: r.n, ts: r.ts, kind: r.kind, text: 'Не открылось: ' + e.message, ans: '', done: r.st === 'done' }; } }) }); }
  const m = /^\/api\/support\/(\d{1,9})(\/log)?$/.exec(p); if (!m) return null; const n = +m[1];
  if (!m[2] && M === 'DELETE') { const r = await db("UPDATE support SET text = '', log = NULL, ans = NULL, st = 'del', seen = 1 WHERE n = ? AND sid = ? AND st <> 'del'", n, who.sid).run(); return r.meta.changes ? h.json({ ok: true }) : fail(404, 'not_found', 'Этого обращения уже нет.'); }
  if (!(await supOwner(env, who))) return fail(403, 'forbidden', 'Нет доступа.');
  const r = await db("SELECT * FROM support WHERE n = ? AND st <> 'del'", n).first(); if (!r) return fail(404, 'not_found', 'Человек удалил это обращение.');
  if (m[2] && M === 'GET') return r.log ? h.json({ log: unpackFor(env, aad(r.sid), r.log) }) : fail(404, 'no_log', 'Журнала нет.');
  if (!m[2] && M === 'POST') { const b = await body(), a = b.ans == null ? null : line(b.ans, SUP.ans);
    if (a) await db('UPDATE support SET ans = ?, seen = 0, dt = ? WHERE n = ?', sealText(env, aad(r.sid), a), now, n).run();
    /* вернули в работу: закрытый issue не открываем, он мог быть закрыт вместе с исправлением */
    if (typeof b.done === 'boolean') await db('UPDATE support SET st = ?, dt = ? WHERE n = ?', b.done ? 'done' : '', now, n).run(); return h.json({ ok: true }); }
  return null;
}
/* аккаунт удалён: от обращения с открытым issue остаётся пустая строка без хозяина, пока задание его не закроет */
export const supportWipe = (env, sid) => [env.DB.prepare("UPDATE support SET sid = 'x' || n, cid = 'x', text = '', log = NULL, ans = NULL, st = 'del', seen = 1 WHERE sid = ? AND issue IS NOT NULL AND gh = 0").bind(sid), env.DB.prepare('DELETE FROM support WHERE sid = ?').bind(sid)];
export async function supportNightly(env, now) { try { return (await env.DB.prepare("DELETE FROM support WHERE ts < ? OR (st = 'done' AND COALESCE(dt, ts) < ? AND (issue IS NULL OR gh = 1)) OR (st = 'del' AND ts < ? AND (issue IS NULL OR gh = 1))").bind(now - SUP.keep * DAY, now - SUP.done * DAY, now - DAY).run()).meta.changes; } catch (e) { return 'ошибка: ' + e.message; } }
