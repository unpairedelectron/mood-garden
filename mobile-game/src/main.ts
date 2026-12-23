import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource-variable/inter';
import './style.css';
import { AudioEngine } from './audio';
import { BUILD_BY_KIND } from './builds';
import { Friends, clean, decodeGrove, encodeGrove, host, type Grove } from './friends';
import { MOODS, MOOD_BY_ID, type MoodId } from './moods';
import { TREES_TO_CLAIM, nextRank, rankOf } from './realm';
import { applyAway, clearSave, loadSave, maxTrees, type BuildKind, type Settings, type TreeSave } from './state';
import { World, type Action, type Label, type View } from './world';

const save = loadSave();
const isNew = save.trees.length === 0;
const matured = applyAway(save);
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
    <div class="pill" id="countPill"><i class="leaf"></i><b id="count">0</b><span id="countLabel">trees</span></div>
    <button class="round round--first" id="viewBtn" aria-label="Camera angles" aria-expanded="false">${icon('camera')}</button>
    <button class="round" id="friendsBtn" aria-label="Friends">${icon('friends')}<em id="friendDot" hidden></em></button>
    <button class="round" id="menuBtn" aria-label="Menu"><i></i><i></i><i></i></button>
  </header>
  <div class="views" id="views"></div>
  <div class="labels" id="labels" aria-hidden="true"></div>
  <div class="visit" id="visit"><span id="visitText"></span><button data-emote="wave">Wave</button><button data-emote="love">Love it</button><button id="goHome">Go home</button></div>
  <div class="actions" id="actions"></div>
  <div class="place" id="place"><p id="placeText"></p><div><button class="ghost" id="placeNo">Cancel</button><button class="ghost" id="placeTurn">Turn</button><button class="cta" id="placeYes">Build</button></div></div>
  <div class="coach" id="coach"></div>
  <div class="caption" id="caption"></div>
  <div class="toast" id="toast"></div>
  <div class="stick" id="stick"><div class="stick__knob" id="knob"></div></div>
  <div class="tour" id="tour"><span id="tourText"></span><button id="tourStop">End walk</button></div>
  <div class="photo" id="photo">
    <div class="seg" id="photoViews">${VIEWS.map(([v, t]) => `<button data-view="${v}">${t}</button>`).join('')}</div>
    <label for="hour">Time of day</label>
    <input id="hour" type="range" min="0" max="24" step="0.05" />
    <div class="photo__row"><button class="ghost" id="photoDone">Done</button><button class="shutter" id="shutter" aria-label="Take picture"></button><button class="ghost" id="photoZoom">1×</button></div>
  </div>
  <button class="build" id="buildBtn" aria-label="Build">${icon('build')}</button>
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
function toast(text: string, now = false) {
  const el = $('#toast');
  if (!now && el.classList.contains('is-on')) {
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

const COACH = ['Left stick to walk. Drag to look around. Pinch to rise above the trees.', 'Tap Plant and tell the grove how you feel.', ''];

function refresh() {
  const here = world.save;
  $('#count').textContent = String(here.trees.length);
  $('#countLabel').textContent = here.trees.length === 1 ? 'tree' : 'trees';
  const v = world.visiting;
  ui.classList.toggle('is-visiting', !!v);
  if (v) $('#visitText').textContent = title(v.grove);
  friends.publish(save);
  const coach = $('#coach');
  const text = COACH[Math.min(save.tutorial, COACH.length - 1)];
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
  sheetIs = '';
  setViews(false);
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
  if (save.trees.length >= maxTrees(save)) {
    toast('Your forest is full. Claim another glade, or let a tree go from the menu.');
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
    <h2>${esc(save.forestName) || 'Your forest'}</h2>
    <p class="sheet__sub">${rankOf(save.glades.length)} · ${world.env.seasonName[0].toUpperCase() + world.env.seasonName.slice(1)} · ${world.env.describe()}</p>
    <div class="stats"><div><b>${save.trees.length}</b>planted</div><div><b>${save.glades.length} of 9</b>glades</div><div><b>${here.length}</b>kinds of life</div></div>
    <div class="tiles">
      <button data-go="tour" ${save.trees.length ? '' : 'disabled'}><strong>Memory walk</strong><span>Be led past what you planted, oldest first</span></button>
      <button data-go="photo"><strong>Photo</strong><span>Pick the light and take a picture</span></button>
      <button data-go="year"><strong>Your year</strong><span>What you have felt, month by month</span></button>
      <button data-go="map"><strong>Your realm</strong><span>See your land from above and what to claim next</span></button>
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
    <p class="credit">Trees, plants, stones, ground and skies are CC0 scans and photographs from Poly Haven. Huts are built from Poly Haven textures. Deer, stag and fox are based on CC0 models by Quaternius.</p>`);
  sheet.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((b) =>
    b.addEventListener('click', () => {
      audio.ui('click');
      if (b.dataset.go === 'year') yearSheet();
      else if (b.dataset.go === 'map') realmSheet();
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
    <p class="sheet__sub">Huts and camp can stand on any glade you hold. Claiming more glades opens the rest.</p>
    <div class="shop">${world.shop().map((b) => `<button data-kind="${b.kind}" ${b.locked || b.full ? 'disabled' : ''}><strong>${b.name}</strong><span>${b.about}</span><small>${b.locked ? `Opens at ${b.glades} glades` : b.full ? `All ${b.max} built` : `${b.have} of ${b.max} built`}</small></button>`).join('')}</div>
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
  box.innerHTML = list.map((a, i) => `<button class="${i ? '' : 'is-main'}" data-act="${a.id}">${esc(a.label)}</button>`).join('');
  box.classList.toggle('is-on', list.length > 0);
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
    el.className = `tag tag--${l.kind}`;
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
  setViews(false);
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
  const saver = await host()?.use?.('downloads').catch(() => null);
  box.innerHTML = `<img src="${url}" alt="Your picture of the grove" /><p>Press and hold the picture to save it.</p><div class="row">${canShare ? '<button class="ghost" id="share">Share</button>' : ''}${saver ? '<button class="ghost" id="saveShot">Save</button>' : ''}<button class="ghost" id="shotClose">Close</button></div>`;
  box.classList.add('is-on');
  box.querySelector('#share')?.addEventListener('click', () => void navigator.share({ files: [file] }).catch(() => {}));
  box.querySelector('#saveShot')?.addEventListener('click', () => void saver!.save({ filename: file.name, data: blob }).catch(() => {}));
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
const world = new World(document.getElementById('scene') as HTMLCanvasElement, save, audio, { toast, change: refresh, caption, met, tour, actions: showActions, view: showView, labels: showLabels, placing });
let beat = performance.now();
window.setInterval(() => {
  const now = performance.now(), v = world.visiting;
  // A pasted copy of a forest is walked alone; a friend's open forest is shared.
  const at = v ? v.peer || 'alone' : '';
  const place = at || friends.me;
  world.friends = world.active ? friends.friends.filter((f) => f.at === place && (at !== 'alone')) : [];
  if (world.active) friends.update((now - beat) / 1000, save, at === 'alone' ? '' : at, world.pos.x, world.pos.z);
  beat = now;
}, 100);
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
  void friends.start();
});
$('#menuBtn').addEventListener('click', () => {
  audio.ui('open');
  menuSheet();
});
$('#plantBtn').addEventListener('click', () => {
  audio.ui('open');
  plantSheet();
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
showView('eyes');
$('#actions').addEventListener('click', (e) => {
  const a = actionList.find((q) => q.id === (e.target as HTMLElement).dataset.act);
  if (!a) return;
  audio.ui('click');
  world.act(a.id);
});
$('#placeNo').addEventListener('click', () => world.finishBuild(false));
$('#placeTurn').addEventListener('click', () => world.turnBuild());
$('#placeYes').addEventListener('click', () => world.finishBuild(true));

if ('serviceWorker' in navigator && import.meta.env.MODE === 'production') {
  window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
