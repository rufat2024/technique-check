#!/usr/bin/env python3
"""Неподвижные кадры анимаций для списков (6.16): app/img/an/<id>.webp -> app/img/at/<id>.webp.

Анимаций в APK нет (они качаются по требованию), а кадры лежат в APK: список упражнений показывает наш стиль
сразу и без интернета. Запускать после добавления или замены анимации: python3 app/build/an_thumbs.py
Нужен Pillow. Тест «Кадры 6.16» падает, если у анимации нет кадра.
"""
import sys
from pathlib import Path
from PIL import Image

SIZE = 216  # в списке картинка около 72 pt, это x3
root = Path(__file__).resolve().parent.parent / 'img'
src, dst = root / 'an', root / 'at'
dst.mkdir(exist_ok=True)
force = '--all' in sys.argv
made = 0
for f in sorted(src.glob('*.webp')):
    out = dst / f.name
    if out.exists() and not force and out.stat().st_mtime >= f.stat().st_mtime:
        continue
    im = Image.open(f)
    im.seek(0)
    im = im.convert('RGBA')
    bg = Image.new('RGB', im.size, (255, 255, 255))
    bg.paste(im, mask=im.split()[3])
    bg.thumbnail((SIZE, SIZE), Image.LANCZOS)
    bg.save(out, 'WEBP', quality=78, method=6)
    made += 1
for f in dst.glob('*.webp'):
    if not (src / f.name).exists():
        f.unlink()
print('кадров сделано:', made, 'всего:', len(list(dst.glob('*.webp'))))
