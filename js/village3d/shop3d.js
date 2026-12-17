/* 3D 실내⑤ 상점 — #shop3d · #demo-shop3d
   줄무늬 차양 가게 안, 카운터 뒤 점박이 씰룩 점원, 진열대의 스크래처·물고기 쿠션·씰룩 인형(기본 도형).
   상품에 다가가면 살짝 떠오르며 이름표, 카운터에 다가가면 '보리 성향 맞춤 추천' 카드 3개 + 찜하기. 결제 없음. */
import * as THREE from '../../lib/three/three.module.min.js';
import { registerScene, walkTo, faceTo, placeTag } from './village3d.js';
import { makeSeal, animateSeal } from './characters.js';
import { box, cyl, sphere, sign, room, div, mat } from './kit3d.js';

/* ---- 자동 재생 시간 설정 (ms) ---- */
const DEMO = { intro: 1300, item: 2400, counter: 6000, heart: 900, outro: 2200 };   // 약 12초

const COUNTER = { x: 0, z: -2.3 };
const COUNTER_FRONT = { x: 1.0, z: -1.05 };              // 카운터 오른쪽 앞 (점원이 가려지지 않게)
const ITEMS = {
  scratcher: { name: '씰룩 스크래처', emo: '🐾', why: '박박 긁기 좋아하는 아이에게' },
  fish: { name: '물고기 쿠션', emo: '🐟', why: '꼭 끌어안고 자는 아이에게' },
  doll: { name: '씰룩 인형', emo: '🤍', why: '씰룩을 보면 고개를 갸웃하는 보리에게' },
  yarn: { name: '털실 공', emo: '🧶', why: '굴리며 노는 아이에게' },
  hammock: { name: '창가 해먹', emo: '☀️', why: '창가를 좋아하는 보리에게' },
  rod: { name: '깃털 낚싯대', emo: '🎣', why: '밤에 우다다하는 보리에게' },
  tent: { name: '숨숨집 텐트', emo: '⛺', why: '낯가림 있는 보리에게' },
  bed: { name: '구름 방석', emo: '☁️', why: '꿀잠 자는 보리에게' }
};
/* 성향(입구에서 고른 답) → 추천 상품 */
const BY_TRAIT = { '창가를 좋아해요': 'hammock', '이불 속이 좋아요': 'tent', '높은 곳이 좋아요': 'scratcher', '밤에 우다다': 'rod', '밤엔 꿀잠': 'bed', '낯가림 있어요': 'tent', '먼저 다가가요': 'yarn' };

