/* 3D 실내④ 입구 — 태그 번호 받기 (#entrance3d · #demo-entrance3d)
   선착장 옆 작은 나무 부스, 안에 씰룩 안내원(모자 쓴 바다표범).
   부스 앞에 가면: 사진 올리기(샘플) → 질문 3개 → 로딩 → 보리 머리 위로 "#0317" 태그가 반짝이며 달림 + 태그 카드.
   성향은 재미로 보는 것(진단 아님). 태그는 모든 장면의 보리에게 그대로 남음. */
import * as THREE from '../../lib/three/three.module.min.js';
import { registerScene, walkTo, faceTo, placeTag, toScreen, setLook, fadeTo, sparkle, api, snap } from './village3d.js';
import { makeSeal, animateSeal } from './characters.js';
import { box, cyl, sphere, sign, baseScene, sea, div, mat, SAMPLES, sampleThumb } from './kit3d.js';
import { C } from './palette3d.js';

/* ---- 자동 재생 시간 설정 (ms) ---- */
const DEMO = { intro: 1300, walk: 7000, pick: 650, upload: 1000, answer: 520, make: 450, loading: 1300, card: 2600 };   // 약 14초
/* 5차: #demo-all 안에서는 약 10초 (보리가 부스 가까이에서 시작, 단계마다 조금씩 짧게) */
const DEMO_ALL = { intro: 1000, walk: 2500, near: 2.6, look: 450, pick: 500, upload: 800, answer: 430, make: 400, loading: 1000, after: 500, card: 2000 };
const DEMO_SOLO = DEMO;
let DD = DEMO;

const TAG = '#0317';
const BOOTH = { x: 1.9, z: -3.2 };
const FRONT = { x: 0.85, z: -1.5 };                  // 부스 왼쪽 앞 (안내원이 가려지지 않게)
const QS = [
  { q: '좋아하는 자리는?', a: ['창가를 좋아해요', '이불 속이 좋아요', '높은 곳이 좋아요'], t: ['창가 햇살을 좋아하는', '이불 속을 사랑하는', '높은 곳을 좋아하는'] },
  { q: '밤이 되면?', a: ['밤에 우다다', '밤엔 꿀잠'], t: ['밤의 우다다', '꿀잠 전문'] },
  { q: '처음 보는 사람에게?', a: ['낯가림 있어요', '먼저 다가가요'], t: ['수줍은 탐험가', '다정한 탐험가'] }
];

