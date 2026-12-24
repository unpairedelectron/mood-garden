import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource-variable/inter';
import './style.css';
import type { Animal } from './animals';
import { CLASH, DYES, DYE_CSS, FACES, HEADS, NECKS, WEAR_NAMES, tidyWear } from './wearing';
import { AudioEngine } from './audio';
import { addShot, allShots, clearShots, dropShot, type Shot } from './album';
import { BUILD_BY_KIND } from './builds';
import { FRIENDS, PEOPLE, PERSON, mayBe, type PersonId } from './cast';
import { drawMap, onMap } from './map';
import { PARCELS, PLACE, PLACES, SECRETS, type Place, type PlaceId, type Secret } from './places';
import { FINDS, type FindDef } from './finds';
import type { Card } from './evening';
import { sizeWord, since, wait } from './growing';
import type { Stage } from './ritual';
import { LEVELS, closed, progress } from './levels';
import { PIECES } from './tunes';
import { Friends, clean, decodeGrove, encodeGrove, host, type Grove } from './friends';
import { GUIDE, PAGE } from './guide';
import { buzz, canShare, give, isApp, ready, restore, setBuzz, share, shell } from './native';
import { MOODS, MOOD_BY_ID, type MoodId } from './moods';
import { TREES_TO_CLAIM, nextRank, rankOf } from './realm';
import { KEY, applyAway, clearSave, loadSave, maxTrees, saving, tidy, writeSave, type BuildKind, type FindId, type Settings, type TreeSave } from './state';
import { World, type Action, type Label, type View } from './world';
import { dayKey, deed, today, wishText, type Deed } from './wishes';

await restore(KEY);
const save = loadSave();
const isNew = save.trees.length === 0;
const away = applyAway(save), matured = away.grown;
const audio = new AudioEngine();
const ui = document.getElementById('ui')!;
const $ = <T extends HTMLElement>(sel: string) => ui.querySelector(sel) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
const fmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

const ICONS = {
  camera: '<path d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.4"/>',
  friends: '<circle cx="9" cy="9" r="3.2"/><path d="M3 19c.4-3.4 2.8-5.2 6-5.2s5.600 1.800 6 5.200M15.500 6.200a3 3 0 0 1 0 5.700M17.500 14.300c2 .6 3.200 2.200 3.500 4.700"/>',
  build: '<path d="M3.500 11.500 12 4.500l8.500 7M6 10v9.500h12V10M10 19.500V14h4v5.500"/>',
};
function icon(n: keyof typeof ICONS) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;
}
const VIEWS: [View, string][] = [['eyes', 'Eyes'], ['follow', 'Behind'], ['side', 'Side'], ['sky', 'Sky'], ['top', 'Top']];

ui.innerHTML = `
  <header class="top">
    <button class="pill" id="countPill" aria-label="Today in your forest"><i class="leaf"></i><b id="count">0</b><span id="countLabel">trees</span><span class="dots" id="dots" aria-hidden="true"></span></button>
    <button class="round round--first" id="viewBtn" aria-label="Camera angles" aria-expanded="false">${icon('camera')}</button>
    <button class="round" id="friendsBtn" aria-label="Friends">${icon('friends')}<em id="friendDot" hidden></em></button>
    <button class="round" id="menuBtn" aria-label="Menu"><i></i><i></i><i></i></button>
  </header>
  <div class="views" id="views"></div>
  <div class="labels" id="labels" aria-hidden="true"></div>
  <div class="visit" id="visit"><span id="visitText"></span><button data-emote="wave">Wave</button><button data-emote="love">Love it</button><button id="goHome">Go home</button></div>
  <div class="actions" id="actions"></div>
  <div class="place" id="place"><p id="placeText"></p><div><button class="ghost" id="placeNo">Cancel</button><button class="ghost" id="placeTurn">Turn</button><button class="cta" id="placeYes">Build</button></div></div>
  <div class="needle" id="needle"><i></i><span></span></div>
  <div class="tune" id="tune" role="status"></div>
  <div class="rise" id="rise" role="status"></div>
  <div class="choose" id="choose" role="dialog" aria-label="Choose who you are"><p>Who will you be?</p><h2 id="whoName"></h2><span id="whoAbout"></span><div class="faces" id="faces">${PEOPLE.map((q) => `<button data-who="${q.id}" aria-label="${q.name}"><img src="${import.meta.env.BASE_URL}assets/people/${q.id}.webp" alt="" /><b>${q.name}</b></button>`).join('')}</div><div class="wear" id="wear"></div><div class="row"><button class="ghost" id="wearBtn" aria-expanded="false">Something to wear</button><button class="cta" id="whoYes">Walk as Mira</button></div></div>
  <div class="coach" id="coach"></div>
  <div class="caption" id="caption"></div>
  <div class="toast" id="toast"></div>
  <div class="stick" id="stick"><div class="stick__knob" id="knob"></div></div>
  <div class="film" id="film"><b id="filmDate"></b><div class="film__bar"><i id="filmBar"></i></div><button id="filmStop">Stop</button></div>
  <div class="breath" id="breath" role="status"><div class="breath__ring"><i></i></div><b id="breathWord"></b><span id="breathLeft"></span><button id="breathStop">Finish</button></div>
  <div class="tour" id="tour"><span id="tourText"></span><button id="tourStop">End walk</button></div>
  <div class="photo" id="photo">
    <div class="seg" id="photoViews">${VIEWS.map(([v, t]) => `<button data-view="${v}">${t}</button>`).join('')}</div>
    <label for="hour">Time of day</label>
    <input id="hour" type="range" min="0" max="24" step="0.05" />
    <div class="photo__row"><button class="ghost" id="photoDone">Done</button><button class="shutter" id="shutter" aria-label="Take picture"></button><button class="ghost" id="photoZoom">1×</button></div>
  </div>
  <button class="build" id="buildBtn" aria-label="Build">${icon('build')}</button>
  <button class="plant" id="plantBtn"><i class="leaf"></i><span>Plant</span></button>
  <div class="rite" id="rite">
    <div class="rite__head" role="status"><p id="riteText"></p><span id="riteSub"></span><div class="rite__bar"><i id="riteBar"></i></div></div>
    <div class="rite__seeds" id="riteSeeds">${MOODS.map((m) => `<button data-seed="${m.id}" style="--c:${m.css}">${m.name}</button>`).join('')}</div>
    <form class="rite__words" id="riteWords"><input id="riteNote" maxlength="120" placeholder="A few words, or none" aria-label="A few words, or none" autocomplete="off" enterkeyhint="done" /><button class="cta">Let it go</button></form>
    <div class="rite__foot"><button id="riteStop">Not now</button><button id="riteAuto"></button></div>
  </div>
  <div class="card" id="card" role="dialog" aria-live="polite"></div>
  <div class="scrim" id="scrim"></div>
  <section class="sheet" id="sheet" role="dialog" aria-modal="true" tabindex="-1"></section>
  <div class="shot" id="shot"></div>
  <div class="splash" id="splash">
    <div class="splash__kicker">A forest that grows from how you feel</div>
    <h1>Mood <em>Garden</em></h1>
    <div class="splash__sub">Quiet Forest</div>
    <p id="loadText">Opening the sky</p>
    <div class="splash__bar"><i id="loadBar"></i></div>
    <button id="begin" hidden>${isNew ? 'Step into the clearing' : 'Return to your grove'}</button>
  </div>
  <div class="lost" id="lost" hidden><h2>The picture was interrupted</h2><p>Your forest is saved.</p><button class="cta" id="lostGo">Continue</button></div>`;

let toastTimer = 0;
const queue: string[] = [];
/** Whatever was waiting its turn, once you are not in the middle of something with someone. */
function speakNext() {
  if (!queue.length || $('#toast').classList.contains('is-on')) return;
  if (world.doings?.partner || world.ritual?.on || world.evening.on) window.setTimeout(speakNext, 1500);
  else toast(queue.shift()!);
}
function toast(text: string, now = false) {
  const el = $('#toast');
  if (!now && (el.classList.contains('is-on') || world.ritual?.on)) {
    if (queue.length < 5 && !queue.includes(text)) queue.push(text);
    if (world.ritual?.on) window.setTimeout(speakNext, 1500);
    return;
  }
  el.textContent = text;
  el.classList.add('is-on');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    el.classList.remove('is-on');
    window.setTimeout(speakNext, 500);
  }, 4600);
}

let hint = '';
const COACH = ['Use the stick to walk. Drag to look around. Pinch to rise above the trees.', 'Tap Plant, and kneel down where you are.', ''];

function refresh() {
  const here = world.save;
  $('#count').textContent = String(here.trees.length);
  $('#countLabel').textContent = here.trees.length === 1 ? 'tree' : 'trees';
  const v = world.visiting;
  ui.classList.toggle('is-visiting', !!v);
  if (v) $('#visitText').textContent = title(v.grove);
  const t = today(save, world.grown);
  const step = progress(save, world.grown);
  $('#countPill').style.setProperty('--p', String(step.next?.share ?? 1));
  $('#dots').innerHTML = t.ids.map((d) => `<i class="${t.done.includes(d) ? 'is-on' : ''}"></i>`).join('');
  friends.publish(save);
  const coach = $('#coach');
  ui.classList.toggle('is-eve', world.evening.on);
  const text = world.evening.on ? hint : COACH[Math.min(save.tutorial, COACH.length - 1)] || hint;
  coach.textContent = text;
  coach.classList.toggle('is-on', !!text && world.active);
}

const title = (g: Grove) => g.name || (g.by ? `${g.by}’s forest` : 'A friend’s forest');

