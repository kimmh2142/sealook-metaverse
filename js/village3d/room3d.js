/* 3D 실내② 내 방 — #myroom3d · #grow3d(기록 올리기 → 우리 아이를 닮아 가는 보리)
   같은 방(나무 오두막)에서 두 가지 모드:
   · 내 방: 캣타워·창가·씰룩 스크래처·액자(앨범)·우편함(씰룩 편지)·꾸미기·계절
   · 닮아 가기: 사진·영상을 올릴 때마다 '발견한 특징' 카드가 뜨고, 특징 하나 = 보리에게 눈에 보이는 변화 하나.
     (실시간 촬영·감시가 아니라 보호자가 올린 기록이 쌓이면서 옮겨 가는 것) */
import * as THREE from '../../lib/three/three.module.min.js';
import { registerScene, walkTo, face, faceTo, placeTag, toScreen, setLook, resetLook, fadeTo, sparkle, onLook } from './village3d.js';
import { ITEMS, SEAT, makeGood } from './goods3d.js';
import { buildRecord, recordDemo, shareDemo } from './record3d.js';
import { makeCat, animateCat, setPose, applyLook } from './characters.js';
import { box, cyl, sphere, canvasTex, div, mat, SAMPLES, sampleThumb } from './kit3d.js';
import { C } from './palette3d.js';

/* ---- 자동 재생 시간 설정 (ms) ---- */
/* 닮아 가기: 특징 하나마다 ① 올리기 → ② '발견한 특징' 카드 → ③ 카메라가 바뀌는 부위로 + 변화·반짝
   시작 안내 3초 + 4개 × 약 5.3초 + 비교 4.2초 ≈ 28초 */
const DEMO_GROW = {
  intro: 3000,   // 시작 안내 자막
  open: 250,     // '기록 올리기' 누름 → 사진 고르기 창
  pick: 250,     // 사진 고르기
  final: 4200    // 처음 보리 ↔ 지금 보리 비교 (최소 4초)
};
export const GROW_STEP = { upload: 800, card: 2500, change: 1500 };   // ① 올리기 ② 특징 카드 유지 ③ 부위 강조 유지 (직접 할 때도 같음)
/* 상점에서 이어지는 '놓기·사용' 구간 (15초 안쪽, 실제 약 11초) */
const DEMO_PLACE = {
  intro: 2600,   // 카메라가 새 물건으로 다가감 + 자막 (2초 이상)
  open: 1000,    // 물건 탭 → 놓을 자리 3곳 표시
  pick: 500,     // 자리 탭
  use: 7000,     // 옮기기(MOVE_SEC) → 보리가 걸어가 사용 → "마음에 들어요!" (끝나면 바로 다음, 이 값은 안전 한도)
  outro: 1200
};
const MOVE_SEC = 0.9;                                   // 물건이 들려서 새 자리로 가는 시간
const DEMO_ROOM = { intro: 1300, climb: 4200, frame: 1700, mail: 2200, season: 1700, deco: 2400 };            // 약 14초

const W = 8, D = 8.4, H = 4, BACK = -D / 2;
const WIN = { x: -1.3, y: 2.25, r: 0.95 };
const CUSHION = { x: -1.3, z: -3.25 };
const TV = { x: 1.05, z: -3.75 };
const DESK = { x: 3.35, z: -1.0 };
const TOWER = { x: -3.0, z: -3.35, top: 1.95 };
const ARRIVE = { x: 0.15, z: 1.9 };                                     // 상점에서 데려온 물건이 처음 놓이는 자리 (문 옆)
const SPOTS = [[-1.9, -1.4], [2.15, -2.35], [-0.35, 2.55]];               // 옮길 수 있는 자리 3곳
const GAUGE = [12, 29, 46, 63, 80];                     // 기록 0~4개 → 고르게 80%까지
const FEATURES = [
  { id: 'stripes', icon: '🟠', text: '꼬리에 줄무늬 3개', part: '꼬리' },
  { id: 'cushion', icon: '🌤️', text: '창가에서 자주 쉬어요', part: '창가 방석' },
  { id: 'belly', icon: '🙃', text: '배를 뒤집고 자요', part: '자는 자세' },
  { id: 'tilt', icon: '📺', text: '씰룩을 보면 고개를 갸웃', part: '고개 갸웃' }
];
const NF = FEATURES.length;                              // 특징 4개 (눈 색은 3차에서 뺌)

