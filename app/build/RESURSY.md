# Реестр прав на ресурсы NookFit

Нужен до платного выпуска (отчёт по 5.20, п. 10). Этот файл в APK не входит; в APK входит короткий список лицензий `app/LICENSES.txt`.
Что значит «Подтверждение»: ссылка или файл, доказывающий право на коммерческое использование (условия на дату создания, лицензия конкретной ревизии).
Колонки «Дата» и «Подтверждение» заполняет Rufat: только у него есть история генерации в Gemini.

## Библиотеки и шрифты

| Ресурс | Где | Лицензия | Текст лицензии | Подтверждение |
|---|---|---|---|---|
| three.js | app/lib/three.module.min.js | MIT | app/lib/three.LICENSE.txt (с 6.30 3D в APK не входит) | есть |
| MediaPipe Tasks Vision (поза) | vision_bundle.js, wasm/, pose_*.task | Apache 2.0 | LICENSE-mediapipe (с 5.21 копируется в APK, папка check/) | условия моделей Pose Landmarker: сохранить model card на дату выпуска |
| react-body-highlighter (контуры мышц) | app/body.js | MIT, © 2020 GV79 | app/build/LICENSE-react-body-highlighter.txt, с 5.21 также в app/LICENSES.txt (в APK) | есть |
| Шрифты Manrope, Inter, Golos Text, Montserrat, Nunito, Rubik | app/img/fn/ | SIL OFL 1.1 | app/img/fn/LICENSE-*.txt (в APK) | есть |
| Capacitor и плагины | сборка APK | у каждого своя, список и тексты собирает app/build/licenses.mjs | LICENSES.txt внутри APK (с 6.29) | есть |
| @capacitor-mlkit/barcode-scanning (сканер штрихкодов, с 5.34) | сборка APK | Apache 2.0; сам сканер Google ML Kit бесплатный, условия Google ML Kit Terms | в node_modules при сборке | есть |

## Данные и модели

| Ресурс | Где | Источник | Права | Подтверждение |
|---|---|---|---|---|
| Фото и описания упражнений | app/img/<упражнение>/0.jpg, 1.jpg (с 6.30 в APK только видимые на экране, app/build/photos.mjs); app/lib.js | github.com/yuhonas/free-exercise-db, скрипт app/build/build_library.py | заявлено public domain | нужно: записать ревизию (коммит) репозитория на дату сборки и сохранить его LICENSE |
| Данные о продуктах по штрихкоду (с 5.34) | запрос с телефона к world.openfoodfacts.org, найденное сохраняется в справочник пользователя | Open Food Facts | база ODbL, содержимое Database Contents License; нужна ссылка на источник (есть в карточке позиции: «данные: Open Food Facts (ODbL)») | есть |
| 3D-модели тела | app/img/3d/male.*, female.* (с 6.30 не в APK) | MakeHuman base mesh и targets, скрипт app/build/mh_build.py | CC0 | нужно: записать версию MakeHuman, откуда взяты base.obj и файлы target, сохранить текст CC0 |

## Картинки и анимации

Таблицу строит `node app/build/resursy.mjs` по содержимому app/img (раньше в ней было 45 анимаций из 437); тест не пропускает сборку, если таблица отстала. Руками заполняются только «Дата создания» и «Подтверждение», пересборка их сохраняет.
Для картинок Gemini подтверждение: условия использования Google Gemini на дату создания (скриншот или PDF) и права на исходные материалы, если в промпт подавались чужие фото. Соответствие упражнения и движения стоит проверить у специалиста.

<!-- таблица: начало (строит resursy.mjs) -->

Папки и группы (всего анимаций 437, у каждой неподвижный кадр в img/at/; фото упражнений 430):

| Что | Описание | Источник | В проекте с | Дата создания | Подтверждение |
|---|---|---|---|---|---|
| img/<упражнение>/ (папок 430, по 2 фото) | фото упражнений | github.com/yuhonas/free-exercise-db, заявлено public domain | 2026-12-15 | заполнить | нет |
| img/bd/ (файлов 36) | фигуры тела | Gemini (Nano Banana) | 2026-12-16 | заполнить | нет |
| img/cy/ (файлов 36) | значки цикла | Gemini (Nano Banana) | 2026-12-16 | заполнить | нет |
| img/ic/ (файлов 37) | значки | Gemini (Nano Banana) | 2026-12-16 | заполнить | нет |
| img/in/ (файлов 6) | картинки близости | Gemini (Nano Banana) | 2026-12-17 | заполнить | нет |
| img/sp/ (файлов 16) | картинки раздела | Gemini (Nano Banana) | 2026-12-16 | заполнить | нет |
| img/bn/ (файлов 8) | баннеры | Gemini (Nano Banana) | 2026-12-16 | заполнить | нет |
| img/ex/ (файлов 28) | кадры упражнений | источник уточнить (вероятно Gemini) | 2026-12-16 | заполнить | нет |
| img/eq/ (файлов 1) | фото инвентаря | источник уточнить | 2026-12-23 | заполнить | нет |

