/* 6.35: личные данные в базе зашифрованы (AES-256-GCM). Ключ DATA_KEY лежит в секретах сервера, а не в базе: одна копия базы ничего не даёт.
   Вид строки: «sl1:<отпечаток ключа>:<base64: iv 12 | tag 16 | шифротекст>», первый байт открытого текста 1 — внутри gzip.
   aad — чья это строка (аккаунт или связь): подставить чужую строку на место своей нельзя, она не откроется.
   Ключа нет (тесты, свой сервер без секрета) — пишем как раньше. Читаются все виды: старый текст, gz1: и sl1:.
   Строка не открылась — всегда ошибка, а не пустые данные: иначе поверх настоящих легла бы пустота. */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { Buffer } from 'node:buffer';
import { pack, unpack, unpackBytes, packed, TooBigError, STATE_MAX, ROW_MAX, SMALL } from './pack.js';

export const SEAL = 'sl1:';
export class SealError extends Error { constructor(t) { super('Шифрование: ' + t); this.seal = true; } }
const KEYS = new Map();
/* ключ: 64 шестнадцатеричных знака. Задан, но негоден — ошибка: молча писать открытым текстом нельзя */
function keyOf(env) {
  const s = env && env.DATA_KEY ? String(env.DATA_KEY).trim() : ''; if (!s) return null; let k = KEYS.get(s);
  if (!k) { if (!/^[0-9a-f]{64}$/i.test(s)) throw new SealError('ключ DATA_KEY не похож на ключ.'); const key = Buffer.from(s, 'hex'); k = { key, id: createHash('sha256').update('nookfit-kid:').update(key).digest('hex').slice(0, 8) }; KEYS.set(s, k); }
  return k;
}
export const sealOn = env => !!keyOf(env);
export const sealed = t => typeof t === 'string' && t.startsWith(SEAL);
function close(k, aad, buf, gz) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', k.key, iv); c.setAAD(Buffer.from(String(aad)));
  const ct = [c.update(Buffer.from([gz ? 1 : 0])), c.update(buf), c.final()]; return SEAL + k.id + ':' + Buffer.concat([iv, c.getAuthTag(), ...ct]).toString('base64');
}
function open(env, aad, t) {
  const k = keyOf(env); if (!k) throw new SealError('данные зашифрованы, а ключа у сервера нет.'); if (t.slice(4, 13) !== k.id + ':') throw new SealError('данные закрыты другим ключом.');
  const b = Buffer.from(t.slice(13), 'base64'); let o;
  try { const d = createDecipheriv('aes-256-gcm', k.key, b.subarray(0, 12), { authTagLength: 16 }); d.setAAD(Buffer.from(String(aad))); d.setAuthTag(b.subarray(12, 28)); o = Buffer.concat([d.update(b.subarray(28)), d.final()]); } catch (e) { throw new SealError('строка не открылась.'); }
  return o[0] === 1 ? gunzipSync(o.subarray(1)) : o.subarray(1);
}
/* короткий текст: письмо тренера, строки журнала, почта. Пустое остаётся пустым */
export const sealText = (env, aad, t) => { const k = t ? keyOf(env) : null; return k ? close(k, aad, Buffer.from(String(t)), false) : t; };
export const openText = (env, aad, t) => (sealed(t) ? open(env, aad, t).toString('utf8') : t);
/* состояние и миниатюры: то же, что pack.js, но в шифре. base64 прибавляет треть, поэтому сжимаем раньше, чем шифруем */
export function packFor(env, aad, j, raw = Buffer.from(j)) {
  const k = keyOf(env); if (!k) return pack(j, raw); if (raw.length > STATE_MAX) throw new TooBigError(raw.length);
  let b = raw, gz = false; if (raw.length >= SMALL) { const z = gzipSync(raw, { level: 1 }); if (z.length < raw.length) { b = z; gz = true; } }
  const size = 13 + Math.ceil((b.length + 29) / 3) * 4; if (size > ROW_MAX) throw new TooBigError(raw.length);
  return { text: close(k, aad, b, gz), fill: Math.round(Math.max(raw.length / STATE_MAX, raw.length >= SMALL ? size / ROW_MAX : 0) * 100) };
}
export const unpackBytesFor = (env, aad, t) => (sealed(t) ? open(env, aad, t) : unpackBytes(t));
export const unpackFor = (env, aad, t) => (sealed(t) ? open(env, aad, t).toString('utf8') : unpack(t));
/* кусок копии базы (backup.js): iv 12 | tag 16 | шифротекст, без base64. Ключа нет — как есть, это помечено в манифесте копии */
export function sealBuf(env, aad, buf) { const k = keyOf(env); if (!k) return buf; const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', k.key, iv); c.setAAD(Buffer.from(String(aad))); const ct = Buffer.concat([c.update(buf), c.final()]); return Buffer.concat([iv, c.getAuthTag(), ct]); }
export function openBuf(env, aad, b) {
  const k = keyOf(env); if (!k) throw new SealError('копия зашифрована, а ключа нет.');
  try { const d = createDecipheriv('aes-256-gcm', k.key, b.subarray(0, 12), { authTagLength: 16 }); d.setAAD(Buffer.from(String(aad))); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]); } catch (e) { throw new SealError('кусок копии не открылся.'); }
}
export const boxed = t => sealed(t) || packed(t);

