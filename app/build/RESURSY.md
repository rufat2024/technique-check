# Реестр прав на ресурсы NookFit

Нужен до платного выпуска (отчёт по 5.20, п. 10). Этот файл в APK не входит; в APK входит короткий список лицензий `app/LICENSES.txt`.
Что значит «Подтверждение»: ссылка или файл, доказывающий право на коммерческое использование (условия на дату создания, лицензия конкретной ревизии).
Колонки «Дата» и «Подтверждение» заполняет Rufat: только у него есть история генерации в Gemini.

## Библиотеки и шрифты

| Ресурс | Где | Лицензия | Текст лицензии | Подтверждение |
|---|---|---|---|---|
| three.js | app/lib/three.module.min.js | MIT | app/lib/three.LICENSE.txt (в APK) | есть |
| MediaPipe Tasks Vision (поза) | vision_bundle.js, wasm/, pose_*.task | Apache 2.0 | LICENSE-mediapipe (с 5.21 копируется в APK, папка check/) | условия моделей Pose Landmarker: сохранить model card на дату выпуска |
| react-body-highlighter (контуры мышц) | app/body.js | MIT, © 2020 GV79 | app/build/LICENSE-react-body-highlighter.txt, с 5.21 также в app/LICENSES.txt (в APK) | есть |
| Шрифты Manrope, Inter, Golos Text, Montserrat, Nunito, Rubik | app/img/fn/ | SIL OFL 1.1 | app/img/fn/LICENSE-*.txt (в APK) | есть |
| Capacitor и плагины | сборка APK | MIT | в node_modules при сборке | есть |
| @capacitor-mlkit/barcode-scanning (сканер штрихкодов, с 5.34) | сборка APK | Apache 2.0; сам сканер Google ML Kit бесплатный, условия Google ML Kit Terms | в node_modules при сборке | есть |

## Данные и модели

| Ресурс | Где | Источник | Права | Подтверждение |
|---|---|---|---|---|
| Фото и описания упражнений | app/img/<упражнение>/0.jpg, 1.jpg; app/lib.js | github.com/yuhonas/free-exercise-db, скрипт app/build/build_library.py | заявлено public domain | нужно: записать ревизию (коммит) репозитория на дату сборки и сохранить его LICENSE |
| Данные о продуктах по штрихкоду (с 5.34) | запрос с телефона к world.openfoodfacts.org, найденное сохраняется в справочник пользователя | Open Food Facts | база ODbL, содержимое Database Contents License; нужна ссылка на источник (есть в карточке позиции: «данные: Open Food Facts (ODbL)») | есть |
| 3D-модели тела | app/img/3d/male.*, female.* | MakeHuman base mesh и targets, скрипт app/build/mh_build.py | CC0 | нужно: записать версию MakeHuman, откуда взяты base.obj и файлы target, сохранить текст CC0 |

## Картинки и анимации (Gemini)

Для каждой: условия использования Google Gemini на дату создания и права на исходные материалы (если в промпт подавались чужие фото — указать). Соответствие упражнения и движения стоит проверить у специалиста.

| Файл | Источник | Дата | Права | Автор | Подтверждение |
|---|---|---|---|---|---|
| img/an/bbbench.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/bbcurl.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/bbrow.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/bbsquat.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/bench.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/bicycle.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/bike.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/bridge.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/bulgarian.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/calf.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/crunch.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/curl.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/deadlift.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/dips.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/fly.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/goblet.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/incline.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/jacks.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/kneepush.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/lateral.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/legraise.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/lunge.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/plank.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/press.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/pullover.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/pullup.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/pushup.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/rdl.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/row.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/shrug.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/skull.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/squat.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/standpress.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/triceps.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/walk.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/x_arnold_dumbbell_press.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/x_bent_over_two_dumbbell_row.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/x_bent_over_two_dumbbell_row_with_palms_in.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/x_concentration_curls.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/x_cross_body_hammer_curl.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/x_decline_dumbbell_bench_press.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/x_decline_dumbbell_flyes.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/x_dumbbell_bench_press_with_neutral_grip.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/x_dumbbell_bicep_curl.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/an/x_dumbbell_clean.webp | Gemini (Nano Banana), промпт из проекта; анимация собрана из кадров | заполнить | условия Google Gemini на дату создания: сохранить скриншот/PDF | Rufat | нет |
| img/bd/ (36 файлов) | фигуры тела: Gemini (Nano Banana) | заполнить | условия Google Gemini на дату создания | Rufat | нет |
| img/cy/ (36 файлов) | значки цикла: Gemini (Nano Banana) | заполнить | условия Google Gemini на дату создания | Rufat | нет |
| img/ic/ (36 файлов) | значки: Gemini (Nano Banana) | заполнить | условия Google Gemini на дату создания | Rufat | нет |
| img/in/ (6 файлов) | картинки близости: Gemini (Nano Banana) | заполнить | условия Google Gemini на дату создания | Rufat | нет |
| img/sp/ (16 файлов) | картинки раздела: Gemini (Nano Banana) | заполнить | условия Google Gemini на дату создания | Rufat | нет |
| img/bn/ (8 файлов) | баннеры: Gemini (Nano Banana) | заполнить | условия Google Gemini на дату создания | Rufat | нет |
| img/ex/ (28 файлов) | кадры упражнений: источник уточнить (вероятно Gemini) | заполнить | условия Google Gemini на дату создания | Rufat | нет |
