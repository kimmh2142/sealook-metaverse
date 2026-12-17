/* 3D 씰룩 마을 — #village3d (걸어 다니기) · #demo-village3d (자동 재생)
   기존 앱(app.js) 코드는 건드리지 않음: 해시가 위 두 개일 때만 폰 화면 위에 이 레이어를 덮고,
   "들어가기"를 누르면 location.hash 를 기존 화면(#theater 등)으로 바꿔서 넘겨 줌. */
import * as THREE from '../../lib/three/three.module.min.js';
import { buildIsland, groundY, colliders, skyTexture, WALK_R } from './world.js';
import { makeCat, animateCat } from './characters.js';

const ROUTES = ['village3d', 'demo-village3d'];
const route = () => location.hash.replace('#', '');

let V = null;          // 장면 상태 (처음 열 때 한 번 만듦)
let running = false;

/* ---------------- 레이어(DOM) ---------------- */
function buildDom() {
  const phone = document.getElementById('phone');
  const el = document.createElement('div');
  el.className = 'v3d'; el.id = 'v3d'; el.hidden = true;
  el.innerHTML =
    '<canvas tabindex="0" aria-label="3D 씰룩 마을"></canvas>' +
    '<div class="v3d-labels"></div>' +
    '<div class="v3d-top"><button class="v3d-back" type="button">← 지도</button><b>3D 씰룩 마을</b><span class="v3d-tip">탭한 곳으로 걸어가요</span></div>' +
    '<div class="v3d-hint">땅을 탭하거나 WASD·방향키로 걸어요</div>' +
    '<button class="v3d-enter" type="button" hidden></button>' +
    '<span class="v3d-proto">시연용 프로토타입</span>' +
    '<div class="v3d-fade"></div>';
  phone.appendChild(el);
  el.querySelector('.v3d-back').addEventListener('click', () => { location.hash = 'map'; });
  return el;
}

