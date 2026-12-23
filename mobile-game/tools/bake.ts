// Step 2 of the tree pipeline (offline, not shipped). Loads a tree slimmed by
// tools/prep.py and renders two atlases, each as colour+alpha and
// normal.xy + sky exposure:
//
//   far  – 4 x 2 views of the whole tree, for distant impostors
//   near – 14 x 14 cells, one per canopy cluster, for the close-up canopy
//
// tools/bake.mjs drives this page headlessly.

import * as THREE from 'three';

interface Part { name: string; tex: Record<string, string | null>; pos: number[]; nor: number[]; uv: number[]; idx: number[]; start?: number[] }
interface Meta { height: number; radius: number; wood: Part[]; soft: Part[]; clusters: number[][] }
type Pass = 'albedo' | 'normal' | 'light';

const GRID = 14;
const NEAR = 2044; // 14 * 146
const LIGHTS: [number, number][] = [[0, 1.45], [0.6, 1.0], [2.7, 1.0], [4.8, 1.0]];

async function bake(name: string) {
  const meta = (await (await fetch(`/tools/raw/_prep/${name}.json`)).json()) as Meta;
  const buf = await (await fetch(`/tools/raw/_prep/${name}.bin`)).arrayBuffer();
  const tl = new THREE.TextureLoader();
  const { height, radius } = meta;

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const items: { mesh: THREE.Mesh; part: Part; soft: boolean; mats: Record<Pass, THREE.Material> }[] = [];
  for (const [part, soft] of [...meta.wood.map((p) => [p, false] as const), ...meta.soft.map((p) => [p, true] as const)]) {
    const g = new THREE.BufferGeometry();
    const f = (r: number[], n: number) => new THREE.BufferAttribute(new Float32Array(buf, r[0], r[1] / 4), n);
    g.setAttribute('position', f(part.pos, 3));
    g.setAttribute('normal', f(part.nor, 3));
    g.setAttribute('uv', f(part.uv, 2));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, part.idx[0], part.idx[1] / 4), 1));
    const map = part.tex.map ? await tl.loadAsync(`/tools/raw/${part.tex.map}`) : null;
    if (map) {
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.flipY = false;
      map.anisotropy = 4;
    }
    const alphaMap = part.tex.alpha ? await tl.loadAsync(`/tools/raw/${part.tex.alpha}`) : null;
    if (alphaMap) {
      alphaMap.wrapS = alphaMap.wrapT = THREE.RepeatWrapping;
      alphaMap.flipY = false;
      alphaMap.anisotropy = 4;
    }
    const alphaTest = alphaMap ? 0.4 : 0;
    const side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(g);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    items.push({
      mesh, part, soft,
      mats: {
        albedo: new THREE.MeshBasicMaterial({ map, alphaMap, alphaTest, side }),
        light: new THREE.MeshLambertMaterial({ color: 0xffffff, alphaMap, alphaTest, side }),
        normal: new THREE.ShaderMaterial({
          side,
          uniforms: { alphaMap: { value: alphaMap }, cut: { value: alphaTest } },
          vertexShader: `varying vec3 vN; varying vec2 vU; void main(){ vU = uv; vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
          fragmentShader: `varying vec3 vN; varying vec2 vU; uniform sampler2D alphaMap; uniform float cut; void main(){ if (cut > 0. && texture2D(alphaMap, vU).g < cut) discard; vec3 n = normalize(vN); if (n.z < 0.) n = -n; gl_FragColor = vec4(n * .5 + .5, 1.); }`,
        }),
      },
    });
  }

  const light = new THREE.DirectionalLight(0xffffff, Math.PI);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.bias = -0.002;
  light.shadow.normalBias = radius * 0.004;
  const ext = Math.max(radius, height / 2) * 1.35;
  Object.assign(light.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 0.1, far: ext * 5 });
  light.target.position.set(0, height / 2, 0);
  scene.add(light, light.target);

  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 1);
  const shoot = (w: number, h: number, pass: Pass, draw: () => void) => {
    renderer.setSize(w, h);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
    renderer.clear();
    for (const it of items) it.mesh.material = it.mats[pass];
    draw();
    return renderer.domElement.toDataURL('image/png');
  };
  const at = (x: number, y: number, w: number, h: number, H: number) => renderer.setViewport(x, H - y - h, w, h);

  // ---- far views
  const cellH = 640;
  const cellW = Math.min(cellH, Math.round((cellH * radius * 2) / height / 16) * 16);
  const far = () => {
    for (const it of items) { it.mesh.visible = true; it.mesh.geometry.setDrawRange(0, Infinity); }
    Object.assign(cam, { left: -radius, right: radius, top: height, bottom: 0, near: 0.01, far: radius * 4 });
    cam.updateProjectionMatrix();
    for (let i = 0; i < 8; i++) {
      const th = (i / 8) * Math.PI * 2;
      cam.position.set(Math.sin(th) * radius * 2, 0, Math.cos(th) * radius * 2);
      cam.rotation.set(0, th, 0);
      cam.updateMatrixWorld();
      at((i % 4) * cellW, Math.floor(i / 4) * cellH, cellW, cellH, cellH * 2);
      renderer.render(scene, cam);
    }
  };
  // ---- near canopy clusters, seen from outside the tree
  const cell = NEAR / GRID;
  const near = () => {
    for (const it of items) it.mesh.visible = it.soft;
    meta.clusters.forEach(([x, y, z, r], k) => {
      const th = Math.atan2(x, z);
      Object.assign(cam, { left: -r, right: r, top: r, bottom: -r, near: 0.001, far: r * 4 });
      cam.updateProjectionMatrix();
      cam.position.set(x + Math.sin(th) * r * 2, y, z + Math.cos(th) * r * 2);
      cam.rotation.set(0, th, 0);
      cam.updateMatrixWorld();
      for (const it of items) if (it.soft) it.mesh.geometry.setDrawRange(it.part.start![k] * 3, (it.part.start![k + 1] - it.part.start![k]) * 3);
      at((k % GRID) * cell, Math.floor(k / GRID) * cell, cell, cell, NEAR);
      renderer.render(scene, cam);
    });
  };

  light.visible = false;
  const out: Record<string, string | string[]> = {
    farA: shoot(cellW * 4, cellH * 2, 'albedo', far),
    farN: shoot(cellW * 4, cellH * 2, 'normal', far),
    nearA: shoot(NEAR, NEAR, 'albedo', near),
    nearN: shoot(NEAR, NEAR, 'normal', near),
  };
  light.visible = true;
  const farL: string[] = [], nearL: string[] = [];
  for (const [az, el] of LIGHTS) {
    light.position.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).multiplyScalar(ext * 2.4).add(light.target.position);
    // The shadow map is drawn once from the whole tree, then reused while single clusters are photographed.
    renderer.shadowMap.needsUpdate = true;
    farL.push(shoot(cellW * 4, cellH * 2, 'light', far));
    nearL.push(shoot(NEAR, NEAR, 'light', near));
  }
  out.farL = farL;
  out.nearL = nearL;
  return out;
}
(window as unknown as { bake: typeof bake }).bake = bake;