Анимации: Gemini (Nano Banana), промпт из проекта, собраны из кадров; автор Rufat. Кадр img/at/ того же имени сделан из анимации (an_thumbs.py).

| Анимация | В проекте с | Дата создания | Подтверждение |
|---|---|---|---|
| img/an/bbbench.webp | 2026-12-21 | заполнить | нет |
| img/an/bbcurl.webp | 2026-12-21 | заполнить | нет |
| img/an/bbrow.webp | 2026-12-21 | заполнить | нет |
| img/an/bbsquat.webp | 2026-12-21 | заполнить | нет |
| img/an/bench.webp | 2026-12-16 | заполнить | нет |
| img/an/bicycle.webp | 2026-12-21 | заполнить | нет |
| img/an/bike.webp | 2026-12-16 | заполнить | нет |
| img/an/bridge.webp | 2026-12-21 | заполнить | нет |
| img/an/bulgarian.webp | 2026-12-21 | заполнить | нет |
| img/an/calf.webp | 2026-12-21 | заполнить | нет |
| img/an/crunch.webp | 2026-12-21 | заполнить | нет |
| img/an/curl.webp | 2026-12-16 | заполнить | нет |
| img/an/deadlift.webp | 2026-12-21 | заполнить | нет |
| img/an/dips.webp | 2026-12-21 | заполнить | нет |
| img/an/fly.webp | 2026-12-21 | заполнить | нет |
| img/an/gchin.webp | 2026-12-23 | заполнить | нет |
| img/an/gdips.webp | 2026-12-23 | заполнить | нет |
| img/an/goblet.webp | 2026-12-21 | заполнить | нет |
| img/an/gpull.webp | 2026-12-23 | заполнить | нет |
| img/an/hammer.webp | 2026-12-24 | заполнить | нет |
| img/an/hipthrust.webp | 2026-12-24 | заполнить | нет |
| img/an/incline.webp | 2026-12-21 | заполнить | нет |
| img/an/jacks.webp | 2026-12-21 | заполнить | нет |
| img/an/kneepush.webp | 2026-12-21 | заполнить | нет |
| img/an/lateral.webp | 2026-12-21 | заполнить | нет |
| img/an/legraise.webp | 2026-12-21 | заполнить | нет |
| img/an/lunge.webp | 2026-12-21 | заполнить | нет |
| img/an/plank.webp | 2026-12-21 | заполнить | нет |
| img/an/press.webp | 2026-12-16 | заполнить | нет |
| img/an/pullover.webp | 2026-12-21 | заполнить | нет |
| img/an/pullup.webp | 2026-12-21 | заполнить | нет |
| img/an/pushup.webp | 2026-12-21 | заполнить | нет |
| img/an/rdl.webp | 2026-12-16 | заполнить | нет |
| img/an/row.webp | 2026-12-16 | заполнить | нет |
| img/an/shrug.webp | 2026-12-21 | заполнить | нет |
| img/an/skull.webp | 2026-12-21 | заполнить | нет |
| img/an/squat.webp | 2026-12-21 | заполнить | нет |
| img/an/standpress.webp | 2026-12-21 | заполнить | нет |
| img/an/triceps.webp | 2026-12-16 | заполнить | нет |
| img/an/walk.webp | 2026-12-21 | заполнить | нет |
| img/an/x_3_4_sit_up.webp | 2026-12-23 | заполнить | нет |
| img/an/x_ab_roller.webp | 2026-12-23 | заполнить | нет |
| img/an/x_alternate_hammer_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_alternate_heel_touchers.webp | 2026-12-23 | заполнить | нет |
| img/an/x_alternate_incline_dumbbell_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_alternating_deltoid_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_alternating_floor_press.webp | 2026-12-24 | заполнить | нет |
| img/an/x_alternating_kettlebell_press.webp | 2026-12-24 | заполнить | нет |
| img/an/x_alternating_kettlebell_row.webp | 2026-12-24 | заполнить | нет |
| img/an/x_alternating_renegade_row.webp | 2026-12-24 | заполнить | нет |
| img/an/x_arnold_dumbbell_press.webp | 2026-12-21 | заполнить | нет |
| img/an/x_around_the_worlds.webp | 2026-12-23 | заполнить | нет |
| img/an/x_back_flyes_with_bands.webp | 2026-12-24 | заполнить | нет |
| img/an/x_ball_leg_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_band_assisted_pull_up.webp | 2026-12-23 | заполнить | нет |
| img/an/x_band_good_morning.webp | 2026-12-24 | заполнить | нет |
| img/an/x_band_good_morning_pull_through.webp | 2026-12-24 | заполнить | нет |
| img/an/x_band_hip_adductions.webp | 2026-12-24 | заполнить | нет |
| img/an/x_band_pull_apart.webp | 2026-12-23 | заполнить | нет |
| img/an/x_band_skull_crusher.webp | 2026-12-24 | заполнить | нет |
| img/an/x_barbell_ab_rollout.webp | 2026-12-23 | заполнить | нет |
| img/an/x_barbell_ab_rollout_on_knees.webp | 2026-12-23 | заполнить | нет |
| img/an/x_barbell_curls_lying_against_an_incline.webp | 2026-12-23 | заполнить | нет |
| img/an/x_barbell_full_squat.webp | 2026-12-23 | заполнить | нет |
| img/an/x_barbell_glute_bridge.webp | 2026-12-23 | заполнить | нет |
| img/an/x_barbell_hack_squat.webp | 2026-12-23 | заполнить | нет |
| img/an/x_barbell_incline_bench_press___medium_grip.webp | 2026-12-23 | заполнить | нет |
| img/an/x_barbell_lunge.webp | 2026-12-23 | заполнить | нет |
| img/an/x_barbell_rear_delt_row.webp | 2026-12-23 | заполнить | нет |
| img/an/x_barbell_seated_calf_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_barbell_shoulder_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_barbell_shrug.webp | 2026-12-23 | заполнить | нет |
| img/an/x_barbell_shrug_behind_the_back.webp | 2026-12-23 | заполнить | нет |
| img/an/x_barbell_side_bend.webp | 2026-12-23 | заполнить | нет |
| img/an/x_barbell_side_split_squat.webp | 2026-12-23 | заполнить | нет |
| img/an/x_barbell_squat_to_a_bench.webp | 2026-12-23 | заполнить | нет |
| img/an/x_barbell_step_ups.webp | 2026-12-23 | заполнить | нет |
| img/an/x_barbell_walking_lunge.webp | 2026-12-23 | заполнить | нет |
| img/an/x_bench_jump.webp | 2026-12-23 | заполнить | нет |
| img/an/x_bench_press_with_bands.webp | 2026-12-24 | заполнить | нет |
| img/an/x_bent_arm_barbell_pullover.webp | 2026-12-23 | заполнить | нет |
| img/an/x_bent_arm_dumbbell_pullover.webp | 2026-12-23 | заполнить | нет |
| img/an/x_bent_knee_hip_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_bent_over_dumbbell_rear_delt_raise_with_head_on_bench.webp | 2026-12-23 | заполнить | нет |
| img/an/x_bent_over_low_pulley_side_lateral.webp | 2026-12-24 | заполнить | нет |
| img/an/x_bent_over_one_arm_long_bar_row.webp | 2026-12-23 | заполнить | нет |
| img/an/x_bent_over_two_arm_long_bar_row.webp | 2026-12-23 | заполнить | нет |
| img/an/x_bent_over_two_dumbbell_row.webp | 2026-12-21 | заполнить | нет |
| img/an/x_bent_over_two_dumbbell_row_with_palms_in.webp | 2026-12-21 | заполнить | нет |
| img/an/x_bicycling.webp | 2026-12-24 | заполнить | нет |
| img/an/x_body_tricep_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_body_up.webp | 2026-12-24 | заполнить | нет |
| img/an/x_bodyweight_walking_lunge.webp | 2026-12-23 | заполнить | нет |
| img/an/x_bottoms_up.webp | 2026-12-24 | заполнить | нет |
| img/an/x_box_squat.webp | 2026-12-23 | заполнить | нет |
| img/an/x_burpees.webp | 2026-12-23 | заполнить | нет |
| img/an/x_butt_ups.webp | 2026-12-23 | заполнить | нет |
| img/an/x_cable_hammer_curls_rope_attachment.webp | 2026-12-23 | заполнить | нет |
| img/an/x_cable_hip_adduction.webp | 2026-12-24 | заполнить | нет |
| img/an/x_cable_internal_rotation.webp | 2026-12-24 | заполнить | нет |
| img/an/x_cable_lying_triceps_extension.webp | 2026-12-24 | заполнить | нет |
| img/an/x_cable_one_arm_tricep_extension.webp | 2026-12-24 | заполнить | нет |
| img/an/x_cable_preacher_curl.webp | 2026-12-24 | заполнить | нет |
| img/an/x_cable_rear_delt_fly.webp | 2026-12-23 | заполнить | нет |
| img/an/x_cable_reverse_crunch.webp | 2026-12-24 | заполнить | нет |
| img/an/x_cable_rope_overhead_triceps_extension.webp | 2026-12-23 | заполнить | нет |
| img/an/x_cable_rope_rear_delt_rows.webp | 2026-12-24 | заполнить | нет |
| img/an/x_cable_seated_crunch.webp | 2026-12-24 | заполнить | нет |
| img/an/x_cable_shoulder_press.webp | 2026-12-24 | заполнить | нет |
| img/an/x_cable_shrugs.webp | 2026-12-24 | заполнить | нет |
| img/an/x_cable_wrist_curl.webp | 2026-12-24 | заполнить | нет |
| img/an/x_calf_press_on_the_leg_press_machine.webp | 2026-12-24 | заполнить | нет |
| img/an/x_calf_raise_on_a_dumbbell.webp | 2026-12-24 | заполнить | нет |
| img/an/x_calf_raises_with_bands.webp | 2026-12-24 | заполнить | нет |
| img/an/x_chin_up.webp | 2026-12-23 | заполнить | нет |
| img/an/x_clean_and_jerk.webp | 2026-12-23 | заполнить | нет |
| img/an/x_clean_and_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_close_grip_barbell_bench_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_close_grip_dumbbell_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_close_grip_ez_bar_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_close_grip_ez_bar_press.webp | 2026-12-24 | заполнить | нет |
| img/an/x_close_grip_standing_barbell_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_cocoons.webp | 2026-12-24 | заполнить | нет |
| img/an/x_concentration_curls.webp | 2026-12-21 | заполнить | нет |
| img/an/x_cross_body_crunch.webp | 2026-12-23 | заполнить | нет |
| img/an/x_cross_body_hammer_curl.webp | 2026-12-21 | заполнить | нет |
| img/an/x_cross_over_with_bands.webp | 2026-12-24 | заполнить | нет |
| img/an/x_crunch_hands_overhead.webp | 2026-12-23 | заполнить | нет |
| img/an/x_crunch_legs_on_exercise_ball.webp | 2026-12-24 | заполнить | нет |
| img/an/x_cuban_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_dead_bug.webp | 2026-12-23 | заполнить | нет |
| img/an/x_decline_barbell_bench_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_decline_crunch.webp | 2026-12-23 | заполнить | нет |
| img/an/x_decline_dumbbell_bench_press.webp | 2026-12-21 | заполнить | нет |
| img/an/x_decline_dumbbell_flyes.webp | 2026-12-21 | заполнить | нет |
| img/an/x_decline_dumbbell_triceps_extension.webp | 2026-12-23 | заполнить | нет |
| img/an/x_decline_ez_bar_triceps_extension.webp | 2026-12-24 | заполнить | нет |
| img/an/x_decline_oblique_crunch.webp | 2026-12-24 | заполнить | нет |
| img/an/x_decline_push_up.webp | 2026-12-23 | заполнить | нет |
| img/an/x_decline_reverse_crunch.webp | 2026-12-24 | заполнить | нет |
| img/an/x_deficit_deadlift.webp | 2026-12-23 | заполнить | нет |
| img/an/x_dip_machine.webp | 2026-12-23 | заполнить | нет |
| img/an/x_dips_triceps_version.webp | 2026-12-24 | заполнить | нет |
| img/an/x_double_kettlebell_push_press.webp | 2026-12-24 | заполнить | нет |
| img/an/x_double_leg_butt_kick.webp | 2026-12-24 | заполнить | нет |
| img/an/x_drag_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_dumbbell_bench_press_with_neutral_grip.webp | 2026-12-21 | заполнить | нет |
| img/an/x_dumbbell_bicep_curl.webp | 2026-12-21 | заполнить | нет |
| img/an/x_dumbbell_clean.webp | 2026-12-21 | заполнить | нет |
| img/an/x_dumbbell_floor_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_dumbbell_incline_row.webp | 2026-12-23 | заполнить | нет |
| img/an/x_dumbbell_lying_rear_lateral_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_dumbbell_one_arm_shoulder_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_dumbbell_one_arm_triceps_extension.webp | 2026-12-23 | заполнить | нет |
| img/an/x_dumbbell_one_arm_upright_row.webp | 2026-12-23 | заполнить | нет |
| img/an/x_dumbbell_prone_incline_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_dumbbell_rear_lunge.webp | 2026-12-23 | заполнить | нет |
| img/an/x_dumbbell_scaption.webp | 2026-12-23 | заполнить | нет |
| img/an/x_dumbbell_seated_one_leg_calf_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_dumbbell_shoulder_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_dumbbell_side_bend.webp | 2026-12-23 | заполнить | нет |
| img/an/x_dumbbell_squat.webp | 2026-12-23 | заполнить | нет |
| img/an/x_dumbbell_squat_to_a_bench.webp | 2026-12-23 | заполнить | нет |
| img/an/x_dumbbell_step_ups.webp | 2026-12-23 | заполнить | нет |
| img/an/x_elbow_to_knee.webp | 2026-12-23 | заполнить | нет |
| img/an/x_elevated_back_lunge.webp | 2026-12-23 | заполнить | нет |
| img/an/x_exercise_ball_crunch.webp | 2026-12-23 | заполнить | нет |
| img/an/x_exercise_ball_pull_in.webp | 2026-12-24 | заполнить | нет |
| img/an/x_external_rotation.webp | 2026-12-23 | заполнить | нет |
| img/an/x_external_rotation_with_band.webp | 2026-12-24 | заполнить | нет |
| img/an/x_external_rotation_with_cable.webp | 2026-12-24 | заполнить | нет |
| img/an/x_ez_bar_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_ez_bar_skullcrusher.webp | 2026-12-23 | заполнить | нет |
| img/an/x_farmers_walk.webp | 2026-12-23 | заполнить | нет |
| img/an/x_flat_bench_cable_flyes.webp | 2026-12-24 | заполнить | нет |
| img/an/x_flat_bench_leg_pull_in.webp | 2026-12-23 | заполнить | нет |
| img/an/x_floor_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_flutter_kicks.webp | 2026-12-23 | заполнить | нет |
| img/an/x_freehand_jump_squat.webp | 2026-12-23 | заполнить | нет |
| img/an/x_frog_hops.webp | 2026-12-24 | заполнить | нет |
| img/an/x_frog_sit_ups.webp | 2026-12-24 | заполнить | нет |
| img/an/x_front_cable_raise.webp | 2026-12-24 | заполнить | нет |
| img/an/x_front_dumbbell_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_front_incline_dumbbell_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_front_squat_clean_grip.webp | 2026-12-23 | заполнить | нет |
| img/an/x_front_squats_with_two_kettlebells.webp | 2026-12-23 | заполнить | нет |
| img/an/x_front_two_dumbbell_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_glute_ham_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_glute_kickback.webp | 2026-12-23 | заполнить | нет |
| img/an/x_gorilla_chin_crunch.webp | 2026-12-24 | заполнить | нет |
| img/an/x_hammer_grip_incline_db_bench_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_handstand_push_ups.webp | 2026-12-24 | заполнить | нет |
| img/an/x_hang_clean.webp | 2026-12-23 | заполнить | нет |
| img/an/x_hanging_leg_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_hanging_pike.webp | 2026-12-23 | заполнить | нет |
| img/an/x_high_cable_curls.webp | 2026-12-24 | заполнить | нет |
| img/an/x_hip_extension_with_bands.webp | 2026-12-24 | заполнить | нет |
| img/an/x_hip_flexion_with_band.webp | 2026-12-24 | заполнить | нет |
| img/an/x_hip_lift_with_band.webp | 2026-12-23 | заполнить | нет |
| img/an/x_hyperextensions_with_no_hyperextension_bench.webp | 2026-12-23 | заполнить | нет |
| img/an/x_inchworm.webp | 2026-12-24 | заполнить | нет |
| img/an/x_incline_barbell_triceps_extension.webp | 2026-12-23 | заполнить | нет |
| img/an/x_incline_bench_pull.webp | 2026-12-23 | заполнить | нет |
| img/an/x_incline_cable_flye.webp | 2026-12-24 | заполнить | нет |
| img/an/x_incline_dumbbell_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_incline_dumbbell_flyes.webp | 2026-12-23 | заполнить | нет |
| img/an/x_incline_dumbbell_flyes_with_a_twist.webp | 2026-12-23 | заполнить | нет |
| img/an/x_incline_hammer_curls.webp | 2026-12-23 | заполнить | нет |
| img/an/x_incline_inner_biceps_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_incline_push_up_close_grip.webp | 2026-12-23 | заполнить | нет |
| img/an/x_incline_push_up_medium.webp | 2026-12-23 | заполнить | нет |
| img/an/x_incline_push_up_wide.webp | 2026-12-24 | заполнить | нет |
| img/an/x_internal_rotation_with_band.webp | 2026-12-24 | заполнить | нет |
| img/an/x_inverted_row.webp | 2026-12-23 | заполнить | нет |
| img/an/x_isometric_chest_squeezes.webp | 2026-12-24 | заполнить | нет |
| img/an/x_isometric_wipers.webp | 2026-12-23 | заполнить | нет |
| img/an/x_jackknife_sit_up.webp | 2026-12-23 | заполнить | нет |
| img/an/x_jm_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_kettlebell_arnold_press.webp | 2026-12-24 | заполнить | нет |
| img/an/x_kettlebell_figure_8.webp | 2026-12-24 | заполнить | нет |
| img/an/x_kettlebell_halo.webp | 2026-12-23 | заполнить | нет |
| img/an/x_kettlebell_one_legged_deadlift.webp | 2026-12-23 | заполнить | нет |
| img/an/x_kettlebell_pistol_squat.webp | 2026-12-24 | заполнить | нет |
| img/an/x_kettlebell_seated_press.webp | 2026-12-24 | заполнить | нет |
| img/an/x_kettlebell_sumo_high_pull.webp | 2026-12-23 | заполнить | нет |
| img/an/x_kettlebell_thruster.webp | 2026-12-23 | заполнить | нет |
| img/an/x_kettlebell_turkish_get_up_squat_style.webp | 2026-12-23 | заполнить | нет |
| img/an/x_kettlebell_windmill.webp | 2026-12-23 | заполнить | нет |
| img/an/x_knee_tuck_jump.webp | 2026-12-23 | заполнить | нет |
| img/an/x_kneeling_high_pulley_row.webp | 2026-12-24 | заполнить | нет |
| img/an/x_landmine_180s.webp | 2026-12-24 | заполнить | нет |
| img/an/x_lateral_bound.webp | 2026-12-24 | заполнить | нет |
| img/an/x_lateral_raise_with_bands.webp | 2026-12-23 | заполнить | нет |
| img/an/x_leg_lift.webp | 2026-12-24 | заполнить | нет |
| img/an/x_leg_pull_in.webp | 2026-12-23 | заполнить | нет |
| img/an/x_leverage_decline_chest_press.webp | 2026-12-24 | заполнить | нет |
| img/an/x_leverage_high_row.webp | 2026-12-24 | заполнить | нет |
| img/an/x_leverage_incline_chest_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_low_cable_crossover.webp | 2026-12-23 | заполнить | нет |
| img/an/x_lunge_pass_through.webp | 2026-12-23 | заполнить | нет |
| img/an/x_lying_cable_curl.webp | 2026-12-24 | заполнить | нет |
| img/an/x_lying_close_grip_barbell_triceps_extension_behind_the_head.webp | 2026-12-23 | заполнить | нет |
| img/an/x_lying_close_grip_barbell_triceps_press_to_chin.webp | 2026-12-23 | заполнить | нет |
| img/an/x_lying_one_arm_lateral_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_lying_rear_delt_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_lying_supine_dumbbell_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_lying_t_bar_row.webp | 2026-12-23 | заполнить | нет |
| img/an/x_lying_triceps_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_abd.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_abmach.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_add.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_armpull.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_cablecrunch.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_cablecurl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_cablelat.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_cablerow.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_calf.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_chest.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_cross.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_dips.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_ellip.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_facepull.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_fly.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_hack.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_hyper.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_kickback.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_kneeraise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_latclose.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_latpull.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_legcurl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_legcurlsit.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_legext.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_legpress.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_pushdown.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_pushrope.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_revfly.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_row.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_rower.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_run.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_shoulder.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_smbench.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_smpress.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_smsquat.webp | 2026-12-23 | заполнить | нет |
| img/an/x_m_treadwalk.webp | 2026-12-23 | заполнить | нет |
| img/an/x_machine_bicep_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_machine_triceps_extension.webp | 2026-12-23 | заполнить | нет |
| img/an/x_middle_back_shrug.webp | 2026-12-24 | заполнить | нет |
| img/an/x_mixed_grip_chin.webp | 2026-12-24 | заполнить | нет |
| img/an/x_monster_walk.webp | 2026-12-23 | заполнить | нет |
| img/an/x_mountain_climbers.webp | 2026-12-23 | заполнить | нет |
| img/an/x_narrow_stance_leg_press.webp | 2026-12-24 | заполнить | нет |
| img/an/x_narrow_stance_squats.webp | 2026-12-23 | заполнить | нет |
| img/an/x_natural_glute_ham_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_oblique_crunches___on_the_floor.webp | 2026-12-23 | заполнить | нет |
| img/an/x_one_arm_dumbbell_bench_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_one_arm_dumbbell_preacher_curl.webp | 2026-12-24 | заполнить | нет |
| img/an/x_one_arm_flat_bench_dumbbell_flye.webp | 2026-12-24 | заполнить | нет |
| img/an/x_one_arm_incline_lateral_raise.webp | 2026-12-24 | заполнить | нет |
| img/an/x_one_arm_kettlebell_clean.webp | 2026-12-23 | заполнить | нет |
| img/an/x_one_arm_kettlebell_clean_and_jerk.webp | 2026-12-24 | заполнить | нет |
| img/an/x_one_arm_kettlebell_floor_press.webp | 2026-12-24 | заполнить | нет |
| img/an/x_one_arm_kettlebell_push_press.webp | 2026-12-24 | заполнить | нет |
| img/an/x_one_arm_kettlebell_row.webp | 2026-12-23 | заполнить | нет |
| img/an/x_one_arm_kettlebell_snatch.webp | 2026-12-24 | заполнить | нет |
| img/an/x_one_arm_kettlebell_swings.webp | 2026-12-23 | заполнить | нет |
| img/an/x_one_arm_lat_pulldown.webp | 2026-12-24 | заполнить | нет |
| img/an/x_one_arm_overhead_kettlebell_squats.webp | 2026-12-24 | заполнить | нет |
| img/an/x_one_arm_side_laterals.webp | 2026-12-23 | заполнить | нет |
| img/an/x_overhead_squat.webp | 2026-12-23 | заполнить | нет |
| img/an/x_pallof_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_palms_down_dumbbell_wrist_curl_over_a_bench.webp | 2026-12-23 | заполнить | нет |
| img/an/x_palms_down_wrist_curl_over_a_bench.webp | 2026-12-24 | заполнить | нет |
| img/an/x_palms_up_barbell_wrist_curl_over_a_bench.webp | 2026-12-24 | заполнить | нет |
| img/an/x_palms_up_dumbbell_wrist_curl_over_a_bench.webp | 2026-12-23 | заполнить | нет |
| img/an/x_physioball_hip_bridge.webp | 2026-12-24 | заполнить | нет |
| img/an/x_platform_hamstring_slides.webp | 2026-12-24 | заполнить | нет |
| img/an/x_plie_dumbbell_squat.webp | 2026-12-23 | заполнить | нет |
| img/an/x_plyo_push_up.webp | 2026-12-23 | заполнить | нет |
| img/an/x_power_clean.webp | 2026-12-23 | заполнить | нет |
| img/an/x_power_partials.webp | 2026-12-24 | заполнить | нет |
| img/an/x_preacher_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_preacher_hammer_dumbbell_curl.webp | 2026-12-24 | заполнить | нет |
| img/an/x_pull_through.webp | 2026-12-23 | заполнить | нет |
| img/an/x_push_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_push_up_to_side_plank.webp | 2026-12-23 | заполнить | нет |
| img/an/x_push_up_wide.webp | 2026-12-23 | заполнить | нет |
| img/an/x_push_ups___close_triceps_position.webp | 2026-12-23 | заполнить | нет |
| img/an/x_push_ups_with_feet_elevated.webp | 2026-12-23 | заполнить | нет |
| img/an/x_push_ups_with_feet_on_an_exercise_ball.webp | 2026-12-24 | заполнить | нет |
| img/an/x_pushups_close_and_wide_hand_positions.webp | 2026-12-23 | заполнить | нет |
| img/an/x_rack_pulls.webp | 2026-12-23 | заполнить | нет |
| img/an/x_recumbent_bike.webp | 2026-12-23 | заполнить | нет |
| img/an/x_reverse_barbell_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_reverse_barbell_preacher_curls.webp | 2026-12-23 | заполнить | нет |
| img/an/x_reverse_cable_curl.webp | 2026-12-24 | заполнить | нет |
| img/an/x_reverse_crunch.webp | 2026-12-23 | заполнить | нет |
| img/an/x_reverse_flyes.webp | 2026-12-23 | заполнить | нет |
| img/an/x_reverse_flyes_with_external_rotation.webp | 2026-12-24 | заполнить | нет |
| img/an/x_reverse_grip_bent_over_rows.webp | 2026-12-23 | заполнить | нет |
| img/an/x_reverse_grip_triceps_pushdown.webp | 2026-12-24 | заполнить | нет |
| img/an/x_reverse_hyperextension.webp | 2026-12-23 | заполнить | нет |
| img/an/x_reverse_triceps_bench_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_rocket_jump.webp | 2026-12-23 | заполнить | нет |
| img/an/x_romanian_deadlift.webp | 2026-12-23 | заполнить | нет |
| img/an/x_rope_jumping.webp | 2026-12-23 | заполнить | нет |
| img/an/x_rope_straight_arm_pulldown.webp | 2026-12-23 | заполнить | нет |
| img/an/x_russian_twist.webp | 2026-12-23 | заполнить | нет |
| img/an/x_scapular_pull_up.webp | 2026-12-23 | заполнить | нет |
| img/an/x_seated_band_hamstring_curl.webp | 2026-12-24 | заполнить | нет |
| img/an/x_seated_barbell_military_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_seated_barbell_twist.webp | 2026-12-23 | заполнить | нет |
| img/an/x_seated_bent_over_rear_delt_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_seated_bent_over_two_arm_dumbbell_triceps_extension.webp | 2026-12-23 | заполнить | нет |
| img/an/x_seated_calf_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_seated_dumbbell_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_seated_one_arm_cable_pulley_rows.webp | 2026-12-24 | заполнить | нет |
| img/an/x_seated_side_lateral_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_seated_triceps_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_see_saw_press_alternating_side_press.webp | 2026-12-24 | заполнить | нет |
| img/an/x_shadow_boxing.webp | 2026-12-23 | заполнить | нет |
| img/an/x_shoulder_press_with_bands.webp | 2026-12-24 | заполнить | нет |
| img/an/x_side_bridge.webp | 2026-12-23 | заполнить | нет |
| img/an/x_side_jackknife.webp | 2026-12-24 | заполнить | нет |
| img/an/x_side_laterals_to_front_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_single_arm_cable_crossover.webp | 2026-12-24 | заполнить | нет |
| img/an/x_single_arm_push_up.webp | 2026-12-24 | заполнить | нет |
| img/an/x_single_leg_glute_bridge.webp | 2026-12-23 | заполнить | нет |
| img/an/x_single_leg_leg_extension.webp | 2026-12-24 | заполнить | нет |
| img/an/x_sit_up.webp | 2026-12-23 | заполнить | нет |
| img/an/x_smith_machine_behind_the_back_shrug.webp | 2026-12-24 | заполнить | нет |
| img/an/x_smith_machine_bent_over_row.webp | 2026-12-24 | заполнить | нет |
| img/an/x_smith_machine_calf_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_smith_machine_close_grip_bench_press.webp | 2026-12-24 | заполнить | нет |
| img/an/x_smith_machine_incline_bench_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_smith_machine_stiff_legged_deadlift.webp | 2026-12-24 | заполнить | нет |
| img/an/x_smith_machine_upright_row.webp | 2026-12-24 | заполнить | нет |
| img/an/x_smith_single_leg_split_squat.webp | 2026-12-24 | заполнить | нет |
| img/an/x_snatch.webp | 2026-12-23 | заполнить | нет |
| img/an/x_speed_band_overhead_triceps.webp | 2026-12-24 | заполнить | нет |
| img/an/x_spider_crawl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_spider_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_split_jump.webp | 2026-12-23 | заполнить | нет |
| img/an/x_squats_with_bands.webp | 2026-12-23 | заполнить | нет |
| img/an/x_stairmaster.webp | 2026-12-23 | заполнить | нет |
| img/an/x_standing_alternating_dumbbell_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_standing_barbell_calf_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_standing_cable_chest_press.webp | 2026-12-24 | заполнить | нет |
| img/an/x_standing_cable_lift.webp | 2026-12-24 | заполнить | нет |
| img/an/x_standing_cable_wood_chop.webp | 2026-12-23 | заполнить | нет |
| img/an/x_standing_concentration_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_standing_dumbbell_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_standing_dumbbell_reverse_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_standing_dumbbell_upright_row.webp | 2026-12-23 | заполнить | нет |
| img/an/x_standing_front_barbell_raise_over_head.webp | 2026-12-23 | заполнить | нет |
| img/an/x_standing_leg_curl.webp | 2026-12-24 | заполнить | нет |
| img/an/x_standing_long_jump.webp | 2026-12-24 | заполнить | нет |
| img/an/x_standing_one_arm_cable_curl.webp | 2026-12-24 | заполнить | нет |
| img/an/x_standing_overhead_barbell_triceps_extension.webp | 2026-12-23 | заполнить | нет |
| img/an/x_standing_palm_in_one_arm_dumbbell_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_standing_palms_in_dumbbell_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_standing_palms_up_barbell_behind_the_back_wrist_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_star_jump.webp | 2026-12-23 | заполнить | нет |
| img/an/x_step_up_with_knee_raise.webp | 2026-12-23 | заполнить | нет |
| img/an/x_stiff_leg_barbell_good_morning.webp | 2026-12-23 | заполнить | нет |
| img/an/x_stiff_legged_barbell_deadlift.webp | 2026-12-23 | заполнить | нет |
| img/an/x_sumo_deadlift.webp | 2026-12-23 | заполнить | нет |
| img/an/x_superman.webp | 2026-12-23 | заполнить | нет |
| img/an/x_suspended_fallout.webp | 2026-12-24 | заполнить | нет |
| img/an/x_suspended_push_up.webp | 2026-12-23 | заполнить | нет |
| img/an/x_suspended_reverse_crunch.webp | 2026-12-24 | заполнить | нет |
| img/an/x_suspended_row.webp | 2026-12-23 | заполнить | нет |
| img/an/x_suspended_split_squat.webp | 2026-12-24 | заполнить | нет |
| img/an/x_tate_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_trail_running_walking.webp | 2026-12-23 | заполнить | нет |
| img/an/x_tricep_dumbbell_kickback.webp | 2026-12-23 | заполнить | нет |
| img/an/x_triceps_pushdown_v_bar_attachment.webp | 2026-12-23 | заполнить | нет |
| img/an/x_tuck_crunch.webp | 2026-12-23 | заполнить | нет |
| img/an/x_two_arm_dumbbell_preacher_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_two_arm_kettlebell_clean.webp | 2026-12-24 | заполнить | нет |
| img/an/x_two_arm_kettlebell_military_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_two_arm_kettlebell_row.webp | 2026-12-23 | заполнить | нет |
| img/an/x_underhand_cable_pulldowns.webp | 2026-12-23 | заполнить | нет |
| img/an/x_upright_barbell_row.webp | 2026-12-23 | заполнить | нет |
| img/an/x_upright_cable_row.webp | 2026-12-24 | заполнить | нет |
| img/an/x_upright_row_with_bands.webp | 2026-12-24 | заполнить | нет |
| img/an/x_v_bar_pullup.webp | 2026-12-24 | заполнить | нет |
| img/an/x_vertical_swing.webp | 2026-12-23 | заполнить | нет |
| img/an/x_weighted_ball_hyperextension.webp | 2026-12-24 | заполнить | нет |
| img/an/x_weighted_ball_side_bend.webp | 2026-12-24 | заполнить | нет |
| img/an/x_weighted_bench_dip.webp | 2026-12-24 | заполнить | нет |
| img/an/x_weighted_pull_ups.webp | 2026-12-23 | заполнить | нет |
| img/an/x_wide_grip_barbell_bench_press.webp | 2026-12-23 | заполнить | нет |
| img/an/x_wide_grip_standing_barbell_curl.webp | 2026-12-23 | заполнить | нет |
| img/an/x_wide_stance_barbell_squat.webp | 2026-12-23 | заполнить | нет |
| img/an/x_wind_sprints.webp | 2026-12-23 | заполнить | нет |
| img/an/x_zercher_squats.webp | 2026-12-23 | заполнить | нет |
| img/an/x_zottman_curl.webp | 2026-12-23 | заполнить | нет |

<!-- таблица: конец -->
