#!/usr/bin/env python3
"""Audit every potion the app can brew.

Parses INGREDIENTS, NAMES, the RYB cube and the familiarity bonuses straight out of
app.js and replays the same mixing and naming maths, so this cannot drift from the
app. Run it after touching either table:

    python3 tools/audit-potions.py

The number that must stay at zero is "named after an ingredient": a potion made of
three different things must never come back named after one of them, or she learns
nothing from the mix.
"""
import collections, itertools, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(ROOT, 'app.js'), encoding='utf-8').read()

# --- parse the app's own tables ---
ingredients = []
for m in re.finditer(r"\{\s*id:'([^']+)',\s*name:'([^']+)',\s*shape:'[^']+',\s*"
                     r"c:\[([^\]]+)\](?:,\s*w:([0-9.]+))?(?:,\s*k:([0-9.]+))?\s*\}", src):
    iid, iname, c, w, k = m.groups()
    ingredients.append({'id': iid, 'name': iname, 'c': [float(x) for x in c.split(',')],
                        'w': float(w) if w else 0.0, 'k': float(k) if k else 0.0})
names = re.findall(r"\['([^']+)','(#[0-9a-f]{6})','([^']+)','[^']*'\]", src)
CORNERS = [[int(a), int(b), int(c2), float(r), float(g), float(bl)] for a, b, c2, r, g, bl in
           re.findall(r"\[(\d),(\d),(\d), ([\d.]+),([\d.]+),([\d.]+)\]", src)]
CORE = set(re.search(r"var CORE = '([^']+)'", src).group(1).split())
fam_src = re.search(r"var FAMILIAR = \((.*?)\)\.split\(','\);", src, re.S).group(1)
FAM = set(x for part in re.findall(r"'([^']*)'", fam_src) for x in part.split(',') if x)
ACHRO = set(x.strip().strip("'") for x in
            re.findall(r"([a-z' ]+):1", re.search(r"var ACHRO_SET = \{([^}]+)\}", src).group(1)))
# Read the two bonus weights out of app.js rather than restating them here.
CORE_BONUS, FAM_BONUS = (float(x) for x in re.search(
    r"CORE\.indexOf\(n\[0\]\) >= 0 \? ([\d.]+) : \(FAMILIAR\.indexOf\(n\[0\]\) >= 0 \? ([\d.]+)",
    src).groups())
SLOTS = int(re.search(r"var SLOTS = (\d+)", src).group(1))
if len(ingredients) != 24 or len(CORNERS) != 8 or len(names) != 121:
    sys.exit('Parsed %d ingredients, %d corners, %d names — check the app.js format.'
             % (len(ingredients), len(CORNERS), len(names)))

SHADE = [0.07, 0.06, 0.07]


def ryb2rgb(r, y, b):
    o = [0, 0, 0]
    for c in CORNERS:
        w = (r if c[0] else 1 - r) * (y if c[1] else 1 - y) * (b if c[2] else 1 - b)
        o[0] += w * c[3]; o[1] += w * c[4]; o[2] += w * c[5]
    return o


def lerp(a, b, t): return [a[i] + (b[i] - a[i]) * t for i in range(3)]


def mix(ps):
    n = len(ps)
    c = [sum(p['c'][i] for p in ps) / n for i in range(3)]
    w = sum(p['w'] for p in ps) / n
    k = sum(p['k'] for p in ps) / n
    ch = [p for p in ps if max(p['c']) > 1e-6]
    peak = max(c)
    if ch and peak > 1e-6:
        t = sum(max(p['c']) for p in ch) / len(ch)
        c = [v * (t / peak) for v in c]
    rgb = ryb2rgb(*c) if peak > 1e-6 else [1.0, 1.0, 1.0]
    return lerp(lerp(rgb, [1, 1, 1], w), SHADE, k)


def hexs(r): return '#%02x%02x%02x' % tuple(max(0, min(255, round(v * 255))) for v in r)


def h2rgb(h):
    h = h.lstrip('#')
    return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]


