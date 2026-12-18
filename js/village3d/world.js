/* 3D 씰룩 마을 — 섬·바다·하늘·나무 (기본 도형 저폴리) */
import * as THREE from '../../lib/three/three.module.min.js';
import { mat } from './characters.js';
import { C, CA } from './palette3d.js';

export const ISLAND_R = 22;        // 잔디 반지름
export const WALK_R = 25.5;        // 걸을 수 있는 최대 반지름(모래 끝)
export const colliders = [];       // { x, z, r } — 캐릭터가 통과하지 못하는 원
/* 계절 구역 (디자인 통일 3-4): 일러스트처럼 마을 왼쪽(x<0)은 눈, 오른쪽(x>0)은 벚꽃·단풍 */
const ISLAND = {
  zones(g, S, at) {
    for (let i = 0; i < 140; i++) {                    // 왼쪽 눈밭: 바깥쪽일수록 많이
      const a = Math.PI * (0.55 + rand(i + 40) * 0.9), r = 7.5 + rand(i + 80) * 15;
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (x > -4) continue;
      const [px, py] = at(x, z), rr = 20 + rand(i + 120) * 55 * (r / 22);
      const gr = g.createRadialGradient(px, py, 0, px, py, rr);
      gr.addColorStop(0, CA('ill-snow', 0.9)); gr.addColorStop(0.6, CA('ill-snow', 0.55)); gr.addColorStop(1, CA('ill-snow', 0));
      g.fillStyle = gr; g.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    }
    for (let i = 0; i < 90; i++) {                     // 오른쪽: 떨어진 꽃잎·낙엽
      const a = Math.PI * (-0.45 + rand(i + 300) * 0.9), r = 8 + rand(i + 340) * 13;
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (x < 4) continue;
      const [px, py] = at(x, z);
      g.fillStyle = CA(z < 0 ? 'ill-autumn-gold' : 'ill-cherry', 0.55);
      g.beginPath(); g.ellipse(px, py, 4 + rand(i) * 4, 2.5 + rand(i + 1) * 2, rand(i + 2) * 3, 0, Math.PI * 2); g.fill();
    }
  }
};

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
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, C('sky-top'));
  grad.addColorStop(0.55, C('sky-mid'));
  grad.addColorStop(0.85, C('sky-low'));
  grad.addColorStop(1, C('sky-horizon'));
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  /* 오로라: 청록 → 보라 띠 두 줄 (일러스트 위쪽) */
  g.globalCompositeOperation = 'lighter'; g.filter = 'blur(6px)';
  [[C('ill-aurora-1'), 40, 0.32], [C('ill-aurora-2'), 62, 0.2]].forEach(([col, y, a]) => {
    g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = 16;
    g.beginPath();
    for (let x = -10; x <= 266; x += 8) g.lineTo(x, y + Math.sin(x * 0.03) * 14 + Math.sin(x * 0.011) * 10);
    g.stroke();
  });
  g.globalAlpha = 1; g.filter = 'none'; g.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* 원기둥 윗면 텍스처 좌표: 윗면 UV 는 u = z, v = x 방향 (three.js CylinderGeometry 뚜껑) */
