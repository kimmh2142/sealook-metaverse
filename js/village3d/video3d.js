/* 발표 영상용 3D 진행 (준호 앱 Fork 의 #demo-video · #demo-beam 이 iframe 안에서 단계별로 부름)
   - 기존 장면 코드와 #demo-all 은 그대로 두고, 장면마다 이미 있는 동작(ctx 함수)을 짧은 순서로 이어 씀
   - 부모(앱)가 window.__v3dVideo.단계() 를 부르면 그 단계가 끝날 때 Promise 가 풀림
   - 시간 값은 아래 VIDEO 설정에서만 조절 */
import * as THREE from '../../lib/three/three.module.min.js';
import { api, switchTo, say, caption, tapFx, tapEl, toScreen, walkTo, setLook, resetLook, sparkle, setPose, faceTo } from './village3d.js';
import { GROW_STEP } from './room3d.js';
import { DEMO_REC, DEMO_SHARE, recordDemo, shareDemo } from './record3d.js';
import { C } from './palette3d.js';

/* ---- 시간 설정 (ms) ---- */
export const VIDEO = {
  fade: 420,                                                   // 장면 사이 하얀 전환
  entrance: { walk: 700, look: 300, pick: 300, answer: 330, make: 200, tag: 2250, card: 1200 },   // 02 입구 태그 등록 (사진 올리기 1초·로딩 1.3초는 입구 장면 값)
  toPlaza: { press: 250 },                                     // 03 입구 → 광장 (하얀 전환, 다시 '들어가기' 없음)
  plaza: { walk: 2600, say: 1800, hold: 2500 },                // 03 광장: 보리가 분수 쪽으로 몇 걸음 + 인사 + 이웃들 보기
  cinema: { sit: 2600, react: 750, after: 1500 },              // 04 극장: 앉기 → 반응 3번
  shop: { panel: 1300, pick: 800, done: 1500 },                // 05 상점: 추천 → 고르기 → 데려가기(건네기 2.3초) → 완료 카드
  home: { look: 700, open: 650, use: 3900, after: 250 },       // 06 우리 집: 새 물건 보기 → 자리 → 놓기·사용
  grow: { open: 150, pick: 150, step: { upload: 200, card: 1500, change: 1000 }, compare: 3000 },   // 07 닮아 가기: 특징 4개 × 2.5초 + 비교 3초
  rec: { behave: 1100, press: 300, fly: 800, card: 800 },      // 08 영상으로 남기기 (녹화 자체는 3.6초 고정)
  share: { intro: 350, sticker: 600, drag: 500, rotate: 350, post: 450, sheet: 700, done: 1300 },   // 09 스티커 공유
  beam: { dim: 700, fly: 900, beamOn: 600, play: 2400, crouch: 800, pounce: 550, after: 1800 }   // 확장: 빔 놀이
};

let V = null, run = 0;
const ready = () => { V = api(); return V && V.frameNo > 3; };

