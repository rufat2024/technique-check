/* ===== Комплекс по ссылке =====
   Человек со входом отдаёт снимок своего комплекса, другой открывает его по коду: приложение берёт данные (GET /api/cxlink/<код>),
   браузер — готовую страницу (GET /k/<код>). Наружу уходит только снимок: кто его сделал, когда и сколько раз открыли, не говорим.
   Снимок проверяется здесь целиком: незнакомое поле отбрасывается, неверное значение отклоняет запрос. Названия общих упражнений
   берём из своей библиотеки, а не из запроса. Формат тот же, что собирает app/cxlink.js (cxlMake):
   {v:1, name, circ?, circR?, w? (1: веса отданы), items:[{ex, n, sets, reps, rest, ss?, w?, note?}], own?:[{id:'o1', n, t, k, m, m2, eq, lv, p, one?, alt?, tips, bad}]} */
import { Buffer } from 'node:buffer';
import { LIB, MUS, EQUIP } from './data.js';
import { text, EX_PATS } from './check.js';
import { allow } from './rate.js';
import { apkOf } from './bond.js';

const DAY = 864e5;
/* days: срок ссылки, открытие продлевает его заново; max: действующих ссылок у одного человека; size: предел снимка в базе, байт */
export const CXL = { days: 90, max: 30, size: 60000 };
/* 32 знака без похожих друг на друга (нет i, l, o, u): 12 знаков это 60 случайных бит. Набранные o, i, l читаются как 0 и 1 */
const AB = '0123456789abcdefghjkmnpqrstvwxyz', CODE = /^[0-9a-hjkmnp-tv-z]{12}$/;
const newCode = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => AB[b & 31]).join('');
const codeOf = t => { const c = String(t).toLowerCase().replace(/-/g, '').replace(/o/g, '0').replace(/[il]/g, '1'); return CODE.test(c) ? c : ''; };
const show = c => c.match(/.{4}/g).join('-');

/* ---------- проверка снимка ---------- */
const EXM = new Map(LIB.map(e => [e.id, e])), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
export class Bad extends Error {}
const bad = m => { throw new Bad(m); };
const str = (v, max, rows) => (typeof v === 'string' && v.length <= 4000 ? text(max, { name: true, line: rows })(v, '') : '');
const int = (v, lo, hi, p) => (Number.isInteger(v) && v >= lo && v <= hi ? v : bad(p));
const keys = (v, D, min, p) => (Array.isArray(v) && v.length >= min && v.length <= 40 && v.every(k => typeof k === 'string' && own(D, k)) ? [...new Set(v)] : bad(p));
const lines = v => (Array.isArray(v) ? v : []).slice(0, 12).map(x => str(x, 200)).filter(Boolean);
const isO = x => !!x && typeof x === 'object' && !Array.isArray(x);
const kind = e => e.k || (e.t === 'cardio' && e.p === 'bike' ? 'cardio' : 'reps');
function ownEx(x) {
  if (!isO(x) || typeof x.id !== 'string' || !/^o\d{1,2}$/.test(x.id)) bad('own.id'); const n = str(x.n, 60) || bad('own.n');
  if (!['strength', 'cardio', 'core'].includes(x.t)) bad('own.t'); if (!['reps', 'time', 'cardio'].includes(x.k)) bad('own.k');
  const m = keys(x.m, MUS, 1, 'own.m'), o = { id: x.id, n, t: x.t, k: x.k, m, m2: keys(x.m2 || [], MUS, 0, 'own.m2').filter(k => !m.includes(k)), eq: keys(x.eq, EQUIP, 1, 'own.eq'), lv: int(x.lv, 1, 3, 'own.lv'), p: EX_PATS.includes(x.p) ? x.p : 'squat' };
  if (x.k === 'reps') { if (x.one === true) o.one = true; if (x.alt === true) o.alt = true; }
  return { ...o, tips: lines(x.tips), bad: lines(x.bad) };
}
export function cxlClean(b) {
  if (!isO(b) || b.v !== 1) bad('v'); if (!Array.isArray(b.items) || !b.items.length || b.items.length > 60) bad('items'); if (b.own != null && (!Array.isArray(b.own) || b.own.length > 60)) bad('own');
  const O = new Map(); (b.own || []).forEach(x => { const o = ownEx(x); if (O.has(o.id)) bad('own.id'); O.set(o.id, o); });
  const used = new Set(), w = b.w === 1, items = b.items.map(i => {
    if (!isO(i) || typeof i.ex !== 'string') bad('items'); const E = O.get(i.ex) || EXM.get(i.ex); if (!E) bad('ex'); if (O.has(i.ex)) used.add(i.ex);
    const x = { ex: i.ex, n: E.n, sets: int(i.sets, 1, 20, 'sets'), reps: int(i.reps, 1, 600, 'reps'), rest: int(i.rest, 0, 900, 'rest') }, nt = str(i.note, 500, true);
    if (typeof i.ss === 'string' && /^[a-z0-9]{1,12}$/.test(i.ss)) x.ss = i.ss;
    if (w) x.w = typeof i.w === 'number' && i.w >= -300 && i.w <= 500 ? Math.round(i.w * 100) / 100 : bad('w'); if (nt) x.note = nt; return x; });
  const o = { v: 1, name: str(b.name, 80) || 'Комплекс' }; if (b.circ === 1) { o.circ = 1; o.circR = int(b.circR, 10, 900, 'circR'); } if (w) o.w = 1; o.items = items;
  const L = [...O.values()].filter(x => used.has(x.id)); if (L.length) o.own = L; return o;
}