/* ---------------- 장면 ---------------- */
function init() {
  const el = buildDom();
  const canvas = el.querySelector('canvas');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    el.insertAdjacentHTML('beforeend', '<div class="v3d-err">이 기기에서는 3D 화면(WebGL)을 열 수 없어요.<br>지도 화면으로 둘러봐 주세요.</div>');
    return { el, broken: true };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.background = skyTexture();
  scene.fog = new THREE.Fog('#ffeef3', 55, 120);

  const camera = new THREE.PerspectiveCamera(52, 390 / 844, 0.1, 300);

  scene.add(new THREE.HemisphereLight('#e4f4ff', '#f3e2c4', 1.6));
  const sun = new THREE.DirectionalLight('#fff0dc', 2.4);
  sun.position.set(14, 26, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 80 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const island = buildIsland(scene);

  /* 보리: 주황 고양이 + 청록 목도리 */
  const bori = makeCat({ body: '#f4a450', belly: '#fff3e2', stripe: '#d9772f', scarf: '#2fb5ad' });
  bori.position.set(0, 0, 8.5);
  bori.rotation.y = Math.PI;              // 처음엔 광장(가운데) 쪽을 봄
  scene.add(bori);

  /* 탭한 곳 표시 */
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.55, 28), new THREE.MeshBasicMaterial({ color: '#ff8f7d', transparent: true, opacity: 0 }));
  marker.rotation.x = -Math.PI / 2;
  scene.add(marker);

  const state = {
    el, renderer, scene, camera, sun, island, bori, marker,
    target: null, keys: {}, heading: Math.PI, speed: 4.2,
    camYaw: Math.PI, camDist: 16, camH: 14, camPos: new THREE.Vector3(), camLook: new THREE.Vector3(),
    labels: [], onArrive: null, t: 0, demo: null, input: true,
    ext: []                                 // 다음 단계(건물·NPC·자동 재생)가 붙는 자리: { update(dt,t) }
  };
  V = state;
  window.__v3d = state;                    // 점검·녹화 확인용 (콘솔에서 상태 보기)
  listeners.init.forEach(fn => fn(V));
  /* 건물·나무 그림자는 움직이지 않으니 한 번만 계산 (캐릭터는 발밑 그림자) */
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  resize();
  new ResizeObserver(resize).observe(el);
  bindInput();
  snapCamera();
  return state;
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
function pickGround(clientX, clientY) {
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
    const r = pickGround(e.clientX, e.clientY);
    for (const ext of V.ext) if (ext.pick && ext.pick(r)) return;   // 건물 등을 눌렀으면 그쪽에서 처리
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
  const r = Math.hypot(x, z);
  if (r > WALK_R) { x *= WALK_R / r; z *= WALK_R / r; }
  V.path = planPath(V.bori.position.x, V.bori.position.z, x, z);
  V.target = V.path.shift();
  V.onArrive = onArrive || null;
  V.marker.position.set(x, groundY(x, z) + 0.05, z);
  V.marker.material.opacity = 0.9;
  V.marker.scale.setScalar(1);
  hideHint();
}
/* 아주 단순한 길 찾기: 직선이 큰 장애물(분수·건물)을 지나가면 옆으로 돌아가는 중간 지점을 넣음 */
function planPath(sx, sz, tx, tz) {
  const pts = [];
  let cx = sx, cz = sz;
  for (let guard = 0; guard < 4; guard++) {
    let hit = null, ht = 1;
    for (const c of colliders) {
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
    const off = hit.r + 1.3;
    const wx = hit.x + nx * off, wz = hit.z + nz * off;
    pts.push(new THREE.Vector3(wx, 0, wz));
    cx = wx; cz = wz;
  }
  pts.push(new THREE.Vector3(tx, 0, tz));
  return pts;
}
function hideHint() { const h = V.el.querySelector('.v3d-hint'); if (h) h.classList.add('gone'); }

/* ---------------- 이동·충돌 ---------------- */
const tmp = new THREE.Vector3();
function moveBori(dt) {
  const b = V.bori;
  let dx = 0, dz = 0;
  const kf = (V.keys.f ? 1 : 0) - (V.keys.b ? 1 : 0), kr = (V.keys.r ? 1 : 0) - (V.keys.l ? 1 : 0);
  if (kf || kr) {                                     // 카메라 기준 방향
    const fx = Math.sin(V.camYaw), fz = Math.cos(V.camYaw);
    dx = fx * kf - fz * kr; dz = fz * kf + fx * kr;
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
    for (const c of colliders) {                       // 원 충돌: 밖으로 밀어냄 → 벽을 따라 미끄러짐
      const ox = nx - c.x, oz = nz - c.z, d = Math.hypot(ox, oz), min = c.r + 0.55;
      if (d < min && d > 0.0001) { nx = c.x + ox / d * min; nz = c.z + oz / d * min; }
    }
    const r = Math.hypot(nx, nz);
    if (r > WALK_R) { nx *= WALK_R / r; nz *= WALK_R / r; }
    const realStep = Math.hypot(nx - b.position.x, nz - b.position.z);
    if (V.target && realStep < step * 0.15) {           // 막혀서 못 가면 멈춤
      V.stuck = (V.stuck || 0) + dt;
      if (V.stuck > 0.6) { V.target = null; V.stuck = 0; const cb = V.onArrive; V.onArrive = null; if (cb && V.arriveLoose) cb(); }
    } else V.stuck = 0;
    b.position.x = nx; b.position.z = nz;
    V.heading = Math.atan2(dx, dz);
    moving = 1;
  }
  b.position.y = groundY(b.position.x, b.position.z);
  let dh = V.heading - b.rotation.y;
  dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  b.rotation.y += dh * Math.min(1, dt * 10);
  return moving;
}

/* ---------------- 카메라: 보리 뒤 위쪽, 부드럽게 따라감 ---------------- */
function camGoal(out, look) {
  const b = V.bori.position;
  look.set(b.x + Math.sin(V.camYaw) * 4.5, b.y + 0.4, b.z + Math.cos(V.camYaw) * 4.5);   /* 보리보다 조금 앞을 봄 → 보리는 화면 아래쪽, 앞길이 보임 */
  out.set(b.x - Math.sin(V.camYaw) * V.camDist, b.y + V.camH, b.z - Math.cos(V.camYaw) * V.camDist);
}
function snapCamera() {
  V.camYaw = V.bori.rotation.y;
  camGoal(V.camPos, V.camLook);
  V.camera.position.copy(V.camPos);
  V.camera.lookAt(V.camLook);
}
const goalPos = new THREE.Vector3(), goalLook = new THREE.Vector3();
function updateCamera(dt, moving) {
  if (V.camOverride) { V.camOverride(dt); return; }
  if (moving) {                                       // 걷는 방향 뒤로 천천히 돌아감
    let d = V.heading - V.camYaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    V.camYaw += d * Math.min(1, dt * 1.4);
  }
  camGoal(goalPos, goalLook);
  const k = 1 - Math.exp(-dt * 4);
  V.camPos.lerp(goalPos, k);
  V.camLook.lerp(goalLook, 1 - Math.exp(-dt * 6));
  V.camera.position.copy(V.camPos);
  V.camera.lookAt(V.camLook);
}

/* ---------------- 화면 위 글자(이름표·말풍선) 위치 ---------------- */
const proj = new THREE.Vector3();
export function toScreen(v3, out) {
  proj.copy(v3).project(V.camera);
  const w = V.el.clientWidth, h = V.el.clientHeight;
  out.x = (proj.x + 1) / 2 * w; out.y = (1 - proj.y) / 2 * h; out.visible = proj.z < 1 && proj.z > -1;
  return out;
}

/* ---------------- 루프 ---------------- */
let last = 0;
function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0.016);
  last = now;
  V.t += dt;
  const moving = moveBori(dt);
  animateCat(V.bori, dt, moving, V.t);
  if (V.marker.material.opacity > 0) {
    V.marker.material.opacity = Math.max(0, V.marker.material.opacity - dt * (V.target ? 0.3 : 1.6));
    V.marker.scale.setScalar(1 + Math.sin(V.t * 6) * 0.08);
  }
  V.island.update(V.t);
  for (const ext of V.ext) ext.update && ext.update(dt, V.t, moving);
  updateCamera(dt, moving);
  if (V.shadowFrames > 0) { V.shadowFrames--; V.renderer.shadowMap.needsUpdate = true; }   // 열린 직후 몇 프레임만 그림자 계산
  V.renderer.render(V.scene, V.camera);
  for (const ext of V.ext) ext.afterRender && ext.afterRender();
}

/* ---------------- 열고 닫기 ---------------- */
const listeners = { open: [], init: [] };
export function onInit(fn) { listeners.init.push(fn); }
export function onOpen(fn) { listeners.open.push(fn); }
export function api() { return V; }

function sync() {
  const r = route();
  const show = ROUTES.indexOf(r) >= 0;
  if (show && !V) init();
  if (V) V.el.hidden = !show;
  updateChip(r);
  if (show && V && !V.broken) {
    V.keys = {};
    V.shadowFrames = 3;
    listeners.open.forEach(fn => fn(r));
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
  } else running = false;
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
