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

/* связи людей по приглашению (src/duel.js). kind: 'duel' — вызов на неделю, другим связям свой вид; info: условия; until: когда связь кончается, мс (0 — бессрочно).
   Участник виден другим под случайным mid, его sid наружу не уходит. От кода приглашения хранится только отпечаток. Удаление связи или участника стирает и его числа */
CREATE TABLE IF NOT EXISTS bond (id TEXT PRIMARY KEY, kind TEXT NOT NULL, owner TEXT NOT NULL, info TEXT NOT NULL, created INTEGER NOT NULL, until INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS bond_owner ON bond (owner);
CREATE INDEX IF NOT EXISTS bond_until ON bond (until);
CREATE TABLE IF NOT EXISTS bond_who (mid TEXT PRIMARY KEY, bond TEXT NOT NULL REFERENCES bond(id) ON DELETE CASCADE, sid TEXT NOT NULL, name TEXT NOT NULL, joined INTEGER NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS bond_who_sid ON bond_who (sid, bond);
CREATE INDEX IF NOT EXISTS bond_who_bond ON bond_who (bond);
CREATE TABLE IF NOT EXISTS bond_code (bond TEXT PRIMARY KEY REFERENCES bond(id) ON DELETE CASCADE, hash TEXT NOT NULL, until INTEGER NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS bond_code_hash ON bond_code (hash);
CREATE TABLE IF NOT EXISTS bond_day (mid TEXT NOT NULL REFERENCES bond_who(mid) ON DELETE CASCADE, d TEXT NOT NULL, v INTEGER NOT NULL, PRIMARY KEY (mid, d));
/* 6.33: сколько вопросов человек задал встроенному ИИ за сутки (UTC) и сколько нейронов это стоило; sid '*' — все вместе (src/aichat.js). Самих вопросов здесь нет */
/* согласия на предложения встроенного ИИ: номер занимают до записи, поэтому повтор той же просьбы второй раз не запишется. ids: правки в ai_edits, NULL — ещё пишется */
CREATE TABLE IF NOT EXISTS ai_do (sid TEXT NOT NULL, key TEXT NOT NULL, ts INTEGER NOT NULL, ids TEXT, PRIMARY KEY (sid, key));
CREATE TABLE IF NOT EXISTS ai_use (day TEXT NOT NULL, sid TEXT NOT NULL, n INTEGER NOT NULL, neu REAL NOT NULL, PRIMARY KEY (day, sid));
/* живой тренер и ученик (src/trainer.js): вид связи bond.kind = 'coach', здесь кто есть кто (coach, stud: аккаунты; NULL — приглашение ещё не принято) и что ученик открыл (share: JSON-массив разделов).
   trainer_msg: сообщения и комплексы, stud 1 — от ученика, cx: снимок комплекса, st: ответ ученика на него; живут 90 дней. trainer_look: когда тренер смотрел (k: l — список, c — карточка).
   trainer_ban: sid закрыл приглашения от who. Удаление связи стирает всё, кроме trainer_ban */
CREATE TABLE IF NOT EXISTS trainer_link (bond TEXT PRIMARY KEY REFERENCES bond(id) ON DELETE CASCADE, coach TEXT, stud TEXT, share TEXT NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS trainer_link_pair ON trainer_link (coach, stud);
CREATE INDEX IF NOT EXISTS trainer_link_stud ON trainer_link (stud);
CREATE TABLE IF NOT EXISTS trainer_msg (id TEXT PRIMARY KEY, bond TEXT NOT NULL REFERENCES bond(id) ON DELETE CASCADE, stud INTEGER NOT NULL, ts INTEGER NOT NULL, text TEXT NOT NULL, cx TEXT, name TEXT NOT NULL, n INTEGER NOT NULL, st TEXT NOT NULL, seen INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS trainer_msg_bond ON trainer_msg (bond, ts);
CREATE INDEX IF NOT EXISTS trainer_msg_ts ON trainer_msg (ts);
CREATE TABLE IF NOT EXISTS trainer_look (bond TEXT NOT NULL REFERENCES bond(id) ON DELETE CASCADE, ts INTEGER NOT NULL, k TEXT NOT NULL, PRIMARY KEY (bond, ts, k));
CREATE INDEX IF NOT EXISTS trainer_look_ts ON trainer_look (ts);
CREATE TABLE IF NOT EXISTS trainer_ban (id TEXT PRIMARY KEY, sid TEXT NOT NULL, who TEXT NOT NULL, name TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS trainer_ban_pair ON trainer_ban (sid, who);
CREATE INDEX IF NOT EXISTS trainer_ban_who ON trainer_ban (who);
/* 6.35: сообщения в техподдержку (src/support.js). text, log и ans в шифре. cid — номер от телефона: повтор отправки не создаёт второе сообщение */
CREATE TABLE IF NOT EXISTS support (n INTEGER PRIMARY KEY AUTOINCREMENT, sid TEXT NOT NULL, cid TEXT NOT NULL, ts INTEGER NOT NULL, kind TEXT NOT NULL, ver TEXT NOT NULL, text TEXT NOT NULL, log TEXT, ans TEXT, st TEXT NOT NULL, seen INTEGER NOT NULL, issue INTEGER, gh INTEGER NOT NULL, dt INTEGER);
CREATE UNIQUE INDEX IF NOT EXISTS support_cid ON support (sid, cid);
CREATE INDEX IF NOT EXISTS support_ts ON support (ts);
/* 6.37: журнал ошибок сервера (src/errs.js): только место, вид и счёт, без текста и без аккаунта */
CREATE TABLE IF NOT EXISTS errs (day TEXT NOT NULL, place TEXT NOT NULL, kind TEXT NOT NULL, n INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (day, place, kind));
