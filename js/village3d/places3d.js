/* 3D 씰룩 마을 — 분수 광장 + 장소 5곳(우리 집·극장·상점·쉼터·별빛 언덕 천문대) + 떠 있는 이름표 + "들어가기"
   장소 id 는 기존 화면 해시와 같음 → 들어가기 = location.hash 변경. */
import * as THREE from '../../lib/three/three.module.min.js';
import { mat } from './characters.js';
import { colliders } from './world.js';
import { onInit, onOpen, walkTo, toScreen, fadeTo, snap, api } from './village3d.js';
/* 3D 실내가 있는 장소는 그쪽으로, 나머지(쉼터·별빛 언덕)는 기존 2D 화면으로 */
const INDOOR = { theater: 'theater3d', shop: 'shop3d', home: 'myroom3d' };

export const PLACES = [
  { id: 'theater', name: '극장', emoji: '🎬', x: 0, z: -14.5, enter: '🎬 극장 들어가기' },
  { id: 'shop', name: '상점', emoji: '🛍️', x: 13.5, z: -4, enter: '🛍️ 상점 들어가기' },
  { id: 'home', name: '우리 집', emoji: '🏠', x: -13.5, z: -4, enter: '🏠 우리 집 들어가기' },
  { id: 'shelter', name: '쉼터', emoji: '🌿', x: 10, z: 11.5, enter: '🌿 쉼터 들어가기' },
  { id: 'hill', name: '별빛 언덕', emoji: '🌙', x: -11, z: 12, enter: '🌙 별빛 언덕 오르기', night: true }
];

function box(parent, w, h, d, color, x, y, z, o = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, o));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}
function cyl(parent, rt, rb, h, seg, color, x, y, z, o = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color, o));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}
function sphere(parent, r, color, x, y, z, o = {}) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat(color, o));
  m.position.set(x, y, z); m.castShadow = true;
  parent.add(m); return m;
}
/* 글자 간판 (캔버스 텍스처) */
function sign(parent, text, w, h, bg, fg, x, y, z) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = Math.round(512 * h / w);
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = fg;
  g.font = '900 ' + Math.round(c.height * 0.56) + 'px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2 + c.height * 0.04);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  m.position.set(x, y, z);
  parent.add(m); return m;
}
/* 세 면 지붕(삼각기둥) */
function roof(parent, w, h, d, color, y) {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(0, h); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  const m = new THREE.Mesh(geo, mat(color, { flatShading: true }));
  m.position.y = y; m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}