function caption(t: TreeSave | null) {
  const el = $('#caption');
  if (!t) {
    el.classList.remove('is-on');
    return;
  }
  const def = MOOD_BY_ID[t.mood];
  el.innerHTML = `<b style="color:${def.css}">${def.name}</b><span>${def.tree} · ${sizeWord(t.growth)} · planted ${since(t.planted)}</span>${t.note ? `<em>“${esc(t.note)}”</em>` : ''}`;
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
  if (world.active && !world.evening.on) quietly(ARRIVED[id]);
  else pendingArrivals.push(id);
}
/** News that can wait until you are done with whoever you are with. */
function quietly(text: string) {
  if (world.doings?.partner) window.setTimeout(() => quietly(text), 2500);
  else toast(text);
}
const pendingArrivals: string[] = [];
function did(d: Deed) {
  const r = deed(save, d, world.grown);
  if (r === 'none' || world.evening.on) return;
  buzz(r === 'all' ? 'good' : 'soft');
  toast(r === 'all' ? 'That was all three for today. A sky lantern is waiting for you.' : `Today: ${wishText(d).toLowerCase()}. Done.`);
  refresh();
}
const WONDER = { rainbow: 'Turn your back to the sun. There is a rainbow.', star: 'A shooting star.', aurora: 'Look up. The northern lights are out.' };
function wonder(id: keyof typeof WONDER) {
  if (id === 'star' && save.sky.includes(id)) return;
  if (!world.evening.on) toast(WONDER[id]);
  if (!world.visiting && !save.sky.includes(id)) save.sky.push(id);
}

// ------------------------------------------------------------- who you are
let picking: PersonId = 'mira', settled = true;
/** Those who live further out can be you once they are friends. */
function shutFaces() {
  for (const q of PEOPLE) {
    const b = ui.querySelector<HTMLElement>(`[data-who="${q.id}"]`)!, no = !mayBe(q.id, save.bonds);
    b.classList.toggle('is-shut', no);
    b.setAttribute('aria-label', no ? `${q.name}, met at ${q.far}` : q.name);
  }
}
async function pick(id: PersonId) {
  if (!mayBe(id, save.bonds)) {
    const q = PERSON[id], n = save.bonds[id] ?? 0;
    toast(n || save.folk.includes(id) ? `${q.name} lives at ${q.far}. Talk ${FRIENDS - n} more time${FRIENDS - n === 1 ? '' : 's'} and you are friends.` : 'Someone you have not met yet. They live out beyond the forest.', true);
    return;
  }
  picking = id;
  settled = false;
  const q = PERSON[id];
  $('#whoName').textContent = q.name;
  $('#whoAbout').textContent = q.about + '.';
  $('#whoYes').textContent = `Walk as ${q.name}`;
  ui.querySelectorAll<HTMLElement>('[data-who]').forEach((b) => b.classList.toggle('is-on', b.dataset.who === id));
  ui.querySelector(`[data-who="${id}"]`)!.scrollIntoView({ inline: 'center', block: 'nearest', behavior: save.settings.motion === 'calm' ? 'auto' : 'smooth' });
  $('#choose').classList.add('is-busy');
  await world.become(id);
  if (picking !== id) return;
  settled = true;
  $('#choose').classList.remove('is-busy');
}
/** Headphones, a shawl, a hat: whatever they feel like. */
function wardrobe() {
  const w = save.wear, no = CLASH[picking] ?? [], shut = (q: string) => (closed(q, save) ? 'is-shut' : '');
  const row = (slot: 'head' | 'neck' | 'face', name: string, list: readonly string[]) => `<div><small>${name}</small><p>${list.filter((q) => !no.includes(q)).map((q) => `<button data-slot="${slot}" data-v="${q}" class="${w[slot] === q || (q === 'none' && no.includes(w[slot])) ? 'is-on' : shut(q)}">${WEAR_NAMES[q]}</button>`).join('')}</p></div>`;
  $('#wear').innerHTML = row('head', 'Head', HEADS) + row('neck', 'Shoulders', NECKS) + row('face', 'Face', FACES)
    + `<div><small>Wool</small><p>${DYES.map((d) => `<button data-slot="dye" data-v="${d}" class="dye ${w.dye === d ? 'is-on' : shut(d)}" style="--dye:${DYE_CSS[d]}" aria-label="${WEAR_NAMES[d]}"></button>`).join('')}</p></div>`;
}
function wearing(on: boolean) {
  $('#choose').classList.toggle('is-wear', on);
  $('#wearBtn').setAttribute('aria-expanded', String(on));
  $('#wearBtn').textContent = on ? 'Back to faces' : 'Something to wear';
  if (on) wardrobe();
}
$('#wearBtn').addEventListener('click', () => {
  audio.ui('click');
  wearing(!$('#choose').classList.contains('is-wear'));
});
$('#wear').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-slot]');
  if (!b) return;
  const not = closed(b.dataset.v!, save);
  if (not && !b.classList.contains('is-on')) {
    toast(`${WEAR_NAMES[b.dataset.v!]}. ${not}.`, true);
    return;
  }
  audio.rustle();
  world.dress(tidyWear({ ...save.wear, [b.dataset.slot!]: b.dataset.v }));
  wardrobe();
});
function chooser(wear = false) {
  wearing(wear);
  shutFaces();
  closeSheet();
  setViews(false);
  ui.classList.add('is-choosing');
  world.choose(true);
  void pick(save.who || PEOPLE[Math.floor(Math.random() * 4)].id);
}
ui.querySelectorAll<HTMLButtonElement>('[data-who]').forEach((b) => b.addEventListener('click', () => {
  audio.ui('click');
  void pick(b.dataset.who as PersonId);
}));
$('#whoYes').addEventListener('click', () => {
  if (!settled) return;
  const first = !save.who;
  save.who = picking;
  if (!save.nick) save.nick = PERSON[picking].name;
  ui.classList.remove('is-choosing');
  world.choose(false);
  world.store();
  buzz('good');
  refresh();
  if (first) world.evening.start();
});

// ---------------------------------------------- settling in, and keepsakes
function rose() {
  const l = LEVELS[save.level], box = $('#rise');
  box.innerHTML = `<span>You have become</span><b>${l.name}</b><p>${l.says}. And a sky lantern, to mark the day.</p>`;
  box.classList.add('is-on');
  window.setTimeout(() => box.classList.remove('is-on'), 6500);
}
/** Out beyond: arriving somewhere, and stumbling on something. */
function announce(over: string, name: string, says: string) {
  const box = $('#rise');
  box.innerHTML = `<span>${over}</span><b>${name}</b><p>${says}.</p>`;
  box.classList.add('is-on');
  window.setTimeout(() => box.classList.remove('is-on'), 6800);
}
const arrived = (p: Place) => announce(save.places.length === PLACES.length ? 'The last of the eight' : 'You have found', p.name, p.about);
const wondered = (q: Secret) => announce(save.secrets.length === SECRETS.length ? 'The very last wonder' : `Wonder ${save.secrets.length} of ${SECRETS.length}`, q.name, q.about);
function levelCard() {
  const q = progress(save, world.grown);
  return `<div class="level"><small>Level ${q.level + 1} of ${LEVELS.length}</small><strong>${q.name}</strong>${q.next
    ? `<div class="bar"><i style="transform:scaleX(${q.next.share})"></i></div><p>Next: ${q.next.name}. ${q.next.says}.</p><ul class="goals">${q.next.needs.map((n) => `<li class="${n.have >= n.of ? 'is-done' : ''}"><i></i><div><strong>${n.text}</strong>${n.of > 1 && n.have < n.of ? `<span>${n.have} of ${n.of}</span>` : ''}</div></li>`).join('')}</ul>`
    : '<p>The whole forest is open to you.</p>'}</div>`;
}
const picture = (id: FindId) => `${import.meta.env.BASE_URL}assets/build/find-${id}.webp`;
function found(f: FindDef) {
  const n = save.finds.length;
  openSheet(`<img class="keepsake" src="${picture(f.id)}" alt="" /><h2>${f.name}</h2><p class="sheet__sub">${f.about}</p><p class="credit">${n} of ${FINDS.length} keepsakes found</p><div class="row"><button class="ghost" id="later">${f.stays ? 'Leave it here' : 'Keep it for later'}</button><button class="cta" id="useNow">${f.use}</button></div>`);
  sheet.querySelector('#later')!.addEventListener('click', () => {
    closeSheet();
    if (!f.stays) toast('It is with your keepsakes, in the menu.');
  });
  sheet.querySelector('#useNow')!.addEventListener('click', () => use(f.id));
}
function use(id: FindId) {
  audio.ui('click');
  if (id === 'clock') return clockSheet();
  closeSheet();
  if (id === 'spyglass') {
    world.setView('eyes');
    setPhoto(true);
    world.setZoom(3.6);
    $('#photoZoom').textContent = '3.6×';
  } else if (id === 'chest') {
    if (world.finds.standing('chest', world.pos.x, world.pos.z, 3)) save.chest === dayKey() ? toast('Empty for today. There will be something new tomorrow.') : world.act('chest');
    else toast('The seed chest is waiting in Amber Glade.');
  } else if (id === 'rocker') world.finds.standing('rocker', world.pos.x, world.pos.z, 3) ? world.act('rock') : toast('The rocking chair is out in Evening Meadow.');
  else world.use(id);
}
function clockSheet() {
  openSheet(`<h2>Set the hour</h2><p class="sheet__sub">The sky will follow.</p><div class="tiles hours">${([[5.6, 'First light'], [9, 'Morning'], [13, 'Midday'], [16.8, 'Golden hour'], [18.9, 'Dusk'], [23, 'Midnight']] as const).map(([h, t]) => `<button data-h="${h}"><strong>${t}</strong></button>`).join('')}</div>`);
  sheet.querySelectorAll<HTMLButtonElement>('[data-h]').forEach((b) => b.addEventListener('click', () => {
    closeSheet();
    audio.knock();
    world.env.waitFor(Number(b.dataset.h));
  }));
}
function keepsakes() {
  openSheet(`
    <h2>Keepsakes</h2>
    <p class="sheet__sub">${save.finds.length} of ${FINDS.length} found. Every glade hides one, and shows it once the glade is yours.</p>
    <div class="keeps">${FINDS.map((f) => {
      const got = save.finds.includes(f.id), g = world.glades.find((q) => q.glade.id === f.glade)!;
      return got ? `<button data-use="${f.id}"><img src="${picture(f.id)}" alt="" /><strong>${f.name}</strong><span>${f.id === 'lamp' && world.carrying ? 'Put it out' : f.id === 'compass' && world.seeking ? 'Put it away' : f.use}</span></button>` : `<div><u>?</u><strong>${g.glade.name}</strong><span>${g.held ? 'Hidden here. Look for a glint' : 'Claim this glade first'}</span></div>`;
    }).join('')}</div>
    <h3>Fireside tunes</h3>
    <p class="sheet__sub">${save.heard.length ? `${save.heard.length} of ${PIECES.length} heard: ${PIECES.filter((q) => save.heard.includes(q.id)).map((q) => q.name).join(', ')}.` : 'Sit by a fire and listen. Each time it is something different.'}</p>
    ${save.seeds ? `<p class="next"><strong>${save.seeds} old seed${save.seeds > 1 ? 's' : ''}</strong><span>Your next tree${save.seeds > 1 ? 's' : ''} will come up as ${save.seeds > 1 ? 'saplings' : 'a sapling'}.</span></p>` : ''}
    <div class="row"><button class="ghost" id="back">Back</button></div>`);
  sheet.querySelector('#back')!.addEventListener('click', menuSheet);
  sheet.querySelectorAll<HTMLButtonElement>('[data-use]').forEach((b) => b.addEventListener('click', () => use(b.dataset.use as FindId)));
}
function needle(n: { angle: number; text: string } | null) {
  const el = $('#needle');
  el.classList.toggle('is-on', !!n);
  if (!n) return;
  (el.children[0] as HTMLElement).style.transform = `rotate(${n.angle}rad)`;
  if (el.children[1].textContent !== n.text) el.children[1].textContent = n.text;
}
audio.onTune = (name) => {
  const el = $('#tune');
  el.classList.toggle('is-on', !!name);
  if (!name) return;
  el.textContent = name;
  window.setTimeout(() => el.classList.remove('is-on'), 7000);
  const id = PIECES.find((q) => q.name === name)?.id;
  if (id && !save.heard.includes(id)) save.heard.push(id);
};

