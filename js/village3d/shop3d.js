/* 3D 실내⑤ 상점 — #shop3d · #demo-shop3d
   줄무늬 차양 가게 안, 카운터 뒤 점박이 씰룩 점원, 진열대의 스크래처·물고기 쿠션·씰룩 인형(기본 도형).
   상품에 다가가면 살짝 떠오르며 이름표, 카운터에 다가가면 '보리 성향 맞춤 추천' 카드 3개 + 찜하기.
   카드 하나를 골라 '데려가기'(결제 없음, 시연용) → 점원이 건네줌 → 확인 카드 → "우리 집에 가 보기"(#myroom3d 에 놓여 있음). */
import * as THREE from '../../lib/three/three.module.min.js';
import { registerScene, walkTo, faceTo, placeTag, setLook, fadeTo, sparkle, demoScene, api } from './village3d.js';
import { makeSeal, animateSeal } from './characters.js';
import { ITEMS, makeGood } from './goods3d.js';
import { box, cyl, sphere, sign, room, div, mat } from './kit3d.js';
import { C } from './palette3d.js';

/* ---- 자동 재생 시간 설정 (ms) ---- */
/* 상점(입장 → 데려가기 → 확인 카드) 약 12초, 15초 안쪽. 자동 재생에선 선반을 걸어 다니지 않음:
   카메라가 선반을 한 번 훑고(상품 이름표가 한꺼번에 떠올랐다 사라짐), 보리는 처음부터 카운터 앞 */
const DEMO = {
  sweep: 2000,      // 카메라가 선반을 훑는 시간
  toCounter: 700,   // 카운터 쪽으로 카메라가 돌아오는 시간
  cards: 1500,      // 추천 카드 3개를 그대로 보여 주는 시간
  pick: 1000,       // 고르는 카드 탭 + 커지며 강조
  take: 500,        // '데려가기' 누른 뒤 건네기 시작까지
  hand: 1500,       // 점원 → 보리 건네기 (가까이서)
  handHold: 800,    // 건네받은 뒤 자막 유지 (자막 총 2.3초 이상)
  confirm: 2600     // 확인 카드
};
const HAND_SEC = DEMO.hand / 1000;                       // 건네기 동작 길이 (직접 할 때도 같음)

const COUNTER = { x: 0, z: -2.3 };
const COUNTER_FRONT = { x: 1.0, z: -1.05 };              // 카운터 오른쪽 앞 (점원이 가려지지 않게)
/* 성향(입구에서 고른 답) → 추천 상품 */
const BY_TRAIT = { '창가를 좋아해요': 'hammock', '이불 속이 좋아요': 'tent', '높은 곳이 좋아요': 'scratcher', '밤에 우다다': 'rod', '밤엔 꿀잠': 'bed', '낯가림 있어요': 'tent', '먼저 다가가요': 'yarn' };

function josa(w) { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c % 28 ? '을' : '를'; }