/* ---------- 장소별 건물 (앞 = +Z) ---------- */
const BUILD = {
  theater(g) {
    box(g, 8.4, 4.4, 5, '#c9b6ef', 0, 2.2, 0);
    box(g, 8.8, 0.5, 5.4, '#a991e0', 0, 4.6, 0);
    box(g, 6.2, 1.6, 0.4, '#fff2c4', 0, 5.4, 2.4);                // 간판 받침
    sign(g, '씰룩 극장', 5.6, 1.2, '#2f3b66', '#ffe08a', 0, 5.4, 2.62);
    const bulbs = [];
    for (let i = 0; i < 14; i++) {
      const b = sphere(g, 0.1, '#ffe59a', -2.9 + i * (5.8 / 13), 6.27, 2.62, { emissive: '#ffcf5a', emissiveIntensity: 1 });
      b.castShadow = false; bulbs.push(b);
    }
    box(g, 2.2, 2.8, 0.3, '#3b2f5c', 0, 1.4, 2.5);                  // 문
    box(g, 2.6, 0.25, 0.5, '#ffd98a', 0, 2.95, 2.55);
    [-2.9, 2.9].forEach(x => {                                       // 포스터
      box(g, 1.5, 2, 0.12, '#ffffff', x, 2.2, 2.52);
      box(g, 1.3, 1.8, 0.14, x < 0 ? '#7fd4ea' : '#ffb4a8', x, 2.2, 2.53);
    });
    cyl(g, 0.35, 0.35, 0.3, 10, '#ff8f7d', 0, 0.15, 3.4);            // 입구 매트 대신 동그란 발판
    return { h: 6.6, depth: 5, circles: [[-2.8, 0, 2.7], [0, 0, 2.7], [2.8, 0, 2.7]], tick(t) { bulbs.forEach((b, i) => { b.material.emissiveIntensity = 0.5 + 0.5 * Math.sin(t * 4 + i * 0.9); }); } };
  },
  shop(g) {
    box(g, 5.2, 3.2, 4.2, '#fff1d6', 0, 1.6, 0);
    roof(g, 6.0, 1.6, 4.8, '#7ccfc5', 3.2);
    for (let i = 0; i < 6; i++) {                                    // 줄무늬 차양
      const a = box(g, 5.6 / 6, 0.12, 1.4, i % 2 ? '#ffffff' : '#ff9e8f', -2.8 + 5.6 / 12 + i * 5.6 / 6, 2.6, 2.6);
      a.rotation.x = 0.35;
    }
    box(g, 1.3, 2.2, 0.2, '#b07a4f', -1.3, 1.1, 2.15);               // 문
    box(g, 1.8, 1.2, 0.15, '#bfe9ff', 1.1, 1.7, 2.15, { emissive: '#9fdcff', emissiveIntensity: 0.15 });
    box(g, 2.2, 0.9, 0.9, '#d8a676', 1.1, 0.45, 2.8);                // 가판대
    sphere(g, 0.22, '#ffd36e', 0.6, 1.1, 2.8); sphere(g, 0.22, '#ff9fb6', 1.1, 1.1, 2.8); sphere(g, 0.22, '#9fe3d6', 1.6, 1.1, 2.8);
    sign(g, '씰룩 상점', 2.8, 0.7, '#ff8f7d', '#ffffff', 0, 3.55, 2.42);
    return { h: 5.2, depth: 4.2, circles: [[-1.3, 0, 2.3], [1.3, 0, 2.3]] };
  },
  home(g) {
    box(g, 4.8, 3, 4.2, '#ffe6b8', 0, 1.5, 0);
    roof(g, 5.8, 2.2, 4.8, '#f08f7f', 3);
    box(g, 1.2, 2, 0.2, '#a5714a', 0, 1, 2.15);                       // 문
    sphere(g, 0.08, '#ffd36e', 0.38, 1, 2.3);
    [-1.6, 1.6].forEach(x => {                                       // 창문(따뜻한 불빛)
      box(g, 1, 1, 0.15, '#fff7d6', x, 1.8, 2.12, { emissive: '#ffd98a', emissiveIntensity: 0.35 });
      box(g, 1.15, 0.1, 0.25, '#ffffff', x, 1.25, 2.2);
    });
    box(g, 0.6, 1.4, 0.6, '#c97a63', 1.5, 4.4, -0.8);                // 굴뚝
    box(g, 2.0, 0.25, 0.6, '#ffffff', 0, 0.12, 2.6);                 // 계단
    [-1.9, 1.9].forEach(x => { sphere(g, 0.45, '#8fd18a', x, 0.4, 2.5, { flatShading: true }); });
    return { h: 5.6, depth: 4.2, circles: [[-1.2, 0, 2.2], [1.2, 0, 2.2]] };
  },
  shelter(g) {
    cyl(g, 3, 3.2, 0.3, 6, '#f3e3c3', 0, 0.15, 0);
    [[-2, -2], [2, -2], [-2, 2], [2, 2]].forEach(([x, z]) => cyl(g, 0.16, 0.18, 2.8, 8, '#c49a6c', x, 1.6, z));
    const rf = cyl(g, 0, 3.6, 1.6, 6, '#9fd9b0', 0, 3.8, 0, { flatShading: true });
    rf.rotation.y = Math.PI / 6;
    sphere(g, 0.25, '#ffe08a', 0, 4.7, 0, { emissive: '#ffd36e', emissiveIntensity: 0.6 });
    box(g, 2.4, 0.2, 0.7, '#d8a676', 0, 0.75, -1.1);                 // 벤치
    box(g, 2.4, 0.6, 0.12, '#d8a676', 0, 1.15, -1.45);
    cyl(g, 0.55, 0.45, 0.25, 14, '#ffffff', 1.2, 0.43, 0.6);         // 쿠션
    const lamp = sphere(g, 0.2, '#fff0b8', -1.6, 2.6, 1.6, { emissive: '#ffd36e', emissiveIntensity: 0.9 });
    lamp.castShadow = false;
    return { h: 5.2, depth: 6, circles: [[0, 0, 2.9]], tick(t) { lamp.material.emissiveIntensity = 0.7 + 0.25 * Math.sin(t * 2.3); } };
  },
  hill(g) {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), mat('#93cf86', { flatShading: true }));
    mound.scale.set(1, 0.55, 1); mound.position.y = -0.05; mound.receiveShadow = true; mound.castShadow = true;
    g.add(mound);
    for (let i = 0; i < 6; i++) {                                    // 오르막 계단
      const s = box(g, 1.6, 0.25, 0.7, '#f3e3c3', 0, 0.15 + i * 0.4, 4.6 - i * 0.62);
      s.receiveShadow = true;
    }
    cyl(g, 1.5, 1.6, 1.6, 16, '#eef0ff', 0, 3.4, -0.4);              // 천문대
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#6f7fd6'));
    dome.position.set(0, 4.2, -0.4); dome.castShadow = true; g.add(dome);
    const scope = cyl(g, 0.22, 0.28, 1.8, 10, '#3b4688', 0.6, 5.0, -0.2);
    scope.rotation.z = -0.8; scope.rotation.x = 0.3;
    box(g, 0.8, 1.1, 0.15, '#3b4688', 0, 3.1, 1.12);                  // 문
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), mat('#fff3a6', { emissive: '#ffd84d', emissiveIntensity: 1.2 }));
    star.position.set(0, 6.6, -0.4); g.add(star);
    return { h: 7.4, depth: 6, circles: [[0, 0, 4.4]], entryDist: 6.4, tick(t) { star.rotation.y = t * 1.2; star.position.y = 6.6 + Math.sin(t * 2) * 0.15; } };
  }
};