// ------------------------------------------------------------------ sheets
const sheet = $('#sheet');
const scrim = $('#scrim');
function openSheet(html: string) {
  sheetIs = '';
  setViews(false);
  sheet.innerHTML = `<div class="sheet__grip"></div>${html}`;
  sheet.classList.add('is-on');
  scrim.classList.add('is-on');
  sheet.scrollTop = 0;
  sheet.focus({ preventScroll: true });
  world.setMove(0, 0);
}
function closeSheet() {
  sheet.classList.remove('is-on');
  scrim.classList.remove('is-on');
  for (const u of urls.splice(0)) URL.revokeObjectURL(u);
  (document.activeElement as HTMLElement | null)?.blur();
}
scrim.addEventListener('click', () => {
  audio.ui('close');
  closeSheet();
});

// ------------------------------------------------- planting with your hands
const SAYS: Partial<Record<Stage, string>> = {
  open: 'Rub the earth open', seed: 'How do you feel, right now?', cover: 'Push the earth back over it', press: 'Press it down, and hold', water: 'Hold to give it water', rise: '',
};
const SPEAK: Record<MoodId, string> = { joy: 'What was good?', calm: 'What is quiet now?', love: 'Who, or what?', hope: 'What are you hoping for?', courage: 'What are you facing?', sorrow: 'What are you missing?' };
function rite(stage: Stage | null) {
  ui.classList.toggle('is-rite', !!stage);
  const R = world.ritual, box = $('#rite');
  if (!stage) return;
  box.dataset.stage = stage;
  const def = R.mood ? MOOD_BY_ID[R.mood] : null;
  $('#riteText').textContent = stage === 'words' && def ? SPEAK[def.id] : (SAYS[stage] ?? '');
  $('#riteSub').textContent = stage === 'words' && def ? `${def.name} grows into ${/^[aeiou]/i.test(def.tree) ? 'an' : 'a'} ${def.tree.toLowerCase()}` : '';
  $('#riteAuto').textContent = stage === 'words' ? 'Another seed' : 'Do it for me';
  if (stage === 'words') ($('#riteNote') as HTMLInputElement).value = '';
  else ($('#riteNote') as HTMLInputElement).blur();
}
/** The names stand by the seeds; the line under the words fills as you work. */
function riteFrame() {
  if (!world.ritual?.on) return;
  const R = world.ritual;
  $('#riteBar').style.transform = `scaleX(${R.done.toFixed(3)})`;
  if (R.stage === 'seed') for (const s of R.spots()) {
    const b = $(`[data-seed="${s.mood}"]`);
    b.style.transform = `translate(${(((s.x + 1) / 2) * innerWidth).toFixed(1)}px, ${(((1 - s.y) / 2) * innerHeight).toFixed(1)}px) translate(-50%, -20px)`;
  }
}
$('#riteSeeds').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-seed]');
  if (b) world.ritual.choose(b.dataset.seed as MoodId);
});
$('#riteWords').addEventListener('submit', (e) => {
  e.preventDefault();
  const n = $('#riteNote') as HTMLInputElement;
  n.blur();
  world.ritual.tell(n.value);
});
$('#riteAuto').addEventListener('click', () => {
  if (world.ritual.stage === 'words') world.ritual.again();
  else world.ritual.auto = true;
});
$('#riteStop').addEventListener('click', () => {
  audio.ui('close');
  world.ritual.cancel();
});
function planted(t: TreeSave) {
  if (world.evening.on) {
    deed(save, 'plant', world.grown);
    world.evening.grew(t);
    return;
  }
  did('plant');
  const more = [`Your ${MOOD_BY_ID[t.mood].tree.toLowerCase()} is up. Give it ${wait(t.growth)}.`, 'There it is. It will be taller when you come back.', 'It has taken. The rest it does by itself.'];
  toast(more[save.trees.length % 3]);
}
/** Something quiet, across the whole picture: a goodnight, or what has grown. */
let cardIn = 0;
function card(c: Card | null) {
  const el = $('#card');
  window.clearTimeout(cardIn);
  if (!c) {
    el.classList.remove('is-on');
    ui.classList.remove('is-card');
    world.dim = 0;
    return;
  }
  el.dataset.kind = c.kind;
  el.style.setProperty('--c', MOOD_BY_ID[c.mood].css);
  el.innerHTML = `<b>${c.head}</b>${c.words ? `<em>“${esc(c.words)}”</em>` : ''}<p>${c.text}</p><button>${c.kind === 'night' ? 'Stay a little longer' : 'Walk on'}</button>`;
  el.querySelector('button')!.addEventListener('click', () => {
    audio.ui('close');
    card(null);
  });
  ui.classList.add('is-card');
  el.classList.add('is-on');
  if (c.kind === 'again') cardIn = window.setTimeout(() => card(null), 26000);
}

