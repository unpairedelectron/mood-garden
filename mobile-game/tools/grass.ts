// Offline: photographs strips of scanned grass into a 2 x 2 atlas of tufts.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

async function grass() {
  const L = new GLTFLoader();
  const a = (await L.loadAsync('/tools/raw/grass_medium_01/grass_medium_01.gltf')).scene;
  const b = (await L.loadAsync('/tools/raw/grass_medium_02/grass_medium_02.gltf')).scene;
  const src: THREE.Mesh[] = [];
  for (const [s, dir] of [[a, 'grass_medium_01'], [b, 'grass_medium_02']] as const) {
    const alphaMap = await new THREE.TextureLoader().loadAsync(`/tools/raw/${dir}/textures/Alpha.png`);
    alphaMap.flipY = false;
    s.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    m.material = new THREE.MeshBasicMaterial({ map: mat.map, alphaMap, side: THREE.DoubleSide, alphaTest: 0.4 });
    m.geometry.computeBoundingBox();
    src.push(m);
    });
  }
  const tall = src.filter((m) => m.geometry.boundingBox!.max.y > 0.15 && m.geometry.attributes.position.count > 300);
  const low = src.filter((m) => m.geometry.boundingBox!.max.y <= 0.18 && m.geometry.attributes.position.count > 600);
  let seed = 5;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const W = 1024, H = 512;
  const g = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  g.setSize(W * 2, H * 2);
  g.setClearColor(0, 0);
  g.autoClear = false;
  const cam = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, 0, 0.01, 10);
  cam.position.z = 5;
  for (let v = 0; v < 4; v++) {
    const s = new THREE.Scene();
    const add = (list: THREE.Mesh[], n: number, hgt: number) => {
      for (let i = 0; i < n; i++) {
        const m = list[Math.floor(r() * list.length)].clone();
        const k = (hgt * (0.7 + r() * 0.6)) / m.geometry.boundingBox!.max.y;
        // Tufts thin out toward the card edges so neighbours overlap without a seam.
        const x = (r() + r() + r()) / 3 - 0.5;
        m.position.set(x * 1.15, -0.012, (r() - 0.5) * 0.6);
        m.rotation.set(0, r() * 6.28, 0);
        m.scale.set(k * 0.8, k * (1 - Math.abs(x) * 0.7), k * 0.8);
        s.add(m);
      }
    };
    add(low, 26, 0.2);
    add(tall, [16, 24, 12, 30][v], [0.36, 0.42, 0.3, 0.38][v]);
    g.setViewport((v % 2) * W, (1 - Math.floor(v / 2)) * H, W, H);
    g.render(s, cam);
  }
  return g.domElement.toDataURL('image/png');
}
(window as unknown as { grass: typeof grass }).grass = grass;