/* ---------- 분수 광장 ---------- */
function buildPlaza(scene) {
  const g = new THREE.Group(); scene.add(g);
  const floor = cyl(g, 6.6, 6.6, 0.12, 40, '#f3e6cf', 0, 0.06, 0); floor.castShadow = false;
  const ring = new THREE.Mesh(new THREE.RingGeometry(6.0, 6.6, 40), mat('#e6d2ae'));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.125; ring.receiveShadow = true; g.add(ring);
  cyl(g, 2.5, 2.7, 0.6, 24, '#d6e6f2', 0, 0.36, 0);
  const water = cyl(g, 2.2, 2.2, 0.1, 24, '#8fdcf0', 0, 0.62, 0, { transparent: true, opacity: 0.9, roughness: 0.2 }); water.castShadow = false;
  cyl(g, 0.35, 0.45, 1.6, 12, '#d6e6f2', 0, 1.3, 0);
  cyl(g, 1.1, 0.5, 0.35, 18, '#d6e6f2', 0, 2.15, 0);
  const top = cyl(g, 0.9, 0.9, 0.08, 18, '#8fdcf0', 0, 2.33, 0, { transparent: true, opacity: 0.9 }); top.castShadow = false;
  const drops = [];
  const dm = new THREE.MeshStandardMaterial({ color: '#c8f1ff', transparent: true, opacity: 0.85, roughness: 0.1 });
  for (let i = 0; i < 16; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), dm);
    d.userData = { a: i / 16 * Math.PI * 2, p: i / 16 };
    g.add(d); drops.push(d);
  }
  /* 벤치 · 가로등 · 화분 */
  [[0, 5.2], [0, -5.2]].forEach(([x, z], i) => {
    const b = new THREE.Group(); b.position.set(i ? 4.6 : -4.6, 0, i ? -2.6 : 2.6); b.rotation.y = i ? -2.1 : 1.05; g.add(b);
    box(b, 2, 0.15, 0.6, '#d8a676', 0, 0.55, 0); box(b, 2, 0.5, 0.1, '#d8a676', 0, 0.85, -0.28);
    box(b, 0.12, 0.5, 0.5, '#8a6a4f', -0.85, 0.25, 0); box(b, 0.12, 0.5, 0.5, '#8a6a4f', 0.85, 0.25, 0);
  });
  [[5.4, 3.2], [-5.4, 3.2], [5.4, -3.2], [-5.4, -3.2]].forEach(([x, z]) => {
    cyl(g, 0.08, 0.1, 2.6, 8, '#5f6b85', x, 1.3, z);
    const l = sphere(g, 0.28, '#fff4c8', x, 2.75, z, { emissive: '#ffe08a', emissiveIntensity: 0.7 }); l.castShadow = false;
    colliders.push({ x, z, r: 0.25 });
  });
  colliders.push({ x: 0, z: 0, r: 2.7 });
  return {
    update(t) {
      drops.forEach(d => {
        const p = (t * 0.55 + d.userData.p) % 1;
        const r = 0.2 + p * 1.6;
        d.position.set(Math.cos(d.userData.a) * r, 2.45 + p * 1.1 - p * p * 2.0, Math.sin(d.userData.a) * r);
      });
      water.position.y = 0.62 + Math.sin(t * 2) * 0.015;
    }
  };
}

