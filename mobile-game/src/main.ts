import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource-variable/inter';
import './style.css';
import { AudioEngine } from './audio';
import { MOODS, MOOD_BY_ID, type MoodId } from './moods';
import { applyAway, clearSave, loadSave, MAX_TREES, type Settings, type TreeSave } from './state';
import { World } from './world';

const save = loadSave();
const isNew = save.trees.length === 0;
const matured = applyAway(save);
const audio = new AudioEngine();
const ui = document.getElementById('ui')!;
const $ = <T extends HTMLElement>(sel: string) => ui.querySelector(sel) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
const fmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

ui.innerHTML = `
  <header class="top">
    <div class="pill" id="countPill"><i class="leaf"></i><b id="count">0</b><span id="countLabel">trees</span></div>
    <button class="round" id="menuBtn" aria-label="Menu"><i></i><i></i><i></i></button>
  </header>
  <div class="coach" id="coach"></div>
  <div class="caption" id="caption"></div>
  <div class="toast" id="toast"></div>
  <div class="stick" id="stick"><div class="stick__knob" id="knob"></div></div>
  <div class="tour" id="tour"><span id="tourText"></span><button id="tourStop">End walk</button></div>
  <div class="photo" id="photo">
    <label for="hour">Time of day</label>
    <input id="hour" type="range" min="0" max="24" step="0.05" />
    <div class="photo__row"><button class="ghost" id="photoDone">Done</button><button class="shutter" id="shutter" aria-label="Take picture"></button><button class="ghost" id="photoZoom">1×</button></div>
  </div>
  <button class="plant" id="plantBtn"><i class="leaf"></i><span>Plant</span></button>
  <div class="scrim" id="scrim"></div>
  <section class="sheet" id="sheet" aria-live="polite"></section>
  <div class="shot" id="shot"></div>
  <div class="splash" id="splash">
    <div class="splash__kicker">A forest that grows from how you feel</div>
    <h1>Mood <em>Garden</em></h1>
    <p id="loadText">Opening the sky</p>
    <div class="splash__bar"><i id="loadBar"></i></div>
    <button id="begin" hidden>${isNew ? 'Step into the clearing' : 'Return to your grove'}</button>
  </div>`;

let toastTimer = 0;
const queue: string[] = [];
function toast(text: string) {
  const el = $('#toast');
  if (el.classList.contains('is-on')) {
    queue.push(text);
    return;
  }
  el.textContent = text;
  el.classList.add('is-on');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    el.classList.remove('is-on');
    const next = queue.shift();
    if (next) window.setTimeout(() => toast(next), 500);
  }, 4600);
}

const COACH = ['Left stick to walk. Drag anywhere to look around.', 'Tap Plant and tell the grove how you feel.', ''];

function refresh() {
  $('#count').textContent = String(save.trees.length);
  $('#countLabel').textContent = save.trees.length === 1 ? 'tree' : 'trees';
  const coach = $('#coach');
  const text = COACH[Math.min(save.tutorial, COACH.length - 1)];
  coach.textContent = text;
  coach.classList.toggle('is-on', !!text && world.active);
}

function caption(t: TreeSave | null) {
  const el = $('#caption');
  if (!t) {
    el.classList.remove('is-on');
    return;
  }
  const def = MOOD_BY_ID[t.mood];
  const stage = t.growth >= 1 ? 'full grown' : t.growth >= 0.6 ? 'nearly grown' : t.growth >= 0.2 ? 'growing' : 'a sapling';
  el.innerHTML = `<b style="color:${def.css}">${def.name}</b><span>${def.tree} · ${stage} · planted ${fmt.format(t.planted)}</span>${t.note ? `<em>“${esc(t.note)}”</em>` : ''}`;
  el.classList.add('is-on');
}

