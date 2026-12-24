// The land beyond the forest: eight places with somebody living at each, trails
// that lead there, and small things hidden between them. Only facts live here;
// beyond.ts puts them into the world.

import type { PersonId } from './cast';

export type PlaceId = 'falls' | 'tower' | 'farm' | 'stones' | 'camp' | 'springs' | 'lake' | 'tree';
export interface Place {
  id: PlaceId;
  name: string;
  /** Said once, the first time you arrive. */
  about: string;
  /** What can be done there. */
  todo: string;
  who: PersonId[];
  x: number;
  z: number;
  /** Level ground, and how far it takes to join the land around it. */
  r: number;
  skirt: number;
  /** How far the ground is raised. */
  lift: number;
}
export const PLACES: Place[] = [
  { id: 'falls', name: 'Silver Falls', about: 'You hear it long before you see it. Something is behind the water', todo: 'Walk in behind the water', who: ['anton'], x: 10, z: -156, r: 15, skirt: 16, lift: 0 },
  { id: 'tower', name: 'The Watchtower', about: 'Someone still climbs up every evening, to see that all is well', todo: 'Climb up and look out over everything', who: ['ingrid'], x: 118, z: -116, r: 8, skirt: 30, lift: 6 },
  { id: 'farm', name: 'Linden Farm', about: 'Hay, warm animals, and a door that has never been locked', todo: 'Feed the hens and lie down in the hay', who: ['walt'], x: 158, z: 14, r: 22, skirt: 16, lift: 0 },
  { id: 'stones', name: 'The Singing Stones', about: 'Seven of them, in a ring. Lay a hand on one and listen', todo: 'Learn the tune the stones know', who: ['soraya'], x: 112, z: 116, r: 14, skirt: 18, lift: 1.5 },
  { id: 'camp', name: 'Lantern Camp', about: 'There is always a fire here, and somebody playing', todo: 'Sit in on the music', who: ['talia', 'jonah'], x: -4, z: 156, r: 15, skirt: 14, lift: 0 },
  { id: 'springs', name: 'Warm Springs', about: 'The ground breathes here. Take your time', todo: 'Rest your feet in the warm water', who: ['maud'], x: -116, z: 114, r: 13, skirt: 16, lift: 0 },
  { id: 'lake', name: 'Long Lake', about: 'So wide that the far side keeps its own weather', todo: 'Skim stones from the pier', who: ['idris'], x: -124, z: -6, r: 9, skirt: 12, lift: 0 },
  { id: 'tree', name: 'Grandmother Tree', about: 'It was old when the first path was made', todo: 'Sit on the swing, and tie a wish to a branch', who: ['mei'], x: -110, z: -112, r: 15, skirt: 18, lift: 1 },
];
export const PLACE = Object.fromEntries(PLACES.map((p) => [p.id, p])) as Record<PlaceId, Place>;
export const isPlace = (v: unknown): v is PlaceId => typeof v === 'string' && Object.hasOwn(PLACE, v);
export const placeAt = (x: number, z: number, more = 6): Place | null => PLACES.find((p) => Math.hypot(p.x - x, p.z - z) < p.r + more) ?? null;
/** How far out you can walk before the hills. */
export const EDGE = 212;