/* 광장에서 장소 앞까지 흙길 */
function buildPaths(scene) {
  const m = mat('#f1dcb4');
  PLACES.forEach(p => {
    const len = Math.hypot(p.x, p.z) - 6.4 - (p.id === 'hill' ? 3.2 : 2.2);
    const a = Math.atan2(p.x, p.z);
    const path = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, len), m);
    const mid = 6.3 + len / 2;
    path.position.set(Math.sin(a) * mid, 0.03, Math.cos(a) * mid);
    path.rotation.y = a;
    path.receiveShadow = true;
    scene.add(path);
  });
}

/* ---------- 설치 ---------- */
onInit(V => {
  const plaza = buildPlaza(V.scene);
  buildPaths(V.scene);
  const ticks = [], pickables = [];
  const layer = V.el.querySelector('.v3d-labels');
  const enterBtn = V.el.querySelector('.v3d-enter');

  PLACES.forEach(p => {
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    const face = Math.atan2(-p.x, -p.z);               // 광장을 바라봄
    g.rotation.y = face;
    V.scene.add(g);
    const info = BUILD[p.id](g);
    if (info.tick) ticks.push(info.tick);
    const cs = Math.cos(face), sn = Math.sin(face);
    info.circles.forEach(([lx, lz, r]) => colliders.push({ x: p.x + lx * cs + lz * sn, z: p.z - lx * sn + lz * cs, r }));
    const ed = info.entryDist || info.depth / 2 + 1.9;
    p.entry = new THREE.Vector3(p.x + Math.sin(face) * ed, 0, p.z + Math.cos(face) * ed);
    p.top = new THREE.Vector3(p.x, info.h + 0.6, p.z);
    g.traverse(o => { if (o.isMesh) { o.userData.place = p; pickables.push(o); } });
    const lb = document.createElement('div');
    lb.className = 'v3d-label' + (p.night ? ' night' : '');
    lb.innerHTML = '<i>' + p.emoji + '</i>' + p.name;
    lb.addEventListener('click', e => { e.stopPropagation(); if (V.input) goPlace(p); });
    layer.appendChild(lb);
    p.label = lb;
  });

  function goPlace(p) { walkTo(p.entry.x, p.entry.z); }
  let near = null;
  enterBtn.addEventListener('click', () => { if (near) enter(near); });
  function enter(p) { fadeTo(INDOOR[p.id] || p.id); }
  V.places = PLACES; V.enterPlace = enter; V.goPlace = goPlace;

  const sp = { x: 0, y: 0, visible: false };
  V.ext.push({
    pick(ray) {
      const hit = ray.intersectObjects(pickables, false)[0];
      if (!hit) return false;
      goPlace(hit.object.userData.place);
      return true;
    },
    update(dt, t) {
      plaza.update(t);
      ticks.forEach(fn => fn(t));
      /* 가장 가까운 장소 앞이면 "들어가기" */
      const b = V.bori.position;
      let best = null, bd = 2.6;
      PLACES.forEach(p => { const d = Math.hypot(b.x - p.entry.x, b.z - p.entry.z); if (d < bd) { bd = d; best = p; } });
      if (best !== near) {
        near = best;
        if (near) { enterBtn.textContent = near.enter; enterBtn.hidden = false; } else enterBtn.hidden = true;
        PLACES.forEach(p => p.label.classList.toggle('near', p === near));
      }
    },
    /* 이름표: 건물 꼭대기 위. 화면 밖이면 가장자리에 붙여 방향을 알려 주고, 겹치면 아래로 밀어냄 */
    afterRender() {
      const cam = V.camera.position, W = V.el.clientWidth, H = V.el.clientHeight;
      const TOP = 118, BOTTOM = H - 120, list = [];
      PLACES.forEach(p => {
        toScreen(p.top, sp);
        const lb = p.label, d = cam.distanceTo(p.top);
        if (!sp.visible) { lb.style.opacity = 0; lb.style.pointerEvents = 'none'; return; }
        const w = lb.offsetWidth || 90, h = lb.offsetHeight || 30;
        let x = sp.x, y = sp.y, edge = false;
        if (x < w / 2 + 8) { x = w / 2 + 8; edge = true; }
        if (x > W - w / 2 - 8) { x = W - w / 2 - 8; edge = true; }
        if (y < TOP + h) { y = TOP + h; edge = edge || sp.y < TOP - 40; }
        if (y > BOTTOM) { y = BOTTOM; edge = true; }
        list.push({ p, x, y, w, h, d, edge });
      });
      list.sort((A, B) => A.d - B.d);                    // 가까운 장소가 자리를 먼저 차지
      const placed = [];
      list.forEach(L => {
        for (let k = 0; k < 6; k++) {
          const hit = placed.find(P => Math.abs(P.x - L.x) < (P.w + L.w) / 2 + 4 && Math.abs(P.y - L.y) < (P.h + L.h) / 2 + 4);
          if (!hit) break;
          L.y = hit.y + (hit.h + L.h) / 2 + 6;
        }
        placed.push(L);
        const lb = L.p.label;
        lb.style.transform = 'translate(' + L.x.toFixed(1) + 'px,' + L.y.toFixed(1) + 'px) translate(-50%,-100%)';
        lb.style.opacity = L.edge ? 0.82 : (L.d > 48 ? 0.7 : 1);
        lb.style.pointerEvents = 'auto';
        lb.classList.toggle('edge', L.edge);
        lb.style.zIndex = String(1000 - Math.round(L.d * 10));
      });
    }
  });
});

/* 실내에서 "← 마을"로 나오면 그 장소 입구 앞에, 광장을 보고 서 있음 */
onOpen(() => {
  const V = api();
  let from = '';
  try { from = sessionStorage.getItem('sealook.v3d.from') || ''; sessionStorage.removeItem('sealook.v3d.from'); } catch (e) {}
  const p = PLACES.find(q => q.id === from);
  if (!p || V.demoOn) return;
  const yaw = Math.atan2(-p.x, -p.z);
  V.bori.position.set(p.entry.x + Math.sin(yaw) * 0.8, 0, p.entry.z + Math.cos(yaw) * 0.8);
  V.heading = yaw;
  snap();
});