/* ---------- база ---------- */
async function live(env, code) { return code ? env.DB.prepare('SELECT code, json, exp FROM cx_link WHERE code = ? AND exp > ?').bind(code, Date.now()).first() : null; }
/* открыли: срок отсчитывается заново. Пишем не чаще раза в неделю, сбой записи открыть не мешает */
async function opened(env, r) { const now = Date.now(); if (r.exp - now > (CXL.days - 7) * DAY) return; try { await env.DB.prepare('UPDATE cx_link SET exp = ? WHERE code = ? AND exp > ?').bind(now + CXL.days * DAY, r.code, now).run(); } catch (e) {} }
export const linkWipe = (env, sid) => env.DB.prepare('DELETE FROM cx_link WHERE sid = ?').bind(sid);
export async function linkNightly(env, now) { try { return (await env.DB.prepare('DELETE FROM cx_link WHERE exp <= ?').bind(now).run()).meta.changes; } catch (e) { return 'ошибка: ' + e.message; } }

/* ---------- без входа: данные, страница, связь с приложением ---------- */
/* Android открывает https-ссылки сразу в приложении, если сервер назвал отпечаток его подписи (SHA-256 того же ключа, чей SHA-1 записан в
   .github/workflows/apk-podhod.yml). Google Play подписывает своим ключом: при выпуске там его отпечаток нужно дописать сюда */
const APP_LINKS = [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: 'com.rufat.podhod', sha256_cert_fingerprints: ['7C:4D:7F:03:FE:05:69:3C:E0:33:9F:0A:EB:CC:6E:CE:61:A1:8B:65:EF:52:EE:35:DA:89:05:CF:52:A0:97:EF'] } }];
/* h: {json, tooMany, rel} из index.js. null: адрес не наш */
export async function linkOpen(url, req, env, ip, h) {
  const get = req.method === 'GET' || req.method === 'HEAD'; if (!get) return null;
  if (url.pathname === '/.well-known/assetlinks.json') return h.json(APP_LINKS);
  const m = url.pathname.match(/^\/(k|api\/cxlink)\/([^/]{1,60})\/?$/); if (!m) return null; const page = m[1] === 'k';
  if (!allow('open', ip)) return page ? html(429, note1('Слишком много запросов', 'Открой ссылку ещё раз через минуту.')) : h.tooMany();
  let r; try { r = await live(env, codeOf(m[2])); } catch (e) { if (!page) throw e; return html(500, note1('Комплекс не открылся', 'Сервер не ответил. Попробуй ещё раз через минуту.')); } /* человеку в браузере страница, а не JSON */
  if (!r) return page ? html(404, note1('Комплекс не открылся', 'Ссылку закрыли, её срок вышел или в коде опечатка. Попроси прислать новую.')) : h.json({ error: 'not_found', message: 'Ссылку закрыли, её срок вышел или в коде опечатка.' }, 404);
  if (req.method === 'GET') await opened(env, r); const cx = JSON.parse(r.json);
  if (!page) return h.json({ cx }); let rel = null; try { rel = await h.rel(env); } catch (e) {}
  return html(200, view(cx, r.code, rel), cx);
}

