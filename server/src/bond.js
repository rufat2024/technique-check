/* ===== Связи людей по приглашению: общее =====
   Кто-то один создаёт связь (таблица bond) и даёт код, другой принимает (bond_who). Вид связи лежит в bond.kind: 'duel' — вызов с другом (duel.js),
   'coach' — живой тренер и ученик (trainer.js). Каждый запрос называет свой вид, поэтому связи одного вида в другой не попадут.
   Аккаунт (sid) и почта наружу не уходят: участник виден под именем, которое сам выбрал. Состояния (таблица state) этот файл не читает. */
import { Buffer } from 'node:buffer';
import { LIMITS } from './rate.js';

/* где скачать приложение: с 6.36 на сайте, до неё сборки лежат только на GitHub. О версии сервер узнаёт, когда файл уже на сайте (apk-podhod.yml) */
export const apkOf = rel => { if (!rel) return ''; const [a, b] = String(rel.ver).split('.').map(Number); return a > 6 || (a === 6 && b >= 36) ? 'https://nookfit.app/apk/nookfit.apk' : /^https:\/\/github\.com\/[\w./-]+$/.test(rel.url) ? rel.url : ''; };

export const DAY = 864e5, NAME_MAX = 24, CODE_DAYS = 7;
const KEEP = 60; /* через сколько дней после конца связь со сроком стирается */
/* попыток ввести код в минуту на человека: общий счёт для всех видов связи */
Object.assign(LIMITS, { bondCode: 15 });

/* 32 знака без похожих друг на друга (нет i, l, o, u): 12 знаков это 60 случайных бит. В базе лежит только отпечаток кода */
const AB = '0123456789abcdefghjkmnpqrstvwxyz';
export const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => AB[b & 31]).join('');
export const codeOf = t => { const c = String(t == null ? '' : t).toLowerCase().replace(/[\s-]/g, '').replace(/o/g, '0').replace(/[il]/g, '1'); return /^[0-9a-hjkmnp-tv-z]{12}$/.test(c) ? c : ''; };
const sha = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
export const hashOf = async c => Buffer.from(await sha('bond:' + c)).toString('hex');
/* номер из метки, которую прислал телефон (key): ответ потерялся, человек нажал ещё раз — это та же запись, а не вторая такая же */
export const idOf = async (...a) => [...await sha('bond-id:' + a.join('|'))].slice(0, 12).map(x => AB[x & 31]).join('');
export const okKey = k => (typeof k === 'string' && /^[0-9a-z]{12}$/.test(k) ? k : '');
export const isO = o => !!o && typeof o === 'object' && !Array.isArray(o);
/* имя для другого человека: одна строка без разметки, невидимых знаков и башен из ударений. Почту не берём: её вписывают по привычке, а видно будет всем.
   Ищем её до обрезки: у длинной почты отрезался хвост со знаком @, и начало адреса уходило друзьям */
