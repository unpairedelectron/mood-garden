// Keepsakes: one thing hidden in every glade, there from the start and waiting
// until the glade is yours. Each can be used the moment it is found.

import * as THREE from 'three';
import { U } from './env';
import { GLADES } from './realm';
import type { FindId } from './state';
import { heightAt, shore } from './terrain';

export interface FindDef { id: FindId; glade: string; prop: string; name: string; about: string; use: string; scale: number; /** Offset from the middle of the glade. */ dx: number; dz: number; /** Too big to carry: it stays where it is. */ stays?: boolean }
export const FINDS: FindDef[] = [
  { id: 'lamp', glade: 'home', prop: 'oillamp', name: 'Oil lamp', about: 'Still half full. It lights the path wherever you walk.', use: 'Carry the lamp', scale: 0.42, dx: 7, dz: -7.5 },
  { id: 'tea', glade: 'water', prop: 'teaset', name: 'Tea set', about: 'Four cups, not one chipped. Trees seem to like it when you stop for tea.', use: 'Have some tea', scale: 0.62, dx: 13, dz: 17 },
  { id: 'spyglass', glade: 'hill', prop: 'binocular', name: 'Binoculars', about: 'Someone came up here to watch the deer. Now you can.', use: 'Look far', scale: 1, dx: -4, dz: 5 },
  { id: 'clock', glade: 'north', prop: 'clock', name: 'Mantel clock', about: 'It runs at whatever hour you set, and the sky follows.', use: 'Set the hour', scale: 1, dx: 6, dz: 3 },
  { id: 'radio', glade: 'east', prop: 'boombox', name: 'Field radio', about: 'Picks up one station, and it is a good one. Put it down anywhere.', use: 'Play it here', scale: 0.62, dx: -3, dz: 7 },
  { id: 'compass', glade: 'stones', prop: 'compass', name: 'Brass compass', about: 'It does not point north. It points to whatever is waiting for you.', use: 'Follow the needle', scale: 1.5, dx: 4, dz: -4 },
  { id: 'chest', glade: 'south', prop: 'chest', name: 'Seed chest', about: 'Old seeds that come up as saplings, and a sky lantern on top. There is always something new in it tomorrow.', use: 'Look inside', scale: 0.8, dx: -5, dz: 4, stays: true },
  { id: 'ukulele', glade: 'hollow', prop: 'ukulele', name: 'Ukulele', about: 'In tune, somehow. Play it by the fire, or anywhere at all.', use: 'Play a song', scale: 1.15, dx: 5, dz: -3 },
  { id: 'rocker', glade: 'west', prop: 'rocker', name: 'Rocking chair', about: 'It faces the sunset. Nobody moves it, because nobody would dare.', use: 'Sit and rock', scale: 1, dx: -4, dz: 3, stays: true },
];
export const FIND = Object.fromEntries(FINDS.map((f) => [f.id, f])) as Record<FindId, FindDef>;

interface Lying { def: FindDef; x: number; z: number; root: THREE.Object3D; halo: THREE.Sprite }
export class Finds {
  readonly group = new THREE.Group();
  readonly list: Lying[] = [];
  private held: string[] = [];
  private got: string[] = [];

  /** Lay everything out, each on the nearest clear ground to where it belongs. */
  build(prop: (n: string) => THREE.Object3D, glow: THREE.Texture, blocks: [number, number, number][]) {
    for (const def of FINDS) {
      const g = GLADES.find((q) => q.id === def.glade)!;
      let x = g.x + def.dx, z = g.z + def.dz;
      for (let i = 0; i < 90; i++) {
        const a = i * 2.4, r = Math.sqrt(i) * 0.7, px = g.x + def.dx + Math.cos(a) * r, pz = g.z + def.dz + Math.sin(a) * r;
        if (shore(px, pz) < 2 || blocks.some(([bx, bz, br]) => Math.hypot(bx - px, bz - pz) < br + 1.3) || Math.hypot(g.cx - px, g.cz - pz) < 2.6) continue;
        x = px;
        z = pz;
        break;
      }
      const root = new THREE.Group(), o = prop(def.prop);
      o.scale.multiplyScalar(def.scale);
      root.position.set(x, heightAt(x, z), z);
      if (def.id === 'ukulele') {
        o.rotation.set(-1.35, 0, 0.5);
        o.position.y = 0.05;
      } else o.rotation.y = def.id === 'rocker' ? -Math.PI / 2 : def.dx * 1.7;
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xffd98a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
      halo.position.y = 0.35;
      halo.layers.set(1);
      root.add(o, halo);
      this.group.add(root);
      this.list.push({ def, x, z, root, halo });
    }
  }
  sync(glades: string[], got: string[]) {
    this.held = glades;
    this.got = got;
    for (const f of this.list) f.root.visible = this.waiting(f) || (!!f.def.stays && got.includes(f.def.id));
  }
  private waiting(f: Lying) {
    return this.held.includes(f.def.glade) && !this.got.includes(f.def.id);
  }
  /** The nearest thing still hidden on land you hold. */
  hidden(x: number, z: number, max = 1e9): Lying | null {
    let best: Lying | null = null;
    for (const f of this.list) {
      const d = Math.hypot(f.x - x, f.z - z);
      if (this.waiting(f) && d < max) { max = d; best = f; }
    }
    return best;
  }
  /** Something found that stays put, close enough to use. */
  standing(id: FindId, x: number, z: number, max: number): Lying | null {
    const f = this.list.find((q) => q.def.id === id)!;
    return f && this.got.includes(id) && this.held.includes(f.def.glade) && Math.hypot(f.x - x, f.z - z) < max ? f : null;
  }
  /** Ground to keep clear: [x, z, radius]. */
  spots(): [number, number, number][] {
    return this.list.filter((f) => f.root.visible).map((f) => [f.x, f.z, f.def.stays ? 0.5 : 0.25]);
  }
  update(p: THREE.Vector3) {
    const t = U.uTime.value;
    for (const f of this.list) {
      if (!f.root.visible) continue;
      const d = Math.hypot(f.x - p.x, f.z - p.z), wait = this.waiting(f);
      f.halo.visible = wait && d < 30;
      // A glint that catches the eye now and then, steadier as you come close.
      const k = Math.pow(Math.max(0, Math.sin(t * 1.7 + f.x)), 6), near = Math.max(0, 1 - d / 7);
      (f.halo.material as THREE.SpriteMaterial).opacity = (0.12 + 0.5 * k + near * 0.25) * Math.min(1, (30 - d) / 8);
      f.halo.scale.setScalar(0.7 + k * 0.7 + Math.min(1.2, d * 0.05));
    }
  }
}
