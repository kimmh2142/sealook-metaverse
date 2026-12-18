/* 디자인 통일 2: #demo-arrive3d — 준호 앱(SEALOOK ON)에서 들어와 광장에 도착 (약 5초, #demo-enter 의 뒤쪽 절반)
   보리가 마을 남쪽 길에서 출발 → 분수 광장 앞까지 걸어옴 → "광장 도착!" 말풍선. 끝나면 그대로 직접 걸어 다닐 수 있음. */
import { onInit, FROM_APP } from './village3d.js';

const START_Z = 17;      // 출발: 쉼터와 별빛 언덕 사이 길 (광장 남쪽)
const PLAZA_Z = 5.2;     // 도착: 분수 광장 둘레 안쪽 (광장 반지름 6.6)
const WALK_SPEED = 3.4;  // 녹화용 걷기 속도 (평소 4.2)

onInit(V => {
  V.arriveDemo = async function (T) {
    T.mark('@start');
    V.bori.position.set(0, 0, START_Z); V.bori.rotation.y = Math.PI; V.heading = Math.PI; V.camYaw = Math.PI;
    V.el.querySelector('.v3d-hint').classList.add('gone');
    V.speed = WALK_SPEED;
    if (!await T.wait(FROM_APP ? 1500 : 300)) return;   // 준호 앱에서 들어오면 동그란 전환(1.5초)이 끝난 뒤 출발
    T.caption('씰룩 마을 광장으로 가요');
    if (!await T.walk(0, PLAZA_Z, 6000)) return;
    T.mark('arrive');
    T.caption('');
    T.say('광장 도착! 🐾', 2200);
    V.speed = 4.2;
    await T.wait(1400);
  };
});