function build(V) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C('room-01'));
  const hemi = new THREE.HemisphereLight(C('room-02'), C('room-03'), 1.75);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(C('sun'), 2.0);
  sun.position.set(-5, 11, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const ext = [], colliders = [], picks = [];
  const pickable = (obj, kind) => { obj.traverse(o => { if (o.isMesh) { o.userData.kind = kind; picks.push(o); } }); return obj; };

  /* ---- 나무 오두막 방 (앞이 트여 있음) ---- */
  const floor = box(scene, W, 0.3, D, C('room-04'), 0, -0.15, 0); floor.castShadow = false;
  for (let i = 1; i < 10; i++) { const l = box(scene, 0.035, 0.01, D, C('room-05'), -W / 2 + i * W / 10, 0.005, 0); l.castShadow = false; }
  /* 뒷벽: 둥근 창 구멍 */
  const shape = new THREE.Shape();
  shape.moveTo(-W / 2 - 0.3, 0); shape.lineTo(W / 2 + 0.3, 0); shape.lineTo(W / 2 + 0.3, H); shape.lineTo(-W / 2 - 0.3, H); shape.closePath();
  const hole = new THREE.Path(); hole.absarc(WIN.x, WIN.y, WIN.r, 0, Math.PI * 2, true); shape.holes.push(hole);
  const backWall = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false, curveSegments: 28 }), mat(C('room-06')));
  backWall.position.z = BACK - 0.3; backWall.receiveShadow = true; scene.add(backWall);
  for (let i = 1; i < 8; i++) { const l = box(scene, W + 0.6, 0.03, 0.02, C('room-07'), 0, i * H / 8, BACK + 0.01); l.castShadow = false; }   // 통나무 결
  [-1, 1].forEach(s => { const sw = box(scene, 0.3, H, D + 0.3, C('room-08'), s * (W / 2 + 0.15), H / 2, 0); sw.castShadow = false; });
  box(scene, W, 0.32, 0.08, C('room-09'), 0, 0.16, BACK + 0.04);
  /* 창틀 + 창밖(바다·빙산, 계절마다 다름) */
  const frame = new THREE.Mesh(new THREE.TorusGeometry(WIN.r + 0.06, 0.12, 10, 36), mat(C('room-10')));
  frame.position.set(WIN.x, WIN.y, BACK + 0.02); scene.add(frame);
  const cross = box(scene, 0.07, WIN.r * 2, 0.06, C('room-10'), WIN.x, WIN.y, BACK - 0.12); cross.castShadow = false;
  const cross2 = box(scene, WIN.r * 2, 0.07, 0.06, C('room-10'), WIN.x, WIN.y, BACK - 0.12); cross2.castShadow = false;
  const outside = canvasTex(256, 256);
  const view = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), new THREE.MeshBasicMaterial({ map: outside.tex, toneMapped: false }));
  view.position.set(WIN.x, WIN.y, BACK - 0.55); scene.add(view);
  const sill = box(scene, 2.2, 0.12, 0.42, C('room-10'), WIN.x, WIN.y - WIN.r - 0.1, BACK + 0.18);

  /* ---- 창가 방석 (기록에서 '창가' 특징을 찾으면 생김) ---- */
  const cushion = new THREE.Group(); cushion.position.set(CUSHION.x, 0, CUSHION.z); scene.add(cushion);
  cyl(cushion, 0.78, 0.84, 0.24, 22, C('room-11'), 0, 0.12, 0);
  const cTop = cyl(cushion, 0.62, 0.62, 0.05, 22, C('room-12'), 0, 0.26, 0); cTop.castShadow = false;
  [0, 1, 2, 3].forEach(i => { const a = i / 4 * Math.PI * 2 + 0.4; sphere(cushion, 0.1, C('room-13'), Math.cos(a) * 0.78, 0.2, Math.sin(a) * 0.78); });
  pickable(cushion, 'cushion');

  /* ---- 씰룩 TV ---- */
  const tvG = new THREE.Group(); tvG.position.set(TV.x, 0, TV.z); scene.add(tvG);
  box(tvG, 1.5, 0.62, 0.62, C('room-14'), 0, 0.31, 0);
  box(tvG, 1.25, 0.82, 0.12, C('room-15'), 0, 1.06, -0.05);
  const tvTex = canvasTex(256, 160);
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.68), new THREE.MeshBasicMaterial({ map: tvTex.tex, toneMapped: false }));
  tvScreen.position.set(0, 1.06, 0.02); tvG.add(tvScreen);
  pickable(tvG, 'tv'); colliders.push({ x: TV.x, z: TV.z, r: 0.75 });

  /* ---- 책상 + 앨범 ---- */
  const desk = new THREE.Group(); desk.position.set(DESK.x, 0, DESK.z); scene.add(desk);
  box(desk, 0.95, 0.1, 1.8, C('room-16'), 0, 0.85, 0);
  [[-0.38, -0.8], [0.38, -0.8], [-0.38, 0.8], [0.38, 0.8]].forEach(([x, z]) => box(desk, 0.1, 0.85, 0.1, C('room-17'), x, 0.42, z));
  const album = new THREE.Group(); album.position.set(-0.05, 0.93, 0.15); album.rotation.y = -0.25; desk.add(album);
  box(album, 0.55, 0.1, 0.7, C('room-18'), 0, 0.05, 0);
  box(album, 0.5, 0.11, 0.62, C('room-10'), 0.03, 0.05, 0);
  const albumGlow = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.6, 28), new THREE.MeshBasicMaterial({ color: C('room-19'), transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
  albumGlow.rotation.x = -Math.PI / 2; albumGlow.position.y = 0.12; album.add(albumGlow);
  sphere(desk, 0.16, C('room-20'), 0.1, 1.08, -0.6, { flatShading: true });
  cyl(desk, 0.12, 0.1, 0.2, 10, C('room-13'), 0.1, 0.96, -0.6);
  pickable(desk, 'album'); colliders.push({ x: DESK.x, z: DESK.z, r: 0.95 });

  /* ---- 캣타워 ---- */
  const tower = new THREE.Group(); tower.position.set(TOWER.x, 0, TOWER.z); scene.add(tower);
  cyl(tower, 0.75, 0.8, 0.14, 18, C('room-21'), 0, 0.07, 0);
  cyl(tower, 0.16, 0.16, 1.9, 10, C('room-22'), 0.25, 0.95, 0.1);
  cyl(tower, 0.16, 0.16, 1.2, 10, C('room-22'), -0.35, 0.6, -0.2);
  cyl(tower, 0.6, 0.6, 0.12, 18, C('room-23'), -0.2, 1.2, -0.15);
  cyl(tower, 0.72, 0.72, 0.14, 20, C('room-24'), 0, TOWER.top - 0.07, 0);
  const bed = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.13, 10, 22), mat(C('room-25'))); bed.rotation.x = Math.PI / 2; bed.position.y = TOWER.top + 0.06; tower.add(bed);
  sphere(tower, 0.12, C('room-26'), 0.55, 0.95, 0.3);
  pickable(tower, 'tower'); colliders.push({ x: TOWER.x, z: TOWER.z, r: 0.85 });

  /* ---- 씰룩 스크래처 (누운 바다표범 모양) ---- */
  const scratch = new THREE.Group(); scratch.position.set(-3.0, 0, 0.7); scratch.rotation.y = 0.5; scene.add(scratch);
  const sb = sphere(scratch, 0.55, C('room-27'), 0, 0.42, 0); sb.scale.set(0.85, 0.72, 1.35);
  sphere(scratch, 0.38, C('room-27'), 0, 0.62, 0.62);
  [-1, 1].forEach(s => sphere(scratch, 0.06, C('room-28'), s * 0.13, 0.7, 0.95));
  [-0.2, 0.05, 0.3].forEach(z => { const r = cyl(scratch, 0.5, 0.5, 0.1, 18, C('room-29'), 0, 0.42, z - 0.1); r.scale.set(0.95, 1, 0.8); r.rotation.x = Math.PI / 2; });
  pickable(scratch, 'scratch'); colliders.push({ x: -3.0, z: 0.7, r: 0.7 });

  /* ---- 벽 액자 3개 ---- */
  const frames = [];
  [[0.6, 2.75, 0.75, 0.9, C('room-30')], [1.75, 2.95, 0.85, 0.7, C('room-31')], [2.95, 2.65, 0.7, 0.85, C('room-32')]].forEach(([x, y, w, h, c], i) => {
    const g = new THREE.Group(); g.position.set(x, y, BACK + 0.06); scene.add(g);
    box(g, w + 0.14, h + 0.14, 0.06, C('room-10'), 0, 0, 0);
    const ph = box(g, w, h, 0.07, c, 0, 0, 0.01);
    ph.castShadow = false;
    const e = canvasTex(64, 64); e.g.font = '44px sans-serif'; e.g.textAlign = 'center'; e.g.textBaseline = 'middle';
    e.g.fillStyle = c; e.g.fillRect(0, 0, 64, 64); e.g.fillText(['🐱', '☀️', '🧶'][i], 32, 36);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, h * 0.9), new THREE.MeshBasicMaterial({ map: e.tex }));
    pic.position.z = 0.05; g.add(pic);
    pickable(g, 'frame'); frames.push(g);
  });

  /* ---- 문 + 우편함 ---- */
  const door = box(scene, 0.12, 2.3, 1.2, C('room-33'), W / 2 - 0.02, 1.15, 2.4); door.castShadow = false;
  sphere(scene, 0.07, C('room-26'), W / 2 - 0.1, 1.1, 2.0);
  const mail = new THREE.Group(); mail.position.set(3.25, 0, 3.4); mail.rotation.y = -Math.PI / 2; scene.add(mail);
  cyl(mail, 0.06, 0.06, 0.9, 8, C('room-34'), 0, 0.45, 0);
  box(mail, 0.5, 0.36, 0.34, C('room-35'), 0, 1.05, 0);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 14, 1, false, 0, Math.PI), mat(C('room-35')));
  lid.rotation.z = Math.PI / 2; lid.position.set(0, 1.23, 0); lid.castShadow = true; mail.add(lid);
  const flag = box(mail, 0.04, 0.3, 0.12, C('room-36'), 0.27, 1.2, 0); flag.rotation.z = 0.3;
  pickable(mail, 'mail'); colliders.push({ x: 3.25, z: 3.4, r: 0.4 });

  /* ---- 꾸미기: 위치를 바꿀 수 있는 가구 3개 ---- */
  const decos = [];
  function deco(g, spots, r) {
    g.userData.deco = { spots, i: 0, col: r ? { x: spots[0][0], z: spots[0][1], r } : null };
    g.position.set(spots[0][0], 0, spots[0][1]);
    if (g.userData.deco.col) colliders.push(g.userData.deco.col);
    scene.add(g); pickable(g, 'deco'); decos.push(g);
  }
  const rug = new THREE.Group();
  const rm = cyl(rug, 1.5, 1.5, 0.03, 30, C('room-23'), 0, 0.015, 0); rm.scale.z = 0.7; rm.castShadow = false;
  const rm2 = cyl(rug, 1.15, 1.15, 0.035, 30, C('room-37'), 0, 0.02, 0); rm2.scale.z = 0.7; rm2.castShadow = false;
  deco(rug, [[0, 0.2], [-1.0, 1.9], [1.0, -0.2]]);
  const plant = new THREE.Group();
  cyl(plant, 0.32, 0.25, 0.55, 12, C('room-38'), 0, 0.28, 0);
  sphere(plant, 0.45, C('room-20'), 0, 0.95, 0, { flatShading: true }); sphere(plant, 0.32, C('room-39'), 0.2, 1.3, 0.1, { flatShading: true });
  deco(plant, [[2.2, -3.6], [-3.3, 3.2], [0.2, 3.4]], 0.42);
  const pouf = new THREE.Group();
  const pf = cyl(pouf, 0.5, 0.5, 0.42, 18, C('room-40'), 0, 0.21, 0); pf.scale.set(1, 1, 1);
  cyl(pouf, 0.42, 0.42, 0.04, 18, C('room-41'), 0, 0.43, 0);
  deco(pouf, [[-1.3, 1.5], [1.5, 1.2], [-3.2, -1.3]], 0.5);

  /* ---- UI ---- */
  const ui = div('v3d-ui v3r');
  const layer = div('v3d-labels', null, ui); layer.dataset.for = 'room';
  ui.insertAdjacentHTML('beforeend',
    /* 내 방 */
    '<div class="v3r-tools room-only"><button type="button" class="v3r-deco">🎨 꾸미기</button>' +
    '<span class="v3r-season"><button type="button" data-season="spring" class="on">🌸 봄</button><button type="button" data-season="winter">❄️ 겨울</button></span></div>' +
    '<div class="v3d-hint room-only v3r-hint">캣타워·창가·액자·우편함을 탭해 보세요</div>' +
    '<button type="button" class="v3d-btn v3r-go room-only">📒 기록 올리기 · 닮아 가기</button>' +
    /* 닮아 가기 */
    '<div class="v3g-gauge grow-only"><div class="v3g-row"><b>보리 ↔ 우리 아이 닮음</b><span class="v3g-pct">12%</span></div>' +
    '<div class="v3g-bar"><i></i></div><div class="v3g-row2"><span class="v3g-n">기록 0개</span><span class="v3g-chips"></span></div></div>' +
    '<div class="v3g-status grow-only" hidden><b></b><div class="v3g-load"><i></i></div></div>' +
    '<div class="v3g-card grow-only" hidden></div>' +
    '<div class="v3g-note grow-only">올린 기록에서 특징을 모아 캐릭터에 반영해요 · 실시간 촬영 아님 · 성향은 재미로, 진단 아님</div>' +
    '<button type="button" class="v3d-btn v3g-up grow-only">📒 기록 올리기</button>' +
    '<div class="v3g-sheet" hidden><div class="v3g-grab"></div><h4>사진·영상 고르기</h4><p>보리의 기록을 골라 주세요 · 시연용 샘플</p><div class="v3g-grid">' +
    SAMPLES.map((s, i) => '<button type="button" data-s="' + i + '">' + sampleThumb(s, i, i % 3 === 1) + '</button>').join('') +
    '</div><button type="button" class="v3d-btn ghost v3g-close">닫기</button></div>' +
    '<div class="v3g-final" hidden><p class="v3g-big">기록할수록,<br>우리 아이를 닮아 갑니다</p><div class="v3g-fbtns"><button type="button" class="v3d-btn ghost v3g-again">↺ 다시 해 보기</button><button type="button" class="v3d-btn mint v3g-room">🏠 내 방 둘러보기</button></div></div>' +
    '<div class="v3r-pop" hidden><div class="v3r-card"></div></div>');
  const $ = s => ui.querySelector(s);
  let mode = 'room', placeOnly = false;

  /* ---------------- 계절 ---------------- */
  let season = 'spring';
  const flakes = Array.from({ length: 34 }, () => ({ x: Math.random() * 256, y: Math.random() * 256, v: 14 + Math.random() * 18, r: 1.5 + Math.random() * 2 }));
  function drawOutside(t, dt) {
    const g = outside.g, win = season === 'winter';
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, win ? C('room-42') : C('room-43')); gr.addColorStop(0.55, win ? C('room-44') : C('room-45'));
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.fillStyle = win ? C('room-46') : C('sea'); g.fillRect(0, 150, 256, 106);
    g.fillStyle = C('room-47');
    for (let i = 0; i < 5; i++) g.fillRect(((i * 61 + t * 12) % 300) - 30, 165 + i * 16, 36, 2);
    const bergs = win ? [[60, 152, 46, 50], [170, 152, 60, 64], [225, 152, 26, 30]] : [[150, 152, 34, 26], [205, 152, 18, 14]];
    bergs.forEach(([x, y, w, h]) => {                              // 빙산
      g.fillStyle = C('room-13'); g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * 0.3, y - h); g.lineTo(x + w * 0.2, y - h * 0.7); g.lineTo(x + w, y); g.fill();
      g.fillStyle = C('room-48'); g.beginPath(); g.moveTo(x + w * 0.2, y - h * 0.7); g.lineTo(x + w, y); g.lineTo(x + w * 0.1, y); g.fill();
    });
    flakes.forEach(f => {                                           // 겨울: 눈 / 봄: 꽃잎
      f.y += f.v * dt; f.x += Math.sin(t + f.r) * 6 * dt; if (f.y > 260) { f.y = -6; f.x = Math.random() * 256; }
      g.fillStyle = win ? C('room-13') : C('room-49');
      g.beginPath(); if (win) g.arc(f.x, f.y, f.r, 0, 7); else g.ellipse(f.x, f.y, f.r * 1.4, f.r * 0.8, t + f.r, 0, 7); g.fill();
    });
    outside.tex.needsUpdate = true;
  }
  function setSeason(s) {
    season = s;
    ui.querySelectorAll('[data-season]').forEach(b => b.classList.toggle('on', b.dataset.season === s));
    const win = s === 'winter';
    hemi.color.set(win ? C('room-50') : C('room-02')); hemi.groundColor.set(win ? C('room-51') : C('room-03')); hemi.intensity = win ? 1.55 : 1.75;
    sun.color.set(win ? C('room-52') : C('sun'));
    scene.background.set(win ? C('room-53') : C('room-01'));
  }
  ui.querySelectorAll('[data-season]').forEach(b => b.addEventListener('click', () => setSeason(b.dataset.season)));

  /* ---------------- 씰룩 TV 그림 ---------------- */
  let tvOn = false;
  function drawTV(t) {
    const g = tvTex.g;
    if (!tvOn) { g.fillStyle = C('room-54'); g.fillRect(0, 0, 256, 160); g.fillStyle = C('room-55'); g.fillRect(20, 14, 60, 8); tvTex.tex.needsUpdate = true; return; }
    const gr = g.createLinearGradient(0, 0, 0, 160); gr.addColorStop(0, C('room-56')); gr.addColorStop(1, C('room-57'));
    g.fillStyle = gr; g.fillRect(0, 0, 256, 160);
    const x = 128 + Math.sin(t * 0.9) * 40, y = 92 + Math.sin(t * 1.8) * 8;
    g.fillStyle = C('room-58'); g.beginPath(); g.ellipse(x - 10, y, 44, 24, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x + 26, y - 12, 22, 0, 7); g.fill();
    g.fillStyle = C('room-28'); g.beginPath(); g.arc(x + 20, y - 15, 3.5, 0, 7); g.arc(x + 34, y - 15, 3.5, 0, 7); g.fill();
    g.fillStyle = C('room-59'); g.beginPath(); g.arc(x + 14, y - 6, 4, 0, 7); g.arc(x + 40, y - 6, 4, 0, 7); g.fill();
    g.fillStyle = C('room-26'); for (let i = 0; i < 5; i++) { const fx = (t * 40 + i * 60) % 300 - 30; g.beginPath(); g.ellipse(fx, 30 + i * 9, 7, 4, 0, 0, 7); g.fill(); }
    tvTex.tex.needsUpdate = true;
  }

  /* ---------------- 보리 동작: 캣타워 오르기·방석·TV ---------------- */
  let hop = null, act = '';
  function hopTo(x, z, lift, dur, then) {
    hop = { fx: V.bori.position.x, fz: V.bori.position.z, fy: V.liftCur, x, z, lift, k: 0, dur: dur || 0.55, then };
  }
  function climbTower(done) {
    walkTo(TOWER.x + 0.9, TOWER.z + 1.0, () => {
      faceTo(TOWER.x, TOWER.z);
      hopTo(TOWER.x, TOWER.z, TOWER.top, 0.6, () => { V.lift = TOWER.top; face(0.6); setPose(V.bori, 'lie'); V.say('여기가 제일 좋아 😌', 2000); if (done) done(); });
    });
  }
  function goCushion(done) {
    if (!V.look.cushion) { V.say('여긴 아직 아무것도 없네…', 1800); return; }
    walkTo(CUSHION.x, CUSHION.z + 0.05, () => {
      V.lift = 0.24; face(0.3);
      setPose(V.bori, V.look.belly ? 'belly' : 'lie');
      if (done) done();
    });
  }
  function watchTV(done) {
    walkTo(TV.x - 0.2, TV.z + 1.45, () => {
      faceTo(TV.x, TV.z); setPose(V.bori, 'sit');
      tvOn = true;
      if (V.look.tilt) { V.bori.userData.tilt = 1; tiltLoop = 2.8; } else V.say('씰룩이다! 📺', 1800);
      if (done) done();
    });
  }
  let tiltLoop = 0;

  /* 영상으로 남기기 · 스티커 공유 (record3d.js) 에 넘겨 줄 것 */
  function poseOnCushion(done, instant) {
    if (instant) { V.bori.position.set(CUSHION.x, 0, CUSHION.z + 0.05); V.lift = 0.24; face(0.3); setPose(V.bori, 'belly'); return; }
    V.look.cushion ? goCushion(done) : done && done();
  }

  /* ---------------- 꾸미기 ---------------- */
  let decoOn = false;
  $('.v3r-deco').addEventListener('click', () => { decoOn = !decoOn; $('.v3r-deco').classList.toggle('on', decoOn); $('.v3r-deco').textContent = decoOn ? '✅ 꾸미기 끝' : '🎨 꾸미기'; decos.forEach(d => d.userData.bounce = decoOn ? 1 : 0); });
  function moveDeco(g) {
    const d = g.userData.deco;
    d.i = (d.i + 1) % d.spots.length;
    const [x, z] = d.spots[d.i];
    g.position.set(x, 0, z); g.userData.pop = 1;
    if (d.col) { d.col.x = x; d.col.z = z; }
    V.shadowFrames = 3;
  }

  /* ---------------- 상점에서 데려온 물건 ---------------- */
  let item = null, itemId = null, placing = false, using = null;
  const itemCol = { x: ARRIVE.x, z: ARRIVE.z, r: 0 }; colliders.push(itemCol);
  const newTag = div('v3r-new', '<span>새로 온 물건 ✨</span>', layer);   // 깜빡임은 안쪽 span 에 (바깥 transform 은 위치용) newTag.hidden = true;
  const itemTag = div('v3s-tag on v3r-itag', '', layer); itemTag.hidden = true;
  const spotMarks = SPOTS.map(([x, z], i) => {
    const g = new THREE.Group(); g.position.set(x, 0.03, z); g.visible = false; scene.add(g);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 28), new THREE.MeshBasicMaterial({ color: C('room-60'), transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; g.add(ring);
    const disk = new THREE.Mesh(new THREE.CircleGeometry(0.42, 28), new THREE.MeshBasicMaterial({ color: C('room-41'), transparent: true, opacity: 0.55 }));
    disk.rotation.x = -Math.PI / 2; disk.position.y = 0.005; g.add(disk);
    g.traverse(o => { if (o.isMesh) { o.userData.kind = 'spot'; o.userData.spot = i; picks.push(o); } });
    const tag = div('v3r-spot', '여기에 놓기 ' + (i + 1), layer); tag.hidden = true;
    return { g, tag };
  });
  function syncItem() {
    const id = V.look.bought || null;
    if (id !== itemId) {
      if (item) { scene.remove(item); for (let i = picks.length - 1; i >= 0; i--) if (picks[i].userData.kind === 'bought') picks.splice(i, 1); }
      item = null; itemId = id;
      if (id) { item = makeGood(id); item.scale.setScalar(1.45); scene.add(item); pickable(item, 'bought'); }
      itemTag.innerHTML = id ? '<i>' + ITEMS[id].emo + '</i>' + ITEMS[id].name : '';
    }
    const at = !id ? null : V.look.boughtSpot >= 0 ? { x: SPOTS[V.look.boughtSpot][0], z: SPOTS[V.look.boughtSpot][1] } : ARRIVE;
    if (item) { item.position.set(at.x, 0, at.z); item.rotation.set(0, at.x > 0 ? -0.6 : 0.6, 0); }
    itemCol.x = at ? at.x : 0; itemCol.z = at ? at.z : 0; itemCol.r = id ? 0.5 : 0;
    newTag.hidden = !(id && V.look.boughtSpot < 0);
    itemTag.hidden = true;
    V.shadowFrames = 3;
  }
  onLook(() => { if ((V.look.bought || null) !== itemId) { showSpots(false); syncItem(); } });
  function showSpots(on) {
    placing = on;
    spotMarks.forEach(m => { m.g.visible = on; m.tag.hidden = !on; });
    $('.v3r-hint').textContent = on ? '놓을 자리를 골라 주세요 ✨' : '캣타워·창가·액자·우편함을 탭해 보세요';
    if (on) $('.v3r-hint').classList.remove('gone');
    $('.v3r-hint').classList.toggle('show', on);
  }
  function startPlace() { if (!item || mode !== 'room') return; showSpots(true); item.userData.pop = 1; ui.classList.add('placing'); V.camFocus = null; V.camZoom = 1; }
  /* 고른 자리로: 물건이 들려서 천천히 이동 → 놓이는 순간 반짝 + 통 튐 → 보리가 걸어가 사용 (카메라가 따라감) */
  function placeAt(i) {
    showSpots(false);
    newTag.hidden = true;
    ui.classList.add('placing');
    const fx = item.position.x, fz = item.position.z;
    setLook({ boughtSpot: i });
    syncItem();                                                // 저장된 자리로 바로 옮겨지므로 출발 자리로 되돌려 놓고 날려 보냄
    const tx = item.position.x, tz = item.position.z;
    item.position.set(fx, 0, fz);
    const follow = new THREE.Vector3(fx, 0.3, fz + 0.8); follow.free = true;
    V.camFocus = follow; V.camZoom = 0.78;
    return new Promise(res => {
      moving = { fx, fz, tx, tz, k: 0, follow, then: () => {
        item.userData.pop = 1; sparkle(item, 0.7, 18);
        setTimeout(() => { V.camFocus = null; V.camZoom = 0.72; }, 650);   // 놓이는 순간을 보여 준 뒤 보리를 따라감
        setTimeout(() => useItem().then(() => { setTimeout(() => { V.camZoom = 1; ui.classList.remove('placing'); }, 900); res(); }), 350);
      } };
    });
  }
  let moving = null;
  /* 보리가 걸어가서 사용: 스크래처는 박박 긁기, 쿠션·방석류는 위에 올라가 앉기, 장난감은 옆에서 톡톡 */
  function useItem() {
    if (!item) return Promise.resolve();
    const x = item.position.x, z = item.position.z, kind = ITEMS[itemId].use;
    const side = x > 0 ? -1 : 1;
    return new Promise(res => {
      const r = 0.5 + 0.55 + 0.2;                               // 물건 충돌 범위 바로 밖 (닿을 수 있는 자리)
      const go = kind === 'sit' ? [x + side * r, z + 0.1] : [x + side * r * 0.88, z - r * 0.47];   // 물건 뒤쪽 옆에서 (카메라에서 물건이 가려지지 않게)
      walkTo(go[0], go[1], () => {
        faceTo(x, z);
        if (kind === 'sit') {
          hop = { fx: V.bori.position.x, fz: V.bori.position.z, fy: 0, x, z: z + 0.05, lift: SEAT[itemId] || 0.3, k: 0, dur: 0.5, then: () => { setPose(V.bori, 'sit'); face(0.2); sparkle(V.bori, 1.6, 10); V.say('마음에 들어요!', 2400); using = { t: 0.8, done: res }; } };
        } else {
          setPose(V.bori, null);
          V.say(kind === 'scratch' ? '박박박 🐾' : '톡톡 🐾', 1300);
          using = { t: 1.5, wobble: 1, then: () => { sparkle(V.bori, 1.8, 10); V.say('마음에 들어요!', 2400); }, done: res };
        }
      });
    });
  }

  /* ---------------- 팝업: 앨범 · 씰룩 편지 ---------------- */
  const pop = $('.v3r-pop'), popCard = $('.v3r-card');
  function openPop(html) { popCard.innerHTML = html + '<button type="button" class="v3d-btn ghost v3r-x">닫기</button>'; pop.hidden = false; popCard.querySelector('.v3r-x').addEventListener('click', closePop); }
  function closePop() { pop.hidden = true; }
  pop.addEventListener('click', e => { if (e.target === pop) closePop(); });
  function openAlbum() {
    openPop('<h4>📷 보리의 순간들</h4><div class="v3r-album">' + SAMPLES.slice(0, 6).map((s, i) => sampleThumb(s, i)).join('') + '</div>');
  }
  function openLetter() {
    mailFlag = 1;
    openPop('<div class="v3r-letter"><span class="v3r-stamp">🐚</span><h4>💌 씰룩 편지</h4><p>보리 보호자님께,</p><p>오늘은 보리가 가족이 된 지 <b>1년</b> 되는 날이에요.<br>입양일 축하해요! 🎉</p><p>창가 햇살처럼 따뜻한 하루 보내요.</p><p class="v3r-sign">— 씰룩 마을 우체국</p></div>');
  }
  let mailFlag = 0;

  /* ---------------- 닮아 가기 ---------------- */
  let recs = 0, busy = false;
  const first = makeCat({ body: C('room-61'), belly: C('room-25'), stripe: C('room-62'), scarf: C('room-63'), ownEyes: true });
  first.visible = false; scene.add(first);
  const firstTag = div('v3d-name v3g-cmp', '처음 보리 · 12%', layer); firstTag.hidden = true;
  const nowTag = div('v3d-name me v3g-cmp', '지금 보리 · 80%', layer); nowTag.hidden = true;
  /* 비교 장면: 지금 보리의 달라진 곳 표시 */
  let cmpCushion = null, cmpMarks = [];
  const focusRing = div('v3g-focus', '<span></span>', layer); focusRing.hidden = true;
  let focus = null, focusT = 0;

  function doneCount() { return FEATURES.filter(f => V.look[f.id]).length; }
  function renderGauge() {
    const n = doneCount();
    recs = Math.max(recs, n);
    const pct = GAUGE[Math.min(n, NF)];
    $('.v3g-pct').textContent = pct + '%';
    $('.v3g-bar i').style.width = pct + '%';
    $('.v3g-n').textContent = '기록 ' + recs + '개';
    $('.v3g-chips').innerHTML = FEATURES.filter(f => V.look[f.id]).map(f => '<i title="' + f.text + '">' + f.icon + '</i>').join('');
    $('.v3g-up').textContent = n >= NF ? '✨ 처음 보리와 비교하기' : '📒 기록 올리기';
  }
  function showFocus(obj, h, label) {
    focus = { obj, h }; focusT = 1.9;
    focusRing.querySelector('span').textContent = label;
    focusRing.hidden = false;
    focusRing.classList.remove('go'); void focusRing.offsetWidth; focusRing.classList.add('go');
  }
  const wp = new THREE.Vector3(), sp = { x: 0, y: 0, visible: false };

  function openSheet() {
    if (busy) return;
    if (doneCount() >= NF) { showCompare(); return; }
    $('.v3g-sheet').hidden = false;
  }
  $('.v3g-up').addEventListener('click', openSheet);
  $('.v3g-close').addEventListener('click', () => { $('.v3g-sheet').hidden = true; });
  ui.querySelectorAll('[data-s]').forEach(b => b.addEventListener('click', () => upload(b)));

  async function upload(btn) {
    if (busy || doneCount() >= NF) return;
    busy = true;
    const T = GROW_STEP;
    btn.classList.add('used');
    $('.v3g-sheet').hidden = true;
    $('.v3g-card').hidden = true;
    const st = $('.v3g-status');
    st.querySelector('b').textContent = '📤 사진·영상을 올리는 중…';
    st.hidden = false; st.classList.remove('an'); void st.offsetWidth; st.classList.add('up');
    st.style.setProperty('--d', T.upload + 'ms');
    await wait(T.upload);                                                  // ① 올리기
    recs++;
    st.hidden = true;
    const f = FEATURES[doneCount()];
    const card = $('.v3g-card');
    card.innerHTML = '<small>올린 기록에서 찾았어요 · ' + (doneCount() + 1) + '/' + NF + '</small><b><i>' + f.icon + '</i>' + f.text + '</b>';
    card.hidden = false; card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
    renderGauge();
    await wait(T.card);                                                    // ② 특징 카드 (읽히게)
    card.hidden = true;
    applyFeature(f);                                                       // ③ 카메라가 부위로 + 변화·반짝
    renderGauge();
    await wait(T.change);
    busy = false;
    if (doneCount() >= NF && !V.demoOn) setTimeout(() => { if (doneCount() >= NF) $('.v3g-up').classList.add('v3d-pulse'); }, 600);
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));

  function applyFeature(f) {
    const b = V.bori;
    V.bori.userData.tilt = 0;
    if (f.id === 'stripes') {
      setLook({ stripes: true });
      setPose(b, null); face(-Math.PI / 2 - 0.5);                  // 옆으로 돌아 꼬리가 보이게
      V.camZoom = 0.62;
      showFocus(b.userData.tailMesh, 0.95, '꼬리 줄무늬');
      sparkle(b, 1.3, 12);
    } else if (f.id === 'cushion') {
      setLook({ cushion: true });
      cushion.visible = true; cushion.userData.pop = 1;
      V.camZoom = 0.8;
      showFocus(cushion, 0.4, '창가 방석');
      sparkle(cushion, 0.6, 10);
      V.shadowFrames = 3;
      setTimeout(() => goCushion(), 350);
    } else if (f.id === 'belly') {
      setLook({ belly: true });
      if (Math.hypot(b.position.x - CUSHION.x, b.position.z - CUSHION.z) > 0.5) { V.target = null; b.position.set(CUSHION.x, 0, CUSHION.z + 0.05); }
      V.lift = 0.24; face(0.3); setPose(b, 'belly');
      V.camZoom = 0.6;
      showFocus(b, 0.9, '배 뒤집고 자기');
      sparkle(b, 1.0, 12);
    } else if (f.id === 'tilt') {
      setLook({ tilt: true });
      tvOn = true;
      V.camZoom = 0.7;
      V.lift = 0; V.target = null;
      b.position.set(TV.x - 0.3, 0, TV.z + 1.45);
      faceTo(TV.x, TV.z); setPose(b, 'sit');
      b.userData.tilt = 1; tiltLoop = 2.8;
      showFocus(b.userData.head, 0.45, '고개 갸웃');
      sparkle(b, 1.9, 10);
    }
  }

  function showCompare() {
    $('.v3g-up').classList.remove('v3d-pulse');
    $('.v3g-card').hidden = true; focusRing.hidden = true; focus = null; focusT = 0;
    const b = V.bori;
    /* 지금 보리: 방석 위에 앉아, 꼬리 줄무늬가 보이게 비스듬히 + 고개 갸웃 / 처음 보리: 그냥 서 있음 */
    if (!cmpCushion) {
      cmpCushion = cushion.clone(); scene.add(cmpCushion);
      cmpMarks = [['🟠 꼬리 줄무늬', 'tail'], ['📺 갸웃', 'head'], ['🌤️ 창가 방석', 'cushion']].map(([t, k]) => { const e = div('v3g-mark', t, layer); e.dataset.k = k; return e; });
    }
    V.target = null; tiltLoop = 0;
    cmpCushion.visible = true; cmpCushion.position.set(0.95, 0, 0.05); cmpCushion.scale.setScalar(0.9);
    b.position.set(0.95, 0, 0.05); V.lift = 0.24; V.liftCur = 0.24; face(-2.35); b.rotation.y = -2.35; setPose(b, null);   // 등을 비스듬히 → 꼬리 줄무늬·갸웃이 함께 보임
    b.userData.tilt = 1;
    first.visible = true; first.position.set(-1.0, 0, 0.1); first.rotation.y = 0.5;
    applyLook(first, { stripes: false, eyes: false, tag: V.look.tag });
    first.userData.tilt = 0;
    sparkle(b, 1.4, 14);
    firstTag.hidden = false; nowTag.hidden = false;
    nowTag.textContent = '지금 보리 · 80%';
    cmpMarks.forEach(m => { m.hidden = false; });
    V.camFocus = new THREE.Vector3(0, 0, -0.35); V.camZoom = 0.8;
    V.hideBoriTag = true; ui.classList.add('cmp');
    $('.v3g-final').hidden = false;
    $('.v3g-up').hidden = true;
    renderGauge();
  }
  function hideCompare() {
    first.visible = false; firstTag.hidden = true; nowTag.hidden = true;
    if (cmpCushion) cmpCushion.visible = false;
    cmpMarks.forEach(m => { m.hidden = true; });
    $('.v3g-final').hidden = true; $('.v3g-up').hidden = false;
    V.camFocus = null; V.camZoom = 1; V.hideBoriTag = false; ui.classList.remove('cmp');
  }
  $('.v3g-again').addEventListener('click', () => { resetGrow(); });
  $('.v3g-room').addEventListener('click', () => fadeTo('myroom3d'));
  function resetGrow() {
    hideCompare();
    resetLook(true);
    recs = 0; tvOn = false; cushion.visible = false;
    ui.querySelectorAll('[data-s]').forEach(b => b.classList.remove('used'));
    $('.v3g-card').hidden = true;
    V.bori.position.set(DESK.x - 1.15, 0, DESK.z + 0.2); V.lift = 0; setPose(V.bori, null); face(-0.6);
    V.camZoom = 1;
    renderGauge();
    V.shadowFrames = 3;
  }

  $('.v3r-go').addEventListener('click', () => fadeTo('grow3d'));

  /* ---------------- 프레임마다 ---------------- */
  ext.push({
    update(dt, t) {
      drawOutside(t, dt);
      drawTV(t);
      albumGlow.material.opacity = 0.35 + 0.35 * Math.sin(t * 4);
      flag.rotation.z = 0.3 + (mailFlag ? -1.2 : Math.sin(t * 3) * 0.15);
      if (cushion.userData.pop > 0) { cushion.userData.pop = Math.max(0, cushion.userData.pop - dt * 2.2); cushion.scale.setScalar(1 + Math.sin(cushion.userData.pop * Math.PI) * 0.35); }
      if (moving) {                                              // 들려서 이동 (포물선)
        const m = moving; m.k = Math.min(1, m.k + dt / MOVE_SEC);
        const e = m.k * m.k * (3 - 2 * m.k);
        item.position.set(m.fx + (m.tx - m.fx) * e, Math.sin(m.k * Math.PI) * 0.9, m.fz + (m.tz - m.fz) * e);
        m.follow.set(item.position.x, 0.3, item.position.z + 0.8);
        if (m.k >= 1) { item.position.y = 0; moving = null; V.shadowFrames = 3; m.then(); }
      }
      if (item) {
        if (item.userData.pop > 0) { item.userData.pop = Math.max(0, item.userData.pop - dt * 2.5); item.scale.set(1.45 * (1 + Math.sin(item.userData.pop * Math.PI) * 0.22), 1.45 * (1 + Math.sin(item.userData.pop * Math.PI * 2) * 0.3), 1.45 * (1 + Math.sin(item.userData.pop * Math.PI) * 0.22)); item.position.y = moving ? item.position.y : Math.sin(item.userData.pop * Math.PI) * 0.25; }
        if (using && using.wobble) { item.rotation.z = Math.sin(t * 26) * 0.07; V.bori.userData.rig.position.y = Math.abs(Math.sin(t * 13)) * 0.06; }
        else if (item.rotation.z) { item.rotation.z = 0; V.bori.userData.rig.position.y = 0; }
        if (!newTag.hidden && Math.floor(t * 0.8) !== item.userData.sp) { item.userData.sp = Math.floor(t * 0.8); sparkle(item, 0.8, 5); }
      }
      if (using) { using.t -= dt; if (using.t <= 0) { const u = using; using = null; if (u.then) u.then(); setTimeout(() => u.done(), u.then ? 1400 : 0); } }
      spotMarks.forEach((m, i) => { if (m.g.visible) m.g.scale.setScalar(1 + Math.sin(t * 5 + i) * 0.07); });
      decos.forEach(d => {
        if (d.userData.pop > 0) { d.userData.pop = Math.max(0, d.userData.pop - dt * 3); d.scale.setScalar(1 + Math.sin(d.userData.pop * Math.PI) * 0.25); }
        else d.scale.setScalar(decoOn ? 1 + Math.sin(t * 5) * 0.03 : 1);
      });
      if (hop) {                                                     // 캣타워로 폴짝
        hop.k = Math.min(1, hop.k + dt / hop.dur);
        const k = hop.k;
        V.bori.position.x = hop.fx + (hop.x - hop.fx) * k; V.bori.position.z = hop.fz + (hop.z - hop.fz) * k;
        V.liftCur = hop.fy + (hop.lift - hop.fy) * k + Math.sin(k * Math.PI) * 0.9; V.lift = hop.lift;
        V.bori.position.y = V.liftCur;
        if (k >= 1) { const f = hop.then; hop = null; if (f) f(); }
      }
      if (tiltLoop > 0) { tiltLoop -= dt; if (tiltLoop <= 0) { V.bori.userData.tilt = V.bori.userData.tilt ? 0 : 1; tiltLoop = V.bori.userData.tilt ? 1.6 : 1.4; } }
      if (first.visible) animateCat(first, dt, 0, t + 1.3);
      if (focusT > 0) { focusT -= dt; if (focusT <= 0) { focusRing.hidden = true; focus = null; if (!first.visible && mode === 'grow') V.camZoom = 1; } }
    },
    afterRender() {
      if (item && !newTag.hidden) placeTag(newTag, item, 0.62, 0);
      spotMarks.forEach(m => { if (!m.tag.hidden) placeTag(m.tag, m.g, 0.35, 0); });
      if (focus) {
        focus.obj.getWorldPosition(wp); wp.y += focus.h;
        toScreen(wp, sp);
        focusRing.style.transform = 'translate(' + sp.x.toFixed(1) + 'px,' + sp.y.toFixed(1) + 'px)';
      }
      if (first.visible) {
        placeTag(firstTag, first, 2.15, 0); placeTag(nowTag, V.bori, 2.4, 0);
        cmpMarks.forEach(m => {
          const k = m.dataset.k;
          if (k === 'tail') placeTag(m, V.bori.userData.tailStripes.children[2], 0.2, 0);
          else if (k === 'head') placeTag(m, V.bori.userData.head, 0.62, 0);
          else placeTag(m, cmpCushion, 0, -40);
        });
      }
    },
    pick(ray) {
      const hit = ray.intersectObjects(picks, false)[0];
      if (!hit) return false;
      let o = hit.object; while (o.parent && !o.userData.deco && o.parent !== scene) o = o.parent;
      const kind = hit.object.userData.kind;
      if (decoOn && kind === 'deco') { moveDeco(o); return true; }
      if (kind === 'spot') { placeAt(hit.object.userData.spot); return true; }
      if (kind === 'bought') { if (mode === 'room') { if (V.look.boughtSpot < 0 || placing) startPlace(); else useItem(); } return mode === 'room'; }
      if (kind === 'album') { if (mode === 'grow') openSheet(); else fadeTo('grow3d'); return true; }
      if (mode === 'grow') return false;
      if (kind === 'tower') climbTower();
      else if (kind === 'cushion') goCushion();
      else if (kind === 'tv') watchTV();
      else if (kind === 'frame') openAlbum();
      else if (kind === 'mail') walkTo(2.6, 3.4, openLetter);
      else if (kind === 'scratch') walkTo(-2.2, 1.6, () => { faceTo(-3, 0.7); V.say('박박박 🐾', 1600); });
      else return false;
      return true;
    }
  });

  const rec = buildRecord(V, {
    ui, $, openPop, closePop, popCard: () => popCard, poseOnCushion,
    tv(on) { tvOn = on; }, startTilt() { if (V.look.tilt) { V.bori.userData.tilt = 1; tiltLoop = 2.8; } },
    showCushion() { cushion.visible = true; }
  });
  const ctxSelf = {
    scene, ext, colliders, layer, ui,
    cam: { dist: 8.6, h: 7.8, ahead: 1.7, lookY: 0.9, fov: 55, yaw: Math.PI, follow: false, clampX: [-1.2, 1.2], clampZ: [-1.8, 1.3] },
    bound(x, z) { return [Math.max(-W / 2 + 0.6, Math.min(W / 2 - 0.6, x)), Math.max(BACK + 0.65, Math.min(D / 2 - 0.3, z))]; },
    spawn: { x: 2.6, z: 2.6, ry: -Math.PI / 2 },
    onEnter(r) {
      mode = /grow/.test(r) ? 'grow' : /record/.test(r) ? 'record' : /share/.test(r) ? 'share' : 'room';
      if (r === 'demo-all') mode = ['grow', 'record', 'share'].indexOf(V.roomMode) >= 0 ? V.roomMode : 'room';
      ui.classList.toggle('mode-grow', mode === 'grow');
      ui.classList.toggle('mode-record', mode === 'record');
      ui.classList.toggle('mode-share', mode === 'share');
      V.el.classList.toggle('v3-share', mode === 'share');        // 공유 화면에서도 위쪽 '← 마을' 막대는 보이게
      V.hideBoriTag = false;
      this.cam.clampX = mode === 'grow' ? [-0.2, 0.2] : [-1.2, 1.2];       // 닮아 가기: 창가·보리·책상이 한 화면에
      ui.classList.toggle('mode-room', mode === 'room');
      V.el.querySelector('.v3d-top b').textContent = { grow: '닮아 가는 보리', record: '보리의 하루', share: '스토리 공유' }[mode] || '보리의 방';
      this.tip = { grow: '기록을 올려 보세요', record: '영상으로 남겨요', share: '스티커를 붙여요' }[mode] || '탭해서 둘러봐요';
      V.el.querySelector('.v3d-tip').textContent = V.demoOn ? '자동 재생 중' : this.tip;
      hop = null; tiltLoop = 0; busy = false; closePop(); hideCompare();
      $('.v3g-sheet').hidden = true; $('.v3g-card').hidden = true; $('.v3g-status').hidden = true; focusRing.hidden = true; focus = null;
      cushion.visible = !!V.look.cushion;
      tvOn = mode === 'room' || !!V.look.tilt;
      decoOn = false; $('.v3r-deco').classList.remove('on'); $('.v3r-deco').textContent = '🎨 꾸미기';
      using = null; moving = null; showSpots(false); syncItem(); ui.classList.remove('placing');
      $('.v3r-hint').classList.remove('gone');
      placeOnly = r === 'demo-all' && V.roomMode === 'place';
      if (mode === 'room' && item && V.look.boughtSpot < 0) {
        $('.v3r-hint').textContent = '새로 온 물건을 탭해서 자리를 골라요';
        V.bori.position.set(ARRIVE.x + 1.75, 0, ARRIVE.z + 0.35); V.heading = -Math.PI / 2 - 0.25;   // 물건 오른쪽에 서서 바라봄 (물건을 가리지 않게)
        ui.classList.add('placing');                                  // 다른 패널 숨김 (물건·보리를 가리지 않게)
        setTimeout(() => { if (item && V.look.boughtSpot < 0 && V.S && V.S.scene === scene) { const f = new THREE.Vector3(ARRIVE.x + 0.55, 0.2, ARRIVE.z + 1.0); f.free = true; V.camFocus = f; V.camZoom = 0.62; } }, 120);   // 들어오자마자 새 물건 쪽으로 다가감
      }
      if (mode === 'record' || mode === 'share') {
        tvOn = false;
        V.bori.position.set(0.1, 0, -1.6); V.heading = -2.2;          // 방석 가까이에서 시작 (걷는 시간 줄임)
        this.ready = rec.enter(mode) || Promise.resolve();
      }
      if (mode === 'grow') {
        recs = doneCount();
        V.bori.position.set(DESK.x - 1.15, 0, DESK.z + 0.2); V.heading = -0.6;
        renderGauge();
      }
    },
    onLeave() { V.el.classList.remove('v3-share'); },
    onWalk() { V.bori.userData.tilt = 0; tiltLoop = 0; hop = null; },
    /* 자동 재생용 */
    startPlace, placeAt, get item() { return item; }, spotMarks, get placeOnly() { return placeOnly; },
    openSheet, upload, showCompare, resetGrow, climbTower, openAlbum, openLetter, closePop, setSeason, moveDeco, decos, frames, mail, tower, album,
    get mode() { return mode; }, rec, V
  };
  return ctxSelf;
}