const ARRIVED: Record<string, string> = {
  butterflies: 'Butterflies have found your grove.',
  bees: 'Bees are working the flowers.',
  crickets: 'Crickets have moved in. Listen for them after dark.',
  dragonflies: 'Dragonflies are darting over the pond.',
  deer: 'Spotted deer have started to graze here. Stand still and they will come closer.',
  fox: 'A fox has moved in. Look for it from dusk to dawn.',
  stag: 'The stag has come. Go gently.',
  fireflies: 'Fireflies will rise here at night.',
  songbirds: 'Songbirds are nesting in your trees.',
  flock: 'A flock now passes over your forest.',
};
function met(id: string) {
  if (save.met.includes(id)) return;
  save.met.push(id);
  if (world.active) toast(ARRIVED[id]);
  else pendingArrivals.push(id);
}
const pendingArrivals: string[] = [];

// ------------------------------------------------------------------ sheets
const sheet = $('#sheet');
const scrim = $('#scrim');
function openSheet(html: string) {
  sheet.innerHTML = `<div class="sheet__grip"></div>${html}`;
  sheet.classList.add('is-on');
  scrim.classList.add('is-on');
  sheet.scrollTop = 0;
  world.setMove(0, 0);
}
function closeSheet() {
  sheet.classList.remove('is-on');
  scrim.classList.remove('is-on');
  (document.activeElement as HTMLElement | null)?.blur();
}
scrim.addEventListener('click', () => {
  audio.ui('close');
  closeSheet();
});

function plantSheet() {
  if (save.trees.length >= MAX_TREES) {
    toast('Your grove is full. Let a tree go from the menu to make room.');
    return;
  }
  let picked: MoodId | null = null;
  openSheet(`
    <h2>How do you feel, right now?</h2>
    <p class="sheet__sub" id="moodSub">${world.freshDay && save.trees.length ? 'Your first tree today gets a head start.' : 'Each feeling grows into its own kind of tree.'}</p>
    <div class="moods">${MOODS.map((m) => `<button class="mood" data-mood="${m.id}" style="--c:${m.css}"><i></i><span>${m.name}</span><small>${m.tree}</small></button>`).join('')}</div>
    <input id="note" maxlength="120" placeholder="A few words, if you like" autocomplete="off" />
    <button class="cta" id="doPlant" disabled>Choose a feeling</button>`);
  const btn = sheet.querySelector('#doPlant') as HTMLButtonElement;
  sheet.querySelectorAll<HTMLButtonElement>('.mood').forEach((b) =>
    b.addEventListener('click', () => {
      picked = b.dataset.mood as MoodId;
      const def = MOOD_BY_ID[picked];
      sheet.querySelectorAll('.mood').forEach((o) => o.classList.toggle('is-on', o === b));
      (sheet.querySelector('#moodSub') as HTMLElement).textContent = def.feeling;
      btn.disabled = false;
      btn.textContent = `Plant a ${def.tree.toLowerCase()}`;
      btn.style.setProperty('--c', def.css);
      audio.ui('click');
      navigator.vibrate?.(6);
    }),
  );
  btn.addEventListener('click', () => {
    if (!picked) return;
    const note = (sheet.querySelector('#note') as HTMLInputElement).value;
    closeSheet();
    if (world.plant(picked, note) && save.trees.length === 1) {
      toast('Planted just ahead of you. It takes about five minutes to grow, and keeps growing while you are away.');
    }
  });
}

