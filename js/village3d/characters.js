/* 3D 씰룩 마을 — 캐릭터 (기본 도형으로 만든 저폴리 고양이·바다표범)
   외부 모델 없이 구·원뿔·원기둥·토러스만 사용. 앞쪽 = +Z. */
import * as THREE from '../../lib/three/three.module.min.js';

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, metalness: 0, flatShading: false }, opts)));
  }
  return matCache.get(key);
}
function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  return m;                            // 캐릭터는 실시간 그림자 대신 발밑 동그란 그림자(blob) 사용 → 휴대폰에서 가벼움
}
const blobGeo = new THREE.CircleGeometry(1, 28);
const blobMat = new THREE.MeshBasicMaterial({ color: '#2c4a3a', transparent: true, opacity: 0.22, depthWrite: false });
function blob(root, r) {
  const b = new THREE.Mesh(blobGeo, blobMat);
  b.rotation.x = -Math.PI / 2; b.position.y = 0.03; b.scale.setScalar(r);
  b.renderOrder = -1;
  root.add(b);
  return b;
}

/* 고양이: { body, belly, ear, stripe, scarf } 색 */
export function makeCat(c) {
  const root = new THREE.Group();      // 위치·방향
  const bod = new THREE.Group();       // 통통 튀기·숨쉬기
  root.add(bod);
  const fur = mat(c.body), belly = mat(c.belly || '#fff6ea'), pink = mat('#ff9fb0'), dark = mat('#2a2230');

  const body = mesh(new THREE.SphereGeometry(0.55, 20, 14), fur, 0, 0.62, -0.05);
  body.scale.set(1, 0.92, 1.12);
  bod.add(body);
  const chest = mesh(new THREE.SphereGeometry(0.36, 16, 12), belly, 0, 0.6, 0.32);
  chest.scale.set(1, 1.1, 0.7);
  bod.add(chest);

  const head = new THREE.Group();
  head.position.set(0, 1.28, 0.22);
  bod.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.52, 22, 16), fur);
  skull.scale.set(1.08, 0.94, 1);
  head.add(skull);
  const earGeo = new THREE.ConeGeometry(0.19, 0.36, 4);
  const inGeo = new THREE.ConeGeometry(0.1, 0.22, 4);
  [-1, 1].forEach(s => {
    const ear = mesh(earGeo, fur, s * 0.3, 0.44, -0.02);
    ear.rotation.z = -s * 0.32; ear.rotation.y = Math.PI / 4;
    head.add(ear);
    const inner = mesh(inGeo, pink, s * 0.3, 0.42, 0.06);
    inner.rotation.z = -s * 0.32; inner.rotation.y = Math.PI / 4;
    head.add(inner);
    const eye = mesh(new THREE.SphereGeometry(0.075, 12, 10), dark, s * 0.19, 0.05, 0.47);
    head.add(eye);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.6 }));
    shine.position.set(s * 0.19 + 0.025, 0.08, 0.535);
    head.add(shine);
    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.08, 14), mat('#ff9aa8', { transparent: true, opacity: 0.55 }));
    blush.position.set(s * 0.31, -0.08, 0.43); blush.rotation.y = s * 0.55;
    head.add(blush);
  });
  const muzzle = mesh(new THREE.SphereGeometry(0.2, 14, 10), belly, 0, -0.12, 0.42);
  muzzle.scale.set(1.25, 0.8, 0.8);
  head.add(muzzle);
  head.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), pink, 0, -0.04, 0.56));
  if (c.stripe) {                      // 이마 줄무늬
    const sm = mat(c.stripe);
    [-0.12, 0, 0.12].forEach((x, i) => {
      const s = mesh(new THREE.BoxGeometry(0.06, 0.2 - (i === 1 ? 0 : 0.05), 0.04), sm, x, 0.33, 0.39);
      s.rotation.x = -0.6; head.add(s);
    });
  }

  const legGeo = new THREE.SphereGeometry(0.15, 10, 8);
  const legs = [[-0.24, 0.32], [0.24, 0.32], [-0.24, -0.34], [0.24, -0.34]].map(([x, z]) => {
    const l = mesh(legGeo, fur, x, 0.13, z);
    l.scale.set(1, 0.8, 1.2);
    root.add(l);
    return l;
  });

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.55, -0.62), new THREE.Vector3(0, 0.7, -0.95),
    new THREE.Vector3(0, 1.15, -1.05), new THREE.Vector3(0.08, 1.4, -0.9)
  ]);
  const tail = new THREE.Group();
  tail.position.set(0, 0.55, -0.6);
  const tailMesh = mesh(new THREE.TubeGeometry(tailCurve, 16, 0.085, 8), fur, 0, -0.55, 0.6);
  tail.add(tailMesh);
  bod.add(tail);

  if (c.scarf) {                       // 목도리
    const sc = mat(c.scarf);
    const ring = mesh(new THREE.TorusGeometry(0.4, 0.12, 10, 24), sc, 0, 0.98, 0.12);
    ring.rotation.x = Math.PI / 2 - 0.15;
    bod.add(ring);
    const end = mesh(new THREE.BoxGeometry(0.2, 0.42, 0.08), sc, 0.22, 0.75, 0.45);
    end.rotation.z = 0.15; end.rotation.x = 0.25;
    bod.add(end);
    const stripeM = mat('#e9fffb');
    const st = mesh(new THREE.BoxGeometry(0.21, 0.05, 0.09), stripeM, 0.22, 0.66, 0.475);
    st.rotation.copy(end.rotation);
    bod.add(st);
  }

  root.userData = { bod, head, tail, legs, phase: Math.random() * 6, walk: 0, shadow: blob(root, 0.75) };
  return root;
}

