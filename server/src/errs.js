/* 6.37: журнал ошибок сервера (таблица errs): день, место, вид и сколько раз. Текст ошибки не пишем: в нём бывает кусок данных человека, а в адресе запроса — ключ MCP.
   Поэтому и журнал Cloudflare (observability) не включён: он сохраняет адреса запросов. Смотреть: GET /api/errs владельцем или таблица errs в панели D1 */
const KNOWN = new Set(['api', 'mcp', 'auth', 'google', 'logout', 'logout-all', 'state', 'delta', 'thumbs', 'versions', 'ai-edits', 'undo', 'cat', 'app', 'latest', 'release', 'me', 'sessions', 'rotate', 'bond', 'trainer', 'support', 'account', 'cxlink', 'cxlinks', 'chat', 'ai', 'seal', 'backup', 'errs', 'k', 'd', 't', 'msg']);
export const ERR_DAYS = 30, GAP = 10000;
export const placeOf = (method, path) => method + ' /' + String(path).split('/').filter(Boolean).slice(0, 5).map(x => (KNOWN.has(x) ? x : '…')).join('/');
export function kindOf(e) {
  const name = e && /^[A-Za-z]{1,40}$/.test(e.name || '') ? e.name : 'Error', code = [...new Set(String((e && e.message) || '').match(/\b(?:D1|SQLITE)_[A-Z_]{2,30}\b/g) || [])].slice(0, 2);
  const fn = /^\s*at (?:async )?([\w$.]{1,40}) \(/m.exec(String((e && e.stack) || '').split('\n').filter(x => /^\s*at /.test(x)).join('\n')); return [name, ...code, fn ? fn[1] : ''].filter(Boolean).join(' ');
}
/* поломка кода или базы, а не отказ с понятным человеку текстом */
export const isBug = e => !!e && (/^(TypeError|RangeError|ReferenceError|SyntaxError|SealError)$/.test(e.name) || !!e.seal || /\b(D1|SQLITE)_/.test(e.message || ''));
/* при сбое падает каждый запрос: одну и ту же ошибку пишем не чаще раза в 10 секунд, остальные копим в счёт */
const HOLD = new Map();
export const errReset = () => HOLD.clear(); /* для тестов */
export async function errPut(env, place, e, now = Date.now()) {
  try {
    const kind = kindOf(e), k = place + ' ' + kind, h = HOLD.get(k) || { ts: 0, n: 0 }; h.n++; HOLD.set(k, h); if (HOLD.size > 200) HOLD.delete(HOLD.keys().next().value);
    if (now - h.ts < GAP) return; const n = h.n; h.n = 0; h.ts = now;
    await env.DB.prepare('INSERT INTO errs (day, place, kind, n, ts) VALUES (?, ?, ?, ?, ?) ON CONFLICT(day, place, kind) DO UPDATE SET n = n + excluded.n, ts = excluded.ts').bind(new Date(now).toISOString().slice(0, 10), place, kind, n, now).run();
  } catch (x) { /* база лежит: записать некуда, ответ человеку это не меняет */ }
}
export const errList = async env => (await env.DB.prepare('SELECT day, place, kind, n, ts FROM errs ORDER BY ts DESC LIMIT 200').all()).results;
export const errNightly = async (env, now) => (await env.DB.prepare('DELETE FROM errs WHERE ts < ?').bind(now - ERR_DAYS * 864e5).run()).meta.changes;
