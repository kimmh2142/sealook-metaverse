/* 3D 씰룩 마을 — 캐릭터 (기본 도형으로 만든 저폴리 고양이·바다표범)
   외부 모델 없이 구·원뿔·원기둥·토러스만 사용. 앞쪽 = +Z. */
import * as THREE from '../../lib/three/three.module.min.js';
import { C } from './palette3d.js';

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
const blobMat = new THREE.MeshBasicMaterial({ color: C('char-01'), transparent: true, opacity: 0.22, depthWrite: false });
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
  const rig = new THREE.Group();       // 자세(앉기·눕기·배 뒤집기)
  root.add(rig);
  const bod = new THREE.Group();       // 통통 튀기·숨쉬기
  rig.add(bod);
  const fur = mat(c.body), belly = mat(c.belly || C('char-02')), pink = mat(C('char-03')), dark = mat(C('char-04'));
  const eyeMat = c.ownEyes ? new THREE.MeshStandardMaterial({ color: C('char-04'), roughness: 0.5 }) : dark;   // 보리: 눈 색이 바뀔 수 있음
  const eyes = [];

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
    const eye = mesh(new THREE.SphereGeometry(0.075, 12, 10), eyeMat, s * 0.19, 0.05, 0.47);
    head.add(eye); eyes.push(eye);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), mat(C('char-05'), { emissive: C('char-05'), emissiveIntensity: 0.6 }));
    shine.position.set(s * 0.19 + 0.025, 0.08, 0.535);
    head.add(shine);
    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.08, 14), mat(C('char-06'), { transparent: true, opacity: 0.55 }));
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
    rig.add(l);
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
  /* 꼬리 줄무늬 3개 (기록에서 '발견'되면 보임) */
  const tailStripes = new THREE.Group();
  tailStripes.visible = false;
  const tsm = mat(c.tailStripe || C('char-07'));
  [0.42, 0.62, 0.82].forEach(t => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.05, 6, 16), tsm);
    ring.position.copy(tailCurve.getPoint(t));
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tailCurve.getTangent(t));
    tailStripes.add(ring);
  });
  tailMesh.add(tailStripes);

  if (c.scarf) {                       // 목도리
    const sc = mat(c.scarf);
    const ring = mesh(new THREE.TorusGeometry(0.4, 0.12, 10, 24), sc, 0, 0.98, 0.12);
    ring.rotation.x = Math.PI / 2 - 0.15;
    bod.add(ring);
    const end = mesh(new THREE.BoxGeometry(0.2, 0.42, 0.08), sc, 0.22, 0.75, 0.45);
    end.rotation.z = 0.15; end.rotation.x = 0.25;
    bod.add(end);
    const stripeM = mat(C('char-08'));
    const st = mesh(new THREE.BoxGeometry(0.21, 0.05, 0.09), stripeM, 0.22, 0.66, 0.475);
    st.rotation.copy(end.rotation);
    bod.add(st);
  }

  /* 태그 펜던트 (입구에서 태그 번호를 받으면 보임) */
  const pendant = new THREE.Group();
  pendant.visible = false;
  const disc = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.045, 18), mat(C('char-09'), { emissive: C('char-10'), emissiveIntensity: 0.35, metalness: 0.3, roughness: 0.4 }), 0, 0, 0);
  disc.rotation.x = Math.PI / 2;
  pendant.add(disc);
  pendant.add(mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 10), mat(C('char-11')), 0, 0.14, 0));
  pendant.position.set(-0.14, 0.74, 0.5); pendant.rotation.x = 0.2;
  bod.add(pendant);

  root.userData = { rig, bod, head, tail, legs, eyes, eyeMat, tailStripes, pendant, tailMesh, pose: null, tilt: 0, tiltCur: 0, phase: Math.random() * 6, walk: 0, shadow: blob(root, 0.75) };
  return root;
}

/* 매 프레임: moving(0~1)에 따라 통통 튀기 / 숨쉬기 */
/* 자세: null(서기) · sit · lie(식빵) · belly(배 뒤집기) */
const POSES = {
  stand: { rx: 0, rz: 0, px: 0, py: 0, pz: 0 },
  sit: { rx: -0.42, rz: 0, px: 0, py: 0.02, pz: -0.12 },
  lie: { rx: 0.06, rz: 0, px: 0, py: -0.2, pz: 0 },
  belly: { rx: -1.45, rz: 0.22, px: 0, py: 0.62, pz: 0.62 }   // 뒤로 벌러덩: 배·얼굴이 하늘을 봄
};
export function setPose(cat, pose) { cat.userData.pose = pose || null; }
/* 고양이 외형 상태(보리) 반영: { stripes, eyes, tag } */
export function applyLook(cat, look) {
  const u = cat.userData;
  u.tailStripes.visible = !!look.stripes;
  u.eyeMat.color.set(look.eyes ? C('char-12') : C('char-04'));
  u.eyeMat.emissive.set(look.eyes ? C('char-13') : C('char-14'));
  u.eyeMat.emissiveIntensity = look.eyes ? 0.35 : 0;
  u.pendant.visible = !!look.tag;
}

