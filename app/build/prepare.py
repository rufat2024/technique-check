"""Assemble the Podhod web bundle: app/index.html at the root, the technique checker in check/."""
import shutil, sys, pathlib
root = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
for f in (root / 'app').iterdir():
    if f.is_file():
        shutil.copy(f, out / f.name)
shutil.copytree(root / 'app' / 'img', out / 'img', dirs_exist_ok=True)
# анимации упражнений в APK не кладём (6.04): приложение качает их по требованию и хранит в телефоне (cat.js, MEDIA_BASE)
shutil.rmtree(out / 'img' / 'an', ignore_errors=True)
assert not (out / 'img' / 'an').exists()
shutil.copytree(root / 'app' / 'lib', out / 'lib', dirs_exist_ok=True)
assert (out / 'lib' / 'three.module.min.js').exists() and (out / 'img' / '3d' / 'male.bin').exists()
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
(chk / 'index.html').write_text(html, encoding='utf-8')
print('bundle ready:', sorted(p.name for p in out.iterdir()))
