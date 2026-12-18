/* 3D 씰룩 마을 — 섬·바다·하늘·나무 (기본 도형 저폴리) */
import * as THREE from '../../lib/three/three.module.min.js';
import { mat } from './characters.js';
import { C } from './palette3d.js';

export const ISLAND_R = 22;        // 잔디 반지름
export const WALK_R = 25.5;        // 걸을 수 있는 최대 반지름(모래 끝)
export const colliders = [];       // { x, z, r } — 캐릭터가 통과하지 못하는 원

export function groundY(x, z) {
  const r = Math.hypot(x, z);
  return r <= ISLAND_R ? 0 : -0.15 - Math.max(0, r - 24) * 0.12;
}

function add(parent, geo, material, x, y, z, shadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, C('sky-top'));
  grad.addColorStop(0.55, C('sky-mid'));
  grad.addColorStop(0.85, C('sky-low'));
  grad.addColorStop(1, C('sky-horizon'));
  g.fillStyle = grad; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildIsland(scene) {
  const world = new THREE.Group();
  scene.add(world);

  /* 잔디 · 흙 옆면 */
  const grass = add(world, new THREE.CylinderGeometry(ISLAND_R, ISLAND_R + 0.6, 1.2, 56), mat(C('grass')), 0, -0.6, 0, false);
  grass.receiveShadow = true;
  add(world, new THREE.CylinderGeometry(ISLAND_R + 0.6, ISLAND_R + 2.5, 1.6, 56), mat(C('earth')), 0, -2.0, 0, false);
  /* 모래 해변 */
  const sand = add(world, new THREE.CylinderGeometry(27.5, 29, 1.2, 64), mat(C('sand')), 0, -0.76, 0, false);
  sand.receiveShadow = true;

  /* 바다: 잔잔한 물결 (꼭짓점을 매 프레임 조금씩 움직임) */
  const seaGeo = new THREE.PlaneGeometry(220, 220, 48, 48);
  seaGeo.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(seaGeo, new THREE.MeshStandardMaterial({ color: C('sea'), roughness: 0.35, metalness: 0.05, transparent: true, opacity: 0.92, flatShading: true }));
  sea.position.y = -0.62;
  sea.receiveShadow = true;
  world.add(sea);
  const base = seaGeo.attributes.position.array.slice();
  /* 해변 거품 띠 */
  const foam = new THREE.Mesh(new THREE.RingGeometry(28.6, 29.8, 72), new THREE.MeshBasicMaterial({ color: C('world-white'), transparent: true, opacity: 0.55 }));
  foam.rotation.x = -Math.PI / 2; foam.position.y = -0.5;
  world.add(foam);

  /* 나무·야자·바위·꽃·구름 */
  const treeSpots = [[-17, -8], [-15, -13], [-9, -17.5], [9, -18], [16, -12], [18.5, -4], [19, 6], [14, 14], [-6, 18.5], [-16.5, 16], [-18.5, 6], [-19.5, -1], [4, -19.5], [-2, -20], [11, 18]];
  treeSpots.forEach(([x, z], i) => tree(world, x, z, 0.85 + (i % 3) * 0.18, i));
  [[23.5, 8], [-23, 10], [10, 23.2], [-14, -21], [21, -12.5]].forEach(([x, z], i) => palm(world, x, z, i));
  [[24.5, -4], [-24.6, -6], [-5, 24.8], [17, 18.2], [2, -25]].forEach(([x, z], i) => {
    const r = add(world, new THREE.DodecahedronGeometry(0.7 + (i % 2) * 0.4, 0), mat(C('rock'), { flatShading: true }), x, -0.1, z);
    r.rotation.set(i, i * 2, 0);
  });
  const flowerCols = [C('flower-1'), C('flower-2'), C('world-white'), C('flower-4')];
  for (let i = 0; i < 70; i++) {
    const a = i * 2.4, r = 8.5 + (i * 7.3) % 12.5;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 2 || Math.abs(z) < 2) continue;          // 길 위는 비움
    add(world, new THREE.SphereGeometry(0.13, 8, 6), mat(flowerCols[i % 4]), x, 0.12, z, false);
  }
  const clouds = [];
  for (let i = 0; i < 7; i++) {
    const c = new THREE.Group();
    const cm = mat(C('world-white'), { roughness: 1 });
    [[0, 0, 0, 2.2], [2, -0.3, 0.4, 1.6], [-2, -0.4, -0.2, 1.5], [0.8, 0.8, 0, 1.4]].forEach(([x, y, z, r]) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), cm);
      s.position.set(x, y, z); c.add(s);
    });
    const a = i / 7 * Math.PI * 2;
    c.position.set(Math.cos(a) * 45, 17 + (i % 3) * 3, Math.sin(a) * 45);
    c.userData = { a, r: 45 + (i % 2) * 8, s: 0.01 + (i % 3) * 0.004 };
    world.add(c); clouds.push(c);
  }

  return {
    world,
    update(t) {
      const p = seaGeo.attributes.position.array;
      for (let i = 0; i < p.length; i += 3) {
        const x = base[i], z = base[i + 2];
        p[i + 1] = Math.sin(x * 0.18 + t * 0.9) * 0.09 + Math.cos(z * 0.15 + t * 0.7) * 0.09;
      }
      seaGeo.attributes.position.needsUpdate = true;
      foam.material.opacity = 0.4 + Math.sin(t * 1.2) * 0.18;
      foam.scale.setScalar(1 + Math.sin(t * 1.2) * 0.008);
      clouds.forEach(c => {
        c.userData.a += c.userData.s * 0.016;
        c.position.x = Math.cos(c.userData.a) * c.userData.r;
        c.position.z = Math.sin(c.userData.a) * c.userData.r;
      });
    }
  };
}