export function animateCat(cat, dt, moving, t) {
  const u = cat.userData;
  if (moving > 0.05 && u.pose) u.pose = null;                       // 걷기 시작하면 일어남
  const P = POSES[u.pose || 'stand'], kp = Math.min(1, dt * 6);
  u.rig.rotation.x += (P.rx - u.rig.rotation.x) * kp;
  u.rig.rotation.z += (P.rz - u.rig.rotation.z) * kp;
  u.rig.position.x += (P.px - u.rig.position.x) * kp;
  u.rig.position.y += (P.py - u.rig.position.y) * kp;
  u.rig.position.z += (P.pz - u.rig.position.z) * kp;
  u.walk += (moving - u.walk) * Math.min(1, dt * 8);
  u.phase += dt * (6 + 8 * u.walk);
  const hop = Math.abs(Math.sin(u.phase)) * 0.26 * u.walk;
  const breathe = Math.sin(t * 2.2 + u.phase * 0) * 0.025 * (1 - u.walk);
  u.bod.position.y = hop;
  u.shadow.scale.setScalar(0.75 * (1 - hop * 0.9));             // 뛰어오르면 그림자가 작아짐
  const squash = u.walk > 0.1 ? 1 + Math.cos(u.phase * 2) * 0.05 * u.walk : 1 + breathe;
  u.bod.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
  u.tail.rotation.y = Math.sin(t * (u.walk > 0.1 ? 9 : 2)) * (0.25 + 0.2 * u.walk);
  u.tiltCur += ((u.tilt || 0) - u.tiltCur) * Math.min(1, dt * 7);                 // 고개 갸웃
  u.head.rotation.z = Math.sin(t * 1.3 + u.phase * 0.1) * 0.05 * (1 - u.walk) + u.tiltCur * 0.45;
  u.legs.forEach((l, i) => { l.position.y = 0.13 + Math.max(0, Math.sin(u.phase + (i % 3 === 0 ? 0 : Math.PI))) * 0.12 * u.walk; });
  if (u.pose === 'belly') u.legs.forEach((l, i) => { l.position.y = 0.13 + Math.sin(t * 2 + i) * 0.04; });
}

/* 바다표범(하얀 씰룩 느낌의 일반 바다표범): 누운 몸 + 큰 눈 */
export function makeSeal(o = {}) {
  const root = new THREE.Group();
  const bod = new THREE.Group();
  root.add(bod);
  const white = mat(C('char-15')), dark = mat(C('char-16')), grey = mat(C('char-17'));
  const body = mesh(new THREE.SphereGeometry(0.7, 22, 16), white, 0, 0.6, 0);
  body.scale.set(0.95, 0.85, 1.45);
  bod.add(body);
  const head = mesh(new THREE.SphereGeometry(0.55, 22, 16), white, 0, 1.05, 0.72);
  bod.add(head);
  [-1, 1].forEach(s => {
    bod.add(mesh(new THREE.SphereGeometry(0.11, 12, 10), dark, s * 0.2, 1.12, 1.2));
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), mat(C('char-05'), { emissive: C('char-05'), emissiveIntensity: 0.6 }));
    shine.position.set(s * 0.2 + 0.04, 1.17, 1.3);
    bod.add(shine);
    const fl = mesh(new THREE.SphereGeometry(0.22, 12, 8), grey, s * 0.6, 0.35, 0.45);
    fl.scale.set(0.45, 0.25, 1); fl.rotation.y = s * 0.5;
    bod.add(fl);
    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.08, 14), mat(C('char-18'), { transparent: true, opacity: 0.6 }));
    blush.position.set(s * 0.33, 0.97, 1.15); blush.rotation.y = s * 0.5;
    bod.add(blush);
  });
  bod.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), dark, 0, 1.0, 1.27));
  const tail = mesh(new THREE.ConeGeometry(0.28, 0.5, 4), grey, 0, 0.35, -1.05);
  tail.rotation.x = -Math.PI / 2; tail.scale.set(1.4, 1, 0.4);
  bod.add(tail);
  if (o.spots) {                       // 점박이(상점 점원)
    const sp = mat(C('char-19'));
    [[0.35, 0.95, -0.2, 0.16], [-0.42, 0.8, 0.25, 0.12], [0.2, 0.62, -0.75, 0.13], [-0.25, 1.05, -0.55, 0.1], [0.28, 1.42, 0.65, 0.08], [-0.3, 1.38, 0.82, 0.07]].forEach(([x, y, z, r]) => {
      const d = mesh(new THREE.SphereGeometry(r, 10, 8), sp, x, y, z); d.scale.set(1, 0.5, 1); d.lookAt(0, 0.7, 0); bod.add(d);
    });
  }
  if (o.hat) {                         // 모자(입구 안내원)
    const hm = mat(o.hat);
    bod.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 20), hm, 0, 1.52, 0.68));
    bod.add(mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.32, 20), hm, 0, 1.7, 0.68));
    bod.add(mesh(new THREE.CylinderGeometry(0.305, 0.305, 0.08, 20), mat(C('char-05')), 0, 1.6, 0.68));
  }
  if (o.bow) {                         // 나비넥타이
    const bm = mat(o.bow);
    [-1, 1].forEach(s2 => { const w = mesh(new THREE.ConeGeometry(0.14, 0.26, 4), bm, s2 * 0.14, 0.72, 1.12); w.rotation.z = s2 * Math.PI / 2; bod.add(w); });
    bod.add(mesh(new THREE.SphereGeometry(0.07, 8, 6), bm, 0, 0.72, 1.14));
  }
  root.userData = { bod, phase: Math.random() * 6, shadow: blob(root, 1.0), tailM: tail };
  return root;
}
export function animateSeal(seal, dt, t) {
  const u = seal.userData;
  u.bod.position.y = 0.12 + Math.sin(t * 1.6 + u.phase) * 0.12;
  u.shadow.scale.setScalar(1.0 - u.bod.position.y * 0.6);
  u.bod.rotation.z = Math.sin(t * 1.1 + u.phase) * 0.06;
  u.bod.rotation.x = Math.sin(t * 1.6 + u.phase + 1) * 0.04;
}
