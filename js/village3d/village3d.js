/* 3D 씰룩 마을 — 공용 엔진 (렌더러 1개 · 보리 1마리 · 장면 여러 개)
   기존 앱(app.js) 코드는 건드리지 않음: 해시가 3D 장면 주소일 때만 폰 화면 위에 이 레이어를 덮음.
   장면: 마을(#village3d) + 실내(#theater3d · #grow3d · #myroom3d · #entrance3d · #shop3d)
   각 장면은 registerScene({ id, routes, title, back, build(V), demo(T) }) 로 붙음. 장면끼리 보리(외형 상태 포함)를 함께 씀. */
import * as THREE from '../../lib/three/three.module.min.js';
import { buildIsland, groundY, colliders, skyTexture, WALK_R } from './world.js';
import { makeCat, animateCat, applyLook, setPose } from './characters.js';
import { C } from './palette3d.js';

const route = () => location.hash.replace('#', '');
/* 디자인 통일 2: 준호 앱(SEALOOK ON)에서 들어왔을 때 (?from=on)
   - 마을 장면의 뒤로가기가 "← 앱으로" 가 되고, 2D 앱의 상태 표시줄(9:41)을 숨김
   - 준호 앱 안의 iframe 이면: 나갈 때 부모에게 알림 → 부모가 반대 전환 (같은 주소)
   - 따로 열린 주소면: 이쪽에서도 들어올 때·나갈 때 동그란 전환을 하고 링크로 이동 (다른 주소) */
export const FROM_APP = new URLSearchParams(location.search).get('from') === 'on';
const IN_FRAME = window.parent !== window;
const APP_URL = 'https://kimmh2142.github.io/-AX-_to_-/';      // 준호 앱 미리보기 주소 (내 Fork, feature/village-entry)
const SCENES = {};
export function registerScene(def) { SCENES[def.id] = def; }

let V = null;          // 엔진 상태 (처음 열 때 한 번 만듦)
let running = false;

/* ---------------- 보리 외형 상태 (모든 장면 공유, 새로고침해도 유지) ---------------- */
const LOOK_KEY = 'sealook.v3d.look';
function defaultLook() { return { stripes: false, cushion: false, belly: false, eyes: false, tilt: false, tag: null, tagLine: '', traits: [], bought: null, boughtSpot: -1, album: [], stickers: [] }; }   // album: 영상으로 남긴 '보리의 하루', stickers: 공유 스티커   // bought: 상점에서 데려온 물건(내 방에 놓임)
function loadLook() {
  try { return Object.assign(defaultLook(), JSON.parse(sessionStorage.getItem(LOOK_KEY)) || {}, { eyes: false }); } catch (e) { return defaultLook(); }   // 눈 색 특징은 뺌(3차)
}
export function setLook(patch) {
  Object.assign(V.look, patch);
  try { sessionStorage.setItem(LOOK_KEY, JSON.stringify(V.look)); } catch (e) {}
  applyLook(V.bori, V.look);
  updateBoriTag();
  lookListeners.forEach(fn => fn(V.look));
}
export function resetLook(keepTag) {
  const keep = keepTag ? { tag: V.look.tag, tagLine: V.look.tagLine, traits: V.look.traits, bought: V.look.bought, boughtSpot: V.look.boughtSpot, album: V.look.album, stickers: V.look.stickers } : {};
  V.look = Object.assign(defaultLook(), keep);
  setLook({});
}
const lookListeners = [];
export function onLook(fn) { lookListeners.push(fn); }

/* ---------------- 레이어(DOM) ---------------- */
function buildDom() {
  const phone = document.getElementById('phone');
  const el = document.createElement('div');
  el.className = 'v3d'; el.id = 'v3d'; el.hidden = true;
  el.innerHTML =
    '<canvas tabindex="0" aria-label="3D 씰룩 마을"></canvas>' +
    '<div class="v3d-sky" aria-hidden="true"></div><div class="v3d-vig" aria-hidden="true"></div>' +                // 디자인 통일 3: 화면 위 하늘·오로라 (카메라가 내려다봐서 3D 하늘이 안 보이는 자리)
    '<div class="v3d-labels" data-for="village"></div>' +
    '<div class="v3d-me"></div>' +
    '<div class="v3d-top"><button class="v3d-back" type="button">← 지도</button><b>3D 씰룩 마을</b><span class="v3d-tip">탭한 곳으로 걸어가요</span></div>' +
    '<div class="v3d-hint">땅을 탭하거나 WASD·방향키로 걸어요</div>' +
    '<button class="v3d-enter" type="button" hidden></button>' +
    '<div class="v3d-caption gone"></div>' +
    '<span class="v3d-proto">시연용 프로토타입</span>' +
    '<div class="v3d-fade"></div>';
  phone.appendChild(el);
  el.querySelector('.v3d-back').addEventListener('click', () => {
    if (FROM_APP && !(V.S && V.S.def.back)) { leaveToApp(); return; }
    if (V.demoOn) return;
    const b = V.S && V.S.def.back;
    if (!b) { location.hash = 'map'; return; }
    goVillage(b.place);
  });
  return el;
}
/* 동그랗게 열리고 닫히는 전환 (따로 열린 주소일 때만, iframe 이면 부모가 함) */
function irisCap(text) {
  const c = document.createElement('div');
  c.className = 'sl-iris-cap'; c.textContent = text;
  document.getElementById('phone').appendChild(c);
  setTimeout(() => c.remove(), 1500);
}
export function leaveToApp() {
  V.demoRun++; V.demoOn = false; V.input = false; caption('');
  if (IN_FRAME) { try { window.parent.postMessage({ sealook: 'leave-village' }, location.origin); } catch (e) {} return; }
  V.el.classList.remove('sl-iris-in'); V.el.classList.add('sl-iris-out');
  irisCap('SEALOOK ON으로 돌아가는 중…');
  setTimeout(() => { location.href = APP_URL + '#from-village'; }, 1400);
}
/* 실내 → 마을의 그 장소 앞으로 */
export function goVillage(placeId) {
  try { sessionStorage.setItem('sealook.v3d.from', placeId || ''); } catch (e) {}
  fadeTo('village3d');
}
export function fadeTo(hash) {
  const f = V.el.querySelector('.v3d-fade');
  V.input = false;
  f.classList.add('on');
  setTimeout(() => {
    location.hash = hash;
    setTimeout(() => { f.classList.remove('on'); }, 260);
  }, 420);
}