function build(V) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#fdeee6');
  scene.add(new THREE.HemisphereLight('#fff6ee', '#f0d8c4', 1.8));
  const sun = new THREE.DirectionalLight('#fff0dc', 1.9);
  sun.position.set(5, 11, 8); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const ext = [], colliders = [];

  room(scene, { w: 8, d: 7.6, h: 3.8, floor: '#f6e2c8', wall: '#fff1d6', side: '#ffe6c4', trim: '#ff9e8f', planks: 10, plankLine: '#e8cba6' });
  /* 벽 줄무늬 + 안쪽 줄무늬 차양 */
  for (let i = 0; i < 9; i++) { const s = box(scene, 0.45, 3.8, 0.02, i % 2 ? '#fff1d6' : '#ffe0d8', -3.6 + i * 0.9, 1.9, -3.78); s.castShadow = false; }
  for (let i = 0; i < 10; i++) {
    const a = box(scene, 0.8, 0.08, 1.2, i % 2 ? '#ffffff' : '#ff9e8f', -3.6 + i * 0.8, 3.05, -3.2);
    a.rotation.x = 0.38;
  }
  sign(scene, '씰룩 상점', 2.6, 0.6, '#ff8f7d', '#ffffff', 0, 3.45, -3.7);
  /* 카운터 + 점박이 씰룩 점원 */
  box(scene, 3.6, 1.0, 0.9, '#d8a676', COUNTER.x, 0.5, COUNTER.z);
  box(scene, 3.8, 0.1, 1.05, '#fff6e6', COUNTER.x, 1.05, COUNTER.z);
  box(scene, 0.5, 0.35, 0.35, '#7ccfc5', 1.2, 1.28, COUNTER.z);                // 금전등록기 대신 조개 상자
  sphere(scene, 0.14, '#ffd0e4', 1.2, 1.5, COUNTER.z);
  const clerk = makeSeal({ spots: true, bow: '#2fb5ad' });
  clerk.scale.setScalar(0.72); clerk.position.set(-0.55, 0.55, COUNTER.z - 0.75);
  scene.add(clerk);
  cyl(scene, 0.5, 0.55, 0.55, 14, '#c49a6c', -0.55, 0.27, COUNTER.z - 0.75);
  colliders.push({ x: -1.1, z: COUNTER.z, r: 0.75 }, { x: 0, z: COUNTER.z, r: 0.75 }, { x: 1.1, z: COUNTER.z, r: 0.75 });
  /* 벽 선반 (장식) */
  [-1, 1].forEach(s => {
    [1.2, 2.1].forEach(y => box(scene, 0.5, 0.08, 2.6, '#c48a5a', s * 3.72, y, -1.3));
    ['#ffd36e', '#9fe3d6', '#ffb4a8', '#c8a8ff'].forEach((c, i) => box(scene, 0.32, 0.32, 0.32, c, s * 3.7, 1.42 + (i % 2) * 0.9, -2.2 + i * 0.6));
  });

  /* ---- 진열대 위 상품 6개 ---- */
  const layer = div('v3d-labels'); layer.dataset.for = 'shop';
  const goods = [];
  function stand(x, z) { cyl(scene, 0.55, 0.6, 0.7, 16, '#fff6e6', x, 0.35, z); cyl(scene, 0.62, 0.62, 0.06, 16, '#ff9e8f', x, 0.72, z); colliders.push({ x, z, r: 0.55 }); }
  function good(id, x, z, makeFn) {
    stand(x, z);
    const g = new THREE.Group(); g.position.set(x, 0.76, z); scene.add(g);
    makeFn(g);
    const tag = div('v3s-tag', '<i>' + ITEMS[id].emo + '</i>' + ITEMS[id].name, layer);
    goods.push({ id, g, x, z, tag, lift: 0 });
  }
  good('scratcher', -2.5, -0.1, g => {                                       // 씰룩 스크래처
    const b = sphere(g, 0.32, '#f2efe8', 0, 0.25, 0); b.scale.set(0.85, 0.75, 1.35);
    sphere(g, 0.22, '#f2efe8', 0, 0.38, 0.36);
    [-1, 1].forEach(s => sphere(g, 0.035, '#1f2533', s * 0.08, 0.42, 0.55));
    [-0.1, 0.08].forEach(z => { const r = cyl(g, 0.3, 0.3, 0.06, 14, '#d8b98a', 0, 0.25, z); r.rotation.x = Math.PI / 2; });
  });
  good('fish', -2.5, 1.9, g => {                                             // 물고기 쿠션
    const b = sphere(g, 0.36, '#ffb36b', 0, 0.3, 0); b.scale.set(0.55, 0.75, 1.3);
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.42, 4), mat('#ff8f7d')); t.position.set(0, 0.3, -0.58); t.rotation.x = -Math.PI / 2; t.scale.z = 0.4; t.castShadow = true; g.add(t);
    [-1, 1].forEach(s => sphere(g, 0.045, '#1f2533', s * 0.17, 0.38, 0.28));
    [0, 0.18].forEach(z => { const st = cyl(g, 0.36, 0.36, 0.05, 14, '#ffe08a', 0, 0.3, z - 0.05); st.rotation.x = Math.PI / 2; st.scale.set(0.56, 1, 0.78); });
  });
  good('doll', 2.5, -0.1, g => {                                             // 씰룩 인형
    const s = makeSeal(); s.scale.setScalar(0.36); s.position.y = -0.03; s.rotation.y = -0.4; g.add(s);
  });
  good('yarn', 2.5, 1.9, g => {
    sphere(g, 0.3, '#ff9fb6', 0, 0.3, 0);
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 6, 24), mat('#ffffff')); r.position.y = 0.3; r.rotation.y = 0.6; g.add(r);
    const r2 = r.clone(); r2.rotation.set(1.2, 0, 0.4); g.add(r2);
  });
  good('hammock', -0.9, 2.9, g => {
    [-0.4, 0.4].forEach(x => cyl(g, 0.04, 0.04, 0.6, 6, '#a87449', x, 0.3, 0));
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.07, 8, 16, Math.PI), mat('#9fd9e8')); h.rotation.z = Math.PI; h.position.y = 0.5; h.castShadow = true; g.add(h);
  });
  good('rod', 0.9, 2.9, g => {
    const st = cyl(g, 0.03, 0.03, 0.9, 6, '#c49a6c', 0, 0.45, 0); st.rotation.z = 0.5;
    ['#c8a8ff', '#ffd36e', '#7ccfc5'].forEach((c, i) => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 5), mat(c)); f.position.set(0.32 + i * 0.05, 0.12 + i * 0.05, i * 0.05 - 0.05); f.rotation.z = Math.PI; g.add(f); });
  });

  /* ---- UI ---- */
  const ui = div('v3d-ui v3s');
  ui.appendChild(layer);
  const clerkTag = div('v3d-name', '점원 씰룩', layer);
  const clerkActor = { bubble: null };
  ui.insertAdjacentHTML('beforeend',
    '<div class="v3d-hint v3s-hint">상품 가까이 가 보고, 카운터에서 추천을 받아요</div>' +
    '<div class="v3s-panel" hidden></div>');
  const panel = ui.querySelector('.v3s-panel'), hint = ui.querySelector('.v3s-hint');
  const wished = new Set();
  let atCounter = false;
  function say(text, ms) {
    if (clerkActor.bubble) clerkActor.bubble.remove();
    const b = div('v3d-bubble', null, layer); b.textContent = text; clerkActor.bubble = b;
    setTimeout(() => { if (clerkActor.bubble === b) { b.remove(); clerkActor.bubble = null; } }, ms || 2600);
  }
  function picks() {
    const out = [];
    (V.look.traits || []).forEach(t => { const id = BY_TRAIT[t]; if (id && out.indexOf(id) < 0) out.push(id); });
    if (V.look.tilt && out.indexOf('doll') < 0) out.unshift('doll');
    ['doll', 'fish', 'yarn'].forEach(id => { if (out.indexOf(id) < 0) out.push(id); });
    return out.slice(0, 3);
  }
  function openPanel() {
    const ids = picks();
    panel.innerHTML = '<div class="v3s-head"><b>보리 성향 맞춤 추천</b><small>' + (V.look.tag ? '태그 ' + V.look.tag + ' · ' : '') + '결제 없음 · 시연용</small></div>' +
      '<div class="v3s-cards">' + ids.map(id => '<div class="v3s-card"><span class="v3s-emo">' + ITEMS[id].emo + '</span><b>' + ITEMS[id].name + '</b><small>' + ITEMS[id].why + '</small>' +
        '<button type="button" data-w="' + id + '"' + (wished.has(id) ? ' class="on"' : '') + '>' + (wished.has(id) ? '♥ 찜했어요' : '♡ 찜하기') + '</button></div>').join('') + '</div>';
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
  function closePanel() { panel.hidden = true; V.camFocus = null; V.camZoom = 1; }

  let greet = 1.5;
  ext.push({
    update(dt, t) {
      animateSeal(clerk, dt, t);
      const b = V.bori.position;
      goods.forEach(o => {                                    // 가까이 가면 살짝 떠오르며 이름표
        const near = Math.hypot(b.x - o.x, b.z - o.z) < 1.75;
        o.lift += ((near ? 1 : 0) - o.lift) * Math.min(1, dt * 6);
        o.g.position.y = 0.76 + o.lift * (0.35 + Math.sin(t * 2.5) * 0.06);
        o.g.rotation.y = o.lift > 0.05 ? o.g.rotation.y + dt * 1.4 * o.lift : o.g.rotation.y;
        o.tag.classList.toggle('on', near);
      });
      const dc = Math.hypot(b.x - COUNTER_FRONT.x, b.z - COUNTER_FRONT.z);
      if (dc < 1.2 && !atCounter && !V.target) { atCounter = true; faceTo(COUNTER.x, COUNTER.z); openPanel(); hint.classList.add('gone'); }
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
    onEnter() { atCounter = false; closePanel(); hint.classList.remove('gone'); greet = 1.2; },
    goCounter(done) { walkTo(COUNTER_FRONT.x, COUNTER_FRONT.z, done); },
    goods, panel, clerk
  };
}

/* 자동 재생: 상품 구경(떠오르는 이름표) → 카운터 → 맞춤 추천 카드 → 찜하기 (약 12초) */
async function demo(T, ctx) {
  T.caption('줄무늬 차양 아래, 씰룩 상점');
  if (!await T.wait(DEMO.intro)) return;
  T.caption('');
  const fish = ctx.goods.find(g => g.id === 'fish');
  await T.walk(fish.x + 1.15, fish.z + 0.2, 5000);
  if (!await T.wait(DEMO.item)) return;
  T.tapAt(ctx.clerk, 1.0);
  await Promise.race([new Promise(r => ctx.goCounter(r)), T.wait(DEMO.counter)]);
  if (!await T.wait(1200)) return;
  const hearts = ctx.panel.querySelectorAll('[data-w]');
  if (hearts[0]) T.tapEl(hearts[0]);
  if (!await T.wait(DEMO.heart)) return;
  if (hearts[1]) T.tapEl(hearts[1]);
  if (!await T.wait(DEMO.outro)) return;
}

registerScene({ id: 'shop', routes: ['shop3d', 'demo-shop3d'], title: '씰룩 상점', tip: '상품 가까이 가 봐요', back: { place: 'shop' }, build, demo });
