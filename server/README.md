# Подход: сервер

Cloudflare Worker + D1: синхронизация данных приложения (`/api/state`) и MCP-сервер для Claude (`/mcp/<PODHOD_TOKEN>`).
Деплой: `.github/workflows/deploy-server.yml`, секреты `CLOUDFLARE_API_TOKEN` и `PODHOD_TOKEN`.
Большое состояние лежит в базе сжатым (`src/pack.js`), копии и журнал правок ИИ за 30 дней чистит ночной запуск (`triggers` в `wrangler.toml`).
Тесты: `npm test`, нужен Node 24 (запросы исполняет встроенный SQLite, `test-db.mjs`).
