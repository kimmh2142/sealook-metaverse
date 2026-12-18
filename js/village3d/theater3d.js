/* 3D 실내① 바닷가 야외 극장 — #theater3d · #demo-theater3d
   나무 프레임 큰 스크린(물고기 떼 + 둥실 씰룩), 방석 3줄, 앉아 있는 이웃들. 보리는 빈 방석(반짝이)에 앉음.
   반응(👋🐚💙🎫)은 다른 아이를 향하지 않고, 머리 위에서 스크린 쪽으로 둥실 떠올라 사라짐.
   반응이 쌓이면 스크린 속 씰룩이 꼬리를 흔듦. */
import * as THREE from '../../lib/three/three.module.min.js';
import { registerScene, walkTo, face, placeTag, toScreen } from './village3d.js';
import { makeCat, animateCat, setPose } from './characters.js';
import { box, cyl, sphere, baseScene, sea, canvasTex, div, nameTag, bubble, mat } from './kit3d.js';
import { C, CA } from './palette3d.js';

/* ---- 자동 재생 시간 설정 (ms) ---- */
const DEMO = { intro: 1200, sit: 7000, between: 600, cheer: 2200, tab: 1600, outro: 1300 };

const SCREEN = { w: 6.4, h: 3.6, y: 3.0, z: -7 };
const CUSHIONS = [                     // [x, z, 색, 앉은 이웃]
  [-2.4, -2.2, C('thea-01'), '모카'], [0, -2.2, C('thea-02'), null], [2.4, -2.2, C('thea-03'), '설기'],
  [-3.2, -0.2, C('thea-04'), null], [-1.1, -0.2, C('thea-05'), '까미'], [1.1, -0.2, C('thea-06'), 'ME'], [3.2, -0.2, C('thea-02'), '루나'],
  [-2.4, 1.8, C('thea-03'), null], [0, 1.8, C('thea-01'), null], [2.4, 1.8, C('thea-04'), null]
];
const NEIGHBORS = {
  '모카': { body: C('thea-07'), belly: C('thea-08'), stripe: C('thea-09') },
  '설기': { body: C('thea-10'), belly: C('thea-11') },
  '까미': { body: C('thea-12'), belly: C('thea-13') },
  '루나': { body: C('thea-14'), belly: C('thea-15'), stripe: C('thea-16') }
};
const HALLS = [
  { id: 'sea', name: '씰룩관' },
  { id: 'play', name: '놀이관' },
  { id: 'premiere', name: '프리미어관' }
];
const REACTS = [['👋', '인사하기'], ['🐚', '조개'], ['💙', '하트'], ['🎫', '관람 티켓']];

