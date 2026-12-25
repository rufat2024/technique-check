# Подход: сервер

Cloudflare Worker + D1: синхронизация данных приложения (`/api/state`) и MCP-сервер для Claude (`/mcp/<PODHOD_TOKEN>`).
Деплой: `.github/workflows/deploy-server.yml`, секреты `CLOUDFLARE_API_TOKEN` и `PODHOD_TOKEN`.
С версии 6.29 телефон и сервер обмениваются отличиями (`src/delta.js`, `PUT /api/state/delta`, `GET /api/state?dt=1&have=<версия>`): правка в сотню байт не гоняет всё состояние. Прежние запросы работают как раньше, при любом сомнении обмен идёт целиком.

Большое состояние лежит в базе сжатым (`src/pack.js`), копии и журнал правок ИИ за 30 дней чистит ночной запуск (`triggers` в `wrangler.toml`).
Тесты: `npm test`, нужен Node 24 (запросы исполняет встроенный SQLite, `test-db.mjs`).

## Встроенный ИИ (`src/aichat.js`, `/api/chat`)

Отвечает открытая модель Workers AI через привязку `[ai]` в `wrangler.toml`, отдельного ключа нет. Основная модель и запасная с ценами лежат в `MODELS`.
Переменные в `[vars]`: `AI_CHAT=off` выключает, `AI_USER` вопросов на человека в сутки, `AI_DAY` нейронов в сутки на всех (Cloudflare даёт бесплатно 10 000, счёт обнуляется в 00:00 UTC).
Расход лежит в таблице `ai_use` (строка `*` общая), самих вопросов в базе нет: `npx wrangler d1 execute podhod --remote --command "SELECT day, n, neu FROM ai_use WHERE sid='*'"`.
Если выкладка с привязкой не прошла, `deploy-server.yml` выкладывает сервер без неё и пишет предупреждение; `/api/chat` тогда отвечает 503, приложение предлагает своего ИИ.
