/* Восстановление базы из копии в R2 (src/backup.js). Рабочую базу не трогает: собирает файл SQL для НОВОЙ пустой базы.
     DATA_KEY=… node server/restore.mjs                      последняя законченная копия → restore.sql
     node server/restore.mjs --day 2026-12-27                 последняя копия за день
     node server/restore.mjs --check                          только проверить, файл не писать
   Дальше: npx wrangler d1 create podhod-new, npx wrangler d1 execute podhod-new --remote --file restore.sql, сверить и только потом переключать сервер.
   Нужны Node 24 и доступ к Cloudflare: CLOUDFLARE_API_TOKEN и CLOUDFLARE_ACCOUNT_ID. В restore.sql данные людей: после работы удалить. */
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { Buffer } from 'node:buffer';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { openBuf, SealError } from './src/seal.js';

const q = n => '"' + n.replace(/"/g, '""') + '"', CHUNK = 25000; /* D1 берёт запрос до 100 КБ: длинный текст дописываем частями */
/* get(key) → Buffer. Всё собираем в SQLite: он сам проверит схему, ключи и связи */
export async function load(env, man, get) {
  if (man.v !== 1) throw new Error('Неизвестный вид копии'); const db = new DatabaseSync(':memory:', { enableForeignKeyConstraints: false }); let orphan = 0;
  for (const s of man.schema) db.exec(s);
  for (const [t, T] of Object.entries(man.tables)) { let n = 0;
    for (const p of T.parts) {
      const b = await get(p.key); if (b.length !== p.size || createHash('sha256').update(b).digest('hex') !== p.sum) throw new Error('Кусок копии повреждён: ' + p.key);
      const { cols, rows } = JSON.parse(gunzipSync(man.sealed ? openBuf(env, p.key, b) : b).toString('utf8')), st = db.prepare(`INSERT OR REPLACE INTO ${q(t)} (${cols.map(q).join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`);
      db.exec('BEGIN'); for (const r of rows) st.run(...r); db.exec('COMMIT'); n += rows.length;
    }
    if (n !== T.rows) throw new Error('Строк в копии не столько, сколько записано: ' + t);
  }
  /* связь удалили, пока шла копия: её остатки не нужны. Удаление одной строки может осиротить другую, поэтому по кругу */
  for (;;) { const L = db.prepare('PRAGMA foreign_key_check').all(); if (!L.length) break; for (const x of L) orphan += Number(db.prepare(`DELETE FROM ${q(x.table)} WHERE rowid = ?`).run(x.rowid).changes); }
  const ok = db.prepare('PRAGMA integrity_check').get().integrity_check; if (ok !== 'ok') throw new Error('База из копии не прошла проверку: ' + ok);
  return { db, orphan };
}
const cut = s => { const L = []; for (let i = 0; i < s.length;) { let e = Math.min(s.length, i + CHUNK); if (e < s.length && /[\uD800-\uDBFF]/.test(s[e - 1])) e--; L.push(s.slice(i, e)); i = e; } return L; };
const lit = v => (v === null ? 'NULL' : typeof v === 'string' ? "'" + v.replace(/'/g, "''") + "'" : String(v));
export function* toSql(db, man) {
  for (const s of man.schema) yield s + ';\n';
  for (const t of Object.keys(man.tables)) { const pk = db.prepare(`PRAGMA table_info(${q(t)})`).all().filter(c => c.pk).map(c => c.name); if (!pk.length) throw new Error('Нет первичного ключа: ' + t);
    for (const r of db.prepare(`SELECT * FROM ${q(t)} ORDER BY rowid`).iterate()) {
      /* короткие значения идут сразу, длинные начинаем с пустых и дописываем */
      const cols = Object.keys(r), long = cols.reduce((n, c) => n + (typeof r[c] === 'string' ? r[c].length : 8), 0) > CHUNK ? cols.filter(c => typeof r[c] === 'string' && r[c].length > 1000 && !pk.includes(c)) : [];
      yield `INSERT INTO ${q(t)} (${cols.map(q).join(', ')}) VALUES (${cols.map(c => (long.includes(c) ? "''" : lit(r[c]))).join(', ')});\n`;
      for (const c of long) for (const p of cut(r[c])) yield `UPDATE ${q(t)} SET ${q(c)} = ${q(c)} || ${lit(p)} WHERE ${pk.map(k => `${q(k)} = ${lit(r[k])}`).join(' AND ')};\n`;
    } }
}

async function main() {
  const A = process.argv.slice(2), day = A.includes('--day') ? A[A.indexOf('--day') + 1] : '', acc = process.env.CLOUDFLARE_ACCOUNT_ID || 'e620430c5a63fd08f263e04a1dd04359', tok = process.env.CLOUDFLARE_API_TOKEN;
  if (!tok) throw new Error('Нужен CLOUDFLARE_API_TOKEN с правом Workers R2 Storage'); if (day && !/^\d{4}-\d\d-\d\d$/.test(day)) throw new Error('День пишется так: 2026-12-27');
  const base = `https://api.cloudflare.com/client/v4/accounts/${acc}/r2/buckets/nookfit-backup/objects`, api = async u => { const r = await fetch(u, { headers: { Authorization: 'Bearer ' + tok } }); if (!r.ok) throw new Error('Cloudflare ответил ' + r.status); return r; };
  const get = async k => Buffer.from(await (await api(base + '/' + k.split('/').map(encodeURIComponent).join('/'))).arrayBuffer());
  const keys = []; let cur = ''; do { const j = await (await api(`${base}?prefix=${encodeURIComponent('db/' + day)}&per_page=1000${cur ? '&cursor=' + encodeURIComponent(cur) : ''}`)).json(); keys.push(...j.result.map(o => o.key)); cur = j.result_info && j.result_info.is_truncated ? j.result_info.cursor : ''; } while (cur);
  const last = keys.filter(k => k.endsWith('/manifest.json')).sort().pop(); if (!last) throw new Error('Законченной копии нет');
  const man = JSON.parse((await get(last)).toString('utf8')), { db } = await load({ DATA_KEY: process.env.DATA_KEY }, man, get);
  /* сами числа не печатаем: журнал сборки открыт всем */
  if (A.includes('--check')) { let n = 0; for (const s of toSql(db, man)) n += s.length; console.log(n ? 'Копия ' + last.split('/')[1] + ' читается и собирается в базу' : 'пусто'); return; }
  const f = fs.openSync('restore.sql', 'wx'); for (const s of toSql(db, man)) fs.writeSync(f, s); fs.closeSync(f); console.log('Готово: restore.sql из копии ' + last.split('/')[1]);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(e => { console.error(e instanceof SealError ? e.message + ' Проверь DATA_KEY.' : e.message); process.exitCode = 1; });