/* 장면 demo(T) 와 같은 모양의 도구 (영상 단계 하나 = run 하나) */
function tools() {
  const id = ++run;
  const alive = () => id === run;
  return {
    chained: true, alive,
    mark() {},
    wait: ms => new Promise(r => setTimeout(() => r(alive()), ms)),
    tap: tapFx,
    tapEl: el => { if (alive() && el) tapEl(el); },
    press(el) {
      if (!alive() || !el) return;
      const a = el.getBoundingClientRect(), b = V.el.getBoundingClientRect(), s = b.width / (V.el.offsetWidth || b.width);
      tapFx((a.left + a.width / 2 - b.left) / s, (a.top + a.height / 2 - b.top) / s);
      el.classList.add('v3d-pressed'); setTimeout(() => el.classList.remove('v3d-pressed'), 180);
    },
    say, caption,
    walk(x, z, maxMs) {
      const sp = { x: 0, y: 0 }; toScreen(new THREE.Vector3(x, 0, z), sp);
      if (sp.x > 10 && sp.x < V.el.clientWidth - 10 && sp.y > 120 && sp.y < V.el.clientHeight - 40) tapFx(sp.x, sp.y);
      V.arriveLoose = true;
      return Promise.race([new Promise(r => walkTo(x, z, r)), new Promise(r => setTimeout(r, maxMs || 6000))]).then(() => { V.arriveLoose = false; return alive(); });
    },
    tapAt(obj, h) {
      const sp = { x: 0, y: 0 }, v = new THREE.Vector3();
      obj.getWorldPosition(v); v.y += h || 0; toScreen(v, sp); tapFx(sp.x, sp.y);
    }
  };
}
/* 영상 중엔 사람이 누르지 않음 · 위쪽 막대는 '자동 재생 중' 대신 장면 안내 */
function hold() {
  V.demoRun++;                                   // 돌고 있던 다른 자동 재생은 멈춤
  V.demoOn = true; V.input = false;
  V.el.classList.add('demo');
}
function tipBack() { const t = V.el.querySelector('.v3d-tip'); if (t && V.S) t.textContent = V.S.tip || V.S.def.tip || ''; }
/* 하얀 전환으로 장면 바꾸기 (route 는 장면 onEnter 에 넘어가는 값) */
function goScene(id, route, T) {
  const f = V.el.querySelector('.v3d-fade');
  f.classList.add('on');
  return T.wait(VIDEO.fade).then(ok => {
    if (!ok) return false;
    switchTo(id, route); hold(); tipBack();
    setTimeout(() => f.classList.remove('on'), 120);
    return T.wait(160);
  });
}
/* 처음 그릴 때 멈추지 않게: 숨은 채로 장면을 모두 한 번씩 그려 둠 (셰이더·텍스처 준비) */
const ROUTE = { village: 'village3d', theater: 'theater3d', shop: 'shop3d', room: 'myroom3d', entrance: 'entrance3d' };
function prewarm() {
  const cur = V.S && V.S.def.id;
  for (const [id, r] of [['village', 'village3d'], ['theater', 'theater3d'], ['shop', 'shop3d'], ['room', 'myroom3d'], ['entrance', 'entrance3d']]) {
    try { switchTo(id, r); V.renderer.compile(V.S.scene, V.camera); V.renderer.render(V.S.scene, V.camera); } catch (e) { console.warn('[video] prewarm', id, e); }
  }
  switchTo(cur || 'village', ROUTE[cur] || 'village3d');
}