function menuSheet() {
  const life = world.life.creatures;
  const here = life.filter((c) => c.here);
  const next = life.find((c) => !c.here);
  openSheet(`
    <h2>${esc(save.forestName) || 'Your forest'}</h2>
    <p class="sheet__sub">${rankOf(save.glades.length)} · ${world.env.seasonName[0].toUpperCase() + world.env.seasonName.slice(1)} · ${world.env.describe()}</p>
    <div class="stats"><div><b>${save.trees.length}</b>planted</div><div><b>${save.glades.length} of 9</b>glades</div><div><b>${here.length}</b>kinds of life</div></div>
    <div class="tiles">
      <button data-go="land" class="wide"><strong>The map</strong><span>${save.places.length} of ${PLACES.length} places found beyond your forest${save.secrets.length ? `, and ${save.secrets.length} hidden wonder${save.secrets.length === 1 ? '' : 's'}` : ''}</span></button>
      <button data-go="tour" ${save.trees.length ? '' : 'disabled'}><strong>Memory walk</strong><span>Be led past what you planted, oldest first</span></button>
      <button data-go="photo"><strong>Photo</strong><span>Pick the light and take a picture</span></button>
      <button data-go="keeps"><strong>Keepsakes</strong><span>${save.finds.length} of ${FINDS.length} found, ready to use</span></button>
      <button data-go="who"><strong>${save.who ? PERSON[save.who].name : 'You'}</strong><span>Change who you walk as</span></button>
      <button data-go="wear"><strong>Wardrobe</strong><span>Headphones, shawls and hats</span></button>
      <button data-go="guide"><strong>Field guide</strong><span>${Object.keys(save.guide).length} of ${GUIDE.length} photographed, and your album</span></button>
      <button data-go="film" ${save.trees.length > 2 ? '' : 'disabled'}><strong>Watch it grow</strong><span>${save.trees.length > 2 ? 'Your whole forest, from the first tree' : 'Needs three trees'}</span></button>
      <button data-go="year"><strong>Your year</strong><span>What you have felt, month by month</span></button>
      <button data-go="map"><strong>Your realm</strong><span>See your land from above and what to claim next</span></button>
      <button data-go="settings"><strong>Settings</strong><span>Season, comfort, sound, your data</span></button>
    </div>
    ${next ? `<p class="next"><strong>Next to arrive: ${next.name.replace(/^(A|The) /, (m) => m.toLowerCase())}</strong><span>${next.needs}.</span></p>` : ''}
    <h3>Who lives here</h3>
    <ul class="goals">${life.map((c) => `<li class="${c.here ? 'is-done' : ''}"><i></i><div><strong>${c.name}</strong><span>${c.here ? 'Living in your grove' : c.needs}</span></div></li>`).join('')}</ul>
    <h3>Your trees</h3>
    ${save.trees.length
      ? `<ul class="journal">${[...save.trees].sort((a, b) => b.planted - a.planted).map((t) => {
          const def = MOOD_BY_ID[t.mood];
          return `<li style="--c:${def.css}"><i></i><div><strong>${def.name}</strong><time>${fmt.format(t.planted)} · ${sizeWord(t.growth)}</time>${t.note ? `<p>${esc(t.note)}</p>` : ''}<button class="link" data-id="${t.id}">Let go</button></div></li>`;
        }).join('')}</ul>`
      : '<p class="sheet__sub">Nothing planted yet. Close this and tap Plant.</p>'}
`);
  sheet.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((b) =>
    b.addEventListener('click', () => {
      audio.ui('click');
      if (b.dataset.go === 'land') mapSheet();
      else if (b.dataset.go === 'year') yearSheet();
      else if (b.dataset.go === 'map') realmSheet();
      else if (b.dataset.go === 'keeps') keepsakes();
      else if (b.dataset.go === 'wear') world.visiting ? toast('You can change once you are home.', true) : chooser(true);
      else if (b.dataset.go === 'who') world.visiting ? toast('You can change once you are home.', true) : chooser();
      else if (b.dataset.go === 'settings') settingsSheet();
      else if (b.dataset.go === 'guide') void guideSheet();
      else {
        closeSheet();
        if (b.dataset.go === 'tour') world.startTour();
        else if (b.dataset.go === 'film') film();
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

// ------------------------------------------------------------------- today
function todaySheet() {
  const t = today(save, world.grown), night = world.env.day < 0.5, hello = world.env.hour < 5 ? 'The small hours' : world.env.hour < 12 ? 'Good morning' : world.env.hour < 17.5 ? 'Good afternoon' : 'Good evening';
  const kin = save.kin.filter((k) => k.trust > 0);
  openSheet(`
    <h2>${hello}${save.nick ? `, ${esc(save.nick)}` : ''}</h2>
    ${levelCard()}
    <h3>Three small things for today</h3>
    <ul class="goals wishes">${t.ids.map((d) => `<li class="${t.done.includes(d) ? 'is-done' : ''}"><i></i><div><strong>${wishText(d)}</strong></div></li>`).join('')}</ul>
    <div class="lamp"><div><strong>${save.lanterns} sky lantern${save.lanterns === 1 ? '' : 's'}</strong><span>${!save.lanterns ? 'Finish today’s three to earn one.' : night ? 'Send one up and the forest answers.' : 'They fly after dark.'}</span></div><button class="cta" id="release" ${save.lanterns && night && !world.visiting ? '' : 'disabled'}>Release</button></div>
    ${kin.length ? `<h3>Animals who know you</h3><ul class="people kin">${kin.map((k) => `<li><div><strong>${esc(k.name) || { deer: 'A spotted deer', stag: 'The stag', fox: 'The fox' }[k.kind]}</strong><span>${k.trust >= 4 ? 'Trusts you, and will walk with you' : k.trust >= 2 ? 'Knows you' : 'Getting used to you'}</span></div><div class="hearts" aria-label="Trust ${Math.min(5, k.trust)} of 5">${[1, 2, 3, 4, 5].map((n) => `<i class="${k.trust >= n ? 'is-on' : ''}"></i>`).join('')}</div></li>`).join('')}</ul>` : ''}`);
  sheet.querySelector('#release')!.addEventListener('click', () => {
    save.lanterns--;
    closeSheet();
    world.release();
    world.store();
  });
}
function nameSheet(a: Animal) {
  const kin = a.kin;
  if (!kin) return;
  openSheet(`
    <h2>What will you call ${{ deer: 'this deer', stag: 'the stag', fox: 'the fox' }[kin.kind]}?</h2>
    <input id="kinName" maxlength="16" placeholder="A name" autocomplete="off" aria-label="Name" value="${esc(kin.name)}" />
    <button class="cta" id="kinOk">Give this name</button>`);
  sheet.querySelector('#kinOk')!.addEventListener('click', () => {
    const name = clean((sheet.querySelector('#kinName') as HTMLInputElement).value, 16);
    if (!name) return;
    kin.name = name;
    closeSheet();
    world.store();
    buzz('good');
    toast(`${name} looks up, as if it always had that name.`);
  });
}

// ----------------------------------------------------- field guide and album
let urls: string[] = [];
const urlOf = (b: Blob) => {
  const u = URL.createObjectURL(b);
  urls.push(u);
  return u;
};
async function guideSheet() {
  const shots = await allShots().catch((): Shot[] => []), by = new Map(shots.map((q) => [q.id, q]));
  const cell = (id: string) => {
    const p = PAGE[id], shot = by.get(save.guide[id]), got = id in save.guide;
    return `<button class="page ${got ? 'is-got' : ''}" data-page="${id}">${shot ? `<img src="${urlOf(shot.thumb)}" alt="" loading="lazy" />` : '<u></u>'}<strong>${got ? p.name : '?'}</strong><span>${got ? '' : p.hint}</span></button>`;
  };
  openSheet(`
    <h2>Field guide</h2>
    <p class="sheet__sub">${Object.keys(save.guide).length} of ${GUIDE.length} pages filled. Open Photo and get each one clearly in the frame.</p>
    ${(['Animals', 'Trees', 'Sky'] as const).map((g) => `<h3>${g}</h3><div class="pages">${GUIDE.filter((p) => p.group === g).map((p) => cell(p.id)).join('')}</div>`).join('')}
    <h3>Album</h3>
    ${shots.length ? `<div class="album">${shots.map((q) => `<button data-shot="${q.id}" aria-label="${esc(q.caption)}, ${fmt.format(q.at)}"><img src="${urlOf(q.thumb)}" alt="" loading="lazy" /></button>`).join('')}</div>` : '<p class="sheet__sub">Pictures you take are kept here, on this device only.</p>'}
    <div class="row"><button class="ghost" id="back">Back</button><button class="cta" id="shoot">Open the camera</button></div>`);
  sheet.querySelector('#back')!.addEventListener('click', menuSheet);
  sheet.querySelector('#shoot')!.addEventListener('click', () => {
    closeSheet();
    setPhoto(true);
  });
  sheet.querySelectorAll<HTMLButtonElement>('[data-page]').forEach((b) => b.addEventListener('click', () => {
    const p = PAGE[b.dataset.page!];
    if (!(p.id in save.guide)) return toast(`${p.hint}.`, true);
    pageSheet(p.id, by.get(save.guide[p.id]));
  }));
  sheet.querySelectorAll<HTMLButtonElement>('[data-shot]').forEach((b) => b.addEventListener('click', () => {
    const q = by.get(Number(b.dataset.shot));
    if (q) showShot(q.blob, q.caption, q);
  }));
}
function pageSheet(id: string, shot?: Shot) {
  const p = PAGE[id];
  openSheet(`${shot ? `<img class="plate" src="${urlOf(shot.blob)}" alt="Your picture: ${esc(p.name)}" />` : ''}<h2>${p.name}</h2><p class="sheet__sub">${p.about}</p>${shot ? `<p class="credit">Photographed ${fmt.format(shot.at)}</p>` : ''}<div class="row"><button class="ghost" id="back">Back</button></div>`);
  sheet.querySelector('#back')!.addEventListener('click', () => void guideSheet());
}

// --------------------------------------------------------------- the map
/** The clearing in the middle: yours, or whoever's you are visiting. */
const homeName = () => esc((world.visiting ? world.save : save).forestName) || (world.visiting ? 'Their forest' : 'Your forest');
const bearing = (x: number, z: number) => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][((Math.round(Math.atan2(x, -z) / (Math.PI / 4)) % 8) + 8) % 8];
let marked: PlaceId | 'home' | null = null;
function mapSheet(at: PlaceId | 'home' | null = null) {
  marked = at;
  openSheet(`
    <h2>The land around</h2>
    <p class="sheet__sub">${save.places.length === PLACES.length ? 'Every place is on the map. The wonders are not.' : save.places.length ? 'Tap a place. Follow any trail to fill in the rest.' : 'Trails lead out of your forest on every side. Tap a question mark to be shown the way.'}</p>
    <div class="map"><canvas id="mapCv" width="1400" height="1400" role="img" aria-label="Map of the land"></canvas>
      <button data-pin="home" style="left:50%;top:51%" aria-label="${homeName()}"><span>${homeName()}</span></button>
      ${PLACES.map((p) => { const got = save.places.includes(p.id); return `<button data-pin="${p.id}" class="${got ? '' : 'is-new'}" style="left:${onMap(p.x) * 100}%;top:${onMap(p.z) * 100}%" aria-label="${got ? p.name : `Not found yet, to the ${bearing(p.x, p.z)}`}"><span>${got ? p.name : ''}</span></button>`; }).join('')}
    </div>
    <div id="pinCard" aria-live="polite"></div>
    <h3>Hidden wonders</h3>
    <p class="sheet__sub">${save.secrets.length} of ${SECRETS.length} found. Nobody will point them out to you.</p>
    <ul class="goals wonders">${[...SECRETS].sort((a, b) => Number(save.secrets.includes(b.id)) - Number(save.secrets.includes(a.id))).map((q) => { const got = save.secrets.includes(q.id); return `<li class="${got ? 'is-done' : ''}"><i></i><div><strong>${got ? q.name : 'Something hidden'}</strong><span>${got ? q.about : q.hint}.</span></div></li>`; }).join('')}</ul>
    <h3>Who lives out there</h3>
    <ul class="people folk">${PEOPLE.filter((q) => q.far).map((q) => { const n = Math.min(FRIENDS, save.bonds[q.id] ?? 0), met = save.folk.includes(q.id); return `<li><img class="${met ? '' : 'is-far'}" src="${import.meta.env.BASE_URL}assets/people/${q.id}.webp" alt="" /><div><strong>${met ? q.name : 'Someone new'}</strong><span>${!met ? 'Not met yet' : n >= FRIENDS ? `A friend. Lives at ${q.far}` : q.far}</span></div><div class="hearts" aria-label="${n} of ${FRIENDS} talks">${[1, 2, 3, 4].map((i) => `<i class="${n >= i ? 'is-on' : ''}"></i>`).join('')}</div></li>`; }).join('')}</ul>
    <p class="credit">${save.sent.length} of ${PARCELS.length} parcels carried${save.skim ? `. Best stone: ${save.skim} skip${save.skim === 1 ? '' : 's'}` : ''}</p>
    <div class="row"><button class="ghost" id="back">Back</button></div>`);
  sheet.querySelector('#back')!.addEventListener('click', menuSheet);
  const draw = () => drawMap(sheet.querySelector('#mapCv') as HTMLCanvasElement, world.visiting ? { ...save, trees: world.save.trees } : save, { x: world.pos.x, z: world.pos.z, yaw: world.yaw });
  draw();
  sheet.querySelectorAll<HTMLButtonElement>('[data-pin]').forEach((b) => b.addEventListener('click', () => {
    audio.ui('click');
    marked = b.dataset.pin as PlaceId | 'home';
    pinCard();
  }));
  pinCard();
}
function pinCard() {
  const box = sheet.querySelector('#pinCard') as HTMLElement, id = marked;
  sheet.querySelectorAll<HTMLElement>('[data-pin]').forEach((b) => {
    b.classList.toggle('is-on', b.dataset.pin === id);
    b.setAttribute('aria-pressed', String(b.dataset.pin === id));
  });
  if (!id) return void (box.innerHTML = '');
  const p = id === 'home' ? null : PLACE[id], got = !p || save.places.includes(p.id), d = Math.hypot((p?.x ?? 0) - world.pos.x, (p?.z ?? 4) - world.pos.z), here = got && d < (p ? p.r + 6 : 40), mins = Math.max(1, Math.round(d / 1.25 / 60)), led = world.beyond.goal === id;
  box.innerHTML = `<div class="pin"><strong>${!p ? homeName() : got ? p.name : 'Not found yet'}</strong><span>${here ? 'You are here.' : `About ${mins} minute${mins === 1 ? '' : 's'} on foot.`}${p && got ? ` ${p.todo}.` : p ? ' Somebody lives there.' : ''}</span>${here ? '' : `<div class="row"><button class="ghost" id="pinWay">${led ? 'Stop leading me' : 'Show me the way'}</button>${got ? `<button class="cta" id="pinGo">${p ? 'Be there' : world.visiting ? 'Go back there' : 'Go home'}</button>` : ''}</div>`}</div>`;
  box.querySelector('#pinWay')?.addEventListener('click', () => {
    audio.ui('click');
    world.beyond.goal = led ? null : id;
    closeSheet();
    if (!led) toast('The needle shows the way. Go by the trail, there are things to see.', true);
  });
  box.querySelector('#pinGo')?.addEventListener('click', () => {
    audio.ui('click');
    closeSheet();
    world.beyond.goal = null;
    void world.travel(p);
  });
}

function realmSheet() {
  const up = nextRank(save.glades.length);
  openSheet(`
    <h2>${rankOf(save.glades.length)}</h2>
    <p class="sheet__sub">You hold ${save.glades.length} of 9 glades and have room for ${maxTrees(save)} trees.${up ? ` ${up[0] - save.glades.length} more and it becomes a ${up[1]}.` : ''}</p>
    <p class="next"><strong>To claim a glade</strong><span>Grow ${TREES_TO_CLAIM} trees there, then walk to its cairn of stones. What you hold can never be taken from you.</span></p>
    <ul class="goals glades">${world.glades.map((g) => `<li class="${g.held ? 'is-done' : ''}"><i></i><div><strong>${g.glade.name}</strong><span>${g.held ? `Yours · ${g.planted} tree${g.planted === 1 ? '' : 's'}` : g.ready ? 'Ready. Its cairn is lit' : `${g.grown} of ${TREES_TO_CLAIM} trees grown${g.planted > g.grown ? `, ${g.planted - g.grown} still growing` : ''}`}</span></div></li>`).join('')}</ul>
    <button class="cta" id="fly">See it from above</button>`);
  sheet.querySelector('#fly')!.addEventListener('click', () => {
    closeSheet();
    world.setView('top');
  });
}

function buildSheet() {
  const mine = save.builds;
  openSheet(`
    <h2>Build</h2>
    <p class="sheet__sub">Huts and camp can stand on any glade you hold. The longer you live here, the more you can make.</p>
    <div class="shop">${world.shop().map((b) => `<button data-kind="${b.kind}" ${b.locked || b.full ? 'disabled' : ''}><strong>${b.name}</strong><span>${b.about}</span><small>${b.locked ? `Opens at level ${b.opens + 1}, ${LEVELS[b.opens].name}` : b.full ? `${b.have} built${b.opens < save.level + 1 && save.level < LEVELS.length - 1 ? ', more later' : ''}` : `${b.have} of ${b.max} built`}</small></button>`).join('')}</div>
    ${levelCard()}
    ${mine.length ? `<h3>Standing now</h3><ul class="journal builds">${mine.map((b) => `<li><i></i><div><strong>${BUILD_BY_KIND[b.kind].name}</strong><button class="link" data-id="${b.id}">Take down</button></div></li>`).join('')}</ul>` : ''}`);
  sheet.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach((b) =>
    b.addEventListener('click', () => {
      audio.ui('click');
      closeSheet();
      world.startBuild(b.dataset.kind as BuildKind);
    }),
  );
  armed(sheet.querySelectorAll<HTMLButtonElement>('.link'), 'Tap again to take it down', (b) => {
    world.takeDown(Number(b.dataset.id));
    buildSheet();
  });
}
/** Buttons that ask once more before doing something final. */
function armed(list: NodeListOf<HTMLButtonElement>, ask: string, go: (b: HTMLButtonElement) => void) {
  list.forEach((b) => {
    let on = false;
    b.addEventListener('click', () => {
      if (on) return go(b);
      on = true;
      b.textContent = ask;
    });
  });
}

// ----------------------------------------------------------------- friends
let sheetIs = '';
const row = (g: Grove, id: string, by: string, live: boolean) => `<li><div><strong>${esc(by)}</strong><span>${live ? 'Here now · ' : ''}${esc(title(g))} · ${rankOf(g.glades.length)}, ${g.trees.length} trees</span></div><button data-visit="${esc(id)}">Visit</button>${live ? `<button class="link" data-mute="${esc(id)}">Hide</button>` : ''}</li>`;
function friendRows() {
  const open = friends.friends.filter((f) => f.grove);
  return [...open.map((f) => row(f.grove!, f.peer, f.name, true)), ...friends.saved.filter((q) => !open.some((f) => f.code && f.grove?.by === q.grove.by && f.grove?.name === q.grove.name)).map((q) => row(q.grove, 'saved:' + q.id, q.grove.by || 'A friend', false))].join('');
}
function friendsSheet() {
  openSheet(`
    <h2>Friends</h2>
    <p class="sheet__sub">Visitors can walk, wave and enjoy it. They can never change your forest, and the notes on your trees stay with you.</p>
    <div class="pair"><label>Your name<input id="nick" maxlength="16" value="${esc(save.nick)}" placeholder="Shown to friends" autocomplete="off" /></label><label>Forest name<input id="fname" maxlength="24" value="${esc(save.forestName)}" placeholder="Name your forest" autocomplete="off" /></label></div>
    <div id="liveBox" ${friends.live ? '' : 'hidden'}>
      <div class="set"><span>Let friends visit</span><div class="seg" id="openSeg"><button data-v="1" class="${save.open ? 'is-on' : ''}">Open</button><button data-v="0" class="${save.open ? '' : 'is-on'}">Closed</button></div><small>When open, people you have shared this page with can walk in your forest.</small></div>
      <button class="ghost" id="invite" hidden>Invite people to this page</button>
      <h3>Open forests</h3>
      <ul class="people" id="people"></ul>
    </div>
    <h3>Forest code</h3>
    <p class="sheet__sub">Send your code to a friend. They paste it here and walk through a copy of your forest, even while you are away.</p>
    <button class="cta" id="copy">Copy my forest code</button>
    <div class="paste"><input id="code" placeholder="Paste a friend’s code" autocomplete="off" autocapitalize="off" spellcheck="false" /><button class="ghost" id="go">Visit</button></div>
    <p class="sheet__tip" id="codeMsg" role="status"></p>`);
  sheetIs = 'friends';
  fillPeople();
  const keep = () => {
    save.nick = clean((sheet.querySelector('#nick') as HTMLInputElement).value, 16);
    save.forestName = clean((sheet.querySelector('#fname') as HTMLInputElement).value, 24);
    world.store();
    friends.publish(save);
  };
  for (const id of ['#nick', '#fname']) sheet.querySelector(id)!.addEventListener('change', keep);
  const seg = sheet.querySelector('#openSeg')!;
  seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.addEventListener('click', () => {
    save.open = b.dataset.v === '1';
    seg.querySelectorAll('button').forEach((o) => o.classList.toggle('is-on', o === b));
    audio.ui('click');
    keep();
  }));
  const msg = sheet.querySelector('#codeMsg') as HTMLElement, code = sheet.querySelector('#code') as HTMLInputElement;
  sheet.querySelector('#copy')!.addEventListener('click', async () => {
    keep();
    const text = encodeGrove(save);
    try {
      await navigator.clipboard.writeText(text);
      msg.textContent = 'Copied. Send it to a friend.';
    } catch {
      code.value = text;
      code.select();
      msg.textContent = 'Copy the code from the box above.';
    }
  });
  sheet.querySelector('#go')!.addEventListener('click', () => {
    const g = decodeGrove(code.value);
    if (!g) {
      msg.textContent = 'That code is not complete. Ask your friend to copy it again.';
      return;
    }
    keep();
    visit(g, '');
  });
  const inv = sheet.querySelector('#invite') as HTMLButtonElement;
  void host()?.use?.('ui').then(async (u) => {
    let open = false;
    const h = await u?.share({ at: inv, change: (s) => { inv.hidden = !s; open = !!s?.open; } });
    if (h) inv.addEventListener('click', () => h.set({ open: !open }));
  }).catch(() => {});
}
function fillPeople() {
  const box = sheet.querySelector<HTMLElement>('#people');
  if (sheetIs !== 'friends' || !box) return;
  (sheet.querySelector('#liveBox') as HTMLElement).hidden = !friends.live;
  const html = friendRows() || '<li class="none">No open forests yet. Invite someone, and theirs appears here when they open it.</li>';
  if (box.dataset.html === html) return;
  box.dataset.html = html;
  box.innerHTML = html;
  box.querySelectorAll<HTMLButtonElement>('[data-visit]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.visit!, f = friends.friends.find((q) => q.peer === id), g = f?.grove ?? friends.saved.find((q) => 'saved:' + q.id === id)?.grove;
    if (g) visit(g, f ? f.peer : '');
  }));
  box.querySelectorAll<HTMLButtonElement>('[data-mute]').forEach((b) => b.addEventListener('click', () => friends.mute(b.dataset.mute!)));
}
let shownCode = '';
function visit(g: Grove, peer: string) {
  closeSheet();
  shownCode = friends.friends.find((f) => f.peer === peer)?.code ?? '';
  void world.visit({ grove: g, peer }).then(() => toast(`Welcome to ${title(g)}.`, true));
}
$('#goHome').addEventListener('click', () => {
  audio.ui('close');
  void world.visit(null);
});
ui.querySelectorAll<HTMLButtonElement>('[data-emote]').forEach((b) => b.addEventListener('click', () => {
  friends.send(b.dataset.emote!);
  audio.ui('click');
  toast(b.dataset.emote === 'wave' ? 'You wave.' : 'You leave a little love for this forest.', true);
}));

// ------------------------------------------------------- camera and actions
function setViews(on: boolean) {
  $('#views').classList.toggle('is-on', on);
  $('#viewBtn').setAttribute('aria-expanded', String(on));
}
function showView(v: View) {
  ui.querySelectorAll<HTMLElement>('[data-view]').forEach((b) => b.classList.toggle('is-on', b.dataset.view === v));
  ui.classList.toggle('is-high', v === 'side' || v === 'sky' || v === 'top');
}
let actionList: Action[] = [];
function showActions(list: Action[]) {
  actionList = list;
  const box = $('#actions');
  box.innerHTML = list.map((a, i) => `<button class="${a.shut ? 'is-shut' : i ? '' : 'is-main'}" data-act="${a.id}">${esc(a.label)}${a.shut ? `<small>Level ${/\d+/.exec(a.shut)![0]}</small>` : ''}</button>`).join('');
  box.classList.toggle('is-on', list.length > 0);
  ui.style.setProperty('--acts', `${list.length ? box.offsetHeight + 12 : 0}px`);
  ui.classList.toggle('is-boat', world.boat.aboard);
  ui.classList.toggle('is-seated', !!world.seat);
}
const tags = new Map<string, HTMLElement>();
function showLabels(list: Label[]) {
  const seen = new Set(list.map((l) => l.id));
  for (const [id, el] of tags) if (!seen.has(id)) {
    el.remove();
    tags.delete(id);
  }
  for (const l of list) {
    let el = tags.get(l.id);
    if (!el) {
      el = document.createElement('div');
      el.append(document.createElement('b'), document.createElement('span'));
      $('#labels').append(el);
      tags.set(l.id, el);
    }
    el.className = `tag tag--${l.kind}${l.fill !== undefined ? ' has-fill' : ''}`;
    if (l.fill !== undefined) el.style.setProperty('--fill', l.fill.toFixed(2));
    if (el.children[0].textContent !== l.text) el.children[0].textContent = l.text;
    if (el.children[1].textContent !== l.sub) el.children[1].textContent = l.sub;
    el.style.opacity = String(l.alpha);
    el.style.transform = `translate(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px) translate(-50%, -100%)`;
  }
}
function placing(p: { kind: BuildKind; ok: boolean; why: string } | null) {
  ui.classList.toggle('is-placing', !!p);
  if (!p) return;
  const text = p.why || 'Walk to move it. Drag to look around.';
  if ($('#placeText').textContent !== text) $('#placeText').textContent = text;
  ($('#placeYes') as HTMLButtonElement).disabled = !p.ok;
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
    ${pick('season', 'Season', [['auto', 'Real'], ['spring', 'Spring'], ['summer', 'Summer'], ['autumn', 'Autumn']])}
    ${pick('hemisphere', 'Hemisphere', [['north', 'North'], ['south', 'South']], 'Used when the season is set to Real.')}
    ${pick('quality', 'Graphics', [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], 'Auto adjusts itself to keep the picture smooth.')}
    ${pick('power', 'Battery', [['smooth', 'Smooth'], ['saver', 'Saver']], 'Saver draws half as many frames and runs cooler.')}
    <h3>Comfort</h3>
    ${pick('ground', 'Walking view', [['behind', 'Behind me'], ['eyes', 'My eyes']])}
    ${pick('text', 'Text size', [['normal', 'Normal'], ['large', 'Large'], ['larger', 'Larger']])}
    ${pick('motion', 'Movement', [['full', 'Full'], ['calm', 'Reduced']], 'Reduced removes the sway of walking and other motion.')}
    ${pick('hand', 'Walking stick', [['left', 'Left side'], ['right', 'Right side']])}
    ${pick('look', 'Look speed', [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']])}
    ${isApp || 'vibrate' in navigator ? `<div class="set"><span>Vibration</span><div class="seg" id="buz"><button data-v="1" class="${s.buzz ? 'is-on' : ''}">On</button><button data-v="0" class="${s.buzz ? '' : 'is-on'}">Off</button></div></div>` : ''}
    <h3>Sound</h3>
    <div class="set"><span>Sound</span><div class="seg" id="snd"><button data-v="1" class="${save.sound ? 'is-on' : ''}">On</button><button data-v="0" class="${save.sound ? '' : 'is-on'}">Off</button></div></div>
    <div class="set"><span>Music</span><div class="seg" id="mus"><button data-v="1" class="${s.music ? 'is-on' : ''}">On</button><button data-v="0" class="${s.music ? '' : 'is-on'}">Off</button></div><small>With music off you hear only the forest.</small></div>
    <h3>Your data</h3>
    <p class="sheet__sub">Your forest, notes and pictures stay on this device. A backup file holds everything except pictures.</p>
    <div class="row"><button class="ghost" id="backup">Save a backup</button><button class="ghost" id="restore">Open a backup</button><input type="file" id="restoreFile" accept=".json,application/json" hidden /></div>
    <p class="sheet__tip" id="dataMsg" role="status"></p>
    <div class="row"><button class="ghost" id="privacy">Privacy</button><button class="ghost" id="licences">Credits</button></div>
    <div class="row"><button class="ghost" id="back">Back</button><button class="ghost" id="resetBtn">Erase everything</button></div>
    <p class="credit">Mood Garden: Quiet Forest ${__VERSION__}</p>`);
  sheet.querySelector('#backup')!.addEventListener('click', () => {
    world.store();
    void saveFile(new File([JSON.stringify(save)], `mood-garden-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' }));
  });
  const pickFile = sheet.querySelector('#restoreFile') as HTMLInputElement, say = sheet.querySelector('#dataMsg') as HTMLElement;
  sheet.querySelector('#restore')!.addEventListener('click', () => pickFile.click());
  pickFile.addEventListener('change', async () => {
    let next: ReturnType<typeof tidy> = null;
    try {
      const f = pickFile.files![0];
      if (f.size < 4e6) next = tidy(JSON.parse(await f.text()));
    } catch {
      /* not a backup */
    }
    pickFile.value = '';
    if (!next) {
      say.textContent = 'That file is not a Mood Garden backup.';
      return;
    }
    const n = next;
    say.innerHTML = `This backup has ${n.trees.length} trees and will replace the forest you have now. <button class="link" id="restoreGo">Replace my forest</button>`;
    say.querySelector('#restoreGo')!.addEventListener('click', () => {
      world.persist = false;
      n.open = false;
      writeSave(n);
      location.reload();
    });
  });
  sheet.querySelector('#privacy')!.addEventListener('click', privacySheet);
  sheet.querySelector('#licences')!.addEventListener('click', creditsSheet);
  const mark = (seg: Element, b: Element) => {
    seg.querySelectorAll('button').forEach((o) => o.classList.toggle('is-on', o === b));
    audio.ui('click');
    world.applySettings();
    dress();
  };
  sheet.querySelectorAll<HTMLElement>('.seg').forEach((seg) =>
    seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
      b.addEventListener('click', () => {
        if (seg.id === 'snd') save.sound = b.dataset.v === '1';
        else if (seg.id === 'mus') s.music = b.dataset.v === '1';
        else if (seg.id === 'buz') s.buzz = b.dataset.v === '1';
        else Object.assign(s, { [seg.dataset.key!]: b.dataset.v });
        if (seg.dataset.key === 'ground') world.ground();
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
    void clearShots().then(() => location.reload());
  });
}

/** Put comfort settings onto the page. */
function dress() {
  const s = save.settings;
  ui.dataset.text = s.text;
  ui.classList.toggle('is-calm', s.motion === 'calm');
  ui.classList.toggle('is-right', s.hand === 'right');
  setBuzz(s.buzz);
}
dress();
function privacySheet() {
  openSheet(`
    <h2>Privacy</h2>
    <p class="sheet__sub">Mood Garden has no account, no ads, no tracking and no analytics.</p>
    <p class="prose">What you plant, the notes you write, your settings and your pictures are stored on this device only. ${isApp ? 'If your phone backs up its apps, they are part of that backup.' : ''}</p>
    <p class="prose">Something leaves the device only when you choose it: when you share a picture or film, save a backup file, or send a friend your forest code. A forest code holds kinds of tree and where they stand, your buildings, glades, forest name and nickname. It never holds your notes, dates or pictures.</p>
    ${friends.live ? '<p class="prose">On this page you can also set your forest to Open. Then the same things a forest code holds, and where you are walking, are visible to people who can open this page, until you close it.</p>' : ''}
    <p class="prose">Erase everything, in Settings, deletes all of it for good.</p>
    <p class="prose">Mood Garden is a place to rest and notice how you feel. It is not medical care. If you are struggling, please talk to someone you trust or a health professional.</p>
    <div class="row"><button class="ghost" id="back">Back</button></div>`);
  sheet.querySelector('#back')!.addEventListener('click', settingsSheet);
}
function creditsSheet() {
  openSheet(`
    <h2>Credits</h2>
    <p class="prose">Trees, plants, stones, ground, skies, furniture, cloth and keepsakes are scans and photographs from Poly Haven, released under CC0. Deer, stag and fox began as CC0 models by Quaternius.</p>
    <p class="prose">The people, and the horse, donkey, sheep, hens, ducks and beagle, are from the Microsoft Rocketbox avatar library, © 2020 Microsoft, under the MIT License below, with new expressions, colours and light.</p>
    <p class="prose">Piano, harp, flute, cello and marimba are from VSCO 2 Community Edition by Versilian Studios, CC0. The fire was recorded by ezwa and the summer night by Lisa Redfern, both in the public domain; birds by kvgarlic, stream by gluckose and wind by felix.blume, all CC0.</p>
    <p class="prose">Set in Cormorant Garamond by Christian Thalmann and Inter by Rasmus Andersson, both under the SIL Open Font License 1.1.</p>
    <p class="prose">Drawn with three.js (© three.js authors) and meshoptimizer (© Arseny Kapoulkine), ${isApp ? 'and packaged with Capacitor (© Drifty Co.), ' : ''}all under the MIT License:</p>
    <p class="credit">Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the “Software”), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED “AS IS”, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.</p>
    <div class="row"><button class="ghost" id="back">Back</button></div>`);
  sheet.querySelector('#back')!.addEventListener('click', settingsSheet);
}

// ------------------------------------------------------------------- photo
function setPhoto(on: boolean) {
  world.photo = on;
  ui.classList.toggle('is-photo', on);
  if (on) ($('#hour') as HTMLInputElement).value = String(world.env.hour);
  else world.setZoom(1);
  $('#photoZoom').textContent = '1×';
  setViews(false);
}
$('#hour').addEventListener('input', (e) => world.env.setHour(Number((e.target as HTMLInputElement).value)));
$('#photoDone').addEventListener('click', () => setPhoto(false));
$('#photoZoom').addEventListener('click', () => {
  world.setZoom(world.zoom < 1.4 ? 1.6 : world.zoom < 2 ? 2.6 : 1);
  $('#photoZoom').textContent = `${world.zoom === 1 ? 1 : world.zoom.toFixed(1)}×`;
});
$('#shutter').addEventListener('click', async () => {
  const what = world.visiting ? [] : world.subjects();
  const blob = await world.capture();
  if (!blob) return;
  buzz('firm');
  audio.shutter();
  $('#photo').classList.remove('is-flash');
  void $('#photo').offsetWidth;
  $('#photo').classList.add('is-flash');
  const fresh = what.filter((w) => PAGE[w] && !(w in save.guide)), caption = what.length ? what.slice(0, 2).map((w) => PAGE[w].name).join(', ') : 'Your forest';
  let id = -1;
  try {
    id = await addShot(blob, what, caption, new Set(Object.values(save.guide)));
    for (const w of fresh) save.guide[w] = id;
    world.store();
  } catch {
    toast('This picture could not be kept in your album. You can still share or save it.', true);
  }
  did('photo');
  if (what.some((w) => PAGE[w].group === 'Animals')) did('animal');
  if (fresh.length) buzz('good');
  showShot(blob, fresh.length && id >= 0 ? `New in your field guide: ${fresh.map((w) => PAGE[w].name).join(', ')}` : caption);
});
/** A picture on its own, with what can be done with it. */
function showShot(blob: Blob, caption: string, kept?: Shot) {
  const file = new File([blob], `mood-garden-${kept?.at ?? Date.now()}.jpg`, { type: 'image/jpeg' });
  const url = URL.createObjectURL(blob), box = $('#shot');
  const close = () => {
    box.classList.remove('is-on');
    box.innerHTML = '';
    URL.revokeObjectURL(url);
  };
  box.innerHTML = `<img src="${url}" alt="${esc(caption)}" /><p>${esc(caption)}</p><div class="row">${canShare(file) ? '<button class="ghost" id="share">Share</button>' : ''}<button class="ghost" id="saveShot">Save</button>${kept ? '<button class="ghost" id="dropShot">Delete</button>' : ''}<button class="ghost" id="shotClose">Close</button></div>`;
  box.classList.add('is-on');
  if (isApp) box.querySelector('#saveShot')!.remove(); // the share sheet already offers "Save image"
  box.querySelector('#share')?.addEventListener('click', () => void share(file));
  box.querySelector('#saveShot')?.addEventListener('click', () => void saveFile(file));
  const drop = box.querySelectorAll<HTMLButtonElement>('#dropShot');
  armed(drop, 'Tap again', () => {
    for (const [k, v] of Object.entries(save.guide)) if (v === kept!.id) save.guide[k] = -1; // the page stays filled
    void dropShot(kept!.id).then(() => {
      world.store();
      close();
      void guideSheet();
    });
  });
  box.querySelector('#shotClose')!.addEventListener('click', close);
}
async function saveFile(file: File) {
  const saver = await host()?.use?.('downloads').catch(() => null);
  if (saver) await saver.save({ filename: file.name, data: file }).catch(() => {});
  else await give(file);
}

// ---------------------------------------------------------------- the film
let reel: { rec: MediaRecorder; parts: Blob[]; keep: boolean } | null = null;
function film() {
  if (!world.startFilm()) return;
  ui.classList.add('is-film');
  try {
    const type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    if (!type) return;
    const stream = (document.getElementById('scene') as HTMLCanvasElement).captureStream(30);
    const r = (reel = { rec: new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 9e6 }), parts: [] as Blob[], keep: true });
    r.rec.ondataavailable = (e) => e.data.size && r.parts.push(e.data);
    r.rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      if (r.keep && r.parts.length) showFilm(new Blob(r.parts, { type: type.split(';')[0] }));
    };
    r.rec.start(1000);
  } catch {
    reel = null; // watching still works where recording does not
  }
}
function filmStep(q: { p: number; when: number } | null) {
  if (q) {
    $('#filmDate').textContent = fmt.format(q.when);
    $('#filmBar').style.transform = `scaleX(${q.p})`;
    return;
  }
  ui.classList.remove('is-film');
  if (reel && reel.rec.state !== 'inactive') reel.rec.stop();
  reel = null;
}
$('#filmStop').addEventListener('click', () => {
  if (reel) reel.keep = false;
  world.stopFilm();
});
function showFilm(blob: Blob) {
  const file = new File([blob], `mood-garden-growing.${blob.type.includes('mp4') ? 'mp4' : 'webm'}`, { type: blob.type }), url = URL.createObjectURL(blob), box = $('#shot');
  box.innerHTML = `<video src="${url}" autoplay loop muted playsinline></video><p>Your forest, from the first tree</p><div class="row">${canShare(file) ? '<button class="ghost" id="share">Share</button>' : ''}${isApp ? '' : '<button class="ghost" id="saveShot">Save</button>'}<button class="ghost" id="shotClose">Close</button></div>`;
  box.classList.add('is-on');
  box.querySelector('#share')?.addEventListener('click', () => void share(file));
  box.querySelector('#saveShot')?.addEventListener('click', () => void saveFile(file));
  box.querySelector('#shotClose')!.addEventListener('click', () => {
    box.classList.remove('is-on');
    box.innerHTML = '';
    URL.revokeObjectURL(url);
  });
}