function tree(parent, x, z, s, i) {
  const g = new THREE.Group();
  g.position.set(x, 0, z); g.scale.setScalar(s);
  add(g, new THREE.CylinderGeometry(0.22, 0.3, 1.4, 8), mat(C('trunk')), 0, 0.7, 0);
  const greens = [C('leaf-1'), C('leaf-2'), C('leaf-3')];
  if (i % 2) {
    add(g, new THREE.IcosahedronGeometry(1.3, 1), mat(greens[i % 3], { flatShading: true }), 0, 2.2, 0);
    add(g, new THREE.IcosahedronGeometry(0.9, 1), mat(greens[(i + 1) % 3], { flatShading: true }), 0.5, 3.0, 0.2);
  } else {
    add(g, new THREE.ConeGeometry(1.4, 2.0, 7), mat(greens[i % 3], { flatShading: true }), 0, 2.2, 0);
    add(g, new THREE.ConeGeometry(1.05, 1.6, 7), mat(greens[(i + 1) % 3], { flatShading: true }), 0, 3.2, 0);
    const snow = add(g, new THREE.ConeGeometry(0.5, 0.6, 7), mat(C('world-white'), { flatShading: true }), 0, 3.85, 0);
    snow.castShadow = false;
  }
  parent.add(g);
  colliders.push({ x, z, r: 0.9 * s });
}

function palm(parent, x, z, i) {
  const g = new THREE.Group();
  g.position.set(x, -0.15, z);
  g.rotation.y = i * 1.3;
  for (let k = 0; k < 5; k++) {
    const seg = add(g, new THREE.CylinderGeometry(0.2, 0.24, 0.7, 7), mat(k % 2 ? C('palm-trunk') : C('trunk')), k * 0.12, 0.35 + k * 0.66, 0);
    seg.rotation.z = -0.12;
  }
  const leafM = mat(C('palm-leaf'), { flatShading: true });
  for (let k = 0; k < 6; k++) {
    const leaf = add(g, new THREE.BoxGeometry(0.5, 0.06, 2.0), leafM, 0.6, 3.5, 0);
    leaf.geometry.translate(0, 0, 1.0);
    leaf.rotation.set(0.45, k / 6 * Math.PI * 2, 0);
  }
  add(g, new THREE.SphereGeometry(0.2, 8, 6), mat(C('coconut')), 0.6, 3.3, 0.2);
  parent.add(g);
  colliders.push({ x, z, r: 0.6 });
}