/* адрес MCP сам работает как ключ. В базе лежит его отпечаток (по нему ищем) и он же в шифре (показать человеку): «h:<sha256>:<sl1:…>» */
const mh = t => 'h:' + createHash('sha256').update(String(t)).digest('hex') + ':';
export const mcpPut = (env, sub, tok) => (sealOn(env) ? mh(tok) + sealText(env, 'mcp:' + sub, tok) : tok);
export const mcpGet = (env, sub, v) => (typeof v === 'string' && v.startsWith('h:') ? openText(env, 'mcp:' + sub, v.slice(67)) : v);
/* условие поиска по адресу: старая строка целиком или новая по отпечатку (';' идёт сразу за ':') */
export const mcpFind = tok => { const h = mh(tok); return [tok, h, h.slice(0, -1) + ';']; };

/* ---------- записи, сделанные до 6.35 ----------
   Порция за один вызов: у бесплатного тарифа предел обращений к базе и времени. Зовёт выкладка сервера (/api/seal, пока next не станет null) и ночная чистка.
   Каждая строка: зашифровали, открыли обратно, сверили и только потом заменили, и то если её за это время никто не менял. updated не трогаем: телефонам нечего перекачивать */
const NOT = c => `substr(${c}, 1, 4) <> '${SEAL}'`, FILL = c => `(${c} IS NOT NULL AND ${c} <> '' AND ${NOT(c)})`;
const JOBS = {
  users: { where: `substr(mcp, 1, 2) <> 'h:' OR ${FILL('email')} OR ${FILL('name')}`, cols: 'sub, mcp, email, name', key: ['sub'], was: ['mcp'], make: (env, r) => ({ mcp: r.mcp.startsWith('h:') ? r.mcp : mcpPut(env, r.sub, r.mcp), email: same(env, 'acc:' + r.sub, r.email), name: same(env, 'acc:' + r.sub, r.name) }) },
  state: { where: NOT('json'), cols: 'id, json, updated', key: ['id'], was: ['updated'], make: (env, r, H) => ({ json: big(env, r.id, H.fix(unpack(r.json))) }) },
  state_hist: { where: NOT('json'), cols: 'sid, updated, info, json', key: ['sid', 'updated'], was: [], make: (env, r, H) => { let t = H.fix(unpack(r.json)), info = r.info; if (!/"z":/.test(info || '')) { const s = H.parse(t); if (s && s.photos) { delete s.photos; t = JSON.stringify(s); } info = JSON.stringify({ ...(H.parse(info || '{}') || {}), z: 1 }); } return { json: big(env, r.sid, t), info }; } },
  ai_edits: { where: NOT('changes'), cols: 'id, sid, changes', key: ['id'], was: [], make: (env, r) => ({ changes: same(env, r.sid, r.changes) }) },
  ai_info: { where: `${NOT('lines')} OR ${FILL('pics')}`, cols: 'eid, sid, lines, pics', key: ['eid'], was: [], make: (env, r) => ({ lines: same(env, r.sid, r.lines), pics: same(env, r.sid, r.pics) }) },
  trainer_msg: { where: `${FILL('text')} OR ${FILL('cx')}`, cols: 'id, bond, text, cx', key: ['id'], was: [], make: (env, r) => ({ text: same(env, r.bond, r.text), cx: same(env, r.bond, r.cx) }) },
};
const same = (env, aad, t) => { if (!t || sealed(t)) return t; const s = sealText(env, aad, t); if (openText(env, aad, s) !== t) throw new SealError('проверка не сошлась.'); return s; };
const big = (env, aad, t) => { const s = packFor(env, aad, t).text; if (unpackFor(env, aad, s) !== t) throw new SealError('проверка не сошлась.'); return s; };
/* at: где остановились ({t: номер таблицы, r: rowid}); дальше идём от этого места, а не с начала: чтение каждой строки базы считается в суточный предел. next: null — дошли до конца.
   count: только посчитать, сколько строк ещё открытым текстом */
export async function sealOld(env, H, at = {}, rows = 12, bytes = 2500000) {
  if (!sealOn(env)) return { error: 'no_key' }; const L = Object.entries(JOBS), num = v => Math.max(0, Math.floor(+v) || 0);
  if (at.count) { const left = {}; for (const [t, J] of L) left[t] = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE ${J.where}`).first()).n; return { left }; }
  const out = { done: 0, stuck: 0, next: null }; let q = 0, b = 0, t = num(at.t), r0 = num(at.r);
  /* журнал отличий не переписываем: без него телефон один раз получит состояние целиком */
  if (!t && !r0) await env.DB.prepare(`DELETE FROM state_log WHERE ${NOT('ops')}`).run();
  for (; t < L.length; t++, r0 = 0) {
    const [T, J] = L[t];
    for (;;) {
      if (q >= rows || b >= bytes) { out.next = { t, r: r0 }; return out; }
      const r = await env.DB.prepare(`SELECT rowid AS rid, ${J.cols} FROM ${T} WHERE rowid > ? AND (${J.where}) ORDER BY rowid LIMIT 1`).bind(r0).first(); if (!r) break;
      r0 = r.rid; q++; b += Object.values(r).reduce((n, v) => n + (typeof v === 'string' ? v.length : 0), 0);
      /* строку за это время переписал телефон: она уже в шифре */
      try { const n = J.make(env, r, H), C = Object.keys(n), W = [...J.key, ...J.was]; out.done += (await env.DB.prepare(`UPDATE ${T} SET ${C.map(c => c + ' = ?').join(', ')} WHERE ${W.map(c => c + ' = ?').join(' AND ')}`).bind(...C.map(c => n[c] ?? null), ...W.map(c => r[c])).run()).meta.changes; }
      catch (e) { out.stuck++; console.log('шифрование', T, e.message); }
    }
  }
  return out;
}