function menuSheet() {
  const life = world.life.creatures;
  const here = life.filter((c) => c.here);
  const next = life.find((c) => !c.here);
  openSheet(`
    <h2>Your grove</h2>
    <p class="sheet__sub">${world.env.seasonName[0].toUpperCase() + world.env.seasonName.slice(1)} · ${world.env.describe()}</p>
    <div class="stats"><div><b>${save.trees.length}</b>planted</div><div><b>${world.grown}</b>grown</div><div><b>${here.length}</b>kinds of life</div></div>
    <div class="tiles">
      <button data-go="tour" ${save.trees.length ? '' : 'disabled'}><strong>Memory walk</strong><span>Be led past what you planted, oldest first</span></button>
      <button data-go="photo"><strong>Photo</strong><span>Pick the light and take a picture</span></button>
      <button data-go="year"><strong>Your year</strong><span>What you have felt, month by month</span></button>
      <button data-go="settings"><strong>Settings</strong><span>Season, time, graphics, sound</span></button>
    </div>
    ${next ? `<p class="next"><strong>Next to arrive: ${next.name.replace(/^(A|The) /, (m) => m.toLowerCase())}</strong><span>${next.needs}.</span></p>` : ''}
    <h3>Who lives here</h3>
    <ul class="goals">${life.map((c) => `<li class="${c.here ? 'is-done' : ''}"><i></i><div><strong>${c.name}</strong><span>${c.here ? 'Living in your grove' : c.needs}</span></div></li>`).join('')}</ul>
    <h3>Your trees</h3>
    ${save.trees.length
      ? `<ul class="journal">${[...save.trees].sort((a, b) => b.planted - a.planted).map((t) => {
          const def = MOOD_BY_ID[t.mood];
          return `<li style="--c:${def.css}"><i></i><div><strong>${def.name}</strong><time>${fmt.format(t.planted)} · ${Math.round(t.growth * 100)}%</time>${t.note ? `<p>${esc(t.note)}</p>` : ''}<button class="link" data-id="${t.id}">Let go</button></div></li>`;
        }).join('')}</ul>`
      : '<p class="sheet__sub">Nothing planted yet. Close this and tap Plant.</p>'}
    <p class="credit">Trees, plants, stones, ground and skies are CC0 scans and photographs from Poly Haven. Deer, stag and fox are based on CC0 models by Quaternius.</p>`);
  sheet.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((b) =>
    b.addEventListener('click', () => {
      audio.ui('click');
      if (b.dataset.go === 'year') yearSheet();
      else if (b.dataset.go === 'settings') settingsSheet();
      else {
        closeSheet();
        if (b.dataset.go === 'tour') world.startTour();
        else setPhoto(true);
      }
    }),
  );
  sheet.querySelectorAll<HTMLButtonElement>('.link').forEach((b) => {
    let armed = false;
    b.addEventListener('click', () => {
      if (!armed) {
        armed = true;
        b.textContent = 'Tap again to let it go';
        return;
      }
      world.remove(Number(b.dataset.id));
      menuSheet();
    });
  });
}

/** Twelve months of feelings, from the log that outlives the trees. */
function yearSheet() {
  const now = new Date();
  const month = new Intl.DateTimeFormat(undefined, { month: 'short' });
  const rows = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const list = save.log.filter(([t]) => { const q = new Date(t); return q.getFullYear() === d.getFullYear() && q.getMonth() === d.getMonth(); });
    return { name: month.format(d), counts: MOODS.map((m) => list.filter(([, id]) => id === m.id).length), n: list.length };
  });
  const max = Math.max(1, ...rows.map((r) => r.n));
  const all = MOODS.map((m) => ({ m, n: save.log.filter(([t, id]) => id === m.id && t > now.getTime() - 366 * 864e5).length })).sort((a, b) => b.n - a.n);
  const days = new Set(save.log.map(([t]) => new Date(t).toDateString())).size;
  openSheet(`
    <h2>Your year</h2>
    <p class="sheet__sub">${save.log.length ? `${save.log.length} feeling${save.log.length > 1 ? 's' : ''} named, on ${days} day${days > 1 ? 's' : ''}. Trees you let go still count here.` : 'Plant what you feel and it will gather here, month by month.'}</p>
    <div class="year">${rows.map((r) => `<div><span>${r.name}</span><p aria-label="${r.n} feelings">${r.counts.map((c, i) => (c ? `<i style="flex-grow:${c};background:${MOODS[i].css}"></i>` : '')).join('')}<u style="flex-grow:${max - r.n}"></u></p><b>${r.n || ''}</b></div>`).join('')}</div>
    <div class="legend">${all.map(({ m, n }) => `<span><i style="background:${m.css}"></i>${m.name} ${n}</span>`).join('')}</div>
    <div class="row"><button class="ghost" id="back">Back</button></div>`);
  sheet.querySelector('#back')!.addEventListener('click', menuSheet);
}

