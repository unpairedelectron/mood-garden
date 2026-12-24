// A walker's map, inked by hand on old paper. It fills in as you go.

import { PLACES, SECRETS, TRAILS, type PlaceId } from './places';
import type { Save } from './state';
import { WATERS, heightAt } from './terrain';

/** Metres from the middle of the map to its edge. */
export const REACH = 226;
/** Where a point of the land lies on the map, 0..1. */
export const onMap = (v: number) => v / (REACH * 2) + 0.5;

const INK = '66, 42, 22';
let sheet: { key: string; cv: HTMLCanvasElement } | null = null;

type G = CanvasRenderingContext2D;
const line = (g: G, pts: [number, number][]) => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
};
/** Small drawings, about 40 units across, standing on (0, 0). */
const MARKS: Record<PlaceId, (g: G) => void> = {
  falls: (g) => {
    line(g, [[-24, 0], [-22, -20], [-12, -30], [-7, -28]]);
    g.stroke();
    line(g, [[7, -28], [14, -31], [23, -19], [25, 0]]);
    g.stroke();
    for (const x of [-5, -1, 3, 6]) {
      line(g, [[x, -28], [x + 0.7, -14 + (x % 3) * 2], [x, 0]]);
      g.stroke();
    }
    for (const r of [8, 13]) {
      g.beginPath();
      g.ellipse(0, 2, r, r * 0.34, 0, 0.2, 2.9);
      g.stroke();
    }
  },
  tower: (g) => {
    line(g, [[-9, 0], [-6, -26], [6, -26], [9, 0]]);
    g.stroke();
    line(g, [[-8, -9], [7, -18], [-7, -18], [8, -9]]);
    g.stroke();
    line(g, [[-9, -26], [9, -26], [9, -33], [-9, -33], [-9, -26]]);
    g.stroke();
    line(g, [[-11, -36], [0, -46], [11, -36], [-11, -36]]);
    g.fill();
  },
  farm: (g) => {
    line(g, [[-17, 0], [-17, -15], [0, -28], [17, -15], [17, 0], [-17, 0]]);
    g.stroke();
    line(g, [[-20, -13], [0, -29], [20, -13]]);
    g.stroke();
    line(g, [[-5, 0], [-5, -12], [5, -12], [5, 0]]);
    g.fill();
    for (const x of [22, 28, 34]) {
      line(g, [[x, 0], [x, -8]]);
      g.stroke();
    }
    line(g, [[20, -6], [37, -6]]);
    g.stroke();
  },
  stones: (g) => {
    for (const [x, y, h] of [[-20, -3, 13], [-11, -10, 12], [2, -13, 12], [14, -9, 13], [21, -1, 14], [7, 5, 16], [-10, 5, 16]]) {
      line(g, [[x - 3, y], [x - 2.4, y - h], [x + 1.6, y - h - 2], [x + 3.4, y], [x - 3, y]]);
      g.stroke();
    }
  },
  camp: (g) => {
    line(g, [[-24, 0], [-12, -21], [0, 0], [-24, 0]]);
    g.stroke();
    line(g, [[-15, 0], [-12, -10], [-9, 0]]);
    g.fill();
    line(g, [[6, 0], [15, -16], [24, 0], [6, 0]]);
    g.stroke();
    line(g, [[1, -1], [3, -11], [5, -6], [7, -1]]);
    g.fill();
  },
  springs: (g) => {
    for (const [w, y] of [[21, 0], [13, 1]]) {
      g.beginPath();
      g.ellipse(0, y, w, w * 0.32, 0, 0, 6.3);
      g.stroke();
    }
    for (const x of [-9, 0, 9]) {
      g.beginPath();
      g.moveTo(x, -8);
      g.bezierCurveTo(x - 6, -14, x + 6, -18, x, -26);
      g.stroke();
    }
  },
  lake: (g) => {
    line(g, [[-26, -4], [12, -4]]);
    g.stroke();
    line(g, [[-26, -7], [12, -7]]);
    g.stroke();
    for (let x = -24; x < 12; x += 7) {
      line(g, [[x, -9], [x, 2]]);
      g.stroke();
    }
    g.beginPath();
    g.arc(-14, 8, 4, 3.3, 6.1);
    g.arc(-6, 8, 4, 3.3, 6.1);
    g.stroke();
  },
  tree: (g) => {
    line(g, [[-6, 0], [-3, -12], [-4, -20]]);
    g.stroke();
    line(g, [[6, 0], [3, -12], [5, -20]]);
    g.stroke();
    g.beginPath();
    for (const [x, y, r] of [[-15, -25, 9], [-6, -35, 10], [8, -36, 10], [17, -26, 9], [1, -26, 9]]) {
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, 6.29);
    }
    g.stroke();
  },
};