// ------------------------------------------------------------------- trails
type P2 = [number, number];
/** Where a trail comes in: the near side of a place, as seen from home. */
export const gate = (p: Place): P2 => {
  const d = Math.hypot(p.x, p.z), k = (d - p.r * 0.72) / d;
  return [p.x * k, p.z * k];
};
function winding(a: P2, b: P2, bend: number): P2[] {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
  return Array.from({ length: n + 1 }, (_, i): P2 => {
    const t = i / n, s = Math.sin(t * Math.PI * 2) * bend + Math.sin(t * Math.PI) * bend * 0.8;
    return [a[0] + dx * t - (dz / l) * s, a[1] + dz * t + (dx / l) * s];
  });
}
export interface Trail { id: string; to: PlaceId; pts: P2[] }
export const TRAILS: Trail[] = [
  ...PLACES.map((p, i): Trail => {
    const d = Math.hypot(p.x, p.z);
    return { id: p.id, to: p.id, pts: winding([(p.x / d) * 62, (p.z / d) * 62], gate(p), i % 2 ? 5 : -5) };
  }),
  // And one long round that joins each place to the next.
  ...PLACES.map((p, i): Trail => {
    const q = PLACES[(i + 1) % PLACES.length], pull = (o: Place, to: Place): P2 => {
      const g = gate(o), d = Math.hypot(to.x - o.x, to.z - o.z);
      return [g[0] + ((to.x - o.x) / d) * o.r * 0.5, g[1] + ((to.z - o.z) / d) * o.r * 0.5];
    };
    return { id: `${p.id}-${q.id}`, to: q.id, pts: winding(pull(p, q), pull(q, p), i % 2 ? 7 : -7) };
  }),
];
const DOTS: P2[] = TRAILS.flatMap((t) => t.pts.flatMap((p, i) => (i ? [0.25, 0.5, 0.75, 1].map((k): P2 => [t.pts[i - 1][0] + (p[0] - t.pts[i - 1][0]) * k, t.pts[i - 1][1] + (p[1] - t.pts[i - 1][1]) * k]) : [p])));
/** Metres to the nearest trail. */
export function offTrail(x: number, z: number): number {
  let m = 1e9;
  for (const [a, b] of DOTS) {
    const dx = a - x, dz = b - z, d = dx * dx + dz * dz;
    if (d < m) m = d;
  }
  return Math.sqrt(m);
}
/** A fingerpost stands where each trail leaves the forest. */
export const POSTS = PLACES.map((p) => {
  const t = TRAILS.find((q) => q.id === p.id)!, a = t.pts[1], b = t.pts[2], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { to: p, x: a[0] - ((b[1] - a[1]) / d) * 1.7, z: a[1] + ((b[0] - a[0]) / d) * 1.7, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
});

// ----------------------------------------------------------- hidden wonders
export type SecretId = 'gnome' | 'duck' | 'phone' | 'clock' | 'tv' | 'cake' | 'cat' | 'ring' | 'bottle' | 'ship' | 'door' | 'horse' | 'deer' | 'chess' | 'dog';
export interface Secret { id: SecretId; name: string; /** On the list while it is still to be found. */ hint: string; /** Once found. */ about: string; do: string; x: number; z: number; prop?: string; scale?: number; yaw?: number }
export const SECRETS: Secret[] = [
  { id: 'gnome', name: 'The travelling gnome', hint: 'He is never in the same place two days running', about: 'Every morning he is standing somewhere else. Nobody has ever seen him go', do: 'Say good day to him', x: 0, z: 0, prop: 'gnome', scale: 1 },
  { id: 'duck', name: 'The bath duck', hint: 'Someone small is enjoying the warm water', about: 'Maud says it was here before she was', do: 'Give it a squeeze', x: -119.2, z: 117.4, prop: 'rubberduck', scale: 0.72 },
  { id: 'phone', name: 'The telephone in the woods', hint: 'It rings, now and then, where no wire goes', about: 'There is no wire. There is always somebody kind on the other end', do: 'Answer it', x: 151, z: 72, prop: 'phone', yaw: -1.9 },
  { id: 'clock', name: 'The clock that lost its house', hint: 'Listen for ticking, between the falls and the tower', about: 'The walls are long gone. It keeps time for the trees', do: 'Wind it up', x: 69, z: -146, prop: 'longclock', yaw: 0.4 },
  { id: 'tv', name: 'The forest channel', hint: 'A blue light flickers after dark, on the way from the lake to the old tree', about: 'It gets one programme. Today: leaves', do: 'Sit and watch', x: -133, z: -62, prop: 'tv', scale: 1, yaw: 1.4 },
  { id: 'cake', name: 'Cake for whoever comes by', hint: 'A table is laid, between the stones and the camp', about: 'The note says: for whoever comes by. That is you', do: 'Have a slice', x: 57, z: 150, prop: 'picnic', yaw: 0.6 },
  { id: 'cat', name: 'The stone cat', hint: 'It has been watching the road to the lake for a hundred years', about: 'Cold, still, made of stone. And yet', do: 'Stroke it', x: -141, z: 55, prop: 'cat', scale: 1.1, yaw: 1.9 },
  { id: 'ring', name: 'The dancing ring', hint: 'Where toadstools stand in a circle, between the camp and the springs', about: 'Stand in the middle after dark, and be quiet about it', do: 'Step into the ring', x: -62, z: 148 },
  { id: 'bottle', name: 'A letter in a bottle', hint: 'The lake brings something to its northern shore', about: 'It has come a long way to say something short', do: 'Read the letter', x: -154, z: -42 },
  { id: 'ship', name: 'The hidden harbour', hint: 'Behind something loud', about: 'Someone built it here, plank by plank, and never told a soul', do: 'Look closer', x: 10, z: -173.4, prop: 'ship', scale: 1, yaw: 1.57 },
  { id: 'door', name: 'The smallest door', hint: 'Look low, round the back of something very old', about: 'It is locked, of course. But there is a light on', do: 'Knock, gently', x: -110, z: -112 },
  { id: 'horse', name: 'The horse on the hill', hint: 'It looks out over the farm it was carved for', about: 'Walt carved it for his daughter. She moved to town. It stayed', do: 'Pat its neck', x: 158, z: -52, prop: 'toyhorse', scale: 1, yaw: 0.1 },
  { id: 'deer', name: 'The white deer', hint: 'It comes to the stones at night, for anyone who knows their tune', about: 'It looked at you as if you had met before', do: 'Stand still', x: 112, z: 116 },
  { id: 'chess', name: 'The long game', hint: 'Somebody at the camp is waiting for your move', about: 'One move a day, no more. Your opponent has never been seen', do: 'Make a move', x: -13.2, z: 161.5, prop: 'chess', scale: 1 },
  { id: 'dog', name: 'Biscuit', hint: 'Walt has lost someone. He was last seen on the road past the springs', about: 'A beagle of strong opinions, most of them about food', do: 'Hold out your hand', x: -72, z: 104 },
];
export const SECRET = Object.fromEntries(SECRETS.map((s) => [s.id, s])) as Record<SecretId, Secret>;
export const isSecret = (v: unknown): v is SecretId => typeof v === 'string' && Object.hasOwn(SECRET, v);
/** Where the gnome likes to stand. */
const HAUNTS: P2[] = [[16, 40], [-66, 30], [84, -30], [100, 34], [38, 112], [-46, 108], [-92, -44], [40, -104], [136, 60], [-104, 66], [72, -92], [-60, -96]];
export function gnomeAt(day: string): P2 {
  let h = 7;
  for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return HAUNTS[h % HAUNTS.length];
}
export const CALLS = ['“Hello? Oh good, you picked up. Nothing to report. I just hoped somebody would.”', '“This is a reminder that you have done enough for today.”', '“Is it raining where you are? No? Listen then, I will hold the receiver out of the window.”', '“Wrong number. But since you are here: how are you, really?”', '“You have reached the forest. Everyone is outside at the moment.”', '“Do not hang up. Look up. There. That is all I wanted to say.”'];
export const LETTERS = '“To whoever finds this. I threw it in on a bad day, and walked home the long way round, and it was a better day by the time I got there. Try it. Yours, somebody.”';
export const MOVES = ['You move a pawn. Somewhere, somebody smiles.', 'You take back the centre. A bold day.', 'A bishop slides across, and you wonder who polishes them.', 'You castle. Your king looks relieved.', 'A knight this time. Two forward and one to the side, like most good plans.', 'You only straighten a rook. That counts.'];

// ------------------------------------------------------- things to carry over
/** Everyone out here has something for somebody else, and nobody has the time to walk. */
export interface Parcel { from: PersonId; to: PersonId; prop: string; scale: number; what: string; ask: string; thanks: string }
export const PARCELS: Parcel[] = [
  { from: 'walt', to: 'talia', prop: 'basket', scale: 0.55, what: 'a basket of apples', ask: 'Are you going south at all? Those two at the camp live on toast. Take them some apples.', thanks: 'Apples! Tell Walt he is a good man. No, do not. It would embarrass him all week.' },
  { from: 'talia', to: 'maud', prop: 'pillows', scale: 0.42, what: 'two mended cushions', ask: 'I promised Maud I would mend these. If I walk over I will stay in the water till Thursday.', thanks: 'Oh, look at that stitching. Now I have no excuse at all to get up.' },
  { from: 'jonah', to: 'soraya', prop: 'clock', scale: 0.8, what: 'a clock that keeps strict time', ask: 'Soraya wants to know how slow the stones really sing. This never misses a beat. Unlike me.', thanks: 'Now we shall see. My guess is one breath to a note. I would like to be wrong, it is more interesting.' },
  { from: 'maud', to: 'idris', prop: 'teaset', scale: 0.5, what: 'the good tea set', ask: 'Idris forgets to drink anything warm. Put this down in front of him and do not leave until he does.', thanks: 'She sent the good cups. I am being looked after, it seems. Sit, we will do as she says.' },
  { from: 'idris', to: 'mei', prop: 'oillamp', scale: 0.38, what: 'a lamp for the old tree', ask: 'It gets dark early under that tree. I have two lamps and only one evening at a time.', thanks: 'Idris noticed it was dark here? He was only here once. He notices everything, that man.' },
  { from: 'mei', to: 'anton', prop: 'pot', scale: 0.8, what: 'a pot of soup', ask: 'There is a man at the falls who listens to water all day. I do not think he has a stove.', thanks: 'Soup. I had honestly forgotten soup. Please tell her that it arrived still warm.' },
  { from: 'anton', to: 'ingrid', prop: 'compass', scale: 1.4, what: 'a compass, repaired', ask: 'This is Ingrid’s. It was pointing at me, and that cannot have been much use to her. It is mended now.', thanks: 'He fixed it! It had pointed at the falls for a month. I was beginning to take it personally.' },
  { from: 'ingrid', to: 'walt', prop: 'binocular', scale: 0.9, what: 'a pair of field glasses', ask: 'I can see one of Walt’s sheep from up here, and he cannot. Give him these. He will know why.', thanks: 'So that is where Number Four goes in the afternoons. The view, I suppose. I cannot blame her.' },
  { from: 'soraya', to: 'jonah', prop: 'lantern', scale: 0.6, what: 'a lantern with a cracked pane', ask: 'Jonah collects lanterns nobody wants. This one hums when the wind is in the west.', thanks: 'It hums? It hums! In G! Talia, the lantern hums in G. We have a third player.' },
];
export const parcelOf = (id: PersonId) => PARCELS.find((p) => p.from === id) ?? null;