function build(V) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C('shop-01'));
  scene.add(new THREE.HemisphereLight(C('shop-02'), C('shop-03'), 1.8));
  const sun = new THREE.DirectionalLight(C('sun'), 1.9);
  sun.position.set(5, 11, 8); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const ext = [], colliders = [];

  room(scene, { w: 8, d: 7.6, h: 3.8, floor: C('shop-04'), wall: C('shop-05'), side: C('shop-06'), trim: C('shop-07'), planks: 10, plankLine: C('shop-08') });
  /* 벽 줄무늬 + 안쪽 줄무늬 차양 */
  for (let i = 0; i < 9; i++) { const s = box(scene, 0.45, 3.8, 0.02, i % 2 ? C('shop-05') : C('shop-09'), -3.6 + i * 0.9, 1.9, -3.78); s.castShadow = false; }
  for (let i = 0; i < 10; i++) {
    const a = box(scene, 0.8, 0.08, 1.2, i % 2 ? C('shop-10') : C('shop-07'), -3.6 + i * 0.8, 3.05, -3.2);
    a.rotation.x = 0.38;
  }
  sign(scene, '씰룩 상점', 2.6, 0.6, C('shop-11'), C('shop-10'), 0, 3.45, -3.7);
  /* 카운터 + 점박이 씰룩 점원 */
  box(scene, 3.6, 1.0, 0.9, C('shop-12'), COUNTER.x, 0.5, COUNTER.z);
  box(scene, 3.8, 0.1, 1.05, C('shop-13'), COUNTER.x, 1.05, COUNTER.z);
  box(scene, 0.5, 0.35, 0.35, C('shop-14'), 1.2, 1.28, COUNTER.z);                // 금전등록기 대신 조개 상자
  sphere(scene, 0.14, C('shop-15'), 1.2, 1.5, COUNTER.z);
  const clerk = makeSeal({ spots: true, bow: C('shop-16') });
  clerk.scale.setScalar(0.72); clerk.position.set(-0.55, 0.55, COUNTER.z - 0.75);
  scene.add(clerk);
  cyl(scene, 0.5, 0.55, 0.55, 14, C('shop-17'), -0.55, 0.27, COUNTER.z - 0.75);
  colliders.push({ x: -1.1, z: COUNTER.z, r: 0.75 }, { x: 0, z: COUNTER.z, r: 0.75 }, { x: 1.1, z: COUNTER.z, r: 0.75 });
  /* 벽 선반 (장식) */
  [-1, 1].forEach(s => {
    [1.2, 2.1].forEach(y => box(scene, 0.5, 0.08, 2.6, C('shop-18'), s * 3.72, y, -1.3));
    [C('shop-19'), C('shop-20'), C('shop-21'), C('shop-22')].forEach((c, i) => box(scene, 0.32, 0.32, 0.32, c, s * 3.7, 1.42 + (i % 2) * 0.9, -2.2 + i * 0.6));
  });

  /* ---- 진열대 위 상품 6개 ---- */
  const layer = div('v3d-labels'); layer.dataset.for = 'shop';
  const goods = [];
  function stand(x, z) { cyl(scene, 0.55, 0.6, 0.7, 16, C('shop-13'), x, 0.35, z); cyl(scene, 0.62, 0.62, 0.06, 16, C('shop-07'), x, 0.72, z); colliders.push({ x, z, r: 0.55 }); }
  function good(id, x, z, makeFn) {
    stand(x, z);
    const g = new THREE.Group(); g.position.set(x, 0.76, z); scene.add(g);
    makeFn(g);
    const tag = div('v3s-tag', '<i>' + ITEMS[id].emo + '</i>' + ITEMS[id].name, layer);
    goods.push({ id, g, x, z, tag, lift: 0 });
  }
  [['scratcher', -2.5, -0.1], ['fish', -2.5, 1.9], ['doll', 2.5, -0.1], ['yarn', 2.5, 1.9], ['hammock', -0.9, 2.9], ['rod', 0.9, 2.9]]
    .forEach(([id, x, z]) => good(id, x, z, g => g.add(makeGood(id))));

  /* ---- UI ---- */
  const ui = div('v3d-ui v3s');
  ui.appendChild(layer);
  const clerkTag = div('v3d-name', '점원 씰룩', layer);
  const clerkActor = { bubble: null };
  ui.insertAdjacentHTML('beforeend',
    '<div class="v3d-hint v3s-hint">상품 가까이 가 보고, 카운터에서 추천을 받아요</div>' +
    '<div class="v3s-panel" hidden></div>' +
    '<div class="v3s-done" hidden></div>');
  const panel = ui.querySelector('.v3s-panel'), hint = ui.querySelector('.v3s-hint');
  const wished = new Set();
  let atCounter = false;
  function say(text, ms) {
    if (clerkActor.bubble) clerkActor.bubble.remove();
    const b = div('v3d-bubble', null, layer); b.textContent = text; clerkActor.bubble = b;
    setTimeout(() => { if (clerkActor.bubble === b) { b.remove(); clerkActor.bubble = null; } }, ms || 2600);
  }
  function picks() {
    const out = ['scratcher'];                              // 기본 추천: 물범 스크래처 (데려가기 시연용)
    (V.look.traits || []).forEach(t => { const id = BY_TRAIT[t]; if (id && out.indexOf(id) < 0) out.push(id); });
    if (V.look.tilt && out.indexOf('doll') < 0) out.unshift('doll');
    ['doll', 'fish', 'yarn'].forEach(id => { if (out.indexOf(id) < 0) out.push(id); });
    return out.slice(0, 3);
  }
  let sel = 'scratcher', handing = null;
  function openPanel() {
    const ids = picks();
    if (ids.indexOf(sel) < 0) sel = ids[0];
    done.hidden = true;
    panel.innerHTML = '<div class="v3s-head"><b>보리 성향 맞춤 추천</b><small>' + (V.look.tag ? '태그 ' + V.look.tag + ' · ' : '') + '결제 없음 · 시연용</small></div>' +
      '<div class="v3s-cards">' + ids.map(id => '<div class="v3s-card' + (id === sel ? ' sel' : '') + '" data-c="' + id + '"><span class="v3s-emo">' + ITEMS[id].emo + '</span><b>' + ITEMS[id].name + '</b><small>' + ITEMS[id].why + '</small>' +
        '<button type="button" data-w="' + id + '"' + (wished.has(id) ? ' class="on"' : '') + '>' + (wished.has(id) ? '♥ 찜했어요' : '♡ 찜하기') + '</button></div>').join('') + '</div>' +
      '<button type="button" class="v3d-btn v3s-take"></button>';
    const take = panel.querySelector('.v3s-take');
    const label = () => { take.innerHTML = '🛍️ <b>' + ITEMS[sel].name + '</b> 데려가기'; };
    label();
    take.addEventListener('click', () => takeHome(sel));
    panel.querySelectorAll('[data-c]').forEach(c => c.addEventListener('click', e => {
      if (e.target.closest('[data-w]')) return;
      sel = c.dataset.c; panel.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('sel', x === c)); label();
    }));
    panel.querySelectorAll('[data-w]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.w;
      if (wished.has(id)) wished.delete(id); else wished.add(id);
      b.classList.toggle('on', wished.has(id)); b.textContent = wished.has(id) ? '♥ 찜했어요' : '♡ 찜하기';
      if (wished.has(id)) { b.classList.remove('beat'); void b.offsetWidth; b.classList.add('beat'); }
    }));
    panel.hidden = false;
    V.camFocus = new THREE.Vector3(0.2, 0, COUNTER.z + 3.4); V.camZoom = 0.86;
    say('어서 오세요~ 보리 맞춤 추천이에요!', 2600);
  }
  function closePanel() { panel.hidden = true; done.hidden = true; V.camFocus = null; V.camZoom = 1; }
  let showAll = 0, holdPanel = false;                       // 자동 재생: 이름표 한꺼번에 / 카운터 패널 직접 열기

  /* ---- 데려가기: 점원이 건네줌 → 확인 카드 ---- */
  const done = ui.querySelector('.v3s-done');
  function takeHome(id) {
    if (handing) return;
    panel.hidden = true;
    const g = makeGood(id); g.scale.setScalar(1.25); scene.add(g);
    const from = new THREE.Vector3(clerk.position.x + 0.25, 1.55, clerk.position.z + 0.55);
    V.camFocus = new THREE.Vector3((clerk.position.x + V.bori.position.x) / 2, 0.5, (clerk.position.z + V.bori.position.z) / 2 + 0.3);
    V.camZoom = 0.52;                                          // 점원·상품·보리를 가까이서
    g.position.copy(from);
    handing = { g, id, k: 0, from };
    clerk.userData.hop = 1;
    say('여기 있어요~ 🎁 잘 써 주세요!', 2200);
  }
  function handed(id) {
    setLook({ bought: id, boughtSpot: -1 });                    // 마을 속 우리 집에 놓임 (방 상태에 저장)
    sparkle(V.bori, 1.4, 14);
    V.say('우와, 내 거야!', 1800);
    setTimeout(() => showDone(id), DEMO.handHold);
  }
  function showDone(id) {
    V.camZoom = 0.8;
    done.innerHTML = '<div class="v3s-dhead"><span class="v3s-emo">' + ITEMS[id].emo + '</span><b>' + ITEMS[id].name + josa(ITEMS[id].name) + ' 데려왔어요</b></div>' +
      '<ul><li><i>🏠</i>마을 속 우리 집에 놓였어요</li><li><i>📦</i>실물은 우리 집으로 배송돼요 <small>(일부 상품)</small></li></ul>' +
      '<div class="v3s-dbtns"><button type="button" class="v3d-btn ghost v3s-more">계속 구경하기</button><button type="button" class="v3d-btn mint v3s-home">🏠 우리 집에 가 보기</button></div>';
    done.hidden = false;
    done.querySelector('.v3s-home').addEventListener('click', () => { if (!V.demoOn) fadeTo('myroom3d'); });
    done.querySelector('.v3s-more').addEventListener('click', () => { done.hidden = true; panel.hidden = false; });
  }

  let greet = 1.5;
  ext.push({
    update(dt, t) {
      animateSeal(clerk, dt, t);
      if (clerk.userData.hop > 0) { clerk.userData.hop = Math.max(0, clerk.userData.hop - dt * 1.6); clerk.position.y = 0.55 + Math.abs(Math.sin(clerk.userData.hop * Math.PI * 2)) * 0.18; }
      if (handing) {                                          // 점원 → 보리에게 둥실 건네기
        const h = handing; h.k = Math.min(1, h.k + dt / HAND_SEC);
        const to = V.bori.position, k = h.k, e = k * k * (3 - 2 * k);
        h.g.position.set(h.from.x + (to.x - h.from.x) * e, h.from.y + (1.0 - h.from.y) * e + Math.sin(k * Math.PI) * 0.9, h.from.z + (to.z - h.from.z) * e);
        h.g.rotation.y += dt * 4;
        if (k >= 1) { scene.remove(h.g); handing = null; handed(h.id); }
      }
      const b = V.bori.position;
      goods.forEach(o => {                                    // 가까이 가면 살짝 떠오르며 이름표
        const near = showAll > 0 || Math.hypot(b.x - o.x, b.z - o.z) < 1.75;
        o.lift += ((near ? 1 : 0) - o.lift) * Math.min(1, dt * 6);
        o.g.position.y = 0.76 + o.lift * (0.35 + Math.sin(t * 2.5) * 0.06);
        o.g.rotation.y = o.lift > 0.05 ? o.g.rotation.y + dt * 1.4 * o.lift : o.g.rotation.y;
        o.tag.classList.toggle('on', near);
      });
      const dc = Math.hypot(b.x - COUNTER_FRONT.x, b.z - COUNTER_FRONT.z);
      if (showAll > 0) showAll -= dt;
      if (dc < 1.2 && !atCounter && !V.target && !holdPanel) { atCounter = true; faceTo(COUNTER.x, COUNTER.z); openPanel(); hint.classList.add('gone'); }
      if (dc > 2.2 && atCounter) { atCounter = false; closePanel(); }
      greet -= dt;
      if (greet <= 0 && !atCounter) { greet = 8; say('구경하고 가세요~ 🐚', 2200); }
    },
    afterRender() {
      goods.forEach(o => placeTag(o.tag, o.g, 0.95, 0));
      placeTag(clerkTag, clerk, 1.75 / 0.72 * 0.72 + 0.3, 0);
      if (clerkActor.bubble) placeTag(clerkActor.bubble, clerk, 2.05, 22);
    },
    pick(ray) {
      const meshes = [];
      goods.forEach(o => o.g.traverse(m => { if (m.isMesh) { m.userData.good = o; meshes.push(m); } }));
      const hit = ray.intersectObjects(meshes, false)[0];
      if (hit) { const o = hit.object.userData.good; walkTo(o.x + (o.x > 0 ? -1.1 : 1.1), o.z); return true; }
      return false;
    }
  });

  return {
    scene, ext, colliders, layer, ui,
    cam: { dist: 8.6, h: 7.6, ahead: 1.6, lookY: 0.9, fov: 55, yaw: Math.PI, follow: false, clampX: [-1.0, 1.0], clampZ: [-1.2, 1.6] },
    bound(x, z) { return [Math.max(-3.4, Math.min(3.4, x)), Math.max(-1.25, Math.min(3.6, z))]; },
    spawn: { x: 0, z: 3.3, ry: Math.PI },
    onEnter() { holdPanel = false; showAll = 0; atCounter = false; closePanel(); hint.classList.remove('gone'); greet = 1.2; if (handing) { scene.remove(handing.g); handing = null; } },
    goCounter(done) { walkTo(COUNTER_FRONT.x, COUNTER_FRONT.z, done); },
    goods, panel, done, clerk, takeHome,
    /* 자동 재생용 */
    startAtCounter() { holdPanel = true; atCounter = true; V.target = null; V.bori.position.set(COUNTER_FRONT.x, 0, COUNTER_FRONT.z); V.bori.rotation.y = V.heading = Math.atan2(COUNTER.x - COUNTER_FRONT.x, COUNTER.z - COUNTER_FRONT.z); hint.classList.add('gone'); },
    sweep(sec) {                                              // 카메라가 선반을 왼→오로 훑음 + 이름표 한꺼번에
      showAll = sec; V.camZoom = 0.82;
      const f = new THREE.Vector3(-2.3, 0.3, 0.9); V.camFocus = f;
      const t0 = performance.now();
      const step = () => { const k = Math.min(1, (performance.now() - t0) / (sec * 1000)); f.x = -2.3 + 4.6 * k; if (k < 1 && V.camFocus === f) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    },
    openPanel() { showAll = 0; V.camFocus = null; V.camZoom = 1; openPanel(); },
    pickCard(id) { sel = id; const c = panel.querySelector('[data-c="' + id + '"]'); panel.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('sel', x === c)); if (c) { c.classList.remove('pick'); void c.offsetWidth; c.classList.add('pick'); } const t = panel.querySelector('.v3s-take'); if (t) t.innerHTML = '🛍️ <b>' + ITEMS[id].name + '</b> 데려가기'; }
  };
}