export function drawMap(cv: HTMLCanvasElement, s: Save, me: { x: number; z: number; yaw: number }): void {
  const S = cv.width, g = cv.getContext('2d')!, key = `${S}|${s.places.join()}|${s.secrets.length}|${s.trees.length}`;
  if (sheet?.key !== key) sheet = { key, cv: paint(S, s) };
  g.drawImage(sheet.cv, 0, 0);
  // You.
  const x = onMap(me.x) * S, y = onMap(me.z) * S, k = S / 900;
  g.save();
  g.translate(x, y);
  g.rotate(-me.yaw);
  g.scale(k, k);
  g.fillStyle = '#b3361c';
  g.strokeStyle = 'rgba(255, 246, 226, .95)';
  g.lineWidth = 3;
  line(g, [[0, -17], [11, 13], [0, 6], [-11, 13], [0, -17]]);
  g.closePath();
  g.stroke();
  g.fill();
  g.restore();
}

function paint(S: number, s: Save): HTMLCanvasElement {
  const cv = document.createElement('canvas'), k = S / 900, P = (v: number) => onMap(v) * S, m = S / (REACH * 2);
  cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  let seed = 9;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  // Old paper.
  const bg = g.createRadialGradient(S / 2, S / 2, S * 0.2, S / 2, S / 2, S * 0.74);
  bg.addColorStop(0, '#ecdcb9');
  bg.addColorStop(0.75, '#dfc998');
  bg.addColorStop(1, '#bd9f6c');
  g.fillStyle = bg;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 240; i++) {
    const x = r() * S, y = r() * S, R = (6 + r() * 60) * k, q = g.createRadialGradient(x, y, 0, x, y, R);
    q.addColorStop(0, `rgba(${r() < 0.5 ? '120, 84, 40' : '255, 246, 220'}, ${0.03 + r() * 0.05})`);
    q.addColorStop(1, 'rgba(120, 84, 40, 0)');
    g.fillStyle = q;
    g.fillRect(x - R, y - R, R * 2, R * 2);
  }
  g.strokeStyle = 'rgba(110, 76, 36, .1)';
  g.lineWidth = k;
  for (let i = 0; i < 260; i++) {
    const x = r() * S, y = r() * S;
    line(g, [[x, y], [x + (4 + r() * 24) * k, y + (r() - 0.5) * 5 * k]]);
    g.stroke();
  }
  g.lineCap = g.lineJoin = 'round';
  // Relief: short strokes down the slopes.
  for (let i = 0; i < 5200; i++) {
    const x = (r() - 0.5) * REACH * 2, z = (r() - 0.5) * REACH * 2, gx = heightAt(x + 1.5, z) - heightAt(x - 1.5, z), gz = heightAt(x, z + 1.5) - heightAt(x, z - 1.5), v = Math.hypot(gx, gz) / 3;
    if (v < 0.13) continue;
    const l = Math.min(7, 2 + v * 11);
    g.strokeStyle = `rgba(${INK}, ${Math.min(0.42, v * 0.75)})`;
    line(g, [[P(x), P(z)], [P(x - (gx / 3 / v) * l), P(z - (gz / 3 / v) * l)]]);
    g.stroke();
  }
  const near = (x: number, z: number) => Math.hypot(x, z) < 82 || PLACES.some((p) => s.places.includes(p.id) && Math.hypot(p.x - x, p.z - z) < 52);
  // Water.
  for (const w of WATERS) {
    const rim = (d: number): [number, number][] => Array.from({ length: 73 }, (_, i) => {
      const a = (i / 72) * Math.PI * 2, R = w.r * (1 + 0.13 * Math.sin(a * 2 + 0.7) + 0.08 * Math.sin(a * 3 + 2.1) + 0.04 * Math.sin(a * 7)) - d;
      return [P(w.x + Math.cos(a) * R), P(w.z + Math.sin(a) * R)];
    });
    g.fillStyle = 'rgba(92, 128, 130, .42)';
    line(g, rim(0));
    g.fill();
    g.strokeStyle = `rgba(${INK}, .75)`;
    g.lineWidth = 1.7 * k;
    g.stroke();
    g.lineWidth = 0.9 * k;
    for (const d of [2.2, 5, 8.5]) if (w.r > d * 2.5) {
      g.strokeStyle = `rgba(46, 84, 92, ${0.5 - d * 0.04})`;
      line(g, rim(d));
      g.stroke();
    }
  }
  // Woods, wherever you have been.
  const tuft = (x: number, y: number, h: number, a: number) => {
    g.strokeStyle = `rgba(${INK}, ${a})`;
    g.fillStyle = `rgba(94, 104, 58, ${a * 0.55})`;
    g.lineWidth = 1.1 * k;
    g.beginPath();
    g.arc(x, y - h, h * 0.62, 0, 6.29);
    g.fill();
    g.stroke();
    line(g, [[x, y - h * 0.4], [x, y]]);
    g.stroke();
  };
  const spots: [number, number][] = [];
  for (let i = 0; i < 1500; i++) {
    const x = (r() - 0.5) * REACH * 2, z = (r() - 0.5) * REACH * 2;
    if (Math.hypot(x, z) < 74 || Math.hypot(x, z) > 206 || WATERS.some((w) => Math.hypot(w.x - x, w.z - z) < w.r * 1.3 + 4) || PLACES.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 12) || TRAILS.some((t) => t.pts.some(([a, b]) => Math.hypot(a - x, b - z) < 6))) continue;
    if (spots.some(([a, b]) => Math.hypot(a - x, b - z) < 8)) continue;
    spots.push([x, z]);
  }
  spots.sort((a, b) => a[1] - b[1]);
  for (const [x, z] of spots) tuft(P(x), P(z), 7 * k, near(x, z) ? 0.75 : 0.16);
  // Trails: sure where you have walked, a guess elsewhere.
  for (const t of TRAILS) {
    const ends = t.id.split('-') as PlaceId[], known = ends.length > 1 ? ends.every((e) => s.places.includes(e)) : s.places.includes(t.to);
    g.setLineDash([(known ? 7 : 2) * k, (known ? 5 : 8) * k]);
    g.strokeStyle = `rgba(${known ? '126, 52, 24' : INK}, ${known ? 0.85 : 0.35})`;
    g.lineWidth = (known ? 2.4 : 1.6) * k;
    line(g, (ends.length > 1 ? t.pts : [[0, 4] as [number, number], ...t.pts]).map(([x, z]) => [P(x), P(z)]));
    g.stroke();
  }
  g.setLineDash([]);
  // Your own forest, tree by tree.
  g.strokeStyle = `rgba(${INK}, .5)`;
  g.lineWidth = 1.2 * k;
  g.beginPath();
  g.arc(P(0), P(0), 76 * m, 0, 6.29);
  g.stroke();
  for (const t of [...s.trees].sort((a, b) => a.z - b.z)) tuft(P(t.x), P(t.z), (4 + 3.4 * t.growth) * k, 0.8);
  // The places.
  for (const p of PLACES) {
    const found = s.places.includes(p.id), x = P(p.x), y = P(p.z);
    g.save();
    g.translate(x, y);
    g.scale(k * 1.12, k * 1.12);
    const halo = g.createRadialGradient(0, -12, 0, 0, -12, 40);
    halo.addColorStop(0, 'rgba(238, 222, 184, .95)');
    halo.addColorStop(0.6, 'rgba(238, 222, 184, .7)');
    halo.addColorStop(1, 'rgba(238, 222, 184, 0)');
    g.fillStyle = halo;
    g.fillRect(-42, -54, 84, 84);
    g.strokeStyle = g.fillStyle = `rgba(${INK}, .95)`;
    g.lineWidth = 1.9;
    if (found) MARKS[p.id](g);
    else {
      g.font = "italic 44px 'Cormorant Garamond', Georgia, serif";
      g.textAlign = 'center';
      g.fillStyle = `rgba(${INK}, .6)`;
      g.fillText('?', 0, 4);
    }
    g.restore();
  }
  // Wonders already found: a small red cross.
  g.strokeStyle = 'rgba(166, 48, 24, .85)';
  g.lineWidth = 2.4 * k;
  for (const q of SECRETS) if (s.secrets.includes(q.id) && !['gnome', 'dog', 'deer', 'ship', 'door', 'chess', 'duck'].includes(q.id)) {
    const x = P(q.x), y = P(q.z), c = 5 * k;
    line(g, [[x - c, y - c], [x + c, y + c]]);
    g.stroke();
    line(g, [[x + c, y - c], [x - c, y + c]]);
    g.stroke();
  }
  // A frame, and which way is north.
  g.strokeStyle = `rgba(${INK}, .55)`;
  g.lineWidth = 1.4 * k;
  g.strokeRect(12 * k, 12 * k, S - 24 * k, S - 24 * k);
  g.lineWidth = 0.7 * k;
  g.strokeRect(17 * k, 17 * k, S - 34 * k, S - 34 * k);
  g.save();
  g.translate(S - 66 * k, 74 * k);
  g.scale(k, k);
  g.fillStyle = g.strokeStyle = `rgba(${INK}, .85)`;
  g.lineWidth = 1.2;
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2);
    line(g, [[0, -26], [5, -5], [0, 0], [0, -26]]);
    g.fill();
    line(g, [[0, -26], [-5, -5], [0, 0]]);
    g.stroke();
  }
  g.font = "600 20px 'Cormorant Garamond', Georgia, serif";
  g.textAlign = 'center';
  g.fillText('N', 0, -31);
  g.restore();
  return cv;
}
