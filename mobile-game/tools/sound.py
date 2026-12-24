"""Usage: python3 tools/sound.py <vsco-2-ce checkout> <blanket checkout>
Packs recorded nature loops and instruments into small mono mp3 files.
VSCO 2 Community Edition is CC0; the nature sounds used are CC0 or public domain."""
import json, os, re, subprocess, sys
import numpy as np
VS, BL = sys.argv[1:3]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/assets/sound/')
os.makedirs(OUT, exist_ok=True)
SR = 44100
def load(p, a=0, n=None):
    c = ['ffmpeg', '-v', 'error', '-ss', str(a), '-i', p] + (['-t', str(n)] if n else []) + ['-ac', '1', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(c, capture_output=True, check=True).stdout, np.float32).astype(np.float64)
def save(x, name, kbps):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', f'{kbps}k', '-map_metadata', '-1', OUT + name + '.mp3'], input=x.astype(np.float32).tobytes(), check=True)
    print(name, round(len(x) / SR, 1), 's', os.path.getsize(OUT + name + '.mp3') // 1024, 'kB')
def pitch(x):
    s = x[int(.12 * SR):int(.12 * SR) + 32768]; s = s * np.hanning(len(s))
    f = np.abs(np.fft.rfft(s, 1 << 18)); hz = np.fft.rfftfreq(1 << 18, 1 / SR)
    best, bv = 0, -1
    for m in np.arange(24, 97, .05):
        h = 440 * 2 ** ((m - 69) / 12); v = sum(np.log1p(f[int(round(h * k / hz[1]))]) / k ** .5 for k in range(1, 7)) - .8 * np.log1p(f[int(round(h * .5 / hz[1]))])
        if v > bv: best, bv = m, v
    return best
# ---- loops: 2 s of the end is meant to overlap the next start
for name, a, n, gain in [('fireplace', 1, 23, .3), ('summer-night', 4, 24, .2), ('birds', 30, 34, .2), ('stream', 20, 20, .2), ('wind', 0, 14, .2)]:
    x = load(f'{BL}/data/resources/sounds/{name}.ogg', a, n)
    x *= min(gain / np.sqrt((x ** 2).mean()) * .35, .95 / np.abs(x).max())
    save(x, {'fireplace': 'fire', 'summer-night': 'night'}.get(name, name), 72 if name == 'fireplace' else 56)
# ---- instruments: one file each, notes one after another
index = {}
want = [l.strip() for l in subprocess.run(['git', '-C', VS, '-c', 'core.quotepath=off', 'ls-files'], capture_output=True, text=True).stdout.splitlines()]
have = [w for w in want if w.endswith('.wav') and os.path.exists(f'{VS}/{w}')]
NOTE = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
for inst, pat, secs, vol in [('piano', 'Upright Piano', 4.2, .8), ('harp', 'KSHarp', 3.2, .8), ('flute', 'LDFlute_susvib', 3, .55), ('cello', 'Cello Section/susvib', 4, .55), ('marimba', 'Marimba', 1.6, .8)]:
    parts, notes, at = [], [], 0
    for p in sorted(h for h in have if pat in h):
        x = load(f'{VS}/{p}')
        k = np.argmax(np.abs(x) > np.abs(x).max() * .04); x = x[max(0, k - 200):][:int(secs * SR)]
        t = np.linspace(0, len(x) / SR, len(x)); x = x * np.clip((len(x) / SR - t) / (.9 if inst in ('flute', 'cello') else 1.2), 0, 1) ** 1.5
        x = x / np.abs(x).max() * vol
        m = re.search(r'_(\d{3})\.wav', p) if inst == 'piano' else re.search(r'_([A-G])(\d)_', p)
        said = 21 + 2 * int(m[1]) if inst == 'piano' else (12 if inst == 'harp' else 24) + NOTE[m[1]] + 12 * int(m[2])
        got = pitch(x)
        if abs(got - said) > .7: got = said  # an octave misheard: trust the label
        notes.append([round(float(got), 2), round(at / SR, 3), round(len(x) / SR, 3)]); print('  ', inst, p.split('/')[-1], 'named', said, 'heard', round(float(got), 2))
        parts += [x, np.zeros(int(.15 * SR))]; at += len(x) + int(.15 * SR)
    save(np.concatenate(parts), inst, 80); index[inst] = notes
json.dump(index, open(OUT + 'notes.json', 'w'))