function build(V) {
  const { scene } = baseScene({ fog: C('fog'), fogNear: 26, fogFar: 70, sunPos: [7, 15, 9], shadowR: 11 });
  const ext = [], colliders = [], picks = [];
  const waves = sea(scene, 140, -0.45);

  /* 땅(뒤쪽) + 모래 + 선착장(앞쪽 바다 위로) */
  const land = box(scene, 14, 1, 9, C('grass'), 0, -0.5, -6.2); land.castShadow = false;
  const sand = box(scene, 14.6, 0.9, 2.2, C('sand'), 0, -0.52, -1.0); sand.castShadow = false;
  const pier = new THREE.Group(); scene.add(pier);
  const deck = box(pier, 2.6, 0.16, 8, C('entr-01'), 0, 0.02, 3.8); deck.castShadow = false;
  for (let i = 0; i < 10; i++) { const l = box(pier, 2.6, 0.01, 0.04, C('entr-02'), 0, 0.105, 0.0 + i * 0.8); l.castShadow = false; }
  [-1.2, 1.2].forEach(x => [1.2, 3.6, 6.0, 7.6].forEach(z => cyl(pier, 0.14, 0.14, 1.4, 8, C('entr-03'), x, -0.3, z)));
  [-1.25, 1.25].forEach(x => { box(pier, 0.08, 0.5, 7.4, C('entr-04'), x, 0.4, 4.0).castShadow = false; });
  /* 작은 배 */
  const boat = new THREE.Group(); boat.position.set(-2.3, -0.25, 6.4); scene.add(boat);
  const hull = sphere(boat, 1, C('entr-05'), 0, 0, 0); hull.scale.set(0.8, 0.35, 1.6);
  box(boat, 1.1, 0.1, 2.2, C('entr-06'), 0, 0.28, 0).castShadow = false;
  cyl(boat, 0.05, 0.05, 1.8, 6, C('entr-03'), 0, 1.1, 0);
  const sail = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.4, 3), mat(C('entr-07'))); sail.position.set(0, 1.3, 0.25); sail.scale.z = 0.08; sail.castShadow = true; boat.add(sail);

  /* 나무 부스 + 씰룩 안내원 */
  const booth = new THREE.Group(); booth.position.set(BOOTH.x, 0, BOOTH.z); scene.add(booth);
  box(booth, 2.8, 1.1, 1.6, C('entr-08'), 0, 0.55, 0.2);                     // 카운터
  box(booth, 3.0, 0.14, 1.8, C('entr-09'), 0, 1.15, 0.2);
  box(booth, 2.8, 2.6, 0.2, C('entr-01'), 0, 1.3, -0.9);                     // 뒷판
  [-1.35, 1.35].forEach(x => box(booth, 0.18, 2.9, 0.18, C('entr-10'), x, 1.45, 0.9));
  for (let i = 0; i < 6; i++) {                                            // 줄무늬 차양
    const a = box(booth, 3.2 / 6, 0.1, 1.2, i % 2 ? C('entr-07') : C('entr-11'), -1.6 + 3.2 / 12 + i * 3.2 / 6, 2.95, 0.75);
    a.rotation.x = 0.3;
  }
  sign(booth, '씰룩 마을 입구 · 태그 발급', 2.7, 0.5, C('entr-12'), C('entr-07'), 0, 3.45, 0.55, 0.5);
  const guide = makeSeal({ hat: C('entr-13'), bow: C('entr-14') });
  guide.scale.setScalar(0.72); guide.position.set(0, 0.45, -0.35); booth.add(guide);
  const stamp = box(booth, 0.35, 0.18, 0.35, C('entr-14'), 0.8, 1.31, 0.5);
  booth.traverse(o => { if (o.isMesh) { o.userData.kind = 'booth'; picks.push(o); } });
  colliders.push({ x: BOOTH.x - 0.8, z: BOOTH.z + 0.3, r: 0.95 }, { x: BOOTH.x + 0.8, z: BOOTH.z + 0.3, r: 0.95 });
  /* 마을 쪽 아치 */
  const gate = new THREE.Group(); gate.position.set(-2.2, 0, -5.6); scene.add(gate);
  [-1.1, 1.1].forEach(x => cyl(gate, 0.16, 0.18, 2.6, 8, C('entr-04'), x, 1.3, 0));
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.14, 8, 20, Math.PI), mat(C('entr-15'))); arch.position.y = 2.6; arch.castShadow = true; gate.add(arch);
  sign(gate, '씰룩 마을 →', 1.6, 0.4, C('entr-16'), C('entr-17'), 0, 2.15, 0.2, 0.6);
  colliders.push({ x: -3.3, z: -5.6, r: 0.3 }, { x: -1.1, z: -5.6, r: 0.3 });
  /* 꽃·야자·바위 */
  const fl = [C('entr-18'), C('entr-19'), C('entr-07'), C('entr-20')];
  for (let i = 0; i < 26; i++) { const x = -6 + (i * 2.37) % 12, z = -2.6 - (i * 1.73) % 5; if (Math.hypot(x - BOOTH.x, z - BOOTH.z) < 2.2 || Math.abs(x + 2.2) < 1.4) continue; sphere(scene, 0.12, fl[i % 4], x, 0.1, z).castShadow = false; }
  [[-5, -3.5], [5.6, -5.2]].forEach(([x, z], i) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = i * 2; scene.add(g);
    for (let k = 0; k < 5; k++) { const s = cyl(g, 0.2, 0.24, 0.7, 7, k % 2 ? C('palm-trunk') : C('entr-21'), k * 0.12, 0.35 + k * 0.66, 0); s.rotation.z = -0.12; }
    for (let k = 0; k < 6; k++) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 2.0), mat(C('palm-leaf'), { flatShading: true }));
      leaf.geometry.translate(0, 0, 1.0); leaf.position.set(0.6, 3.5, 0); leaf.rotation.set(0.45, k / 6 * Math.PI * 2, 0); leaf.castShadow = true; g.add(leaf);
    }
    colliders.push({ x, z, r: 0.6 });
  });

  /* ---- UI ---- */
  const ui = div('v3d-ui v3e');
  const layer = div('v3d-labels', null, ui); layer.dataset.for = 'entrance';
  const guideTag = div('v3d-name', '씰룩 안내원', layer);
  const guideActor = { bubble: null };
  ui.insertAdjacentHTML('beforeend',
    '<div class="v3d-hint v3e-hint">부스 앞으로 가면 태그 번호를 받아요</div>' +
    '<div class="v3e-panel" hidden></div>');
  const panel = ui.querySelector('.v3e-panel'), hint = ui.querySelector('.v3e-hint');
  let step = '', answers = [], opened = false;

  function say(text, ms) {
    if (guideActor.bubble) guideActor.bubble.remove();
    const b = div('v3d-bubble', null, layer); b.textContent = text; guideActor.bubble = b;
    setTimeout(() => { if (guideActor.bubble === b) { b.remove(); guideActor.bubble = null; } }, ms || 2600);
  }
  function stepDots(n) { return '<span class="v3e-steps">' + [1, 2, 3].map(i => '<i' + (i <= n ? ' class="on"' : '') + '></i>').join('') + '</span>'; }
  function show(s) {
    step = s; panel.hidden = false;
    if (s === 'photo') {
      panel.innerHTML = '<div class="v3e-head">' + stepDots(1) + '<b>우리 아이 사진 올리기</b></div><p>잘 나온 사진 한 장을 골라 주세요 · 시연용 샘플</p>' +
        '<div class="v3e-grid">' + SAMPLES.slice(0, 6).map((s2, i) => '<button type="button" data-p="' + i + '">' + sampleThumb(s2, i) + '</button>').join('') + '</div>';
      panel.querySelectorAll('[data-p]').forEach(b => b.addEventListener('click', () => pickPhoto(b)));
    } else if (s === 'upload') {
      panel.innerHTML = '<div class="v3e-head">' + stepDots(1) + '<b>사진을 올리는 중…</b></div><div class="v3e-load"><i></i></div>';
    } else if (s === 'q') {
      panel.innerHTML = '<div class="v3e-head">' + stepDots(2) + '<b>보리는 어떤 아이인가요?</b></div>' +
        QS.map((q, i) => '<div class="v3e-q"><small>' + q.q + '</small><div>' + q.a.map((a, j) => '<button type="button" data-q="' + i + '" data-a="' + j + '">' + a + '</button>').join('') + '</div></div>').join('') +
        '<button type="button" class="v3d-btn v3e-make" disabled>🏷️ 태그 만들기</button>';
      panel.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => {
        const qi = +b.dataset.q; answers[qi] = +b.dataset.a;
        panel.querySelectorAll('[data-q="' + qi + '"]').forEach(x => x.classList.toggle('on', x === b));
        panel.querySelector('.v3e-make').disabled = answers.filter(x => x != null).length < 3;
      }));
      panel.querySelector('.v3e-make').addEventListener('click', makeTag);
    } else if (s === 'loading') {
      panel.innerHTML = '<div class="v3e-head">' + stepDots(3) + '<b>보리의 태그를 만드는 중…</b></div><div class="v3e-load slow"><i></i></div><p class="v3e-fine">재미로 보는 성향, 진단 아님</p>';
    } else if (s === 'card') {
      panel.innerHTML = '<div class="v3e-card"><span class="v3e-no">🏷️ ' + V.look.tag + '</span><b>보리</b><p>' + (V.look.tagLine || '') + '</p>' +
        '<div class="v3e-traits">' + (V.look.traits || []).map(t => '<i>' + t + '</i>').join('') + '</div><small>재미로 보는 성향, 진단 아님</small></div>' +
        '<button type="button" class="v3d-btn mint v3e-go">🏝️ 마을로 가기</button><button type="button" class="v3e-redo">다시 만들기</button>';
      panel.querySelector('.v3e-go').addEventListener('click', () => fadeTo('village3d'));
      panel.querySelector('.v3e-redo').addEventListener('click', () => { answers = []; show('photo'); });
    }
  }
  function pickPhoto(b) {
    b.classList.add('on');
    setTimeout(() => {
      show('upload');
      setTimeout(() => { if (step === 'upload') { show('q'); say('어떤 아이인지 알려 주세요!', 2200); } }, V.demoOn ? DD.upload : 1100);
    }, 250);
  }
  function makeTag() {
    show('loading');
    setTimeout(() => {
      if (step !== 'loading') return;
      const traits = QS.map((q, i) => q.a[answers[i] || 0]);
      const line = QS[0].t[answers[0] || 0] + ' ' + QS[1].t[answers[1] || 0] + ', ' + QS[2].t[answers[2] || 0];
      dropTag(() => {
        setLook({ tag: TAG, tagLine: line, traits });
        sparkle(V.bori, 2.6, 14);
        say('태그 ' + TAG + ' 완성! 🎉', 2600);
        show('card');
      });
    }, V.demoOn ? DD.loading : 1500);
  }
  /* 태그가 위에서 내려와 보리 머리 위에 달림 */
  function dropTag(done) {
    const t = div('v3e-tagfly', '🏷️ ' + TAG, V.el.querySelector('.v3d-me'));
    const v = new THREE.Vector3(), sp = { x: 0, y: 0 };
    V.bori.getWorldPosition(v); v.y += 2.6; toScreen(v, sp);
    t.style.left = sp.x + 'px'; t.style.setProperty('--y', sp.y + 'px');
    setTimeout(() => { t.remove(); done(); }, 900);
  }

  function openBooth() {
    if (opened) return;
    opened = true; hint.classList.add('gone');
    faceTo(BOOTH.x, BOOTH.z);
    V.camFocus = new THREE.Vector3(BOOTH.x - 0.15, 0, BOOTH.z + 3.7); V.camZoom = 0.9;
    if (V.look.tag) { show('card'); say('다시 왔네요! 태그는 그대로예요 🐚', 2400); }
    else { answers = []; show('photo'); say('어서 와요! 태그 번호를 만들어 줄게요 🐚', 2600); }
  }
  function closeBooth() { opened = false; panel.hidden = true; step = ''; V.camFocus = null; V.camZoom = 1; }

  let greet = 1.2;
  ext.push({
    update(dt, t) {
      waves.update(t);
      animateSeal(guide, dt, t);
      boat.position.y = -0.25 + Math.sin(t * 1.3) * 0.08; boat.rotation.z = Math.sin(t * 1.1) * 0.05;
      stamp.position.y = 1.31 + (step === 'loading' ? Math.abs(Math.sin(t * 9)) * 0.25 : 0);
      const b = V.bori.position, d = Math.hypot(b.x - FRONT.x, b.z - FRONT.z);
      if (d < 1.3 && !opened && !V.target) openBooth();
      if (d > 2.6 && opened && step !== 'loading' && step !== 'upload') closeBooth();
      greet -= dt;
      if (greet <= 0 && !opened) { greet = 7; say('선착장에 온 걸 환영해요!', 2400); }
    },
    afterRender() {
      placeTag(guideTag, guide, 2.1, 0);
      if (guideActor.bubble) placeTag(guideActor.bubble, guide, 2.1, 22);
    },
    pick(ray) {
      const hit = ray.intersectObjects(picks, false)[0];
      if (!hit) return false;
      walkTo(FRONT.x, FRONT.z);
      return true;
    }
  });

  return {
    scene, ext, colliders, layer, ui,
    cam: { dist: 8.8, h: 7.4, ahead: 2.2, lookY: 1.0, fov: 55, yaw: Math.PI, follow: false, clampX: [-0.6, 0.9], clampZ: [-2.4, 4.5] },
    bound(x, z) {
      if (z > -0.2) return [Math.max(-0.95, Math.min(0.95, x)), Math.min(7.3, z)];   // 선착장 위
      return [Math.max(-6, Math.min(6, x)), Math.max(-6.4, z)];
    },
    spawn: { x: 0, z: 6.6, ry: Math.PI },
    onEnter() {
      closeBooth(); hint.classList.remove('gone'); greet = 1.0;
      answers = [];
    },
    walkToBooth(done) { walkTo(FRONT.x, FRONT.z, done); },
    show, pickPhoto, makeTag, booth, guide,
    get step() { return step; }, panel
  };
}