/* ---------------- 엔진 ---------------- */
function init() {
  const el = buildDom();
  const canvas = el.querySelector('canvas');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    el.insertAdjacentHTML('beforeend', '<div class="v3d-err">이 기기에서는 3D 화면(WebGL)을 열 수 없어요.<br>지도 화면으로 둘러봐 주세요.</div>');
    V = { el, broken: true };
    return V;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;          // 건물·가구 그림자는 장면을 열 때 한 번만 계산 (캐릭터는 발밑 그림자)
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;

  const camera = new THREE.PerspectiveCamera(52, 390 / 844, 0.1, 300);

  /* 보리: 주황 고양이 + 청록 목도리 (모든 장면에서 같은 보리) */
  const bori = makeCat({ body: C('bori-body'), belly: C('bori-belly'), stripe: C('bori-stripe'), scarf: C('bori-scarf'), ownEyes: true });

  /* 탭한 곳 표시 */
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.55, 28), new THREE.MeshBasicMaterial({ color: C('tap-marker'), transparent: true, opacity: 0.001 }));
  marker.rotation.x = -Math.PI / 2;

  V = {
    el, renderer, camera, bori, marker,
    target: null, keys: {}, heading: Math.PI, speed: 4.2, lift: 0, liftCur: 0,
    camYaw: Math.PI, camPos: new THREE.Vector3(), camLook: new THREE.Vector3(),
    onArrive: null, t: 0, input: true, look: loadLook(), ctx: {}, S: null, demoRun: 0,
    say, caption, sparkle, tapFx, tapEl
  };
  window.__v3d = V;                        // 점검·녹화 확인용 (콘솔에서 상태 보기)
  if (FROM_APP) {
    document.body.classList.add('sl-app');
    if (!IN_FRAME) { el.classList.add('sl-iris-in'); irisCap('씰룩 마을로 들어가는 중…'); setTimeout(() => el.classList.remove('sl-iris-in'), 1600); V.introPending = true; }
    /* 앱 화면 안(iframe)에서는 앱이 원형 전환을 시작할 때 알려 줌 → 그때 위에서 광장으로 내려옴 */
    window.addEventListener('message', e => { if (e.origin === location.origin && e.data && e.data.sealook === 'iris') introCam(); });
  }
  applyLook(bori, V.look);
  buildBoriTag();
  /* "처음부터"(기존 앱 버튼)를 누르면 보리 외형도 처음으로 */
  document.addEventListener('click', e => {
    if (e.target.closest && e.target.closest('[data-act="reset"]')) { resetLook(false); try { sessionStorage.removeItem('sealook.v3d.from'); } catch (er) {} }
  }, true);

  resize();
  new ResizeObserver(resize).observe(el);
  bindInput();
  return V;
}

