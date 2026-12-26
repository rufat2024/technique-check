/* База для тестов сервера: настоящий SQLite (node:sqlite, Node 24) с интерфейсом D1. schema.sql и все запросы исполняются по-настоящему.
   delay: пауза перед записью, чтобы проверить одновременные запросы; fail: запрос, в котором встретилась эта строка, падает с текстом failText */
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
export function testDb() {
  const db = new DatabaseSync(':memory:'), sql = fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
  /* выкладка исполняет файл каждый раз: второй проход не должен падать */
  db.exec(sql); db.exec(sql);
  const o = { db, delay: 0, fail: '', failText: 'D1_ERROR: сбой базы', queries: 0 };
  const go = q => { if (o.fail && q.sql.includes(o.fail)) throw new Error(o.failText); o.queries++;
    /* предел D1: строка таблицы и значение до 2 000 000 байт */
    if (q.a.reduce((n, x) => n + (typeof x === 'string' ? Buffer.byteLength(x) : 8), 0) > 2e6) throw new Error('D1_ERROR: string or blob too big: SQLITE_TOOBIG');
    const st = db.prepare(q.sql); if (/^\s*(SELECT|WITH)/i.test(q.sql)) return { results: st.all(...q.a).map(r => ({ ...r })), meta: { changes: 0 } };
    const r = st.run(...q.a); return { results: [], meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; };
  const wait = () => (o.delay ? new Promise(r => setTimeout(r, o.delay)) : null);
  const prep = (sql, a = []) => ({ sql, a, bind: (...b) => prep(sql, b), async all() { return go(this); }, async first() { return go(this).results[0] || null; }, async run() { await wait(); return go(this); } });
  o.DB = { prepare: s => prep(s), /* пакет D1 — одна транзакция */
    async batch(L) { await wait(); db.exec('BEGIN'); try { const r = L.map(go); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
  /* open: как прочитать зашифрованное значение (test.mjs с ключом), чтобы проверки видели то же, что без него */
  o.rows = (s, ...a) => db.prepare(s).all(...a).map(r => { const x = { ...r }; if (o.open) for (const k in x) if (typeof x[k] === 'string' && /^(sl1:|h:)/.test(x[k])) x[k] = o.open(x[k], x); return x; }); o.raw = (s, ...a) => db.prepare(s).all(...a).map(r => ({ ...r })); o.one = (s, ...a) => o.rows(s, ...a)[0]; o.run = (s, ...a) => Number(db.prepare(s).run(...a).changes); o.n = (t, w = '1=1', ...a) => o.one(`SELECT COUNT(*) AS n FROM ${t} WHERE ${w}`, ...a).n;
  return o;
}
