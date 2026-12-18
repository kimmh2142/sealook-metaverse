/* 3D 씰룩 마을 — #demo-village3d 자동 재생 (녹화용, 약 15~18초)
   ① 환영 자막 + 카메라가 광장을 한 바퀴  ② 보리 뒤로 카메라가 돌아옴  ③ 보리가 극장 앞까지 걸어감
   ④ "들어가기" 버튼이 통통 → 눌러서 3D 극장(#theater3d)으로 입장
   걷기는 시간이 아니라 '도착'을 기다려서 넘어가므로, 기기가 느려도 순서가 꼬이지 않음.
   #demo-all 안에서는(T.chained) 한 바퀴를 짧게 돌고, 버튼을 누르는 데까지만 재생. */
import * as THREE from '../../lib/three/three.module.min.js';
import { onInit } from './village3d.js';

/* ---- 시간 설정 ---- */
const ORBIT_SEC = 7;          // 단독 재생: 광장 한 바퀴 (초)
const ORBIT_SEC_ALL = 2.6;    // #demo-all 안: 광장 한 바퀴 (초)
const ALL = { say: 400, walkDist: 3.2, pulse: 700 };   // 5차: #demo-all 안 약 6초 (극장 가까이에서 출발)
const WALK_SPEED = 3.4;       // 녹화용 걷기 속도 (평소 4.2)

onInit(V => {
  const el = V.el;

  V.villageDemo = async function (T) {
    const orbit = T.chained ? ORBIT_SEC_ALL : ORBIT_SEC;
    V.bori.position.set(0, 0, 8.5); V.bori.rotation.y = Math.PI; V.heading = Math.PI; V.camYaw = Math.PI;
    el.querySelector('.v3d-hint').classList.add('gone');
    el.querySelector('.v3d-enter').classList.remove('pulse');

    /* ① 광장 한 바퀴 */
    const look = new THREE.Vector3(0, 1.2, -1.5);
    const t0 = performance.now();              // 실제 시간 기준 → 자막과 박자가 맞음
    V.camOverride = () => {
      const ot = (performance.now() - t0) / 1000;
      const k = Math.min(1, ot / orbit), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const a = e * Math.PI * 2, R = 19 - Math.sin(k * Math.PI) * 2, H = 12.5 + Math.sin(k * Math.PI) * 1.5;
      V.camera.position.set(Math.sin(a) * R, H, Math.cos(a) * R + 0.5);
      V.camera.lookAt(look);
    };
    const theater = V.places.find(p => p.id === 'theater');
    if (T.chained) {                                 // 극장 입구 가까이에서 출발 (걷는 거리 줄임)
      const e = theater.entry, dx = 0 - e.x, dz = 8.5 - e.z, L = Math.hypot(dx, dz) || 1;
      V.bori.position.set(e.x + dx / L * ALL.walkDist, 0, e.z + dz / L * ALL.walkDist); V.heading = Math.atan2(-dx, -dz);
      T.caption('태그를 단 보리, 씰룩 마을 도착!');
      if (!await T.wait(orbit * 1000)) return;
      T.caption('');
    } else {
      T.caption('씰룩 마을에 오신 걸 환영해요');
      if (!await T.wait(orbit * 370)) return;
      T.caption('우리 아이와 이웃들이 함께 사는 섬');
      if (!await T.wait(orbit * 370)) return;
      T.caption('');
      if (!await T.wait(orbit * 260)) return;
    }

    /* ② 보리 뒤로 */
    V.camPos.copy(V.camera.position);
    V.camLook.copy(look);
    V.camOverride = null;
    T.say('극장에 가 볼까? 🎬', 2200);
    if (!await T.wait(T.chained ? ALL.say : 900)) return;

    /* ③ 극장 앞까지 걷기 (도착하면 다음) */
    V.speed = WALK_SPEED;
    const ok = await T.walk(theater.entry.x, theater.entry.z, 14000);
    V.speed = 4.2;
    if (!ok) return;

    /* ④ 들어가기 */
    const btn = el.querySelector('.v3d-enter');
    btn.classList.add('pulse');
    if (!await T.wait(T.chained ? ALL.pulse : 1200)) return;
    btn.classList.remove('pulse');
    if (T.chained) {                                // #demo-all: 누르는 모습만, 다음 장면은 demo-all 이 엶
      T.tap(btn.offsetLeft + btn.offsetWidth / 2, btn.offsetTop + btn.offsetHeight / 2);
      await T.wait(250);
      return;
    }
    T.tapEl(btn);                                   // → 3D 극장으로
  };
});
