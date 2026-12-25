CREATE TABLE IF NOT EXISTS state (id TEXT PRIMARY KEY, json TEXT NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS ai_log (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, mode TEXT, question TEXT, answer TEXT);
CREATE TABLE IF NOT EXISTS users (sub TEXT PRIMARY KEY, email TEXT, name TEXT, mcp TEXT NOT NULL, created INTEGER NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS users_mcp ON users (mcp);
CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, sub TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS state_hist (sid TEXT NOT NULL, updated INTEGER NOT NULL, src TEXT, bucket INTEGER, info TEXT, json TEXT NOT NULL, PRIMARY KEY (sid, updated));
CREATE TABLE IF NOT EXISTS ai_edits (id INTEGER PRIMARY KEY AUTOINCREMENT, sid TEXT NOT NULL, ts INTEGER NOT NULL, tool TEXT, changes TEXT NOT NULL, undone INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS ai_edits_sid ON ai_edits (sid, ts);
/* 6.28: к правке ИИ готовые строки списка (n изменений, lines) и снимок еды на три дня (pics); размер правки для предела на человека */
CREATE TABLE IF NOT EXISTS ai_info (eid INTEGER PRIMARY KEY, sid TEXT NOT NULL, ts INTEGER NOT NULL, n INTEGER NOT NULL, size INTEGER NOT NULL, lines TEXT NOT NULL, pics TEXT);
CREATE INDEX IF NOT EXISTS ai_info_sid ON ai_info (sid, eid);
/* 6.28: где выполнен вход: устройство и время входа; строка 'mcp:<аккаунт>' хранит, когда по адресу MCP обращался ИИ (seen) */
CREATE TABLE IF NOT EXISTS session_info (hash TEXT PRIMARY KEY, sub TEXT NOT NULL, first INTEGER, seen INTEGER, dev TEXT);
CREATE INDEX IF NOT EXISTS sessions_sub ON sessions (sub);
CREATE INDEX IF NOT EXISTS session_info_sub ON session_info (sub);
CREATE INDEX IF NOT EXISTS state_hist_updated ON state_hist (updated);
/* 6.29: отличия между соседними версиями состояния за последние дни: другой телефон получает их вместо всего состояния (src/delta.js) */
CREATE TABLE IF NOT EXISTS state_log (sid TEXT NOT NULL, updated INTEGER NOT NULL, base INTEGER NOT NULL, sum TEXT NOT NULL, ops TEXT NOT NULL, PRIMARY KEY (sid, updated));
/* общие записи без входа: свежая версия приложения (id 'app'), дальше общие справочники */
CREATE TABLE IF NOT EXISTS pub (id TEXT PRIMARY KEY, json TEXT NOT NULL, updated INTEGER NOT NULL);
/* комплексы по ссылке (src/cxlink.js): снимок без данных автора. sid и cx (id комплекса на телефоне автора) нужны для списка своих ссылок и наружу не уходят */
CREATE TABLE IF NOT EXISTS cx_link (code TEXT PRIMARY KEY, sid TEXT NOT NULL, cx TEXT NOT NULL, name TEXT NOT NULL, json TEXT NOT NULL, updated INTEGER NOT NULL, exp INTEGER NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS cx_link_sid ON cx_link (sid, cx);
CREATE INDEX IF NOT EXISTS cx_link_exp ON cx_link (exp);
