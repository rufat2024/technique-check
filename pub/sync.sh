#!/usr/bin/env bash
# Что лежит в открытом репозитории: картинки упражнений, политика и страница из pub/. Больше ничего туда не попадает.
# sync.sh <папка открытого репозитория>
set -euo pipefail
R=$(cd "$(dirname "$0")/.." && pwd) D=$1
test -d "$D/.git"
rm -rf "$D/app"; mkdir -p "$D/app/img"
cp "$R/pub/README.md" "$R/pub/index.html" "$D/"; touch "$D/.nojekyll"
cp "$R/app/privacypolicy.html" "$D/app/"
# картинки, которые приложение качает само (app/cat.js, MEDIA_BASE): анимации, кадры, рисунки и фото упражнений
cp -r "$R/app/img/an" "$R/app/img/at" "$R/app/img/ex" "$D/app/img/"
for p in "$R"/app/img/*/; do if [ -f "$p/0.jpg" ]; then cp -r "${p%/}" "$D/app/img/"; fi; done
# страховка: только страницы и картинки
BAD=$(cd "$D" && find . -path ./.git -prune -o -type f -print | grep -vE '^\./(README\.md|index\.html|\.nojekyll|app/privacypolicy\.html|app/img/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+\.(webp|jpg))$' || true)
if [ -n "$BAD" ]; then echo "Лишнее для открытого репозитория:"; echo "$BAD" | head; exit 1; fi
