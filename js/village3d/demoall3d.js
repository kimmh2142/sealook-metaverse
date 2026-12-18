/* #demo-all — 녹화용 한 번에 보기 (실제 기기 약 80초, 90초 안쪽)
   입구에서 태그 받기 → 마을 걷기 → 극장 → 상점(데려가기) → 내 방(놓기·사용) → 닮아 가기(마지막)
   장면마다 자기 자동 재생(demo)을 그대로 쓰고, 사이사이 하얗게 전환. 주소를 바꾸면 바로 멈춤.
   장면별 시간은 각 파일 맨 위 DEMO 설정값에서 조절. */
import { api, demoScene, resetLook, onRunAll } from './village3d.js';

/* ---- 순서 설정 ---- */
const ORDER = [
  { scene: 'entrance' },               // 태그 #0317 받기 (약 14초)
  { scene: 'village' },                // 광장 한 바퀴 → 극장 앞까지 걷기 (약 13초)
  { scene: 'theater' },                // 방석에 앉아 반응 (약 13초)
  { scene: 'shop' },                   // 맞춤 추천 → 데려가기 → 확인 카드 → (내 방으로) 놓기·사용 (약 20초, shop3d.js 안에서 내 방까지)
  { scene: 'room', mode: 'grow' },     // 기록 4개 → 닮아 가는 보리 → 비교 (약 28초)
  { scene: 'room', mode: 'record' },   // 닮은 행동 → 영상으로 남기기 → 앨범 (약 10초)
  { scene: 'room', mode: 'share' }     // 씰룩 스티커 붙여 스토리 공유 (약 12초, 마지막)
];

onRunAll(async function (T) {
  const V = api();
  const t0 = performance.now();
  resetLook(false);                                    // 처음 보리부터 (태그·특징 없음)
  V.demoAllLog = [];
  for (const step of ORDER) {
    if (!T.alive()) return;
    V.roomMode = step.mode || 'room';
    const s0 = performance.now();
    const ok = await demoScene(step.scene, T);
    V.demoAllLog.push(step.scene + (step.mode ? ':' + step.mode : '') + ' ' + Math.round((performance.now() - s0) / 100) / 10 + 's');
    if (!ok) return;
  }
  V.demoAllSec = Math.round((performance.now() - t0) / 100) / 10;   // 실제 걸린 시간 (점검용)
  V.demoOn = false; V.input = true; V.el.classList.remove('demo');
});