/* 매 프레임: moving(0~1)에 따라 통통 튀기 / 숨쉬기 */
export function animateCat(cat, dt, moving, t) {
  const u = cat.userData;
  u.walk += (moving - u.walk) * Math.min(1, dt * 8);
  u.phase += dt * (6 + 8 * u.walk);
  const hop = Math.abs(Math.sin(u.phase)) * 0.26 * u.walk;
  const breathe = Math.sin(t * 2.2 + u.phase * 0) * 0.025 * (1 - u.walk);
  u.bod.position.y = hop;
  u.shadow.scale.setScalar(0.75 * (1 - hop * 0.9));             // 뛰어오르면 그림자가 작아짐
  const squash = u.walk > 0.1 ? 1 + Math.cos(u.phase * 2) * 0.05 * u.walk : 1 + breathe;
  u.bod.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
  u.tail.rotation.y = Math.sin(t * (u.walk > 0.1 ? 9 : 2)) * (0.25 + 0.2 * u.walk);
  u.head.rotation.z = Math.sin(t * 1.3 + u.phase * 0.1) * 0.05 * (1 - u.walk);
  u.legs.forEach((l, i) => { l.position.y = 0.13 + Math.max(0, Math.sin(u.phase + (i % 3 === 0 ? 0 : Math.PI))) * 0.12 * u.walk; });
}

/* 바다표범(하얀 씰룩 느낌의 일반 바다표범): 누운 몸 + 큰 눈 */
export function makeSeal() {
  const root = new THREE.Group();
  const bod = new THREE.Group();
  root.add(bod);
  const white = mat('#f7f9fc'), dark = mat('#1f2533'), grey = mat('#dfe6ef');
  const body = mesh(new THREE.SphereGeometry(0.7, 22, 16), white, 0, 0.6, 0);
  body.scale.set(0.95, 0.85, 1.45);
  bod.add(body);
  const head = mesh(new THREE.SphereGeometry(0.55, 22, 16), white, 0, 1.05, 0.72);
  bod.add(head);
  [-1, 1].forEach(s => {
    bod.add(mesh(new THREE.SphereGeometry(0.11, 12, 10), dark, s * 0.2, 1.12, 1.2));
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.6 }));
    shine.position.set(s * 0.2 + 0.04, 1.17, 1.3);
    bod.add(shine);
    const fl = mesh(new THREE.SphereGeometry(0.22, 12, 8), grey, s * 0.6, 0.35, 0.45);
    fl.scale.set(0.45, 0.25, 1); fl.rotation.y = s * 0.5;
    bod.add(fl);
    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.08, 14), mat('#ffb3c0', { transparent: true, opacity: 0.6 }));
    blush.position.set(s * 0.33, 0.97, 1.15); blush.rotation.y = s * 0.5;
    bod.add(blush);
  });
  bod.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), dark, 0, 1.0, 1.27));
  const tail = mesh(new THREE.ConeGeometry(0.28, 0.5, 4), grey, 0, 0.35, -1.05);
  tail.rotation.x = -Math.PI / 2; tail.scale.set(1.4, 1, 0.4);
  bod.add(tail);
  root.userData = { bod, phase: Math.random() * 6, shadow: blob(root, 1.0) };
  return root;
}
export function animateSeal(seal, dt, t) {
  const u = seal.userData;
  u.bod.position.y = 0.12 + Math.sin(t * 1.6 + u.phase) * 0.12;
  u.shadow.scale.setScalar(1.0 - u.bod.position.y * 0.6);
  u.bod.rotation.z = Math.sin(t * 1.1 + u.phase) * 0.06;
  u.bod.rotation.x = Math.sin(t * 1.6 + u.phase + 1) * 0.04;
}
