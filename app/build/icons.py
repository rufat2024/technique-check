"""Copy Podhod launcher icons into the Android res folder and set the adaptive-icon background."""
import shutil, sys, pathlib
res = pathlib.Path(sys.argv[1]); src = pathlib.Path(__file__).parent / 'icons'
for f in src.glob('*.png'):
    dens, name = f.name.split('_', 1)
    d = res / f'mipmap-{dens}'; d.mkdir(parents=True, exist_ok=True)
    shutil.copy(f, d / name)
bg = res / 'values' / 'ic_launcher_background.xml'
bg.write_text('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0E1013</color>\n</resources>\n')
print('icons copied')