// --------------------------------------------------------------- breathing
let breathing = 0;
function breathe() {
  const IN = 4, OUT = 6, ROUNDS = 6, ring = $('#breath .breath__ring i'), t0 = performance.now();
  let was = '';
  ui.classList.add('is-breath');
  const step = () => {
    const t = (performance.now() - t0) / 1000, k = t % (IN + OUT), round = Math.floor(t / (IN + OUT)), rising = k < IN;
    if (round >= ROUNDS) return stopBreath(true);
    const v = rising ? 0.5 - 0.5 * Math.cos((k / IN) * Math.PI) : 0.5 + 0.5 * Math.cos(((k - IN) / OUT) * Math.PI);
    ring.style.transform = `scale(${0.42 + v * 0.58})`;
    world.builds.breath = 0.55 + v * 0.75;
    const word = rising ? 'Breathe in' : 'Breathe out';
    if (word !== was) {
      was = word;
      $('#breathWord').textContent = word;
      $('#breathLeft').textContent = round === ROUNDS - 1 ? 'Last one' : `${ROUNDS - round} breaths`;
      audio.breath(rising, rising ? IN : OUT);
      buzz(rising ? 'soft' : 'tick');
    }
    breathing = requestAnimationFrame(step);
  };
  breathing = requestAnimationFrame(step);
}
function stopBreath(done: boolean) {
  cancelAnimationFrame(breathing);
  world.builds.breath = 1;
  ui.classList.remove('is-breath');
  if (done) {
    toast('A minute, just breathing.');
    did('breathe');
  }
}
$('#breathStop').addEventListener('click', () => stopBreath(false));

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
const friends = new Friends();
friends.change = () => {
  const dot = $('#friendDot');
  dot.hidden = !friends.friends.length;
  dot.textContent = String(friends.friends.length);
  fillPeople();
  const v = world.visiting;
  if (v?.peer) {
    const f = friends.friends.find((q) => q.peer === v.peer);
    if (!f?.grove) {
      toast('Your friend has closed their forest. Welcome home.');
      void world.visit(null);
    } else if (f.code !== shownCode) {
      shownCode = f.code;
      world.renew(f.grove);
    }
  }
};
friends.ready = () => friends.publish(save);
friends.emote = (f, kind) => {
  if (!world.friends.includes(f) && !world.friends.some((q) => q.peer === f.peer)) return;
  world.flare(f.peer);
  toast(kind === 'love' ? `${f.name} loves this forest.` : `${f.name} waves.`, true);
};
const world = new World(document.getElementById('scene') as HTMLCanvasElement, save, audio, { toast, change: refresh, caption, met, tour, actions: showActions, view: showView, labels: showLabels, placing, deed: did, film: filmStep, wonder, found, rise: rose, arrive: arrived, secret: wondered, needle, ask: (what, who) => (what === 'breathe' ? breathe() : who && nameSheet(who)), lost: () => ($('#lost').hidden = false) });
world.evening.onCard = card;
world.evening.onHint = (t) => {
  hint = t;
  refresh();
};
world.evening.onChange = () => refresh();
$('#lostGo').addEventListener('click', () => location.reload());
let beat = performance.now();
window.setInterval(() => {
  const now = performance.now(), v = world.visiting;
  // A pasted copy of a forest is walked alone; a friend's open forest is shared.
  const at = v ? v.peer || 'alone' : '';
  const place = at || friends.me;
  world.friends = world.active ? friends.friends.filter((f) => f.at === place && (at !== 'alone')) : [];
  // Out beyond your own land there is nothing to plant, but there is a map.
  const out = Math.hypot(world.pos.x, world.pos.z) > 80;
  if (out !== ui.classList.contains('is-out')) {
    ui.classList.toggle('is-out', out);
    $('#plantBtn span').textContent = out ? 'Map' : 'Plant';
  }
  friends.pose = world.posture();
  if (world.active) friends.update((now - beat) / 1000, save, at === 'alone' ? '' : at, world.pos.x, world.pos.z);
  beat = now;
}, 100);
if (import.meta.env.DEV) (window as unknown as { __world: World }).__world = world;

