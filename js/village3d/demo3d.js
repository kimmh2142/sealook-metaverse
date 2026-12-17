/* 3D 씰룩 마을 — #demo-village3d 자동 재생 (녹화용, 약 15~18초)
   ① 환영 자막 + 카메라가 광장을 한 바퀴  ② 보리 뒤로 카메라가 돌아옴  ③ 보리가 극장 앞까지 걸어감
   ④ "들어가기" 버튼이 통통 → 눌러서 기존 #theater 화면으로 입장
   걷기는 시간이 아니라 '도착'을 기다려서 넘어가므로, 기기가 느려도 순서가 꼬이지 않음. */
import * as THREE from '../../lib/three/three.module.min.js';
import { onInit, onOpen, walkTo } from './village3d.js';

const ORBIT_SEC = 7;

onInit(V => {
  const el = V.el;
  const caption = document.createElement('div');
  caption.className = 'v3d-caption gone';
  el.appendChild(caption);
  const layer = el.querySelector('.v3d-labels');
  let run = 0;                                     // 다시 열면 이전 재생은 무시

  function setCaption(text) {
    if (!text) { caption.classList.add('gone'); return; }
    caption.textContent = text; caption.classList.remove('gone');
  }
  function boriSay(text, ms) {
    if (V.boriBubble) V.boriBubble.remove();
    const b = document.createElement('div');
    b.className = 'v3d-bubble'; b.textContent = text;
    layer.appendChild(b); V.boriBubble = b;
    setTimeout(() => { if (V.boriBubble === b) { b.remove(); V.boriBubble = null; } }, ms || 2400);
  }
  const wait = (ms, id) => new Promise(r => setTimeout(() => r(id === run), ms));

  V.startDemo = async function () {
    const id = ++run;
    /* 처음 자리로 */
    V.input = false; V.target = null; V.path = []; V.keys = {};
    V.bori.position.set(0, 0, 8.5); V.bori.rotation.y = Math.PI; V.heading = Math.PI; V.camYaw = Math.PI;
    el.querySelector('.v3d-hint').classList.add('gone');
    el.querySelector('.v3d-tip').textContent = '자동 재생 중';
    el.classList.add('demo');                       // 녹화용: 화면 가장자리 이름표는 숨김
    el.querySelector('.v3d-enter').classList.remove('pulse');

    /* ① 광장 한 바퀴 */
    const look = new THREE.Vector3(0, 1.2, -1.5);
    const t0 = performance.now();              // 실제 시간 기준 → 자막과 박자가 맞음
    V.camOverride = () => {
      const ot = (performance.now() - t0) / 1000;
      const k = Math.min(1, ot / ORBIT_SEC), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const a = e * Math.PI * 2, R = 19 - Math.sin(k * Math.PI) * 2, H = 12.5 + Math.sin(k * Math.PI) * 1.5;
      V.camera.position.set(Math.sin(a) * R, H, Math.cos(a) * R + 0.5);
      V.camera.lookAt(look);
    };
    setCaption('씰룩 마을에 오신 걸 환영해요');
    if (!await wait(2600, id)) return;
    setCaption('우리 아이와 이웃들이 함께 사는 섬');
    if (!await wait(2600, id)) return;
    setCaption('');
    if (!await wait(Math.max(0, ORBIT_SEC * 1000 - 5200), id)) return;

    /* ② 보리 뒤로 */
    V.camPos.copy(V.camera.position);
    V.camLook.copy(look);
    V.camOverride = null;
    boriSay('극장에 가 볼까? 🎬', 2200);
    if (!await wait(900, id)) return;

    /* ③ 극장 앞까지 걷기 (도착하면 다음) */
    const theater = V.places.find(p => p.id === 'theater');
    V.speed = 3.4;                                  // 녹화용으로 조금 천천히 (전체 약 16초)
    V.arriveLoose = true;                           // 혹시 막혀도 멈추지 않고 다음으로
    await Promise.race([new Promise(r => walkTo(theater.entry.x, theater.entry.z, r)), new Promise(r => setTimeout(r, 14000))]);
    V.arriveLoose = false;
    V.speed = 4.2;
    if (id !== run) return;

    /* ④ 들어가기 */
    const btn = el.querySelector('.v3d-enter');
    btn.classList.add('pulse');
    setCaption('');
    if (!await wait(1500, id)) return;
    btn.classList.remove('pulse');
    btn.style.transform = 'translateX(-50%) scale(.94)';
    if (!await wait(160, id)) return;
    btn.style.transform = '';
    V.enterPlace(theater);
    el.classList.remove('demo');
    el.querySelector('.v3d-tip').textContent = '탭한 곳으로 걸어가요';
  };

  onOpen(route => {
    if (route === 'demo-village3d') V.startDemo();
    else { run++; V.speed = 4.2; el.classList.remove('demo'); V.input = true; V.camOverride = null; setCaption(''); el.querySelector('.v3d-tip').textContent = '탭한 곳으로 걸어가요'; }
  });
});