/* 자동 재생: 선착장 → 부스 → 사진 → 질문 3개 → 태그가 달림 → 마을로 (약 14초) */
async function demo(T, ctx) {
  const DEMO = DD = T.chained ? DEMO_ALL : DEMO_SOLO;
  if (T.chained) { api().bori.position.set(FRONT.x - 0.4, 0, FRONT.z + DEMO.near); snap(); }   // 걷는 거리 줄임

  setLook({ tag: null, tagLine: '', traits: [] });
  T.mark('@start');
  T.caption('씰룩 마을 입구 · 선착장');
  if (!await T.wait(DEMO.intro)) return;
  T.mark('안내');
  T.caption('');
  T.tapAt(ctx.booth, 1.2);
  await Promise.race([new Promise(r => ctx.walkToBooth(r)), T.wait(DEMO.walk)]);
  if (!T.alive()) return;
  T.mark('부스까지 걷기');
  if (ctx.step !== 'photo') ctx.show('photo');
  if (!await T.wait(DEMO.look || 900)) return;
  const ph = ctx.panel.querySelector('[data-p="0"]');
  T.press(ph); ctx.pickPhoto(ph);
  if (!await T.wait(DEMO.pick + DEMO.upload)) return;
  T.mark('사진 올리기');
  if (ctx.step !== 'q') ctx.show('q');
  for (const [q, a] of [[0, 0], [1, 0], [2, 0]]) {
    const b = ctx.panel.querySelector('[data-q="' + q + '"][data-a="' + a + '"]');
    T.tapEl(b);
    if (!await T.wait(DEMO.answer)) return;
  }
  T.mark('질문 3개');
  T.tapEl(ctx.panel.querySelector('.v3e-make'));
  if (!await T.wait(DEMO.make + DEMO.loading + (DEMO.after || 900))) return;
  T.mark('태그 만들기');
  if (!await T.wait(DEMO.card)) return;
  T.mark('태그 카드');
  const go = ctx.panel.querySelector('.v3e-go');
  if (T.chained) { T.press(go); await T.wait(250); return; }
  T.tapEl(go);
}

registerScene({ id: 'entrance', routes: ['entrance3d', 'demo-entrance3d'], title: '씰룩 마을 입구', tip: '부스로 걸어가요', back: { place: '' }, build, demo });