export function cleanName(v) {
  if (typeof v !== 'string' || v.length > 400) return ''; if (/[@\uff20\ufe6b]/.test(v)) return '';
  const s = v.replace(/[\p{Cf}\u034f\u115f\u1160\u17b4\u17b5\u2800\u3164\uffa0]/gu, '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029<>]/g, ' ').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).replace(/[\ud800-\udbff]$/, '').trim();
  return /[\p{L}\p{N}]/u.test(s) ? s : '';
}
/* тело запроса объектом; null: слишком длинное или не разобрать */
export async function bodyOf(req, max) { const t = await req.text(); if (t.length > max) return null; try { const b = JSON.parse(t || '{}'); return isO(b) ? b : null; } catch (e) { return null; } }

/* связь вида kind по коду приглашения */
export async function byCode(env, kind, code, now) {
  const c = codeOf(code); if (!c) return null;
  const r = await env.DB.prepare('SELECT b.id AS id, b.info AS info, b.owner AS owner FROM bond_code c JOIN bond b ON b.id = c.bond WHERE c.hash = ? AND c.until > ? AND b.kind = ?').bind(await hashOf(c), now, kind).first();
  return r ? { id: r.id, owner: r.owner, info: JSON.parse(r.info) } : null;
}
/* новый код вместо прежнего; выдаёт только тот, кто создал связь */
export const codePut = (env, id, sid, hash, now) => env.DB.prepare('INSERT INTO bond_code (bond, hash, until) SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM bond WHERE id = ? AND owner = ?) ON CONFLICT(bond) DO UPDATE SET hash = excluded.hash, until = excluded.until').bind(id, hash, now + CODE_DAYS * DAY, id, sid);

/* человек уходит из связи (id) или из всех сразу (удаление аккаунта): его имя и числа стираются, приглашение от него больше не действует.
   Вызов остаётся остальным, хозяином становится тот, кто пришёл раньше. Связь без участников удаляется, числа уходят вместе с участником (CASCADE).
   Связь с тренером без одного из двоих не нужна никому: её целиком стирает trainerWipe */
export function bondWipe(env, sid, id) {
  const q = (s, w, col) => env.DB.prepare(s + ' WHERE ' + w + (id ? ` AND ${col} = ?` : '')).bind(...[sid].concat(id || []));
  return [q('DELETE FROM bond_code', 'bond IN (SELECT id FROM bond WHERE owner = ?)', 'bond'), q('DELETE FROM bond_who', 'sid = ?', 'bond'),
    q('UPDATE bond SET owner = (SELECT w.sid FROM bond_who w WHERE w.bond = bond.id ORDER BY w.joined, w.rowid LIMIT 1)', "kind = 'duel' AND EXISTS (SELECT 1 FROM bond_who w WHERE w.bond = bond.id) AND owner = ?", 'id'),
    q('DELETE FROM bond', 'owner = ?', 'id')];
}
/* ночная чистка: просроченные приглашения и связи, которые давно кончились (until 0 — бессрочная) */
export async function bondNightly(env, now) {
  const r = await env.DB.batch([env.DB.prepare('DELETE FROM bond_code WHERE until < ?').bind(now), env.DB.prepare('DELETE FROM bond WHERE until > 0 AND until < ?').bind(now - KEEP * DAY)]);
  return r[1].meta.changes;
}

/* ---------- страница приглашения для браузера: /<k>#<код> ----------
   Код стоит после решётки: эту часть адреса браузер на сервер не отправляет. Поэтому страница одна для всех, а код вписывает её скрипт, только текстом и только верного вида.
   x: {k, title, og, od, h1, lead, how, none} — готовые тексты из кода сервера, чужого в них не бывает */
const CSS = ':root{--b:#f4f5f8;--t:#1c1f26;--m:#5d6470;--a:#4a57d6}@media(prefers-color-scheme:dark){:root{--b:#0e1013;--t:#eef0f3;--m:#9aa1ab;--a:#a5aeff}}*{box-sizing:border-box}body{margin:0;background:var(--b);color:var(--t);font:16px/1.45 system-ui,sans-serif}main{max-width:560px;margin:0 auto;padding:20px 16px 40px}h1{font-size:1.5rem;line-height:1.2;margin:4px 0 8px}.m{color:var(--m)}.b{display:block;text-align:center;text-decoration:none;background:var(--a);color:var(--b);font-weight:700;border-radius:14px;padding:14px;margin:18px 0}.k{font:700 1.4rem ui-monospace,monospace;user-select:all}a{color:var(--a)}[hidden]{display:none}';
const JS = k => `var c=(location.hash||'').slice(1).toLowerCase().replace(/-/g,'');if(/^[0-9a-hjkmnp-tv-z]{12}$/.test(c)){document.getElementById('k').textContent=c.match(/.{4}/g).join('-');document.getElementById('go').href='nookfit://${k}/'+c;document.getElementById('ok').hidden=false;document.getElementById('no').hidden=true}`;
export function invitePage(x, rel) {
  const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64'), apk = apkOf(rel) ? `<p class="m">Нет приложения? <a href="${apkOf(rel)}" rel="noreferrer">Скачать NookFit для Android</a></p>` : '';
  return new Response(`<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="color-scheme" content="light dark"><title>${x.title} · NookFit</title><meta property="og:title" content="${x.og}"><meta property="og:description" content="${x.od}"><style nonce="${nonce}">${CSS}</style></head><body><main><div class="m"><b>NookFit</b></div><h1>${x.h1}</h1><p class="m">${x.lead}</p><div id="ok" hidden><a class="b" id="go" href="#">Открыть в NookFit</a><p class="m">${x.how}</p><p class="k" id="k"></p></div><p id="no">${x.none}</p>${apk}</main><script nonce="${nonce}">${JS(x.k)}</script></body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`, 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' } });
}