function build(V) {
  const { scene } = baseScene({ fog: C('fog'), fogNear: 28, fogFar: 70, sunPos: [6, 14, 9], shadowR: 11 });
  const ext = [], colliders = [];
  const waves = sea(scene, 120, -0.45);

  /* 모래사장 + 나무 데크 */
  const sand = cyl(scene, 13, 14, 0.6, 40, C('sand'), 0, -0.3, 0); sand.castShadow = false;
  const deck = box(scene, 9.6, 0.12, 7.6, C('thea-17'), 0, 0.06, -0.2); deck.castShadow = false;
  for (let i = 1; i < 12; i++) { const l = box(scene, 0.03, 0.01, 7.6, C('thea-18'), -4.8 + i * 0.8, 0.125, -0.2); l.castShadow = false; }

  /* 나무 프레임 큰 스크린 */
  const sg = new THREE.Group(); sg.position.set(0, 0, SCREEN.z); scene.add(sg);
  const wood = C('thea-19'), woodD = C('thea-20');
  [-1, 1].forEach(s => { box(sg, 0.4, SCREEN.y + SCREEN.h / 2 + 0.6, 0.4, wood, s * (SCREEN.w / 2 + 0.3), (SCREEN.y + SCREEN.h / 2 + 0.6) / 2, 0); });
  box(sg, SCREEN.w + 1.4, 0.4, 0.5, woodD, 0, SCREEN.y + SCREEN.h / 2 + 0.35, 0);
  box(sg, SCREEN.w + 0.6, 0.3, 0.4, woodD, 0, SCREEN.y - SCREEN.h / 2 - 0.2, 0);
  const roofM = box(sg, SCREEN.w + 1.8, 0.18, 1.3, C('thea-21'), 0, SCREEN.y + SCREEN.h / 2 + 0.7, 0.25); roofM.rotation.x = -0.12;
  const scr = canvasTex(512, 288);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ map: scr.tex, toneMapped: false }));
  screen.position.set(0, SCREEN.y, 0.22); sg.add(screen);
  /* 줄 전구 */
  const bulbs = [];
  for (let i = 0; i < 13; i++) {
    const x = -SCREEN.w / 2 - 0.4 + i * (SCREEN.w + 0.8) / 12;
    const b = sphere(sg, 0.11, C('thea-22'), x, SCREEN.y + SCREEN.h / 2 + 0.05 - Math.sin(i / 12 * Math.PI) * 0.0, 0.5, { emissive: C('thea-23'), emissiveIntensity: 1 });
    b.castShadow = false; bulbs.push(b);
  }
  colliders.push({ x: -SCREEN.w / 2 - 0.3, z: SCREEN.z, r: 0.5 }, { x: SCREEN.w / 2 + 0.3, z: SCREEN.z, r: 0.5 });

  /* 옆 장식: 야자·등불 기둥·파라솔 */
  function palm(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    for (let k = 0; k < 5; k++) { const s = cyl(g, 0.2, 0.24, 0.7, 7, k % 2 ? C('palm-trunk') : C('thea-19'), k * 0.12, 0.35 + k * 0.66, 0); s.rotation.z = -0.12; }
    for (let k = 0; k < 6; k++) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 2.0), mat(C('palm-leaf'), { flatShading: true }));
      leaf.geometry.translate(0, 0, 1.0); leaf.position.set(0.6, 3.5, 0); leaf.rotation.set(0.45, k / 6 * Math.PI * 2, 0); leaf.castShadow = true;
      g.add(leaf);
    }
    colliders.push({ x, z, r: 0.6 });
  }
  palm(-6.4, -5.5, 0.3); palm(6.6, -4.2, 2); palm(-7.2, 3.5, 1);
  const lamps = [];
  [[-5.2, -1.2], [5.2, -1.2], [-5.2, 3.2], [5.2, 3.2]].forEach(([x, z]) => {
    cyl(scene, 0.07, 0.09, 2.2, 8, C('lamp-post'), x, 1.1, z);
    const l = sphere(scene, 0.26, C('lamp-bulb'), x, 2.35, z, { emissive: C('thea-02'), emissiveIntensity: 0.8 }); l.castShadow = false;
    lamps.push(l); colliders.push({ x, z, r: 0.25 });
  });

  /* 방석 + 앉아 있는 이웃 */
  const layer = div('v3d-labels');
  layer.dataset.for = 'theater';
  const actors = [], cushions = [];
  let myCushion = null;
  CUSHIONS.forEach(([x, z, c, who]) => {
    const cu = cyl(scene, 0.58, 0.62, 0.24, 18, c, x, 0.24, z);
    cu.userData.cushion = { x, z, who };
    cushions.push(cu);
    if (who === 'ME') {
      myCushion = cu;
      const glow = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.86, 30), new THREE.MeshBasicMaterial({ color: C('thea-24'), transparent: true, opacity: 0.8 }));
      glow.rotation.x = -Math.PI / 2; glow.position.set(x, 0.14, z); scene.add(glow);
      cu.userData.glow = glow;
    } else if (who) {
      const n = NEIGHBORS[who];
      const cat = makeCat(n); cat.scale.setScalar(0.88);
      cat.position.set(x, 0.24, z); cat.rotation.y = Math.PI;
      setPose(cat, 'sit');
      scene.add(cat);
      actors.push({ name: who, obj: cat, tag: nameTag(layer, who), bubble: null });
      colliders.push({ x, z, r: 0.55 });
    }
  });

  /* ---- UI ---- */
  const ui = div('v3d-ui v3t', null);
  ui.innerHTML =
    '<div class="v3t-tabs">' + HALLS.map((h, i) => '<button type="button" data-hall="' + i + '"' + (i ? '' : ' class="on"') + '>' + h.name + '</button>').join('') + '</div>' +
    '<div class="v3t-info"><span>⏱ 남은 관람 <b class="v3t-time">12:00</b></span><span>👀 함께 보는 이웃 <b>' + actors.length + '</b></span><span>🐚 <b class="v3t-shell">0</b></span></div>' +
    '<div class="v3d-hint v3t-hint">반짝이는 빈 방석을 탭하면 앉아요</div>' +
    '<div class="v3t-bar">' + REACTS.map(([e, l], i) => '<button type="button" data-r="' + i + '"><i>' + e + '</i><span>' + l + '</span></button>').join('') + '</div>';
  ui.prepend(layer);
  const timeEl = ui.querySelector('.v3t-time'), shellEl = ui.querySelector('.v3t-shell'), hint = ui.querySelector('.v3t-hint');
  let hall = 0, shells = 0, remain = 12 * 60, cheer = 0, wag = 0, seated = false;
  ui.querySelectorAll('[data-hall]').forEach(b => b.addEventListener('click', () => {
    hall = +b.dataset.hall;
    ui.querySelectorAll('[data-hall]').forEach(x => x.classList.toggle('on', x === b));
    flash = 1;
  }));
  ui.querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', () => {
    const [e] = REACTS[+b.dataset.r];
    react(V.bori, e);
    if (e === '🐚') { shells++; shellEl.textContent = shells; }
  }));

  /* ---- 반응: 머리 위 → 스크린 쪽으로 둥실 (라이브 하트처럼) ---- */
  const flying = [];
  function react(obj, emoji) {
    const e = div('v3d-react', emoji, layer);
    const from = new THREE.Vector3(); obj.getWorldPosition(from); from.y += obj === V.bori ? 2.3 : 2.1;
    const to = new THREE.Vector3((Math.random() - 0.5) * SCREEN.w * 0.7, SCREEN.y + (Math.random() - 0.2) * SCREEN.h * 0.5, SCREEN.z + 0.4);
    flying.push({ e, from, to, k: 0, dur: 1.9 + Math.random() * 0.5, sway: (Math.random() - 0.5) * 0.8 });
  }
  const fp = new THREE.Vector3(), sp = { x: 0, y: 0, visible: false };

  /* ---- 스크린 그림 (상영관마다 다름) ---- */
  const fish = Array.from({ length: 14 }, (_, i) => ({ x: Math.random() * 600 - 50, y: 60 + (i % 7) * 26 + Math.random() * 10, s: 0.7 + Math.random() * 0.6, v: 40 + Math.random() * 30 }));
  const stars = Array.from({ length: 40 }, () => ({ x: Math.random() * 512, y: Math.random() * 200, p: Math.random() * 6 }));
  let flash = 0;
  function drawSeal(g, x, y, s, t, crown) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.rotate(Math.sin(t * 1.2) * 0.05);
    const tailA = wag > 0 ? Math.sin(t * 16) * 0.6 : Math.sin(t * 2) * 0.12;
    g.save(); g.translate(-58, 14); g.rotate(tailA);              // 꼬리 (반응이 쌓이면 흔들흔들)
    g.fillStyle = C('thea-25'); g.beginPath(); g.moveTo(0, 0); g.lineTo(-30, -16); g.lineTo(-26, 18); g.closePath(); g.fill();
    g.restore();
    g.fillStyle = C('thea-26'); g.beginPath(); g.ellipse(0, 10, 62, 34, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(46, -10, 30, 0, Math.PI * 2); g.fill();
    g.fillStyle = C('thea-27');
    g.beginPath(); g.arc(40, -14, 4.5, 0, 7); g.arc(58, -14, 4.5, 0, 7); g.fill();
    g.fillStyle = C('thea-28'); g.beginPath(); g.arc(41.5, -15.5, 1.5, 0, 7); g.arc(59.5, -15.5, 1.5, 0, 7); g.fill();
    g.fillStyle = C('thea-29'); g.beginPath(); g.arc(34, -4, 5, 0, 7); g.arc(66, -4, 5, 0, 7); g.fill();
    g.fillStyle = C('thea-27'); g.beginPath(); g.arc(50, -6, 2.6, 0, 7); g.fill();
    g.fillStyle = C('thea-30'); g.beginPath(); g.ellipse(18, 34, 16, 7, 0.4, 0, 7); g.fill();
    if (crown) { g.fillStyle = C('thea-31'); g.beginPath(); g.moveTo(32, -36); g.lineTo(36, -52); g.lineTo(44, -42); g.lineTo(50, -56); g.lineTo(56, -42); g.lineTo(64, -52); g.lineTo(66, -36); g.closePath(); g.fill(); }
    g.restore();
  }
  function drawScreen(t, dt) {
    const g = scr.g, W = 512, H = 288;
    if (hall === 0) {
      const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, C('thea-32')); gr.addColorStop(1, C('thea-33'));
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.fillStyle = C('thea-34');                      // 빛줄기
      for (let i = 0; i < 4; i++) { const x = 80 + i * 120 + Math.sin(t * 0.5 + i) * 20; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 40, 0); g.lineTo(x - 30, H); g.lineTo(x - 80, H); g.fill(); }
      fish.forEach(f => {                                           // 물고기 떼 (왼→오)
        f.x += f.v * dt; if (f.x > W + 40) f.x = -40;
        const y = f.y + Math.sin(t * 2 + f.x * 0.03) * 6;
        g.fillStyle = C('thea-35'); g.beginPath(); g.ellipse(f.x, y, 11 * f.s, 6 * f.s, 0, 0, 7); g.fill();
        g.beginPath(); g.moveTo(f.x - 9 * f.s, y); g.lineTo(f.x - 18 * f.s, y - 6 * f.s); g.lineTo(f.x - 18 * f.s, y + 6 * f.s); g.fill();
      });
      g.fillStyle = C('thea-36');
      for (let i = 0; i < 8; i++) { const by = (H - ((t * 30 + i * 47) % H)); g.beginPath(); g.arc(60 + i * 55, by, 3 + i % 3, 0, 7); g.fill(); }
      drawSeal(g, 250 + Math.sin(t * 0.6) * 60, 160 + Math.sin(t * 1.4) * 14, 1.25, t);
    } else if (hall === 1) {
      const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, C('thea-37')); gr.addColorStop(1, C('thea-38'));
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 3; i++) {                                 // 털실 공 통통
        const x = 90 + i * 160, y = 230 - Math.abs(Math.sin(t * 2.4 + i)) * 90;
        g.fillStyle = [C('thea-39'), C('thea-40'), C('thea-41')][i]; g.beginPath(); g.arc(x, y, 20, 0, 7); g.fill();
        g.strokeStyle = C('thea-42'); g.lineWidth = 2; g.beginPath(); g.arc(x, y, 13, 0.5, 2.6); g.stroke();
      }
      drawSeal(g, 256, 170 + Math.sin(t * 3) * 8, 1.15, t);
    } else {
      g.fillStyle = C('thea-43'); g.fillRect(0, 0, W, H);
      stars.forEach(s => { g.fillStyle = CA('thea-star', 0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + s.p))); g.fillRect(s.x, s.y, 2.5, 2.5); });
      const gr = g.createRadialGradient(256, 170, 10, 256, 170, 160); gr.addColorStop(0, C('thea-44')); gr.addColorStop(1, C('thea-45'));
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      drawSeal(g, 256, 175 + Math.sin(t * 1.2) * 8, 1.2, t, true);
      g.fillStyle = C('thea-31'); g.font = '900 22px sans-serif'; g.textAlign = 'center'; g.fillText('PREMIERE', 256, 40);
    }
    if (wag > 0) { g.fillStyle = C('thea-28'); g.font = '900 30px sans-serif'; g.textAlign = 'center'; g.fillText('💙', 256 + Math.sin(t * 5) * 90, 60 + Math.cos(t * 4) * 10); }
    if (flash > 0) { g.fillStyle = CA('thea-flash', flash); g.fillRect(0, 0, W, H); flash = Math.max(0, flash - dt * 2.5); }
    scr.tex.needsUpdate = true;
  }

  let nextReact = 2, nextChat = 3.5, sec = 0, tiltIn = 3;
  ext.push({
    update(dt, t) {
      waves.update(t);
      bulbs.forEach((b, i) => { b.material.emissiveIntensity = 0.55 + 0.45 * Math.sin(t * 3 + i * 0.8); });
      lamps.forEach((l, i) => { l.material.emissiveIntensity = 0.65 + 0.2 * Math.sin(t * 7 + i * 2) * Math.sin(t * 2.3 + i); });
      if (myCushion.userData.glow) myCushion.userData.glow.material.opacity = seated ? 0 : 0.45 + 0.4 * Math.sin(t * 4);
      actors.forEach(a => animateCat(a.obj, dt, 0, t + a.obj.id));
      wag = Math.max(0, wag - dt);
      drawScreen(t, dt);
      sec += dt; if (sec >= 1) { sec -= 1; remain = Math.max(0, remain - 1); timeEl.textContent = Math.floor(remain / 60) + ':' + String(remain % 60).padStart(2, '0'); }
      nextReact -= dt * (V.demoOn ? 1.6 : 1);                        // 이웃들도 가끔 같은 방식으로 반응
      if (nextReact <= 0) { nextReact = 1.2 + Math.random() * 2.2; const a = actors[Math.floor(Math.random() * actors.length)]; react(a.obj, REACTS[Math.floor(Math.random() * 3)][0]); }
      nextChat -= dt;
      if (nextChat <= 0) { nextChat = 5 + Math.random() * 4; const a = actors[Math.floor(Math.random() * actors.length)]; bubble(layer, a, ['씰룩 귀여워 💙', '물고기다!', '꼬리 흔든다~', '팝콘 주세요 🍿', '오늘 상영 최고!'][Math.floor(Math.random() * 5)], 2400); }
      /* 갸웃하는 버릇 (내 방에서 '발견'한 특징) — 앉아서 볼 때 가끔 */
      if (V.look.tilt && seated) { tiltIn -= dt; if (tiltIn <= 0) { V.bori.userData.tilt = V.bori.userData.tilt ? 0 : 1; tiltIn = V.bori.userData.tilt ? 1.4 : 3.5; } }
      for (let i = flying.length - 1; i >= 0; i--) {
        const f = flying[i];
        f.k += dt / f.dur;
        if (f.k >= 1) {
          f.e.remove(); flying.splice(i, 1);
          cheer++;
          if (cheer % 6 === 0) wag = 2.6;                             // 반응이 쌓이면 씰룩이 꼬리 흔들기
        }
      }
    },
    afterRender() {
      actors.forEach(a => { placeTag(a.tag, a.obj, 1.95, 0, 170); if (a.bubble) placeTag(a.bubble, a.obj, 1.95, 22, 170); });
      flying.forEach(f => {
        const k = f.k, e = 1 - Math.pow(1 - k, 2);
        fp.lerpVectors(f.from, f.to, e);
        fp.y += Math.sin(k * Math.PI) * 1.2;
        fp.x += Math.sin(k * Math.PI * 2) * f.sway;
        toScreen(fp, sp);
        f.e.style.transform = 'translate(' + sp.x.toFixed(1) + 'px,' + sp.y.toFixed(1) + 'px) translate(-50%,-50%) scale(' + (1.25 - k * 0.6).toFixed(2) + ')';
        f.e.style.opacity = k > 0.7 ? (1 - (k - 0.7) / 0.3).toFixed(2) : 1;
      });
    },
    pick(ray) {
      const hit = ray.intersectObjects(cushions, false)[0];
      if (!hit) return false;
      const c = hit.object.userData.cushion;
      if (c.who === 'ME') { sitDown(); return true; }
      if (c.who) { const a = actors.find(x => x.name === c.who); bubble(layer, a, '여기 자리 있어요~', 1800); return true; }
      walkTo(c.x, c.z + 0.9);
      return true;
    }
  });

  function sitDown(onSat) {
    const c = myCushion.userData.cushion;
    seated = false;
    walkTo(c.x, c.z + 0.02, () => {
      face(Math.PI); V.lift = 0.24; setPose(V.bori, 'sit');
      seated = true; hint.classList.add('gone');
      if (onSat) onSat();
    });
  }

  return {
    scene, ext, colliders, layer, ui,
    cam: { dist: 9.8, h: 6.9, ahead: 3.4, lookY: 2.3, fov: 55, yaw: Math.PI, follow: false, clampX: [-0.4, 0.4], clampZ: [0.2, 4.2] },
    bound(x, z) { return [Math.max(-5.6, Math.min(5.6, x)), Math.max(-5.6, Math.min(6.8, z))]; },
    spawn: { x: 0, z: 4.6, ry: Math.PI },
    onEnter() {
      seated = false; hint.classList.remove('gone');
      flying.splice(0).forEach(f => f.e.remove());
      wag = 0; cheer = 0;
    },
    onWalk() { seated = false; V.bori.userData.tilt = 0; },
    sitDown, react, myCushion, setHall(i) { ui.querySelectorAll('[data-hall]')[i].click(); }
  };
}