/* ---------- со входом: свои ссылки ---------- */
const rowOut = r => ({ code: r.code, cx: r.cx, name: r.name, updated: r.updated, exp: r.exp });
export async function linkMine(url, req, env, sid, h) {
  const p = url.pathname;
  if (p === '/api/cxlinks' && req.method === 'GET') {
    const cx = url.searchParams.get('cx'), L = (await env.DB.prepare(`SELECT code, cx, name, updated, exp${cx ? ', json' : ''} FROM cx_link WHERE sid = ? AND exp > ?${cx ? ' AND cx = ?' : ''} ORDER BY updated DESC`).bind(...[sid, Date.now()].concat(cx ? [cx] : [])).all()).results;
    return h.json({ links: L.map(r => ({ ...rowOut(r), ...(cx ? { link: JSON.parse(r.json) } : {}) })), max: CXL.max });
  }
  /* у комплекса одна ссылка: повторная отправка обновляет снимок, код остаётся прежним */
  if (p === '/api/cxlink' && req.method === 'POST') {
    if (!allow('link', sid)) return h.tooMany(); const big = () => h.json({ error: 'too_big', message: 'Комплекс слишком большой для ссылки. Сократи описания своих упражнений.' }, 413);
    if (+req.headers.get('Content-Length') > CXL.size * 3) return big(); const t = await req.text(); if (t.length > CXL.size * 3) return big();
    let b = null; try { b = JSON.parse(t); } catch (e) {} const cx = isO(b) && typeof b.cx === 'string' && /^[\w-]{1,40}$/.test(b.cx) ? b.cx : ''; if (!cx) return h.json({ error: 'bad_link', field: 'cx', message: 'Комплекс не принят. Обнови приложение и попробуй ещё раз.' }, 400);
    let o; try { o = cxlClean(b.link); } catch (e) { if (!(e instanceof Bad)) throw e; return h.json({ error: 'bad_link', field: e.message, message: e.message === 'ex' ? 'В комплексе есть упражнение, которого сервер ещё не знает. Попробуй позже.' : 'Комплекс не принят. Обнови приложение и попробуй ещё раз.' }, 400); }
    const j = JSON.stringify(o), now = Date.now(); if (Buffer.byteLength(j) > CXL.size) return big();
    /* предел считает сама база в том же запросе: два телефона разом его не обойдут */
    const r = await env.DB.prepare(`INSERT INTO cx_link (code, sid, cx, name, json, updated, exp) SELECT ?, ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM cx_link WHERE sid = ? AND exp > ? AND cx <> ?) < ?
      ON CONFLICT(sid, cx) DO UPDATE SET name = excluded.name, json = excluded.json, updated = excluded.updated, exp = excluded.exp`).bind(newCode(), sid, cx, o.name, j, now, now + CXL.days * DAY, sid, now, cx, CXL.max).run();
    if (!r.meta.changes) return h.json({ error: 'limit', max: CXL.max, message: `Ссылок уже ${CXL.max}, это предел. Закрой ненужные в «Моих ссылках».` }, 409);
    return h.json({ ...rowOut(await env.DB.prepare('SELECT code, cx, name, updated, exp FROM cx_link WHERE sid = ? AND cx = ?').bind(sid, cx).first()), link: o });
  }
  const m = p.match(/^\/api\/cxlink\/([^/]{1,60})$/);
  if (m && req.method === 'DELETE') { const r = await env.DB.prepare('DELETE FROM cx_link WHERE code = ? AND sid = ?').bind(codeOf(m[1]), sid).run(); return r.meta.changes ? h.json({ ok: true }) : h.json({ error: 'not_found', message: 'Этой ссылки уже нет.' }, 404); }
  return null;
}

