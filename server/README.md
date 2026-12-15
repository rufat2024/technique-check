# Подход: сервер

Cloudflare Worker + D1: синхронизация данных приложения (`/api/state`) и MCP-сервер для Claude (`/mcp/<PODHOD_TOKEN>`).
Деплой: `.github/workflows/deploy-server.yml`, секреты `CLOUDFLARE_API_TOKEN` и `PODHOD_TOKEN`.
