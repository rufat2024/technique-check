"""Assemble the Podhod web bundle: app/index.html at the root, the technique checker in check/."""
import base64, hashlib, json, re, shutil, subprocess, sys, pathlib
root = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
for f in (root / 'app').iterdir():
    if f.is_file():
        shutil.copy(f, out / f.name)
# Картинки. Не кладём:
# - анимации упражнений (6.04): приложение качает их по требованию и хранит в телефоне (cat.js, MEDIA_BASE);
# - фото упражнений, которых нет ни на одном экране (6.30): что видно, считает photos.mjs по данным и правилам самого приложения;
# - 3D-фигуру (6.30): её включает только проверочный флаг M3D_SHOW.
# В репозитории всё остаётся: отсюда качают установленные версии, и так работает приложение в браузере.
pics = json.loads(subprocess.run(['node', str(root / 'app' / 'build' / 'photos.mjs')], check=True, stdout=subprocess.PIPE).stdout.decode('utf-8'))
keep = set(pics['photos'])
assert keep, 'photos.mjs не назвал ни одного фото'
left = 0
(out / 'img').mkdir(exist_ok=True)
for d in sorted((root / 'app' / 'img').iterdir()):
    if d.name in ('an', '3d'):
        continue
    if d.is_dir() and sorted(p.name for p in d.iterdir()) == ['0.jpg', '1.jpg']:
        for p in d.iterdir():
            if f'img/{d.name}/{p.name}' in keep:
                (out / 'img' / d.name).mkdir(parents=True, exist_ok=True)
                shutil.copy(p, out / 'img' / d.name / p.name)
            else:
                left += 1
    elif d.is_dir():
        shutil.copytree(d, out / 'img' / d.name, dirs_exist_ok=True)
    else:
        shutil.copy(d, out / 'img' / d.name)
miss = [p for p in pics['need'] if not (out / p).exists()]
assert not miss, f'в пакете нет картинок: {miss}'
assert not (out / 'img' / 'an').exists() and not (out / 'img' / '3d').exists()
for f in (root / 'app' / 'lib').iterdir():
    if not f.name.startswith('three.'):
        (out / 'lib').mkdir(exist_ok=True)
        shutil.copy(f, out / 'lib' / f.name)
# вместо 3D заглушка: остальной код зовёт отсюда только это. Кнопки 3D нет, пока M3D_OK() отвечает «нет»
used = set()
for f in out.glob('*.js'):
    if f.name != 'm3d.js':
        used |= set(re.findall(r'\b(M3D\.\w+|M3D_OK|m3dDemo)\b', f.read_text(encoding='utf-8')))
assert used <= {'M3D.stop', 'M3D.three', 'M3D_OK', 'm3dDemo'}, f'заглушка 3D не знает: {used}'
(out / 'm3d.js').write_text('/* 3D-фигуры в APK нет (app/build/prepare.py) */\nconst M3D={cur:null,stop(){}};function M3D_OK(){return false}function m3dDemo(box,E,fail){fail()}\n', encoding='utf-8')
# лицензии только того, что внутри: строк о 3D нет
lic = (out / 'LICENSES.txt').read_text(encoding='utf-8')
for s in ('three.js:', '3D-модели тела:'):
    lic, n = re.subn('(?m)^' + re.escape(s) + '.*\n', '', lic)
    assert n == 1, f'LICENSES.txt: строка «{s}» не одна'
(out / 'LICENSES.txt').write_text(lic, encoding='utf-8')
chk = out / 'check'; chk.mkdir(exist_ok=True)
for n in ['vision_bundle.js', 'pose_lite.task', 'pose_full.task']:
    shutil.copy(root / n, chk / n)
shutil.copytree(root / 'wasm', chk / 'wasm', dirs_exist_ok=True)
shutil.copy(root / 'LICENSE-mediapipe', chk / 'LICENSE-mediapipe')  # лицензия MediaPipe внутри APK
html = (root / 'index.html').read_text(encoding='utf-8')
# шрифт лежит в img/fn на уровень выше страницы
assert 'url(app/img/fn/' in html
html = html.replace('url(app/img/fn/', 'url(../img/fn/')
back = ('<header><a href="../index.html" aria-label="Назад" style="flex:none;display:grid;place-items:center;'
        'width:40px;height:40px;border-radius:12px;background:var(--panel);border:1px solid var(--line);color:var(--ink);font:700 22px system-ui;'
        'text-decoration:none">&larr;</a>')
assert '<header>' in html
html = html.replace('<header>', back, 1)
# в тренировке (embed=1) «Назад» разбирает само приложение: иначе скрытая страница камеры открыла бы внутри себя второе приложение
hook = ('<script>try{var A=location.search.indexOf("embed=1")<0&&window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.App;'
        'if(A)A.addListener("backButton",function(){location.href="../index.html"})}catch(e){}</script></body>')
html = html.replace('</body>', hook, 1)
# политика страницы (app/build/csp.mjs): дописываем отпечаток скрипта, который добавили здесь
code = re.search(r'<script>(.*)</script>', hook, re.S).group(1)
assert html.count("script-src 'self'") == 1
html = html.replace("script-src 'self'", "script-src 'self' 'sha256-" + base64.b64encode(hashlib.sha256(code.encode()).digest()).decode() + "'", 1)
(chk / 'index.html').write_text(html, encoding='utf-8')
size = sum(p.stat().st_size for p in out.rglob('*') if p.is_file())
print('bundle ready:', sorted(p.name for p in out.iterdir()))
print(f'size: {size / 1048576:.1f} MB, photos in: {len(keep)}, left out: {left}')