/* ---------- страница для браузера: без скриптов и внешних файлов, весь текст через esc ---------- */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const num = n => String(n).replace('.', ','), plur = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const secs = s => (s >= 60 && s % 60 === 0 ? s / 60 + ' мин' : s + ' с');
const CSS = ':root{--b:#f4f5f8;--c:#fff;--t:#1c1f26;--m:#5d6470;--l:#e4e6ec;--a:#4a57d6}@media(prefers-color-scheme:dark){:root{--b:#0e1013;--c:#181b20;--t:#eef0f3;--m:#9aa1ab;--l:#2b3038;--a:#a5aeff}}*{box-sizing:border-box}body{margin:0;background:var(--b);color:var(--t);font:16px/1.45 system-ui,sans-serif}main{max-width:560px;margin:0 auto;padding:20px 16px 40px}h1{font-size:1.5rem;line-height:1.2;margin:4px 0}h1,li,p{overflow-wrap:anywhere}.m{color:var(--m);font-size:.9rem}.c{background:var(--c);border:1px solid var(--l);border-radius:18px;padding:4px 16px;margin:16px 0}ol{list-style:none;margin:0;padding:0}ol>li{padding:12px 0;border-top:1px solid var(--l)}ol>li:first-child{border:0}ul{margin:6px 0 0;padding-left:18px}.n{white-space:pre-line;margin-top:4px}.p{display:inline-block;font-size:.8rem;padding:1px 8px;border:1px solid var(--l);border-radius:9px;color:var(--m)}.b{display:block;text-align:center;text-decoration:none;background:var(--a);color:var(--b);font-weight:700;border-radius:14px;padding:14px}.k{font:700 1.2rem ui-monospace,monospace;user-select:all}a{color:var(--a)}';
const list = (h, L) => (L && L.length ? `${h ? `<div class="m">${h}</div>` : ''}<ul class="m">${L.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '');
const note1 = (h, t) => `<h1>${esc(h)}</h1><p class="m">${esc(t)}</p>`;
function html(status, body, cx) {
  const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64'), t = cx ? cx.name : 'NookFit', n = cx ? cx.items.length : 0;
  return new Response(`<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="color-scheme" content="light dark"><title>${esc(t)}${cx ? ' · NookFit' : ''}</title>${cx ? `<meta property="og:title" content="${esc(t)}"><meta property="og:description" content="Комплекс для NookFit: ${n} ${plur(n, 'упражнение', 'упражнения', 'упражнений')}">` : ''}<style nonce="${nonce}">${CSS}</style></head><body><main><div class="m"><b>NookFit</b></div>${body}</main></body></html>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': `default-src 'none'; style-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`, 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' } });
}
/* повторы на одну сторону: то же правило, что perSide в app.js */
const side = e => !!(e.alt || e.id === 'row' || /поперемен|одной рук|одной ног|(отведение|приведение|сгибание|разгибание) ноги/i.test((e.n || '') + ' ' + (e.aka || '')));
function view(cx, code, rel) {
  const O = new Map((cx.own || []).map(o => [o.id, o])), n = cx.items.length;
  const li = cx.items.map(i => { const o = O.get(i.ex), E = o || EXM.get(i.ex) || {}, k = kind(E), L = [k === 'cardio' ? i.reps + ' мин' : `${i.sets} × ${i.reps}${k === 'time' ? ' с' : side(E) ? ' на сторону' : ''}`];
    if (i.w) L.push(i.w < 0 ? `помощь ${num(-i.w)} кг` : num(i.w) + ' кг' + (!side(E) && !E.one && (E.eq || []).includes('db') ? ' ×2' : '')); if (k !== 'cardio' && !cx.circ && i.rest) L.push('отдых ' + secs(i.rest));
    return `<li><b>${esc(i.n)}</b>${o ? ' <span class="p">упражнение автора</span>' : ''}${i.ss && !cx.circ ? ' <span class="p">суперсет</span>' : ''}<div class="m">${esc(L.join(' · '))}</div>${o ? list('', o.tips) + list('Ошибки:', o.bad) : ''}${i.note ? `<div class="m n">Заметка: ${esc(i.note)}</div>` : ''}</li>`; }).join('');
  return `<h1>${esc(cx.name)}</h1><div class="m">${n} ${plur(n, 'упражнение', 'упражнения', 'упражнений')}${cx.circ ? ` · по кругу, отдых после круга ${secs(cx.circR)}` : ''}</div><div class="c"><ol>${li}</ol></div>
<a class="b" href="nookfit://k/${code}">Открыть в NookFit</a><p class="m">Кнопка не сработала? В приложении открой «Тренировки», «Комплексы», «Готовые программы», нажми «Добавить по ссылке» и введи код:</p><p class="k">${show(code)}</p>${apkOf(rel) ? `<p class="m">Нет приложения? <a href="${esc(apkOf(rel))}" rel="noreferrer">Скачать NookFit для Android</a></p>` : ''}`;
}