function capXY(x, z, r, S) { return [(z / r * 0.5 + 0.5) * S, (1 - (x / r * 0.5 + 0.5)) * S]; }
function rand(i) { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
/* 잔디: 채도 낮은 노란 기 초록 + 밝은·짙은 얼룩 (일러스트 언덕 잔디) */
export function grassTexture(r, extra) {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = C('grass'); g.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) {
    const x = rand(i) * S, y = rand(i + 500) * S, rr = 18 + rand(i + 900) * 70;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, i % 3 ? C('ill-grass-light') : C('ill-grass-dark')); gr.addColorStop(1, C('ill-grass') + '00');
    g.globalAlpha = i % 3 ? 0.4 : 0.22; g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  g.globalAlpha = 1;
  if (extra) extra(g, S, (x, z) => capXY(x, z, r, S));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
/* 광장 돌길: 동심원으로 놓인 둥근 돌 + 돌 틈 (일러스트 분수 광장) */
export function stoneTexture() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), cx = S / 2;
  g.fillStyle = C('ill-stone-dark'); g.fillRect(0, 0, S, S);
  const cols = [C('ill-stone'), C('ill-stone-light'), C('ill-stone')];
  let k = 0;
  for (let rr = 30; rr < cx; rr += 34) {
    const n = Math.max(6, Math.round(2 * Math.PI * rr / 40));
    for (let i = 0; i < n; i++) {
      const a0 = (i + rand(k) * 0.3) / n * Math.PI * 2, a1 = (i + 0.86) / n * Math.PI * 2;
      g.fillStyle = cols[k % 3]; g.globalAlpha = 0.85 + rand(k + 7) * 0.15;
      g.beginPath(); g.arc(cx, cx, rr + 13, a0, a1); g.arc(cx, cx, rr - 13, a1, a0, true); g.closePath(); g.fill();
      k++;
    }
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function buildIsland(scene) {
  const world = new THREE.Group();
  scene.add(world);

  /* 잔디 · 흙 옆면 */
  const grassMats = [new THREE.MeshStandardMaterial({ color: C('ill-grass-dark'), roughness: 0.95 }), new THREE.MeshStandardMaterial({ map: grassTexture(ISLAND_R, ISLAND.zones), roughness: 0.95 })];
  const grass = add(world, new THREE.CylinderGeometry(ISLAND_R, ISLAND_R + 0.6, 1.2, 56), [grassMats[0], grassMats[1], grassMats[0]], 0, -0.6, 0, false);   // 옆면 · 윗면(무늬) · 밑면
  grass.receiveShadow = true;
  add(world, new THREE.CylinderGeometry(ISLAND_R + 0.6, ISLAND_R + 2.5, 1.6, 56), mat(C('earth')), 0, -2.0, 0, false);
  /* 모래 해변 */
  const sand = add(world, new THREE.CylinderGeometry(27.5, 29, 1.2, 64), mat(C('sand')), 0, -0.76, 0, false);
  sand.receiveShadow = true;

  /* 바다: 잔잔한 물결 (꼭짓점을 매 프레임 조금씩 움직임) */
  const seaGeo = new THREE.PlaneGeometry(220, 220, 48, 48);
  seaGeo.rotateX(-Math.PI / 2);
  const cNear = new THREE.Color(C('ill-sea-shallow')), cMid = new THREE.Color(C('sea')), cFar = new THREE.Color(C('ill-sea-far')), tmp = new THREE.Color();
  const sp = seaGeo.attributes.position, cols = new Float32Array(sp.count * 3);
  for (let i = 0; i < sp.count; i++) {
    const r = Math.hypot(sp.getX(i), sp.getZ(i));
    const k1 = THREE.MathUtils.smoothstep(r, 28, 38), k2 = THREE.MathUtils.smoothstep(r, 38, 75);
    tmp.copy(cNear).lerp(cMid, k1).lerp(cFar, k2);
    cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b;
  }
  seaGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const sea = new THREE.Mesh(seaGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.05, transparent: true, opacity: 0.94, flatShading: true }));
  sea.position.y = -0.62;
  sea.receiveShadow = true;
  world.add(sea);
  const base = seaGeo.attributes.position.array.slice();
  /* 해변 거품 띠 */
  const foam = new THREE.Mesh(new THREE.RingGeometry(28.6, 29.8, 72), new THREE.MeshBasicMaterial({ color: C('sea-foam'), transparent: true, opacity: 0.55 }));
  foam.rotation.x = -Math.PI / 2; foam.position.y = -0.5;
  world.add(foam);

  /* 바다 위 작은 빙산 (일러스트 왼쪽·오른쪽 바다) */
  const bergs = [];
  [[-34, -10, 1.6], [-30, 14, 1.1], [-40, 2, 2.2], [33, -16, 1.3], [38, 8, 1.8], [-12, -36, 1.4], [16, -38, 1.0], [26, 30, 1.2]].forEach(([x, z, s], i) => {
    const b = new THREE.Group(); b.position.set(x, -0.62, z); b.rotation.y = i * 1.7;
    const top = add(b, new THREE.CylinderGeometry(1.6 * s, 1.9 * s, 0.7 * s, 6 + (i % 3)), mat(C('ill-snow'), { flatShading: true }), 0, 0.3 * s, 0, false);
    top.scale.z = 0.7;
    const side = add(b, new THREE.CylinderGeometry(1.9 * s, 1.5 * s, 0.9 * s, 6 + (i % 3)), mat(C('ill-ice'), { flatShading: true }), 0, -0.45 * s, 0, false);
    side.scale.z = 0.7;
    b.userData.p = i * 1.3; world.add(b); bergs.push(b);
  });

  /* 나무·야자·바위·꽃·구름 */
  const treeSpots = [[-17, -8], [-15, -13], [-9, -17.5], [9, -18], [16, -12], [18.5, -4], [19, 6], [14, 14], [-6, 18.5], [-16.5, 16], [-18.5, 6], [-19.5, -1], [4, -19.5], [-2, -20], [11, 18]];
  treeSpots.forEach(([x, z], i) => tree(world, x, z, 0.85 + (i % 3) * 0.18, i));
  [[23.5, 8], [-23, 10], [10, 23.2], [-14, -21], [21, -12.5]].forEach(([x, z], i) => palm(world, x, z, i));
  [[24.5, -4], [-24.6, -6], [-5, 24.8], [17, 18.2], [2, -25]].forEach(([x, z], i) => {
    const r = add(world, new THREE.DodecahedronGeometry(0.7 + (i % 2) * 0.4, 0), mat(C('rock'), { flatShading: true }), x, -0.1, z);
    r.rotation.set(i, i * 2, 0);
  });
  const flowerCols = [C('flower-1'), C('flower-2'), C('flower-3'), C('flower-4')];
  for (let i = 0; i < 70; i++) {
    const a = i * 2.4, r = 8.5 + (i * 7.3) % 12.5;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 2 || Math.abs(z) < 2) continue;          // 길 위는 비움
    add(world, new THREE.SphereGeometry(0.13, 8, 6), mat(flowerCols[i % 4]), x, 0.12, z, false);
  }
  const clouds = [];
  for (let i = 0; i < 7; i++) {
    const c = new THREE.Group();
    const cm = mat(C('cloud'), { roughness: 1 });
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
      bergs.forEach(b => { b.position.y = -0.62 + Math.sin(t * 0.8 + b.userData.p) * 0.06; b.rotation.z = Math.sin(t * 0.6 + b.userData.p) * 0.02; });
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
  if (x < -3) {                                         // 왼쪽 눈 구역: 눈 쌓인 침엽수
    add(g, new THREE.ConeGeometry(1.45, 2.1, 7), mat(C('ill-pine'), { flatShading: true }), 0, 2.2, 0);
    add(g, new THREE.ConeGeometry(1.5, 0.5, 7), mat(C('ill-snow'), { flatShading: true }), 0, 1.45, 0).castShadow = false;
    add(g, new THREE.ConeGeometry(1.08, 1.7, 7), mat(C('ill-pine'), { flatShading: true }), 0, 3.25, 0);
    add(g, new THREE.ConeGeometry(0.62, 0.8, 7), mat(C('ill-snow'), { flatShading: true }), 0, 3.85, 0).castShadow = false;
  } else if (x > 3) {                                   // 오른쪽: 벚꽃(앞쪽 z>0) · 단풍(뒤쪽)
    const cols = z > 0 ? [C('ill-cherry'), C('ill-cherry-deep')] : [C('ill-autumn'), C('ill-autumn-red'), C('ill-autumn-gold')];
    add(g, new THREE.IcosahedronGeometry(1.3, 1), mat(cols[i % cols.length], { flatShading: true }), 0, 2.2, 0);
    add(g, new THREE.IcosahedronGeometry(0.9, 1), mat(cols[(i + 1) % cols.length], { flatShading: true }), 0.5, 3.0, 0.2);
  } else if (i % 2) {
    add(g, new THREE.IcosahedronGeometry(1.3, 1), mat(greens[i % 3], { flatShading: true }), 0, 2.2, 0);
    add(g, new THREE.IcosahedronGeometry(0.9, 1), mat(greens[(i + 1) % 3], { flatShading: true }), 0.5, 3.0, 0.2);
  } else {
    add(g, new THREE.ConeGeometry(1.4, 2.0, 7), mat(greens[i % 3], { flatShading: true }), 0, 2.2, 0);
    add(g, new THREE.ConeGeometry(1.05, 1.6, 7), mat(greens[(i + 1) % 3], { flatShading: true }), 0, 3.2, 0);
    const snow = add(g, new THREE.ConeGeometry(0.5, 0.6, 7), mat(C('ill-snow'), { flatShading: true }), 0, 3.85, 0);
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