/* 자동 재생: 카메라가 선반 훑기 → 카운터 맞춤 추천 → 물범 스크래처 고르기 → 데려가기(가까이서 건네기)
   → 확인 카드 → "우리 집에 가 보기" → 내 방에 놓기 → 보리가 사용 */
async function demo(T, ctx) {
  const V = api(), D = DEMO;
  T.mark('@start');
  ctx.startAtCounter();
  T.caption('줄무늬 차양 아래, 씰룩 상점');
  ctx.sweep(D.sweep / 1000);
  if (!await T.wait(D.sweep)) return;
  T.mark('입장·선반 훑기');
  T.caption('');
  ctx.openPanel(); T.mark('카운터 도착');
  if (!await T.wait(D.toCounter + D.cards)) return;
  T.mark('추천 카드');
  const card = ctx.panel.querySelector('[data-c="scratcher"]');
  if (card) T.tapEl(card);
  ctx.pickCard('scratcher');
  if (!await T.wait(D.pick)) return;
  T.mark('고르기');
  T.tapEl(ctx.panel.querySelector('.v3s-take'));
  T.caption('마을 상점에서 고른 ' + ITEMS.scratcher.name);
  if (!await T.wait(D.take + D.hand + D.handHold)) return;
  T.mark('데려가기');
  T.caption('');
  if (!await T.wait(D.confirm)) return;
  T.mark('확인 카드');
  T.press(ctx.done.querySelector('.v3s-home'));
  V.roomMode = 'place';                                      // 내 방: 데려온 물건 놓기·사용만
  await demoScene('room', T);
  T.mark('방으로 이동·놓기');
}

registerScene({ id: 'shop', routes: ['shop3d', 'demo-shop3d'], title: '씰룩 상점', tip: '상품 가까이 가 봐요', back: { place: 'shop' }, build, demo });