/* 자동 재생: 앉기 → 반응 몇 번 → 씰룩 꼬리 흔들기 → 상영관 바꾸기 (약 13초) */
async function demo(T, ctx) {
  T.caption('바닷가 씰룩 극장 🎬');
  if (!await T.wait(DEMO.intro)) return;
  T.caption('');
  const c = ctx.ui;
  T.tapAt(ctx.myCushion, 0.2);
  const sat = await Promise.race([new Promise(r => ctx.sitDown(r)), T.wait(DEMO.sit)]);
  if (!T.alive()) return;
  if (!await T.wait(500)) return;
  for (const i of [2, 0, 2, 1]) {
    T.tapEl(c.querySelector('[data-r="' + i + '"]'));
    if (!await T.wait(DEMO.between)) return;
  }
  T.caption('반응은 스크린 쪽으로 둥실 — 함께 보는 극장');
  if (!await T.wait(DEMO.cheer)) return;
  T.caption('');
  T.tapEl(c.querySelector('[data-hall="2"]'));
  if (!await T.wait(DEMO.tab)) return;
  T.tapEl(c.querySelector('[data-r="2"]'));
  if (!await T.wait(DEMO.outro)) return;
  return sat;
}

registerScene({ id: 'theater', routes: ['theater3d', 'demo-theater3d'], title: '씰룩 극장', tip: '탭으로 걷고 방석에 앉아요', back: { place: 'theater' }, build, demo });
