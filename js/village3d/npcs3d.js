/* 3D 씰룩 마을 — 이웃 고양이(어슬렁 + 가끔 말풍선) · 분수 옆 바다표범(둥실) · 이름표 */
import * as THREE from '../../lib/three/three.module.min.js';
import { makeCat, animateCat, makeSeal, animateSeal } from './characters.js';
import { colliders, groundY } from './world.js';
import { onInit, toScreen } from './village3d.js';

const NEIGHBORS = [
  { name: '모카', body: '#b98a62', belly: '#f3e4d2', stripe: '#8f6443', x: -5, z: 5 },
  { name: '설기', body: '#f6f3ee', belly: '#ffffff', x: 6, z: -6 },
  { name: '까미', body: '#3a3640', belly: '#f2f2f2', x: -7, z: -7 },
  { name: '루나', body: '#a9adbb', belly: '#eef0f5', stripe: '#8b90a0', x: 7.5, z: 5.5 }
];
const LINES = ['햇살 좋다~ ☀️', '오늘 씰룩 봤어?', '분수 시원해 💦', '극장 갈 사람? 🎬', '냐옹 🐾', '조개 주웠다 🐚', '낮잠 자고 싶다…', '오늘도 반가워!'];
const SEAL_LINES = ['씰룩~ 💙', '둥실둥실', '반가워요!'];

function randomSpot() {                          // 광장 둘레 ~ 길 근처 (건물 안쪽은 피함)
  for (let k = 0; k < 20; k++) {
    const a = Math.random() * Math.PI * 2, r = 3.8 + Math.random() * 6.5;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (colliders.every(c => Math.hypot(x - c.x, z - c.z) > c.r + 1)) return [x, z];
  }
  return [0, 6];
}

onInit(V => {
  const layer = V.el.querySelector('.v3d-labels');
  const actors = [];

  function tag(cls, text) {
    const e = document.createElement('div');
    e.className = cls; e.textContent = text;
    layer.appendChild(e);
    return e;
  }

  NEIGHBORS.forEach((n, i) => {
    const cat = makeCat({ body: n.body, belly: n.belly, stripe: n.stripe });
    cat.scale.setScalar(0.88);
    cat.position.set(n.x, 0, n.z);
    cat.rotation.y = Math.random() * 6;
    V.scene.add(cat);
    actors.push({ kind: 'cat', obj: cat, name: tag('v3d-name', n.name), head: 2.35, target: null, wait: 1 + i * 1.3, heading: cat.rotation.y, stuck: 0, bubble: null });
  });
  /* 바다표범 2마리: 분수 옆에서 둥실 */
  [[-3.3, 2.6, 0.3], [-3.7, -2.1, -0.6]].forEach(([x, z, ry]) => {
    const s = makeSeal();
    s.position.set(x, 0, z); s.rotation.y = ry;
    V.scene.add(s);
    colliders.push({ x, z, r: 1.1 });
    actors.push({ kind: 'seal', obj: s, head: 2.1, bubble: null });
  });
  const boriTag = tag('v3d-name me', '보리');
  V.npcs = actors;

  function say(a, text, ms) {
    if (a.bubble) a.bubble.remove();
    a.bubble = tag('v3d-bubble', text);
    const b = a.bubble;
    setTimeout(() => { if (a.bubble === b) { b.remove(); a.bubble = null; } }, ms || 2600);
  }
  V.npcSay = say;
  let chatIn = 2.5;

  const sp = { x: 0, y: 0, visible: false }, head = new THREE.Vector3();
  function place(el, obj, h, dy) {
    head.set(obj.position.x, obj.position.y + h * obj.scale.y, obj.position.z);
    toScreen(head, sp);
    const d = V.camera.position.distanceTo(head);
    if (!sp.visible || d > 40) { el.style.opacity = 0; return; }
    const hw = (el.offsetWidth || 60) / 2 + 6, W = V.el.clientWidth;
    if (!el.classList.contains('v3d-bubble') && (sp.x < 0 || sp.x > W)) { el.style.opacity = 0; return; }   // 이름표는 화면 밖이면 숨김
    el.style.opacity = 1;
    sp.x = Math.min(W - hw, Math.max(hw, sp.x));          // 화면 밖으로 잘리지 않게
    el.style.transform = 'translate(' + sp.x.toFixed(1) + 'px,' + (sp.y - (dy || 0)).toFixed(1) + 'px) translate(-50%,-100%)';
  }

  V.ext.push({
    update(dt, t) {
      actors.forEach(a => {
        if (a.kind === 'seal') { animateSeal(a.obj, dt, t); return; }
        const o = a.obj;
        let moving = 0;
        if (a.target) {
          const dx = a.target[0] - o.position.x, dz = a.target[1] - o.position.z, d = Math.hypot(dx, dz);
          if (d < 0.3) { a.target = null; a.wait = 2 + Math.random() * 4; }
          else {
            const step = 1.5 * dt;
            let nx = o.position.x + dx / d * step, nz = o.position.z + dz / d * step;
            const all = colliders.concat([{ x: V.bori.position.x, z: V.bori.position.z, r: 0.7 }],
              actors.filter(b => b !== a && b.kind === 'cat').map(b => ({ x: b.obj.position.x, z: b.obj.position.z, r: 0.5 })));
            for (const c of all) {
              const ox = nx - c.x, oz = nz - c.z, dd = Math.hypot(ox, oz), min = c.r + 0.5;
              if (dd < min && dd > 1e-4) { nx = c.x + ox / dd * min; nz = c.z + oz / dd * min; }
            }
            if (Math.hypot(nx - o.position.x, nz - o.position.z) < step * 0.2) {
              a.stuck += dt; if (a.stuck > 1) { a.target = null; a.wait = 0.5; a.stuck = 0; }
            } else a.stuck = 0;
            o.position.x = nx; o.position.z = nz;
            a.heading = Math.atan2(dx, dz);
            moving = 0.6;
          }
        } else {
          a.wait -= dt;
          if (a.wait <= 0) a.target = randomSpot();
        }
        o.position.y = groundY(o.position.x, o.position.z);
        let dh = a.heading - o.rotation.y; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        o.rotation.y += dh * Math.min(1, dt * 5);
        animateCat(o, dt, moving, t);
      });
      chatIn -= dt;
      if (chatIn <= 0) {                               // 몇 초마다 한 명씩 말풍선
        chatIn = 3.5 + Math.random() * 3;
        const a = actors[Math.floor(Math.random() * actors.length)];
        say(a, a.kind === 'seal' ? SEAL_LINES[Math.floor(Math.random() * SEAL_LINES.length)] : LINES[Math.floor(Math.random() * LINES.length)]);
      }
    },
    afterRender() {
      actors.forEach(a => {
        if (a.name) place(a.name, a.obj, a.head, 0);
        if (a.bubble) place(a.bubble, a.obj, a.head, a.name ? 24 : 4);
      });
      place(boriTag, V.bori, 2.4, 0);
      if (V.boriBubble) place(V.boriBubble, V.bori, 2.4, 24);
    }
  });
});
