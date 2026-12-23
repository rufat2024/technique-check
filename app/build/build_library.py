"""Собирает app/lib.js и app/img/ из free-exercise-db (public domain, github.com/yuhonas/free-exercise-db).
Запуск: python3 build_library.py exercises.json"""
import json, sys, os, io, re, urllib.request, urllib.parse, concurrent.futures as cf
from PIL import Image
import library_map as L
import library_map2 as L2
HERE = os.path.dirname(os.path.abspath(__file__)); APP = os.path.dirname(HERE)
db = {e['id']: e for e in json.load(open(sys.argv[1]))}
RAW = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/'
MUSM = {'quadriceps':'quads','shoulders':'shoulders','abdominals':'abs','chest':'chest','hamstrings':'hams','triceps':'triceps','biceps':'biceps',
        'lats':'lats','middle back':'lats','calves':'calves','lower back':'lowback','forearms':'forearms','glutes':'glutes','traps':'traps',
        'adductors':'quads','abductors':'glutes','neck':'traps'}
EQM = {'dumbbell':'db','barbell':'bb','body only':'none','kettlebells':'kb','e-z curl bar':'ez','other':'none','machine':'bike'}
def mus(lst): return list(dict.fromkeys(MUSM[m] for m in lst if m in MUSM))
def eq(e):
    r = [EQM.get(e['equipment'], 'none')]
    i = e['id']
    if any(w in i for w in ('Bench', 'Incline', 'Decline', 'Preacher', 'Lying', 'Tate', 'Pullover', 'Step')) and 'Push-Up' not in i: r.append('bench')
    if any(w in i for w in ('Pullup', 'Chin-Up')): r = ['bar']
    return list(dict.fromkeys(r))
def fetch(i):
    if len(db[i]['images']) < 2: return None
    out = os.path.join(APP, 'img', i); os.makedirs(out, exist_ok=True)
    for n in (0, 1):
        p = os.path.join(out, f'{n}.jpg')
        if os.path.exists(p): continue
        data = urllib.request.urlopen(RAW + urllib.parse.quote(db[i]['images'][n]), timeout=30).read()
        im = Image.open(io.BytesIO(data)).convert('RGB'); im.thumbnail((480, 480)); im.save(p, 'JPEG', quality=72, optimize=True)
    return i
ids = list(L.EXISTING.values()) + [k for k in L.NEW] + [k for k in L2.NEW2]
with cf.ThreadPoolExecutor(8) as ex:
    got = set(x for x in ex.map(fetch, ids) if x)
extra = []
for i, v in L.NEW.items():
    if not v: continue
    e = db[i]; m = mus(e['primaryMuscles']); m2 = [x for x in mus(e['secondaryMuscles']) if x not in m]
    t = 'cardio' if e['category'] in ('cardio', 'plyometrics') else ('core' if m and m[0] in ('abs', 'obliques') else 'strength')
    o = {'id': 'x_' + i.lower().replace('-', '_'), 'n': v[0], 't': t, 'eq': eq(e), 'm': m or ['abs'], 'm2': m2, 'lv': 1 if e['level'] == 'beginner' else 2,
         'img': i if i in got else None, 'p': 'jack', 'tips': [v[1]], 'bad': []}
    if i in ('Plank', 'Side_Bridge', 'Wind_Sprints', 'Shadow_Boxing', 'Mountain_Climbers', 'Farmers_Walk', 'Isometric_Wipers'): o['k'] = 'time'
    extra.append(o)
# вторая партия (library_map2.py): оборудование из базы шире, плюс поправки на запись
EQM2 = dict(EQM, **{'cable':'cable','machine':'mach','bands':'band','exercise ball':'ball'})
for i, v in L2.NEW2.items():
    e = db[i]; ov = dict(v[2]) if len(v) > 2 else {}
    m = mus(e['primaryMuscles']); m2 = [x for x in mus(e['secondaryMuscles']) if x not in m]
    t = 'cardio' if e['category'] in ('cardio', 'plyometrics') else ('core' if m and m[0] in ('abs', 'obliques') else 'strength')
    q = [EQM2.get(e['equipment'], 'none')]
    if any(w in i for w in ('Bench', 'Incline', 'Decline', 'Preacher')) and 'Push-Up' not in i: q.append('bench')
    o = {'id': 'x_' + re.sub('[^a-z0-9]+', '_', i.lower()).strip('_'), 'n': v[0], 't': t, 'eq': q, 'm': m or ['abs'], 'm2': m2,
         'lv': {'beginner': 1, 'expert': 3}.get(e['level'], 2), 'img': i if i in got else None, 'p': 'jack', 'tips': [v[1]], 'bad': []}
    o.update(ov); o['m2'] = [x for x in o['m2'] if x not in o['m']]
    if o['t'] == 'strength' and o['m'][0] in ('abs', 'obliques'): o['t'] = 'core'
    extra.append(o)
assert len({o['id'] for o in extra}) == len(extra), 'повтор id'
assert all(o['img'] for o in extra[-len(L2.NEW2):]), 'нет фото у новых'
js = '/* Сгенерировано build_library.py из free-exercise-db (public domain). */\n'
js += 'const IMG=' + json.dumps({k: v for k, v in L.EXISTING.items() if v in got}, ensure_ascii=False) + ';\n'
js += 'const LIB_EXTRA=' + json.dumps(extra, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(os.path.join(APP, 'lib.js'), 'w').write(js)
print('exercises:', len(extra), 'images dirs:', len(os.listdir(os.path.join(APP, 'img'))))
