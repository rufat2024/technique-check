# Проверка техники

Веб-приложение: камера телефона → MediaPipe Pose → цветной скелет (зелёный/жёлтый/красный), счёт повторов и разбор техники для 7 упражнений.

MediaPipe tasks-vision 1.4.0 (Apache-2.0), модели pose_landmarker lite/full.

## Что где лежит

- `index.html` в корне: страница проверки техники по видео (камера или файл, MediaPipe).
- `app/`: приложение-дневник NookFit (тренировки, питание, здоровье), из него собирается APK (`.github/workflows/apk-podhod.yml`).
- `server/`: сервер аккаунтов, синхронизации и MCP (Cloudflare Worker + D1, `.github/workflows/deploy-server.yml`).

## Открытая часть

APK, картинки упражнений и политика конфиденциальности публикуются в открытом репозитории `rufat2024/technique-check`: содержимое собирает `pub/sync.sh`, выкладывают `.github/workflows/pub.yml` и `apk-podhod.yml`.

## Как запустить проверки

- Всё сразу: `node app/tests/full.mjs`.

- Сервер: `cd server && npm ci && npm test` (сам собирает `server/src/data.js` из `app/data.js` и `app/lib.js`).
- Приложение: `npm i playwright@1.63.0 && npx playwright install chromium`, затем из корня `node app/tests/e2e.mjs` (один тест: `ONLY="часть названия" node app/tests/e2e.mjs`). Эти же тесты идут в сборке APK, и APK не собирается, если хоть один упал.
- Android: JUnit-тесты из `app/build/native/test/` запускаются в сборке APK (`testDebugUnitTest`).