/* 마을 장면 (1~4단계) */
function buildVillage() {
  const scene = new THREE.Scene();
  scene.background = skyTexture();
  scene.fog = new THREE.Fog(C('fog'), 32, 105);                // 디자인 통일 3: 멀수록 하늘색으로 옅어짐 (전: 55~120)
  scene.add(new THREE.HemisphereLight(C('light-sky'), C('light-ground'), 1.85));   // 푸른 보조광 (전: 밝은 하늘색 1.6)
  const sun = new THREE.DirectionalLight(C('sun'), 2.4);
  sun.position.set(14, 26, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 80 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const island = buildIsland(scene);
  const ext = [{ update: (dt, t) => island.update(t) }];
  /* places3d · npcs3d · demo3d 가 붙는 자리 (예전 구조 그대로: V.scene / V.ext) */
  V.scene = scene; V.ext = ext; V.island = island;
  const ctx = {
    scene, ext, colliders, groundY,
    layer: V.el.querySelector('.v3d-labels[data-for="village"]'),
    cam: { dist: 16, h: 14, ahead: 4.5, lookY: 0.4, fov: 52, follow: true },
    bound(x, z) { const r = Math.hypot(x, z); return r > WALK_R ? [x * WALK_R / r, z * WALK_R / r] : [x, z]; },
    spawn: { x: 0, z: 8.5, ry: Math.PI }
  };
  listeners.init.forEach(fn => fn(V));
  return ctx;
}
registerScene({
  id: 'village', routes: ['village3d', 'demo-village3d', 'demo-arrive3d'], title: '3D 씰룩 마을', tip: '탭한 곳으로 걸어가요', back: null,
  build: buildVillage,
  demo: T => (route() === 'demo-arrive3d' && V.arriveDemo ? V.arriveDemo(T) : V.villageDemo ? V.villageDemo(T) : Promise.resolve())   // demo-arrive3d: 준호 앱에서 들어와 광장 도착 (arrive3d.js)
});

function ensureCtx(id) {
  if (!V.ctx[id]) {
    const def = SCENES[id];
    const ctx = def.build(V);
    ctx.def = def;
    ctx.ext = ctx.ext || [];
    ctx.colliders = ctx.colliders || [];
    ctx.groundY = ctx.groundY || (() => 0);
    if (!ctx.layer) {
      ctx.layer = document.createElement('div');
      ctx.layer.className = 'v3d-labels'; ctx.layer.dataset.for = id;
      V.el.insertBefore(ctx.layer, V.el.querySelector('.v3d-me'));
    }
    if (ctx.ui) V.el.insertBefore(ctx.ui, V.el.querySelector('.v3d-caption'));
    V.ctx[id] = ctx;
  }
  return V.ctx[id];
}

/* 장면 바꾸기: 보리·표시를 옮기고, 카메라를 바로 맞춤 */
export function switchTo(id, r) {
  const ctx = ensureCtx(id);
  const prev = V.S;
  if (prev && prev !== ctx && prev.onLeave) prev.onLeave();
  V.S = ctx;
  V.el.dataset.scene = id;
  ctx.scene.add(V.bori); ctx.scene.add(V.marker);
  for (const k in V.ctx) {
    const c = V.ctx[k];
    c.layer.hidden = c !== ctx;
    if (c.ui) c.ui.hidden = c !== ctx;
  }
  const def = ctx.def;
  V.el.querySelector('.v3d-top b').textContent = def.title;
  V.el.querySelector('.v3d-tip').textContent = V.demoOn ? '자동 재생 중' : (def.tip || '');
  const back = V.el.querySelector('.v3d-back'), toApp = FROM_APP && !def.back;
  back.textContent = def.back ? '← 마을' : toApp ? '← 앱으로' : '← 지도';
  back.classList.toggle('app', toApp);
  V.camera.fov = ctx.cam.fov || 52; V.camera.updateProjectionMatrix();
  /* 공통 초기화 */
  V.target = null; V.path = []; V.keys = {}; V.onArrive = null; V.camOverride = null; V.camZoom = 1; V.camFocus = null; V.hideBoriTag = false; V.capBottom = 0; ctx.tip = null;
  V.lift = 0; V.liftCur = 0; V.speed = 4.2; V.arriveLoose = false;
  setPose(V.bori, null); V.bori.userData.tilt = 0;
  V.marker.material.opacity = 0.001;   // 0 이면 three 가 그리지 않아 첫 걷기 때 셰이더를 만드느라 2초 멈춤 → 아주 옅게 늘 그려 둠 (5차)
  if (V.boriBubble) { V.boriBubble.remove(); V.boriBubble = null; }
  caption('');
  const sp = ctx.spawn;
  V.bori.position.set(sp.x, 0, sp.z); V.bori.rotation.y = sp.ry; V.heading = sp.ry;
  if (ctx.onEnter) ctx.onEnter(r);
  snap();
  V.shadowFrames = 3;
  /* 앱에서 들어올 때: 위쪽 시점에서 한 번 미리 그려 둠 → 내려오는 카메라가 처음 보는 물체 준비(셰이더·텍스처)로 멈추지 않게 (미리 불러 둘 때 숨은 채로) */
  if (FROM_APP && id === 'village' && !V.introWarm) {
    V.introWarm = true;
    V.camera.position.copy(INTRO_FROM); V.camera.lookAt(INTRO_LOOK);
    V.renderer.compile(ctx.scene, V.camera); V.renderer.render(ctx.scene, V.camera);
    snap();
  }
  if (V.introPending && id === 'village') { V.introPending = false; introCam(); }
}

/* 들어가는 카메라 (디자인 통일 3-5): 지도 일러스트처럼 높고 비스듬한 시점에서 시작해 1.5초 동안 광장 쪽 평소 시점으로 내려옴.
   마을 장면에서만, 보리·자막·자동 재생 시간은 건드리지 않음(카메라만) */
const INTRO_FROM = new THREE.Vector3(0, 34, 30), INTRO_LOOK = new THREE.Vector3(0, 0, -2);
export function introCam(ms = 1500) {
  if (!V.S || V.S.def.id !== 'village') return;
  let el = 0;                                   // 실제로 그린 프레임 시간만 셈 (셰이더 준비로 멈춘 프레임은 1/30초까지만)
  const fn = dt => {
    if (dt > 0) el += Math.min(dt, 1 / 30) * 1000;     // 첫 프레임 dt 가 음수일 수 있음
    const k = Math.min(1, el / ms), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    camGoal(goalPos, goalLook);
    V.camPos.lerpVectors(INTRO_FROM, goalPos, e); V.camLook.lerpVectors(INTRO_LOOK, goalLook, e);
    V.camera.position.copy(V.camPos); V.camera.lookAt(V.camLook);
    if (k >= 1 && V.camOverride === fn) V.camOverride = null;
  };
  V.camOverride = fn; fn();
}
/* 보리·카메라를 지금 자리로 바로 맞춤 (장면 열 때) */
export function snap() {
  V.liftCur = V.lift;
  V.bori.position.y = V.S.groundY(V.bori.position.x, V.bori.position.z) + V.lift;
  V.bori.rotation.y = V.heading;
  V.camYaw = V.S.cam.follow ? V.bori.rotation.y : V.S.cam.yaw;
  camGoal(V.camPos, V.camLook);
  V.camera.position.copy(V.camPos);
  V.camera.lookAt(V.camLook);
}

function resize() {
  if (!V || !V.renderer) return;
  const w = V.el.clientWidth || 390, h = V.el.clientHeight || 844;
  V.renderer.setSize(w, h, false);
  V.camera.aspect = w / h;
  V.camera.updateProjectionMatrix();
  V.shadowFrames = 3;
}

/* ---------------- 입력: 탭으로 걷기 + WASD/방향키 ---------------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
export function rayAt(clientX, clientY) {
  const r = V.renderer.domElement.getBoundingClientRect();
  ndc.set((clientX - r.left) / r.width * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, V.camera);
  return ray;
}
function bindInput() {
  const cv = V.renderer.domElement;
  let down = null;
  cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; cv.focus({ preventScroll: true }); });
  cv.addEventListener('pointerup', e => {
    if (!down || !V.input) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved > 10) return;
    const r = rayAt(e.clientX, e.clientY);
    for (const ext of V.S.ext) if (ext.pick && ext.pick(r)) return;   // 건물·가구 등을 눌렀으면 그쪽에서 처리
    const p = new THREE.Vector3();
    if (r.ray.intersectPlane(groundPlane, p)) walkTo(p.x, p.z);
  });
  window.addEventListener('keydown', e => {
    if (!running || !V.input) return;
    const k = keyDir(e.key);
    if (!k) return;
    e.preventDefault();
    V.keys[k] = true; V.target = null;
  });
  window.addEventListener('keyup', e => { const k = keyDir(e.key); if (k) V.keys[k] = false; });
}
function keyDir(key) {
  return ({ w: 'f', W: 'f', ArrowUp: 'f', s: 'b', S: 'b', ArrowDown: 'b', a: 'l', A: 'l', ArrowLeft: 'l', d: 'r', D: 'r', ArrowRight: 'r' })[key];
}
export function walkTo(x, z, onArrive) {
  [x, z] = V.S.bound(x, z);
  for (const c of V.S.colliders) {                    // 목표가 가구 안쪽이면 가장자리로 (닿지 못해 헤매지 않게)
    const ox = x - c.x, oz = z - c.z, d = Math.hypot(ox, oz), min = c.r + 0.6;
    if (c.r > 0 && d < min) { if (d < 1e-4) x = c.x + min; else { x = c.x + ox / d * min; z = c.z + oz / d * min; } }
  }
  [x, z] = V.S.bound(x, z);
  V.path = planPath(V.bori.position.x, V.bori.position.z, x, z);
  V.target = V.path.shift();
  V.onArrive = onArrive || null;
  V.marker.position.set(x, V.S.groundY(x, z) + 0.05, z);
  V.marker.material.opacity = 0.9;
  V.marker.scale.setScalar(1);
  V.lift = 0;
  hideHint();
}
/* 아주 단순한 길 찾기: 직선이 큰 장애물(분수·건물)을 지나가면 옆으로 돌아가는 중간 지점을 넣음 */
function planPath(sx, sz, tx, tz) {
  const pts = [];
  let cx = sx, cz = sz;
  for (let guard = 0; guard < 4; guard++) {
    let hit = null, ht = 1;
    for (const c of V.S.colliders) {
      if (c.r < 0.95) continue;
      const vx = tx - cx, vz = tz - cz, L2 = vx * vx + vz * vz || 1;
      const t = Math.max(0, Math.min(1, ((c.x - cx) * vx + (c.z - cz) * vz) / L2));
      const px = cx + vx * t, pz = cz + vz * t;
      if (Math.hypot(px - c.x, pz - c.z) < c.r + 0.5 && t > 0.02 && t < 0.98 && t < ht) { hit = c; ht = t; }
    }
    if (!hit) break;
    const vx = tx - cx, vz = tz - cz, L = Math.hypot(vx, vz) || 1;
    let nx = -vz / L, nz = vx / L;                                   // 진행 방향의 옆
    const px = cx + vx * ht, pz = cz + vz * ht;
    if ((px - hit.x) * nx + (pz - hit.z) * nz < 0) { nx = -nx; nz = -nz; }
    const off = hit.r + (V.S.detour || 1.3);
    const [wx, wz] = V.S.bound(hit.x + nx * off, hit.z + nz * off);
    pts.push(new THREE.Vector3(wx, 0, wz));
    cx = wx; cz = wz;
  }
  pts.push(new THREE.Vector3(tx, 0, tz));
  return pts;
}
function hideHint() {
  V.el.querySelectorAll('.v3d-hint').forEach(h => h.classList.add('gone'));
  if (V.S && V.S.onWalk) V.S.onWalk();
}

/* ---------------- 이동·충돌 ---------------- */
const tmp = new THREE.Vector3();
function moveBori(dt) {
  const b = V.bori;
  let dx = 0, dz = 0;
  const kf = (V.keys.f ? 1 : 0) - (V.keys.b ? 1 : 0), kr = (V.keys.r ? 1 : 0) - (V.keys.l ? 1 : 0);
  if (kf || kr) {                                     // 카메라 기준 방향
    const fx = Math.sin(V.camYaw), fz = Math.cos(V.camYaw);
    dx = fx * kf - fz * kr; dz = fz * kf + fx * kr;
    V.lift = 0;
    hideHint();
  } else if (V.target) {
    tmp.subVectors(V.target, b.position); tmp.y = 0;
    const d = tmp.length();
    if (d < 0.25 && V.path && V.path.length) {          // 돌아가는 길의 중간 지점 도착 → 다음 지점
      V.target = V.path.shift();
    } else if (d < 0.25) {
      V.target = null;
      const cb = V.onArrive; V.onArrive = null;
      if (cb) cb();
    } else { dx = tmp.x / d; dz = tmp.z / d; }
  }
  const len = Math.hypot(dx, dz);
  let moving = 0;
  if (len > 0.01) {
    dx /= len; dz /= len;
    const step = V.speed * dt;
    let nx = b.position.x + dx * step, nz = b.position.z + dz * step;
    for (const c of V.S.colliders) {                   // 원 충돌: 밖으로 밀어냄 → 벽을 따라 미끄러짐
      const ox = nx - c.x, oz = nz - c.z, d = Math.hypot(ox, oz), min = c.r + 0.55;
      if (d < min && d > 0.0001) { nx = c.x + ox / d * min; nz = c.z + oz / d * min; }
    }
    [nx, nz] = V.S.bound(nx, nz);
    const realStep = Math.hypot(nx - b.position.x, nz - b.position.z);
    if (V.target && realStep < step * 0.15) {           // 막혀서 못 가면 멈춤
      V.stuck = (V.stuck || 0) + dt;
      if (V.stuck > 0.6) {                              // 막혔으면 도착한 것으로 (다음 동작이 타임아웃까지 기다리지 않게)
        const end = V.path && V.path.length ? V.path[V.path.length - 1] : V.target;
        const near = Math.hypot(end.x - b.position.x, end.z - b.position.z) < 1.6;
        V.target = null; V.path = []; V.stuck = 0; const cb = V.onArrive; V.onArrive = null; if (cb && (V.arriveLoose || near)) cb();
      }
    } else V.stuck = 0;
    b.position.x = nx; b.position.z = nz;
    V.heading = Math.atan2(dx, dz);
    moving = 1;
  }
  V.liftCur += (V.lift - V.liftCur) * Math.min(1, dt * 7);
  b.position.y = V.S.groundY(b.position.x, b.position.z) + V.liftCur;
  let dh = V.heading - b.rotation.y;
  dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  b.rotation.y += dh * Math.min(1, dt * 8);
  return moving;
}
/* 보리가 바라볼 방향 */
export function face(yaw) { V.heading = yaw; }
export function faceTo(x, z) { V.heading = Math.atan2(x - V.bori.position.x, z - V.bori.position.z); }

/* ---------------- 카메라: 보리 뒤 위쪽, 부드럽게 따라감 ----------------
   마을: 걷는 방향 뒤로 천천히 돌아감 / 실내: 방향 고정(앞이 트인 방을 내려다봄) */
function camGoal(out, look) {
  const c = V.S.cam, z = V.camZoom || 1;
  const f = V.camFocus || V.bori.position;
  const free = (z < 0.95 && !V.camFocus) || (V.camFocus && V.camFocus.free);   // 가까이 보기 중엔 카메라 범위 제한 없이 (camFocus.free: 그 물체를 가운데로)
  const ax = c.clampX && !free ? Math.max(c.clampX[0], Math.min(c.clampX[1], f.x)) : f.x;
  const az = c.clampZ && !free ? Math.max(c.clampZ[0], Math.min(c.clampZ[1], f.z)) : f.z;
  const ahead = c.ahead * z, fy = V.camFocus ? f.y : 0;
  look.set(ax + Math.sin(V.camYaw) * ahead, fy + c.lookY, az + Math.cos(V.camYaw) * ahead);
  out.set(ax - Math.sin(V.camYaw) * c.dist * z, fy + c.lookY + (c.h - c.lookY) * z, az - Math.cos(V.camYaw) * c.dist * z);
}
const goalPos = new THREE.Vector3(), goalLook = new THREE.Vector3();
function updateCamera(dt, moving) {
  if (V.camOverride) { V.camOverride(dt); return; }
  if (V.S.cam.follow && moving) {                     // 걷는 방향 뒤로 천천히 돌아감
    let d = V.heading - V.camYaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    V.camYaw += d * Math.min(1, dt * 1.4);
  } else if (!V.S.cam.follow) V.camYaw = V.S.cam.yaw;
  camGoal(goalPos, goalLook);
  const k = 1 - Math.exp(-dt * (V.camFocus ? 2.6 : 4));
  V.camPos.lerp(goalPos, k);
  V.camLook.lerp(goalLook, 1 - Math.exp(-dt * 6));
  V.camera.position.copy(V.camPos);
  V.camera.lookAt(V.camLook);
}

/* ---------------- 화면 위 글자(이름표·말풍선) ---------------- */
const proj = new THREE.Vector3();
export function toScreen(v3, out) {
  proj.copy(v3).project(V.camera);
  const w = V.el.clientWidth, h = V.el.clientHeight;
  out.x = (proj.x + 1) / 2 * w; out.y = (1 - proj.y) / 2 * h; out.visible = proj.z < 1 && proj.z > -1;
  return out;
}
/* 캐릭터 머리 위에 DOM 요소 붙이기 (화면 밖으로 잘리지 않게) */
const tagSp = { x: 0, y: 0, visible: false }, tagV = new THREE.Vector3();
export function placeTag(el, obj, h, dy, minY) {
  obj.getWorldPosition(tagV);
  tagV.y += h * obj.scale.y;
  toScreen(tagV, tagSp);
  if (!tagSp.visible) { el.style.opacity = 0; return; }
  const hw = (el.offsetWidth || 60) / 2 + 6, W = V.el.clientWidth;
  el.style.opacity = '';
  const x = Math.min(W - hw, Math.max(hw, tagSp.x));
  let y = tagSp.y - (dy || 0);
  if (minY && y < minY) y = minY;
  el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-100%)';
}
/* 보리 이름표 (+ 태그 번호) · 말풍선 */
let boriTag = null;
function buildBoriTag() {
  boriTag = document.createElement('div');
  boriTag.className = 'v3d-name me';
  V.el.querySelector('.v3d-me').appendChild(boriTag);
  updateBoriTag();
}
function updateBoriTag() {
  if (!boriTag) return;
  boriTag.innerHTML = '보리' + (V.look.tag ? ' <span class="v3d-tagno">' + V.look.tag + '</span>' : '');
}
function boriHeadH() { const p = V.bori.userData.pose; return p === 'belly' ? 1.7 : p === 'lie' ? 1.95 : 2.4; }
function say(text, ms) {
  if (V.boriBubble) V.boriBubble.remove();
  const b = document.createElement('div');
  b.className = 'v3d-bubble'; b.textContent = text;
  V.el.querySelector('.v3d-me').appendChild(b); V.boriBubble = b;
  setTimeout(() => { if (V.boriBubble === b) { b.remove(); V.boriBubble = null; } }, ms || 2400);
}
/* 자막 자리: 기본은 아래 150px. 보리를 가리면 → 맨 아래(버튼이 없을 때) → 보리 머리 위 순서로 비켜 감 (모양은 같음) */
const capHead = new THREE.Vector3(), capSp = { x: 0, y: 0 }, capSp2 = { x: 0, y: 0 };
function placeCaption() {
  const c = V.el.querySelector('.v3d-caption');
  if (c.classList.contains('gone')) return;
  const H = V.el.clientHeight, h = c.offsetHeight || 60;
  capHead.copy(V.bori.position); capHead.y += boriHeadH() + 0.35; toScreen(capHead, capSp);
  capHead.copy(V.bori.position); toScreen(capHead, capSp2);
  const top = capSp.y - 8, bot = capSp2.y + 14;                    // 이름표부터 발끝까지
  const hits = (y0, y1) => y1 > top && y0 < bot;
  const blocked = (y0, y1) => [...V.el.querySelectorAll('.v3d-ui:not([hidden]) button, .v3d-ui:not([hidden]) .v3d-btn')].some(e => { if (!e.offsetParent) return false; const r = e.getBoundingClientRect(), b = V.el.getBoundingClientRect(), s = b.width / (V.el.offsetWidth || b.width); const ry0 = (r.top - b.top) / s, ry1 = (r.bottom - b.top) / s; return ry1 > y0 && ry0 < y1 && getComputedStyle(e).opacity !== '0'; });
  let y = H - (V.capBottom || 150) - h;                              // capBottom: 장면이 아래쪽을 많이 쓸 때 (스티커 서랍 등)
  if (!V.capBottom && hits(y, y + h)) {
    const low = H - 34 - h;                                          // 맨 아래 (시연용 표시 위)
    if (!hits(low, low + h) && !blocked(low, low + h)) y = low;
    else y = Math.max(118, top - h - 10);
  }
  c.style.top = y.toFixed(0) + 'px'; c.style.bottom = 'auto';
}
function caption(text) {
  const c = V.el.querySelector('.v3d-caption');
  if (!text) { c.classList.add('gone'); return; }
  c.innerHTML = text; c.classList.remove('gone');            // 내부 문구만 씀 (<small> 로 둘째 줄)
}
/* 누르는 곳 표시 (녹화용: 마우스 커서 없이도 누른 것처럼) */
function tapFx(x, y) {
  const d = document.createElement('div');
  d.className = 'v3d-tap';
  d.style.left = x + 'px'; d.style.top = y + 'px';
  V.el.appendChild(d);
  setTimeout(() => d.remove(), 750);
}
function tapEl(el) {
  if (!el) return;
  const a = el.getBoundingClientRect(), b = V.el.getBoundingClientRect(), s = b.width / (V.el.offsetWidth || b.width);
  tapFx((a.left + a.width / 2 - b.left) / s, (a.top + a.height / 2 - b.top) / s);
  el.classList.add('v3d-pressed');
  setTimeout(() => { el.classList.remove('v3d-pressed'); el.click(); }, 180);
}
/* 반짝 효과 (캐릭터 주변) */
export function sparkle(obj, h, n) {
  const layer = V.el.querySelector('.v3d-me');
  const sp = { x: 0, y: 0 }, v = new THREE.Vector3();
  obj.getWorldPosition(v); v.y += (h == null ? 1.2 : h);
  toScreen(v, sp);
  n = n || 12;
  for (let i = 0; i < n; i++) {
    const s = document.createElement('div');
    s.className = 'v3d-spark'; s.textContent = ['✨', '⭐', '✦'][i % 3];
    const a = i / n * Math.PI * 2, r = 46 + Math.random() * 40;
    s.style.left = sp.x + 'px'; s.style.top = sp.y + 'px';
    s.style.setProperty('--dx', (Math.cos(a) * r).toFixed(0) + 'px');
    s.style.setProperty('--dy', (Math.sin(a) * r - 20).toFixed(0) + 'px');
    s.style.animationDelay = (i * 0.03) + 's';
    layer.appendChild(s);
    setTimeout(() => s.remove(), 1400);
  }
}