/* 닮아 가기 자동 재생: 기록 5개를 올리며 보리가 바뀌는 과정 → 처음 보리와 비교 (약 20초) */
async function growDemo(T, ctx) {
  const D = DEMO_GROW, ui = ctx.ui;
  ctx.resetGrow();
  T.mark('@start');
  T.caption('사진·영상을 올리면,<small>우리 아이의 특징이 캐릭터에 쌓여요</small>');
  if (!await T.wait(D.intro)) return;
  T.caption('');
  T.mark('시작 안내');
  for (let i = 0; i < NF; i++) {
    T.press(ui.querySelector('.v3g-up')); ctx.openSheet();
    if (!await T.wait(D.open)) return;
    const thumb = ui.querySelectorAll('[data-s]')[[1, 0, 2, 4][i]];
    T.press(thumb);
    if (!await T.wait(D.pick)) return;
    await ctx.upload(thumb);
    if (!T.alive()) return;
    T.mark('특징 ' + (i + 1));
  }
  T.press(ui.querySelector('.v3g-up')); ctx.showCompare();
  if (!await T.wait(D.final)) return;
  T.mark('비교');
}
/* 상점에서 이어짐: 데려온 물건 탭 → 자리 고르기 → 보리가 사용 (약 8초) */
async function placeDemo(T, ctx) {
  const D = DEMO_PLACE;
  T.mark('방: 도착');
  T.caption('마을 속 우리 집에 바로 놓여요<small>실물은 우리 집으로 배송 (일부 상품)</small>');
  if (!await T.wait(D.intro)) return;
  T.mark('방: 새 물건 보기');
  if (!ctx.item) return;
  T.tapAt(ctx.item, 0.4); ctx.startPlace();
  if (!await T.wait(D.open)) return;
  T.caption('');
  T.tapAt(ctx.spotMarks[0].g, 0);
  if (!await T.wait(D.pick)) return;
  T.mark('방: 자리 고르기');
  await Promise.race([ctx.placeAt(0), T.wait(D.use)]);
  T.mark('방: 옮기기·사용');
  if (!await T.wait(D.outro)) return;
}
/* 내 방 자동 재생: 캣타워 → 액자 앨범 → 씰룩 편지 → 겨울 → 꾸미기 (약 14초) */
async function roomDemo(T, ctx) {
  const D = DEMO_ROOM, ui = ctx.ui;
  T.caption('보리의 방 — 나무 오두막');
  if (!await T.wait(D.intro)) return;
  T.caption('');
  T.tapAt(ctx.tower, 1.4);
  await Promise.race([new Promise(r => ctx.climbTower(r)), T.wait(D.climb)]);
  if (!await T.wait(600)) return;
  T.tapAt(ctx.frames[1], 0); ctx.openAlbum();
  if (!await T.wait(D.frame)) return;
  T.tapEl(ui.querySelector('.v3r-x'));
  if (!await T.wait(400)) return;
  T.tapAt(ctx.mail, 1.1); ctx.openLetter();
  if (!await T.wait(D.mail)) return;
  T.tapEl(ui.querySelector('.v3r-x'));
  if (!await T.wait(400)) return;
  T.tapEl(ui.querySelector('[data-season="winter"]'));
  if (!await T.wait(D.season)) return;
  T.tapEl(ui.querySelector('.v3r-deco'));
  if (!await T.wait(500)) return;
  T.tapAt(ctx.decos[0], 0.1); ctx.moveDeco(ctx.decos[0]);
  if (!await T.wait(700)) return;
  T.tapAt(ctx.decos[2], 0.4); ctx.moveDeco(ctx.decos[2]);
  if (!await T.wait(D.deco - 1200)) return;
  T.tapEl(ui.querySelector('.v3r-deco'));
  T.tapEl(ui.querySelector('[data-season="spring"]'));
}

registerScene({
  id: 'room', routes: ['myroom3d', 'grow3d', 'record3d', 'share3d', 'demo-myroom3d', 'demo-grow3d', 'demo-record3d', 'demo-share3d'], title: '보리의 방', tip: '탭해서 둘러봐요', back: { place: 'home' }, build,
  demo(T, ctx, r) {
    if (ctx.mode === 'record') return recordDemo(T, ctx);
    if (ctx.mode === 'share') return ctx.ready.then(() => shareDemo(T, ctx));
    return (ctx.mode === 'grow' ? growDemo : ctx.placeOnly ? placeDemo : roomDemo)(T, ctx);
  }
});
export { growDemo, roomDemo, placeDemo };