// In the app, hand over from the still opening picture to the moving one as soon as it is there.
if (document.getElementById('veil')?.dataset.on) ready();
else window.addEventListener('veil', () => ready(), { once: true });

world
  .load((p, label) => {
    $('#loadBar').style.transform = `scaleX(${p})`;
    $('#loadText').textContent = label;
  })
  .then(() => {
    world.ritual.onStage = rite;
    world.ritual.onFrame = riteFrame;
    world.ritual.onGrown = planted;
    $('#loadText').textContent = 'Wander. Plant what you feel. Let it grow.';
    ui.querySelector('.splash__bar')!.classList.add('is-done');
    $('#splash').classList.add('is-ready');
    $('#begin').hidden = false;
    ready();
    refresh();
  })
  .catch((err) => {
    console.error(err);
    ready();
    $('#loadText').textContent = 'The grove could not load. Check your connection and reload.';
  });

$('#begin').addEventListener('click', () => {
  audio.start();
  audio.setVolumes(save.sound ? 0.85 : 0, save.settings.music ? 0.6 : 0);
  audio.ui('click');
  $('#splash').classList.add('is-gone');
  // The picture opens into the forest itself.
  const veil = document.getElementById('veil');
  veil?.classList.add('is-gone');
  window.setTimeout(() => veil?.remove(), 2400);
  ui.classList.add('is-live');
  world.active = true;
  refresh();
  const shown = world.evening.back(away.was, away.hours);
  if (matured > 0 && !shown) window.setTimeout(() => toast(matured === 1 ? 'A tree reached full size while you were away.' : `${matured} trees reached full size while you were away.`), 1200);
  pendingArrivals.forEach((id) => toast(ARRIVED[id]));
  void friends.start();
  if (!save.who) chooser();
  else if (world.evening.on) world.evening.start();
});
$('#menuBtn').addEventListener('click', () => {
  audio.ui('open');
  menuSheet();
});
$('#plantBtn').addEventListener('click', () => {
  audio.ui('open');
  if (ui.classList.contains('is-out')) mapSheet();
  else world.kneel();
});
$('#countPill').addEventListener('click', () => {
  if (world.visiting) return;
  audio.ui('open');
  todaySheet();
});
$('#buildBtn').addEventListener('click', () => {
  audio.ui('open');
  buildSheet();
});
$('#friendsBtn').addEventListener('click', () => {
  audio.ui('open');
  friendsSheet();
});
$('#views').innerHTML = VIEWS.map(([v, t]) => `<button data-view="${v}">${t}</button>`).join('') + '<button id="drift">Circle</button>';
$('#viewBtn').addEventListener('click', () => {
  audio.ui('click');
  setViews(!$('#views').classList.contains('is-on'));
});
ui.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => b.addEventListener('click', () => {
  audio.ui('click');
  world.setView(b.dataset.view as View);
}));
$('#drift').addEventListener('click', () => {
  audio.ui('click');
  world.drift = !world.drift;
});
showView(world.view);
$('#actions').addEventListener('click', (e) => {
  const a = actionList.find((q) => q.id === (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act);
  if (!a) return;
  audio.ui('click');
  if (a.shut) {
    toast(`${a.label}. ${a.shut}.`, true);
    return;
  }
  world.act(a.id);
});
$('#placeNo').addEventListener('click', () => world.finishBuild(false));
$('#placeTurn').addEventListener('click', () => world.turnBuild());
$('#placeYes').addEventListener('click', () => world.finishBuild(true));

/** Close whatever is on top; false if there was nothing to close. */
function back(): boolean {
  if ($('#shot').classList.contains('is-on')) ($('#shotClose') as HTMLButtonElement).click();
  else if (sheet.classList.contains('is-on')) closeSheet();
  else if ($('#card').classList.contains('is-on')) card(null);
  else if (world.ritual?.on) world.ritual.cancel();
  else if (ui.classList.contains('is-choosing')) {
    if (!save.who) return false;
    void pick(save.who).then(() => $('#whoYes').click());
  } else if (ui.classList.contains('is-film')) ($('#filmStop') as HTMLButtonElement).click();
  else if (ui.classList.contains('is-breath')) stopBreath(false);
  else if (ui.classList.contains('is-photo')) setPhoto(false);
  else if (ui.classList.contains('is-placing')) world.finishBuild(false);
  else if (ui.classList.contains('is-tour')) world.stopTour();
  else if ($('#views').classList.contains('is-on')) setViews(false);
  else return false;
  return true;
}
shell(back);
window.addEventListener('keydown', (e) => e.key === 'Escape' && back());
// Tell the player once if the device will not keep the forest.
let warned = false;
window.setInterval(() => {
  if (saving || warned || !world.active) return;
  warned = true;
  toast('This device is out of space, so your forest is not being saved. Free some space, or save a backup from Settings.');
}, 9000);
void navigator.storage?.persist?.().catch(() => false);

if (!isApp && 'serviceWorker' in navigator && import.meta.env.MODE === 'production') {
  window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