/* ---------------- 루프 ---------------- */
let last = 0;
function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0.016);
  last = now;
  V.t += dt;
  const S = V.S;
  if (!S) return;
  const moving = moveBori(dt);
  animateCat(V.bori, dt, moving, V.t);
  if (V.marker.material.opacity > 0.001) {
    V.marker.material.opacity = Math.max(0.001, V.marker.material.opacity - dt * (V.target ? 0.3 : 1.6));
    V.marker.scale.setScalar(1 + Math.sin(V.t * 6) * 0.08);
  }
  for (const ext of S.ext) ext.update && ext.update(dt, V.t, moving);
  updateCamera(dt, moving);
  if (V.shadowFrames > 0) { V.shadowFrames--; V.renderer.shadowMap.needsUpdate = true; }   // 열린 직후 몇 프레임만 그림자 계산
  V.renderer.render(S.scene, V.camera);
  V.frameNo = (V.frameNo || 0) + 1;
  if (V.captureNext) { const cb = V.captureNext; V.captureNext = null; cb(V.renderer.domElement); }   // 방금 그린 화면 캡처 (영상 썸네일)
  for (const ext of S.ext) ext.afterRender && ext.afterRender();
  boriTag.hidden = !!V.hideBoriTag;
  if (!V.hideBoriTag) placeTag(boriTag, V.bori, boriHeadH(), 0);
  if (V.boriBubble) placeTag(V.boriBubble, V.bori, boriHeadH(), 24);
  placeCaption();
}