const steps = {
  /* 준비: 처음 보리(특징 없음) + 앱에서 받은 태그 #0317 + 성향 (상점 추천이 스크래처) */
  async prepare(opts = {}) {
    hold();
    resetLook(false);
    if (!opts.fresh) setLook({ tag: '#0317', tagLine: '높은 곳을 좋아하는 밤의 우다다, 다정한 탐험가', traits: ['높은 곳이 좋아요', '밤에 우다다', '먼저 다가가요'] });   // fresh: 태그는 입구에서 새로 받음
    Object.assign(GROW_STEP, VIDEO.grow.step);
    Object.assign(DEMO_REC, VIDEO.rec);
    Object.assign(DEMO_SHARE, VIDEO.share);
    if (!opts.noWarm) prewarm();
    V.input = false;
    return true;
  },
  /* 02 입구(앱에서 '마을 입구 · 태그 등록' 탭 → 원형 전환으로 들어온 곳): 부스 → 사진 → 질문 3개 → #0317 태그 → 태그 카드
     답은 '높은 곳이 좋아요 · 밤에 우다다 · 먼저 다가가요' → 상점 추천 첫 번째가 물범 스크래처 */
  async entrance() {
    const T = tools(), D = VIDEO.entrance, ctx = V.ctx.entrance;
    hold(); tipBack();
    V.bori.position.set(0.85, 0, -0.65); V.heading = V.bori.rotation.y = Math.PI;
    T.tapAt(ctx.booth, 1.2);
    await T.walk(0.85, -1.5, D.walk);
    if (!T.alive()) return false;
    if (ctx.step !== 'photo') ctx.show('photo');
    if (!await T.wait(D.look)) return false;
    const ph = ctx.panel.querySelector('[data-p="0"]');
    T.press(ph); ctx.pickPhoto(ph);
    if (!await T.wait(D.pick + 1000 + 150)) return false;           // 사진 올리는 중 1초 (입구 장면 값)
    if (ctx.step !== 'q') ctx.show('q');
    for (const [q, a] of [[0, 2], [1, 0], [2, 1]]) {
      T.tapEl(ctx.panel.querySelector('[data-q="' + q + '"][data-a="' + a + '"]'));
      if (!await T.wait(D.answer)) return false;
    }
    T.tapEl(ctx.panel.querySelector('.v3e-make'));
    if (!await T.wait(D.make + D.tag)) return false;                // 로딩 1.3초 → 태그가 날아와 달림
    return T.wait(D.card);
  },
  /* 03 입구 → 광장: 태그 카드의 '마을로 가기' → 하얀 전환으로 바로 광장 (앱의 '들어가기' 다시 없음) */
  async toPlaza() {
    const T = tools();
    const go = V.ctx.entrance.panel.querySelector('.v3e-go');
    T.press(go);
    await T.wait(VIDEO.toPlaza.press);
    return goScene('village', 'village3d', T);
  },
  /* 03 광장: 위에서 내려온 뒤 보리가 분수 쪽으로 걸으며 이웃에게 인사 */
  async plaza() {
    const T = tools(); hold(); tipBack();
    V.speed = 3.2;
    const w = T.walk(1.6, 4.2, VIDEO.plaza.walk);
    await T.wait(500);
    T.say('이웃들 안녕! 👋', VIDEO.plaza.say);
    await w; V.speed = 4.2;
    faceTo(0, 0);
    return T.wait(VIDEO.plaza.hold);
  },
  /* 04 극장으로 (앱 '상영작 고르기' 시트는 부모가 이 위에 띄움) */
  async cinemaEnter() {
    const T = tools();
    return goScene('theater', 'theater3d', T);
  },
  async cinemaSit() {
    const T = tools(), ctx = V.ctx.theater, D = VIDEO.cinema;
    T.tapAt(ctx.myCushion, 0.2);
    await Promise.race([new Promise(r => ctx.sitDown(r)), T.wait(D.sit)]);
    if (!T.alive()) return false;
    for (const i of [0, 1, 2]) {
      T.tapEl(ctx.ui.querySelector('[data-r="' + i + '"]'));
      if (!await T.wait(D.react)) return false;
    }
    return T.wait(D.after);
  },
  /* 05 상점: 성향 추천 → 물범 스크래처 → 데려가기 → 완료 카드 */
  async shop() {
    const T = tools(), D = VIDEO.shop;
    if (!await goScene('shop', 'shop3d', T)) return false;
    const ctx = V.ctx.shop;
    ctx.startAtCounter(); ctx.openPanel();
    if (!await T.wait(D.panel)) return false;
    T.tapEl(ctx.panel.querySelector('[data-c="scratcher"]'));
    ctx.pickCard('scratcher');
    if (!await T.wait(D.pick)) return false;
    T.tapEl(ctx.panel.querySelector('.v3s-take'));
    await new Promise(r => { const t0 = performance.now(); (function f() { if (!ctx.done.hidden || performance.now() - t0 > 4000) r(); else requestAnimationFrame(f); })(); });
    return T.wait(D.done);
  },
  /* 06 우리 집: 완료 카드 '우리 집에 가 보기' → 방에 새 물건 → 자리 고르기 → 보리가 사용 */
  async home() {
    const T = tools(), D = VIDEO.home;
    T.press(V.ctx.shop.done.querySelector('.v3s-home'));
    await T.wait(250);
    V.roomMode = 'place';
    if (!await goScene('room', 'demo-all', T)) return false;      // 'demo-all' + place = 놓기·사용만 (room3d 그대로)
    const ctx = V.ctx.room;
    T.caption('마을 속 우리 집에 바로 놓여요');
    if (!await T.wait(D.look)) return false;
    if (!ctx.item) return true;
    T.tapAt(ctx.item, 0.4); ctx.startPlace();
    if (!await T.wait(D.open)) return false;
    T.caption('');
    T.tapAt(ctx.spotMarks[0].g, 0);
    await Promise.race([ctx.placeAt(0), T.wait(D.use)]);
    return T.wait(D.after);
  },
  /* 07 닮아 가기: 같은 방(스크래처 그대로)에서 기록 4개 → 비교 */
  async grow() {
    const T = tools(), D = VIDEO.grow;
    V.roomMode = 'grow';
    if (!await goScene('room', 'demo-all', T)) return false;
    const ctx = V.ctx.room, ui = ctx.ui;
    ctx.resetGrow();
    for (let i = 0; i < 4; i++) {
      T.press(ui.querySelector('.v3g-up')); ctx.openSheet();
      if (!await T.wait(D.open)) return false;
      const thumb = ui.querySelectorAll('[data-s]')[[1, 0, 2, 4][i]];
      T.press(thumb);
      if (!await T.wait(D.pick)) return false;
      await ctx.upload(thumb);
      if (!T.alive()) return false;
    }
    T.press(ui.querySelector('.v3g-up')); ctx.showCompare();
    return T.wait(D.compare);
  },
  /* 08 같은 방 창가 방석: 배 뒤집고 눕기 → 영상으로 남기기 → 앨범 */
  async record() {
    const T = tools();
    V.roomMode = 'record';
    if (!await goScene('room', 'demo-all', T)) return false;
    const ctx = V.ctx.room;
    await recordDemo(T, ctx);
    const a = (V.look.album || [])[0];
    return { ok: T.alive(), thumb: a && a.thumb, line: a && a.line };
  },
  /* 09 앱 앨범에서 고른 방금 영상 → 씰룩 스티커 공유 (부모가 숨겨 둔 채 먼저 열고, 보이게 한 뒤 share) */
  async shareOpen() {
    const T = tools();
    V.roomMode = 'share';
    switchTo('room', 'demo-all'); hold(); tipBack();
    await (V.ctx.room.ready || Promise.resolve());
    return T.wait(100);
  },
  async share() {
    const T = tools();
    await shareDemo(T, V.ctx.room);
    return T.alive();
  },

  /* ---- 확장: 빔 놀이 (저녁 조명의 우리 집) ---- */
  async beamPrepare() {
    hold();
    resetLook(false);
    setLook({ tag: '#0317', stripes: true, cushion: true, belly: true, tilt: true });
    V.roomMode = 'room';
    switchTo('room', 'demo-all'); hold(); tipBack();
    buildBeam();
    V.renderer.compile(V.S.scene, V.camera);
    return true;
  },
  async beam() {
    const T = tools(), D = VIDEO.beam, B = beamKit;
    B.evening(true);
    V.el.querySelector('.v3d-top b').textContent = '저녁, 보리의 방';
    const ui = V.ctx.room.ui; ui.classList.add('placing');                 // 방 패널은 숨김 (바닥이 잘 보이게)
    V.bori.position.set(-1.25, 0, 1.0); V.heading = 2.0; V.bori.rotation.y = 2.0;
    const f = new THREE.Vector3(-0.1, 0.2, 0.75); f.free = true; V.camFocus = f; V.camZoom = 0.7;
    if (!await T.wait(D.dim)) return false;
    /* 폰 속 물고기가 빛줄기를 타고 프로젝터로 */
    await B.flyFish(D.fly);
    B.beamOn(D.beamOn);
    T.caption('바닥에 씰룩 물고기가 나타났어요');
    if (!await T.wait(D.beamOn)) return false;
    B.fishOn();
    faceTo(B.fishes[0].pos.x, B.fishes[0].pos.z);
    if (!await T.wait(D.play)) return false;
    T.caption('');
    /* 자세를 낮췄다가 → 덮침 */
    setPose(V.bori, 'lie'); faceTo(B.fishes[0].pos.x, B.fishes[0].pos.z);
    B.fishes[0].hold = true;
    if (!await T.wait(D.crouch)) return false;
    setPose(V.bori, null);
    await B.pounce(V.bori, B.fishes[0], D.pounce);
    B.catchFish(B.fishes[0]);
    sparkle(V.bori, 0.6, 14);
    T.say('잡았다! 🐟', 1800);
    B.wag(D.after);
    return T.wait(D.after);
  }
};