function settingsSheet() {
  const s = save.settings;
  const pick = <K extends keyof Settings>(key: K, label: string, opts: [Settings[K], string][], hint = '') =>
    `<div class="set"><span>${label}</span><div class="seg" data-key="${key}">${opts.map(([v, t]) => `<button data-v="${v}" class="${s[key] === v ? 'is-on' : ''}">${t}</button>`).join('')}</div>${hint ? `<small>${hint}</small>` : ''}</div>`;
  openSheet(`
    <h2>Settings</h2>
    ${pick('time', 'Time', [['drift', 'Drifts'], ['clock', 'My clock']], 'Drifts starts from your real time, then passes an hour a minute.')}
    ${pick('season', 'Season', [['auto', 'Real'], ['spring', 'Spring'], ['summer', 'Summer'], ['autumn', 'Autumn'], ['winter', 'Winter']])}
    ${pick('hemisphere', 'Hemisphere', [['north', 'North'], ['south', 'South']], 'Used when the season is set to Real.')}
    ${pick('quality', 'Graphics', [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], 'Auto adjusts itself to keep the picture smooth.')}
    <div class="set"><span>Sound</span><div class="seg" id="snd"><button data-v="1" class="${save.sound ? 'is-on' : ''}">On</button><button data-v="0" class="${save.sound ? '' : 'is-on'}">Off</button></div></div>
    <div class="set"><span>Music</span><div class="seg" id="mus"><button data-v="1" class="${s.music ? 'is-on' : ''}">On</button><button data-v="0" class="${s.music ? '' : 'is-on'}">Off</button></div><small>With music off you hear only the forest.</small></div>
    <div class="row"><button class="ghost" id="back">Back</button><button class="ghost" id="resetBtn">Start over</button></div>`);
  const mark = (seg: Element, b: Element) => {
    seg.querySelectorAll('button').forEach((o) => o.classList.toggle('is-on', o === b));
    audio.ui('click');
    world.applySettings();
  };
  sheet.querySelectorAll<HTMLElement>('.seg').forEach((seg) =>
    seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
      b.addEventListener('click', () => {
        if (seg.id === 'snd') save.sound = b.dataset.v === '1';
        else if (seg.id === 'mus') s.music = b.dataset.v === '1';
        else Object.assign(s, { [seg.dataset.key!]: b.dataset.v });
        mark(seg, b);
      }),
    ),
  );
  sheet.querySelector('#back')!.addEventListener('click', menuSheet);
  const reset = sheet.querySelector('#resetBtn') as HTMLButtonElement;
  let armed = false;
  reset.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      reset.textContent = 'Tap again to clear everything';
      return;
    }
    world.persist = false;
    clearSave();
    location.reload();
  });
}