/* ---------------- 열고 닫기 ---------------- */
const listeners = { open: [], init: [] };
export function onInit(fn) { listeners.init.push(fn); }       // 마을 장면이 만들어질 때 (places3d·npcs3d·demo3d)
export function onOpen(fn) { listeners.open.push(fn); }       // 마을 장면이 열릴 때
export function api() { return V; }

let runAllFn = null;
export function onRunAll(fn) { runAllFn = fn; }          // #demo-all (demoall3d.js)
function routeInfo(r) {
  if (r === 'demo-all') return { all: true };
  for (const id in SCENES) if (SCENES[id].routes.indexOf(r) >= 0) return { id, demo: r.indexOf('demo-') === 0 };
  return null;
}

/* 자동 재생 도구 (장면별 demo(T) 에 넘겨 줌). 주소가 바뀌면 alive() 가 false → 재생 중단 */
function demoTools(id, chained) {
  const alive = () => id === V.demoRun;
  return {
    chained, alive,
    /* 단계별 실제 시간 기록 (점검용: 콘솔에서 __v3d.demoMarks) */
    mark(label) { if (!alive()) return; if (!V.demoMarks || label === '@start') V.demoMarks = []; V.demoMarks.push({ label, t: Math.round(performance.now()) }); },
    wait: ms => new Promise(r => setTimeout(() => r(alive()), ms)),
    tap: tapFx,
    tapEl: el => { if (alive()) tapEl(el); },
    press(el) {                                     // 누르는 모습만 (클릭은 하지 않음)
      if (!alive() || !el) return;
      const a = el.getBoundingClientRect(), b = V.el.getBoundingClientRect(), s = b.width / (V.el.offsetWidth || b.width);
      tapFx((a.left + a.width / 2 - b.left) / s, (a.top + a.height / 2 - b.top) / s);
      el.classList.add('v3d-pressed'); setTimeout(() => el.classList.remove('v3d-pressed'), 180);
    },
    say, caption,
    /* 땅을 누르는 것처럼 보이게 한 뒤 걸어감 (도착을 기다림, 너무 오래 걸리면 넘어감) */
    walk(x, z, maxMs, onArrive) {
      if (!alive()) return Promise.resolve(false);
      const sp = { x: 0, y: 0 }; toScreen(new THREE.Vector3(x, 0, z), sp);
      if (sp.x > 10 && sp.x < V.el.clientWidth - 10 && sp.y > 120 && sp.y < V.el.clientHeight - 40) tapFx(sp.x, sp.y);
      V.arriveLoose = true;
      return Promise.race([new Promise(r => walkTo(x, z, r)), new Promise(r => setTimeout(r, maxMs || 9000))])
        .then(() => { V.arriveLoose = false; if (onArrive && alive()) onArrive(); return alive(); });
    },
    /* 3D 물체를 누르는 것처럼 (화면 위치에 탭 표시) */
    tapAt(obj, h) {
      const sp = { x: 0, y: 0 }, v = new THREE.Vector3();
      obj.getWorldPosition(v); v.y += h || 0;
      toScreen(v, sp); tapFx(sp.x, sp.y);
    }
  };
}
/* 장면을 처음 그릴 때(셰이더 준비) 화면이 잠깐 멈춤 → 실제로 몇 프레임 그려진 뒤에 자동 재생 시작 (멈춘 동안 시간이 흘러가 버리지 않게) */
/* 5차: rAF 횟수가 아니라 '실제로 그려진 프레임'이 n번 연달아 빠르게(<200ms) 지나갈 때까지 (첫 그리기 멈춤이 재생 시작 뒤로 밀리던 문제) */
function nextFrames(n) {
  return new Promise(r => {
    const t0 = performance.now(); let ok = 0, no = V.frameNo || 0, lt = t0;
    const f = () => {
      const now = performance.now();
      if ((V.frameNo || 0) !== no) { ok = now - lt < 200 ? ok + 1 : 0; lt = now; no = V.frameNo; }
      if (ok >= n || now - t0 > 9000) r(); else requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
}
function runSceneDemo(id, T) {
  const def = SCENES[id];
  return nextFrames(4).then(() => def.demo ? def.demo(T, V.ctx[id]) : undefined);
}
/* #demo-all 에서 장면을 바꿔 가며 재생 */
export function demoScene(id, T) {
  if (!T.alive()) return Promise.resolve(false);
  const f = V.el.querySelector('.v3d-fade');
  f.classList.add('on');
  return T.wait(450).then(ok => {
    if (!ok) return false;
    switchTo(id, 'demo-all');
    if (id === 'village') listeners.open.forEach(fn => fn('demo-all'));
    setTimeout(() => f.classList.remove('on'), 120);
    return runSceneDemo(id, T).then(() => T.alive());
  });
}

function sync() {
  const r = route();
  const info = routeInfo(r);
  if (info && !V) init();
  if (V) V.el.hidden = !info;
  updateChip(r);
  if (!info || !V || V.broken) { running = false; if (V && !V.broken) { V.demoRun++; V.demoOn = false; } return; }
  V.demoRun++;
  V.demoOn = !!(info.demo || info.all);
  V.el.classList.toggle('demo', V.demoOn);
  V.input = !V.demoOn;
  if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
  if (info.all) {
    if (runAllFn) runAllFn(demoTools(V.demoRun, true));
    return;
  }
  switchTo(info.id, r);
  if (info.id === 'village') listeners.open.forEach(fn => fn(r));
  if (info.demo) {
    const T = demoTools(V.demoRun, false);
    runSceneDemo(info.id, T).then(() => {
      if (!T.alive()) return;
      V.demoOn = false; V.input = true; V.el.classList.remove('demo');
      V.el.querySelector('.v3d-tip').textContent = V.S.tip || V.S.def.tip || '';
    });
  }
}

/* 지도(#map)에서만 오른쪽 위에 "3D 마을" 버튼 (기존 지도 코드는 그대로) */
function updateChip(r) {
  const phone = document.getElementById('phone');
  let chip = document.getElementById('v3dChip');
  if (r === 'map') {
    if (!chip) {
      chip = document.createElement('a');
      chip.id = 'v3dChip'; chip.className = 'v3d-chip'; chip.href = '#village3d';
      chip.textContent = '🧊 3D 마을 걷기';
      phone.appendChild(chip);
    }
  } else if (chip) chip.remove();
}

export function start() {
  window.addEventListener('hashchange', sync);
  sync();
}
export { say, caption, tapFx, tapEl, setPose };
