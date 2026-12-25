# Подход: сервер

Cloudflare Worker + D1: синхронизация данных приложения (`/api/state`) и MCP-сервер для Claude (`/mcp/<PODHOD_TOKEN>`).
Деплой: `.github/workflows/deploy-server.yml`, секреты `CLOUDFLARE_API_TOKEN` и `PODHOD_TOKEN`.
С версии 6.29 телефон и сервер обмениваются отличиями (`src/delta.js`, `PUT /api/state/delta`, `GET /api/state?dt=1&have=<версия>`): правка в сотню байт не гоняет всё состояние. Прежние запросы работают как раньше, при любом сомнении обмен идёт целиком.

Комплекс по ссылке (`src/cxlink.js`, таблица `cx_link`): `POST /api/cxlink` создаёт или обновляет ссылку, `GET /api/cxlinks` и `DELETE /api/cxlink/<код>` для своих, `GET /api/cxlink/<код>` и страница `/k/<код>` открыты без входа. `/.well-known/assetlinks.json` связывает эти ссылки с приложением Android: сменится ключ подписи, сменить и отпечаток.

Большое состояние лежит в базе сжатым (`src/pack.js`), копии и журнал правок ИИ за 30 дней чистит ночной запуск (`triggers` в `wrangler.toml`).
Тесты: `npm test`, нужен Node 24 (запросы исполняет встроенный SQLite, `test-db.mjs`).
