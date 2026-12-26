/* 6.37: копия всей базы в R2 (привязка BAK, хранилище nookfit-backup), отдельно от D1: базу удалили или испортили, а копия цела.
   Одна копия — папка db/<время>/: куски <таблица>-<номер> (JSON → gzip → шифр ключом DATA_KEY, aad — имя куска) и manifest.json. Манифест пишется последним:
   нет его — копия не закончена, для восстановления она не годится. Восстановить: server/restore.mjs.
   Чтение идёт порциями, а люди в это время пишут: строка попадёт старой или новой, сироту без связи restore.mjs отбросит */
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { sealBuf, sealOn } from './seal.js';

export const BAK_DAYS = 14, BAK_CRON = '47 1 * * *';
const PAGE = 3e6, ROWS = 500;
/* журнал отличий не копируем: без него телефон один раз получит состояние целиком */
const SKIP = new Set(['state_log']), OWN = /^(sqlite_|_cf_|d1_)/, q = n => '"' + n.replace(/"/g, '""') + '"';
const sum = b => createHash('sha256').update(b).digest('hex');

export async function backup(env, now) {
  if (!env.BAK) return { error: 'no_bucket' };
  const all = (await env.DB.prepare('SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY rowid').all()).results.filter(x => x.sql && !OWN.test(x.tbl_name));
  const dir = `db/${new Date(now).toISOString().slice(0, 19).replace(/:/g, '-')}/`, out = { v: 1, at: now, sealed: sealOn(env), schema: all.map(x => x.sql), tables: {} };
  for (const { name: t } of all.filter(x => x.type === 'table' && !SKIP.has(x.name))) {
    const T = out.tables[t] = { rows: 0, parts: [] }, one = await env.DB.prepare(`SELECT * FROM ${q(t)} LIMIT 1`).first(); if (!one) continue;
    const cols = Object.keys(one), size = cols.map(c => `COALESCE(LENGTH(${q(c)}), 0)`).join(' + ');
    for (let at = 0; ;) {
      /* сначала только размеры: строка бывает до 2 МБ, а памяти у сервера 128 */
      const L = (await env.DB.prepare(`SELECT rowid AS r, ${size} AS n FROM ${q(t)} WHERE rowid > ? ORDER BY rowid LIMIT ${ROWS}`).bind(at).all()).results; if (!L.length) break;
      let n = 0, to = L[0].r; for (const x of L) { n += x.n; if (n > PAGE && x !== L[0]) break; to = x.r; }
      const rows = (await env.DB.prepare(`SELECT ${cols.map(q).join(', ')} FROM ${q(t)} WHERE rowid > ? AND rowid <= ? ORDER BY rowid`).bind(at, to).all()).results; at = to; if (!rows.length) continue;
      const key = `${dir}${t}-${String(T.parts.length + 1).padStart(5, '0')}`, body = sealBuf(env, key, gzipSync(Buffer.from(JSON.stringify({ cols, rows: rows.map(r => cols.map(c => r[c])) })), { level: 1 }));
      await env.BAK.put(key, body); T.rows += rows.length; T.parts.push({ key, size: body.length, sum: sum(body) });
    }
  }
  await env.BAK.put(dir + 'manifest.json', JSON.stringify(out));
  /* старые стираем только после удачной новой: если копии перестали получаться, последние останутся */
  const old = await prune(env, now), parts = Object.values(out.tables).flatMap(x => x.parts);
  return { ok: true, dir, sealed: out.sealed, parts: parts.length, bytes: parts.reduce((n, x) => n + x.size, 0), old };
}
async function prune(env, now) {
  const last = new Date(now - BAK_DAYS * 864e5).toISOString().slice(0, 19).replace(/:/g, '-'); let n = 0, cursor;
  const del = []; do { const r = await env.BAK.list({ prefix: 'db/', cursor }); for (const o of r.objects) if (o.key.split('/')[1] < last) del.push(o.key); cursor = r.truncated ? r.cursor : null; } while (cursor);
  for (; n < del.length; n += 1000) await env.BAK.delete(del.slice(n, n + 1000)); return del.length;
}