/* ---- 빔 놀이 소품 (영상 전용, 방 장면에 덧붙임) ---- */
const beamKit = { fishes: [] };
function fishTexture(main, fin) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = fin; g.beginPath(); g.moveTo(18, 32); g.lineTo(2, 12); g.lineTo(2, 52); g.closePath(); g.fill();          // 꼬리
  g.fillStyle = main; g.beginPath(); g.ellipse(64, 32, 46, 22, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = fin; g.lineWidth = 6; g.stroke();
  g.fillStyle = fin; g.beginPath(); g.arc(92, 26, 6, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function buildBeam() {
  const scene = V.ctx.room.scene || V.S.scene, B = beamKit;
  if (B.built) return;
  B.built = true;
  const g = new THREE.Group(); scene.add(g); B.group = g;
  /* 선반(책상) 위 작은 빔프로젝터 */
  const P = new THREE.Vector3(3.1, 1.32, -1.25);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 0.4), new THREE.MeshStandardMaterial({ color: C('ill-awning-white'), roughness: 0.5 }));
  body.position.copy(P); body.castShadow = true; g.add(body);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 16), new THREE.MeshStandardMaterial({ color: C('ill-shadow'), emissive: C('ill-lamp'), emissiveIntensity: 0 }));
  lens.rotation.z = Math.PI / 2; lens.position.set(P.x - 0.27, P.y, P.z + 0.05); g.add(lens);
  B.lens = lens; B.P = lens.position.clone();
  /* 바닥 투사 영역 (어두운 원) */
  const C0 = new THREE.Vector3(0.55, 0.015, 0.55), R = 1.25;
  const disk = new THREE.Mesh(new THREE.CircleGeometry(R, 48), new THREE.MeshBasicMaterial({ color: C('ill-shadow'), transparent: true, opacity: 0, depthWrite: false }));
  disk.rotation.x = -Math.PI / 2; disk.position.copy(C0); g.add(disk);
  const ring = new THREE.Mesh(new THREE.RingGeometry(R - 0.04, R, 64), new THREE.MeshBasicMaterial({ color: C('ill-lamp'), transparent: true, opacity: 0, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(C0.x, 0.02, C0.z); g.add(ring);
  B.disk = disk; B.ring = ring; B.C = C0; B.R = R;
  /* 빛줄기 (렌즈 → 원) */
  const dir = new THREE.Vector3().subVectors(C0, B.P), L = dir.length();
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.06, R, L, 40, 1, true), new THREE.MeshBasicMaterial({ color: C('ill-lamp'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  cone.position.copy(B.P).addScaledVector(dir, 0.5);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
  g.add(cone); B.cone = cone;
  /* 파란 물고기 2마리 (노란 지느러미, 고대비) */
  const tex = fishTexture('#2f6bff', '#ffd23f');
  B.fishes = [[-0.45, 0.25], [0.5, -0.4]].map(([dx, dz], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.48), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(C0.x + dx, 0.03, C0.z + dz); g.add(m);
    return { m, pos: m.position, ang: i ? 2.4 : 0.3, state: 'freeze', t: 0, dur: 0.5 + i * 0.3, hold: false, gone: false, to: null };
  });
  /* 매 프레임 */
  V.ctx.room.ext.push({ update(dt, t) { beamTick(dt, t); } });
}
function beamTick(dt, t) {
  const B = beamKit;
  if (!B.on) return;
  B.fishes.forEach(f => {
    if (f.gone) return;
    f.t += dt;
    if (f.hold) { f.m.rotation.z = -f.ang + Math.sin(t * 22) * 0.06; return; }
    if (f.state === 'freeze' && f.t > f.dur) { f.state = 'wiggle'; f.t = 0; f.dur = 0.6; }
    else if (f.state === 'wiggle' && f.t > f.dur) {          // 휙: 원 안의 새 자리로
      f.state = 'dart'; f.t = 0; f.dur = 0.32;
      const a = Math.random() * Math.PI * 2, r = Math.random() * (B.R - 0.35);
      f.from = f.pos.clone(); f.to = new THREE.Vector3(B.C.x + Math.cos(a) * r, 0.03, B.C.z + Math.sin(a) * r);
      f.ang = Math.atan2(-(f.to.z - f.from.z), f.to.x - f.from.x);
    } else if (f.state === 'dart') {
      const k = Math.min(1, f.t / f.dur), e = 1 - Math.pow(1 - k, 3);
      f.pos.lerpVectors(f.from, f.to, e);
      if (k >= 1) { f.state = 'freeze'; f.t = 0; f.dur = 0.45 + Math.random() * 0.4; }
    }
    const wig = f.state === 'wiggle' ? Math.sin(t * 30) * 0.22 : f.state === 'dart' ? Math.sin(t * 40) * 0.08 : 0;
    f.m.rotation.z = f.ang + wig;
  });
}
function tween(ms, fn, done) {
  const t0 = performance.now();
  (function f() { const k = Math.min(1, (performance.now() - t0) / ms); fn(k); if (k < 1) requestAnimationFrame(f); else if (done) done(); })();
}
beamKit.evening = on => {
  const sc = V.ctx.room.scene || V.S.scene;
  sc.traverse(o => {
    if (o.isHemisphereLight || o.isDirectionalLight) {
      if (o.userData.i0 == null) o.userData.i0 = o.intensity;
      const target = on ? o.userData.i0 * (o.isHemisphereLight ? 0.34 : 0.22) : o.userData.i0;
      const from = o.intensity; tween(700, k => { o.intensity = from + (target - from) * k; });
    }
  });
  if (sc.background && sc.background.isColor) { const c0 = sc.background.clone(), c1 = new THREE.Color(C('ill-shadow')); tween(700, k => sc.background.copy(c0).lerp(c1, k * 0.85)); }
};
/* 앱(폰) 쪽 아래에서 물고기가 날아 올라 렌즈로 */
beamKit.flyFish = ms => new Promise(res => {
  const el = document.createElement('div');
  el.textContent = '🐟'; el.style.cssText = 'position:absolute;z-index:30;font-size:34px;left:0;top:0;pointer-events:none;filter:drop-shadow(0 0 10px ' + C('ill-lamp') + ')';
  V.el.appendChild(el);
  const sp = { x: 0, y: 0 }; toScreen(beamKit.P, sp);
  const W = V.el.clientWidth, H = V.el.clientHeight, x0 = W / 2, y0 = H - 40;
  tween(ms, k => {
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const x = x0 + (sp.x - x0) * e, y = y0 + (sp.y - y0) * e - Math.sin(k * Math.PI) * 120;
    el.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) scale(' + (1.2 - 0.7 * e) + ')';
  }, () => { el.remove(); res(); });
});
beamKit.beamOn = ms => {
  const B = beamKit; B.on = true;
  tween(ms, k => { B.cone.material.opacity = 0.16 * k; B.disk.material.opacity = 0.82 * k; B.ring.material.opacity = 0.5 * k; B.lens.material.emissiveIntensity = 2 * k; });
};
beamKit.fishOn = () => { beamKit.fishes.forEach(f => tween(300, k => { f.m.material.opacity = k; })); };
beamKit.pounce = (cat, f, ms) => new Promise(res => {
  const from = cat.position.clone(), to = new THREE.Vector3(f.pos.x - 0.25, 0, f.pos.z + 0.1);
  tween(ms, k => { const e = 1 - Math.pow(1 - k, 2); cat.position.lerpVectors(from, to, e); V.lift = Math.sin(k * Math.PI) * 0.55; }, () => { V.lift = 0; res(); });
});
beamKit.catchFish = f => { f.gone = true; tween(260, k => { f.m.material.opacity = 1 - k; f.m.scale.setScalar(1 + k * 0.8); }); };
beamKit.wag = ms => {                                    // 꼬리 흔들기 + 작게 통통
  const b = V.bori, tail = b.userData.tail;
  tween(ms, k => { if (tail) tail.rotation.x = Math.sin(k * 40) * 0.5; V.lift = Math.abs(Math.sin(k * Math.PI * 3)) * 0.12 * (1 - k); }, () => { V.lift = 0; if (tail) tail.rotation.x = 0; });
};

window.__v3dVideo = {
  VIDEO,
  ready,
  run(name, arg) {
    if (!ready()) return Promise.resolve(false);
    try { return Promise.resolve(steps[name](arg)); } catch (e) { console.error('[video]', name, e); return Promise.resolve(false); }
  }
};