// ------------------------------------------------------------------- photo
function setPhoto(on: boolean) {
  world.photo = on;
  ui.classList.toggle('is-photo', on);
  if (on) ($('#hour') as HTMLInputElement).value = String(world.env.hour);
  else world.setZoom(1);
  $('#photoZoom').textContent = '1×';
}
$('#hour').addEventListener('input', (e) => world.env.setHour(Number((e.target as HTMLInputElement).value)));
$('#photoDone').addEventListener('click', () => setPhoto(false));
$('#photoZoom').addEventListener('click', () => {
  world.setZoom(world.zoom < 1.4 ? 1.6 : world.zoom < 2 ? 2.6 : 1);
  $('#photoZoom').textContent = `${world.zoom === 1 ? 1 : world.zoom.toFixed(1)}×`;
});
$('#shutter').addEventListener('click', async () => {
  const blob = await world.capture();
  if (!blob) return;
  navigator.vibrate?.(10);
  const file = new File([blob], `mood-garden-${Date.now()}.jpg`, { type: 'image/jpeg' });
  const url = URL.createObjectURL(blob);
  const canShare = !!navigator.canShare?.({ files: [file] });
  const box = $('#shot');
  box.innerHTML = `<img src="${url}" alt="Your picture of the grove" /><p>Press and hold the picture to save it.</p><div class="row">${canShare ? '<button class="ghost" id="share">Share</button>' : ''}<button class="ghost" id="shotClose">Close</button></div>`;
  box.classList.add('is-on');
  box.querySelector('#share')?.addEventListener('click', () => void navigator.share({ files: [file] }).catch(() => {}));
  box.querySelector('#shotClose')!.addEventListener('click', () => {
    box.classList.remove('is-on');
    box.innerHTML = '';
    URL.revokeObjectURL(url);
  });
});

function tour(step: { i: number; n: number; tree: TreeSave } | null) {
  ui.classList.toggle('is-tour', !!step);
  if (step) $('#tourText').textContent = `Memory walk · ${step.i + 1} of ${step.n}`;
}
$('#tourStop').addEventListener('click', () => world.stopTour());

// ---------------------------------------------------------------- joystick
{
  const stick = $('#stick');
  const knob = $('#knob');
  let id = -1, cx = 0, cy = 0;
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    let dx = (e.clientX - cx) / 46;
    let dy = (e.clientY - cy) / 46;
    const l = Math.hypot(dx, dy);
    if (l > 1) {
      dx /= l;
      dy /= l;
    }
    knob.style.transform = `translate(${dx * 38}px, ${dy * 38}px)`;
    world.setMove(dx, -dy);
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = -1;
    knob.style.transform = '';
    world.setMove(0, 0);
  };
  stick.addEventListener('pointerdown', (e) => {
    id = e.pointerId;
    const r = stick.getBoundingClientRect();
    cx = r.left + r.width / 2;
    cy = r.top + r.height / 2;
    stick.setPointerCapture(id);
    move(e);
  });
  stick.addEventListener('pointermove', move);
  stick.addEventListener('pointerup', up);
  stick.addEventListener('pointercancel', up);
}

// -------------------------------------------------------------------- boot
const world = new World(document.getElementById('scene') as HTMLCanvasElement, save, audio, { toast, change: refresh, caption, met, tour });
if (import.meta.env.DEV) (window as unknown as { __world: World }).__world = world;

world
  .load((p, label) => {
    $('#loadBar').style.transform = `scaleX(${p})`;
    $('#loadText').textContent = label;
  })
  .then(() => {
    $('#loadText').textContent = 'Wander. Plant what you feel. Let it grow.';
    ui.querySelector('.splash__bar')!.classList.add('is-done');
    $('#splash').classList.add('is-ready');
    $('#begin').hidden = false;
    refresh();
  })
  .catch((err) => {
    console.error(err);
    $('#loadText').textContent = 'The grove could not load. Check your connection and reload.';
  });

$('#begin').addEventListener('click', () => {
  audio.start();
  audio.setVolumes(save.sound ? 0.85 : 0, save.settings.music ? 0.6 : 0);
  audio.ui('click');
  $('#splash').classList.add('is-gone');
  ui.classList.add('is-live');
  world.active = true;
  refresh();
  if (matured > 0) window.setTimeout(() => toast(matured === 1 ? 'A tree reached full size while you were away.' : `${matured} trees reached full size while you were away.`), 1200);
  pendingArrivals.forEach((id) => toast(ARRIVED[id]));
});
$('#menuBtn').addEventListener('click', () => {
  audio.ui('open');
  menuSheet();
});
$('#plantBtn').addEventListener('click', () => {
  audio.ui('open');
  plantSheet();
});

if ('serviceWorker' in navigator && import.meta.env.MODE === 'production') {
  window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