def lab(rgb):
    def f(u): return u / 12.92 if u <= 0.04045 else ((u + 0.055) / 1.055) ** 2.4
    r, g, b = [f(v) for v in rgb]
    X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
    Y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
    def k(t): return t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116
    fx, fy, fz = k(X), k(Y), k(Z)
    return (116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz))


NAMED = [{'color': n, 'creature': cr, 'lab': lab(h2rgb(h)),
          'bonus': CORE_BONUS if n in CORE else (FAM_BONUS if n in FAM else 0.0)}
         for n, h, cr in names]


def dE(a, b): return sum((a[i] - b[i]) ** 2 for i in range(3)) ** 0.5


def name_of(rgb, banned=None):
    L = lab(rgb)
    chroma = (L[1] ** 2 + L[2] ** 2) ** 0.5
    best = None; bs = 1e9; fb = NAMED[0]; fbs = 1e9
    for n in NAMED:
        bonus = 0.0 if (n['color'] in ACHRO and chroma > 10) else n['bonus']
        sc = dE(L, n['lab']) - bonus
        if sc < fbs: fbs = sc; fb = n
        if banned and n['color'] in banned: continue
        if sc < bs: bs = sc; best = n
    return best or fb


BY = {p['id']: p for p in ingredients}
ids = [p['id'] for p in ingredients]

violations = []
counts = collections.Counter()
fits = []
# She always fills all three slots, and she is allowed to use the same jar twice.
for combo in itertools.combinations_with_replacement(ids, SLOTS):
    ps = [BY[i] for i in combo]
    distinct = {p['name'] for p in ps}
    banned = distinct if len(distinct) > 1 else None
    rgb = mix(ps)
    n = name_of(rgb, banned)
    counts[n['color'] + ' ' + n['creature']] += 1
    fits.append((dE(lab(rgb), n['lab']), combo, hexs(rgb), n['color'] + ' ' + n['creature']))
    if banned and n['color'] in banned:
        violations.append((combo, n['color']))

print('recipes tested:            %d  (%d slots, repeats allowed)' % (len(fits), SLOTS))
print('named after an ingredient: %d %s' % (len(violations), violations[:5]))
print('distinct potions reachable: %d of %d' % (len(counts), len(names)))
unreachable = sorted(set(c + ' ' + cr for c, _, cr in names) - set(counts))
print('never brewable (%d): %s' % (len(unreachable), ', '.join(unreachable) or 'none'))
print('most common: %s' % ', '.join('%s x%d' % t for t in counts.most_common(6)))

dupes = [c for c, n in collections.Counter(cr for _, _, cr in names).items() if n > 1]
print('creatures used twice: %s' % (', '.join(sorted(dupes)) or 'none'))

print('\n=== the anchors a five-year-old is supposed to learn ===')
anchors = [('blue', 'yellow', 'yellow'), ('red', 'yellow', 'yellow'), ('red', 'blue', 'blue'),
           ('red', 'yellow', 'blue'), ('red', 'white', 'white'), ('blue', 'white', 'white'),
           ('green', 'white', 'white'), ('red', 'black', 'black'), ('white', 'black', 'black'),
           ('green', 'blue', 'blue'), ('yellow', 'white', 'white'), ('purple', 'white', 'white')]
for combo in anchors:
    ps = [BY[i] for i in combo]
    distinct = {p['name'] for p in ps}
    rgb = mix(ps)
    n = name_of(rgb, distinct if len(distinct) > 1 else None)
    print('  %-28s %s -> %s' % (' + '.join(combo), hexs(rgb), n['color'] + ' ' + n['creature']))

print('\n=== recipes whose name fits worst (CIELAB distance) ===')
fits.sort(reverse=True)
for d, c, h, n in fits[:8]:
    print('  %-30s %s -> %-24s dE %.0f' % (' + '.join(c), h, n, d))
print('  median fit dE: %.1f' % sorted(x[0] for x in fits)[len(fits) // 2])
