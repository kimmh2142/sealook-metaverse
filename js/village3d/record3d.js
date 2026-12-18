/* 내 방 안에서 이어지는 두 장면
   · #record3d  영상으로 남기기: 닮아 간 보리가 특징대로 행동(창가 방석 → 배 뒤집고 눕기 → 씰룩 TV에 갸웃)
                → "🎥 영상으로 남기기" → 뷰파인더·REC 연출(실제 녹화 아님) → 찰칵 + 썸네일이 앨범으로 → '보리의 하루' 카드
   · #share3d   스티커 붙여 스토리 공유: 9:16 미리보기 + 씰룩 스티커 서랍(탭해서 붙이고 끌어서 옮기고 ↻ 로 살짝 회전)
                → "스토리에 올리기" → 일반 공유 시트(실제 앱 로고 없음) → 공유 완료 화면. 실제 SNS 연동 없음.
   움직임은 CSS 애니메이션 대신 requestAnimationFrame 으로 (3D 화면이 바쁠 때 CSS 투명도 애니메이션이 멈추는 경우가 있었음) */
import * as THREE from '../../lib/three/three.module.min.js';
import { setLook, fadeTo, sparkle, face, snap } from './village3d.js';
import { setPose } from './characters.js';
import { div } from './kit3d.js';
import { C } from './palette3d.js';

/* ---- 시간 설정 (ms) ---- */
export const DEMO_REC = {      // #demo-record3d 약 10초
  behave: 2600,   // 보리가 방석으로 → 배 뒤집기 → TV 보고 갸웃 (자막 함께)
  press: 400,     // 버튼 누름
  rec: 3600,      // 녹화 연출 (카메라가 천천히 다가감)
  fly: 1200,      // 찰칵 + 썸네일이 앨범으로
  card: 2200      // '보리의 하루' 카드
};
export const DEMO_SHARE = {    // #demo-share3d 약 12초
  intro: 2200,    // 자막 + 미리보기
  sticker: 900,   // 스티커 하나 붙이는 간격
  drag: 800,      // 끌어서 옮기기
  rotate: 500,    // ↻ 살짝 회전
  post: 700,      // '스토리에 올리기'
  sheet: 1100,    // 공유 시트
  done: 3000      // 공유 완료 화면
};
const REC_SEC = DEMO_REC.rec / 1000;

const SEAL = (extra, mouth) => '<svg viewBox="0 0 120 90" width="100%" height="100%"><ellipse cx="58" cy="60" rx="44" ry="24" fill="' + C('rec-svg-01') + '" stroke="' + C('rec-svg-02') + '" stroke-width="3"/><circle cx="84" cy="40" r="25" fill="' + C('rec-svg-01') + '" stroke="' + C('rec-svg-02') + '" stroke-width="3"/><ellipse cx="30" cy="78" rx="14" ry="6" fill="' + C('rec-svg-03') + '" transform="rotate(-20 30 78)"/><circle cx="76" cy="37" r="3.6" fill="' + C('rec-svg-04') + '"/><circle cx="93" cy="37" r="3.6" fill="' + C('rec-svg-04') + '"/><ellipse cx="85" cy="46" rx="4" ry="3" fill="' + C('rec-svg-05') + '"/>' + (mouth || '<path d="M80 51 q5 4 10 0" stroke="' + C('rec-svg-05') + '" stroke-width="2" fill="none"/>') + '<circle cx="70" cy="47" r="4" fill="' + C('rec-svg-06') + '" opacity=".8"/><circle cx="99" cy="47" r="4" fill="' + C('rec-svg-06') + '" opacity=".8"/>' + (extra || '') + '</svg>';
export const STICKERS = [
  { id: 'seal1', label: '씰룩', html: () => SEAL('<text x="10" y="22" font-size="17" font-weight="900" fill="' + C('rec-svg-07') + '">hi!</text>'), w: 84 },
  { id: 'seal2', label: '씰룩 하트', html: () => SEAL('<path d="M22 14 c-6-8-18-2-12 8 l12 12 12-12 c6-10-6-16-12-8z" fill="' + C('rec-svg-08') + '"/>'), w: 84 },
  { id: 'seal3', label: '씰룩 낮잠', html: () => SEAL('<text x="8" y="26" font-size="16" font-weight="900" fill="' + C('rec-svg-09') + '">Zz</text>', '<path d="M80 50 h10" stroke="' + C('rec-svg-05') + '" stroke-width="2"/>'), w: 84 },
  { id: 'tag', label: '태그', html: tag => '<span class="v3h-chip tag">' + (tag || '#0317') + ' 보리</span>', w: 0 },
  { id: 'hash', label: '해시태그', html: () => '<span class="v3h-chip hash">#sealookforcats</span>', w: 0 },
  { id: 'loc', label: '위치', html: () => '<span class="v3h-chip loc">📍 씰룩 마을</span>', w: 0 }
];
/* 스티커가 처음 붙는 자리 (미리보기 안 비율) */
const SLOTS = [[0.3, 0.2], [0.7, 0.13], [0.38, 0.91], [0.25, 0.62], [0.78, 0.5], [0.5, 0.42]];   // 가운데(보리)는 비워 둠

export function tween(ms, fn, done) {
  const t0 = performance.now();
  const step = () => { const k = Math.min(1, (performance.now() - t0) / ms); fn(k); if (k < 1) requestAnimationFrame(step); else if (done) done(); };
  requestAnimationFrame(step);
}
const ease = k => k * k * (3 - 2 * k);
function today() { const d = new Date(); return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0'); }

/* R: 방 장면이 넘겨 주는 것 { scene, ui, layer, $, openPop, closePop, poseOnCushion, tv, startTilt, CUSHION } */
export function buildRecord(V, R) {
  const { ui, $ } = R;
  ui.insertAdjacentHTML('beforeend',
    /* 영상으로 남기기 */
    '<button type="button" class="v3d-btn v3c-btn rec-only">🎥 영상으로 남기기</button>' +
    '<button type="button" class="v3c-albumbtn rec-only" aria-label="앨범">📒<b hidden>0</b></button>' +
    '<div class="v3c-vf rec-only" hidden><i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i>' +
    '<span class="v3c-rec"><i></i>REC <b>00:00</b></span><span class="v3c-meta">HD · 보리의 하루</span><span class="v3c-cross"></span></div>' +
    '<div class="v3c-flash" hidden></div>' +
    '<img class="v3c-fly" hidden alt="">' +
    '<div class="v3c-saved rec-only" hidden></div>' +
    /* 스티커 붙여 공유 */
    '<div class="v3h share-only">' +
      '<div class="v3h-story"><img class="v3h-bg" alt=""><div class="v3h-bar"><i></i></div>' +
      '<div class="v3h-who"><span>🐾</span><b>보리의 하루</b><small>방금</small></div><div class="v3h-layer"></div></div>' +
      '<div class="v3h-drawer"><div class="v3h-dt"><b>씰룩 스티커</b><small>탭해서 붙이고, 끌어서 옮겨요</small></div>' +
      '<div class="v3h-stickers">' + STICKERS.map(s => '<button type="button" data-st="' + s.id + '" class="' + (s.w ? 'seal' : 'chip') + '">' + s.html('#0317') + '</button>').join('') + '</div>' +
      '<p class="v3h-note">공유는 보호자가 고른 장면만 · 씰룩 스티커는 권리자 승인 이미지</p>' +
      '<button type="button" class="v3d-btn v3h-post">스토리에 올리기</button></div>' +
      '<div class="v3h-sheet" hidden><div class="v3g-grab"></div><h4>공유하기</h4><div class="v3h-apps">' +
        '<button type="button" data-app="story"><span class="ring">＋</span>내 스토리</button>' +
        '<button type="button" data-app="msg"><span>💬</span>메시지</button>' +
        '<button type="button" data-app="link"><span>🔗</span>링크 복사</button>' +
        '<button type="button" data-app="save"><span>⬇️</span>기기에 저장</button>' +
        '<button type="button" data-app="more"><span>⋯</span>더보기</button></div>' +
        '<p class="v3h-note">실제 SNS 로 보내지 않아요 · 시연용</p><button type="button" class="v3d-btn ghost v3h-cancel">취소</button></div>' +
      '<div class="v3h-done" hidden><div class="v3h-mini"></div><div class="v3h-hearts"></div><b class="v3h-ok">공유 완료!</b>' +
        '<p>보리의 하루가 내 스토리에 올라갔어요</p><div class="v3h-dbtns"><button type="button" class="v3d-btn ghost v3h-again">스티커 다시 꾸미기</button><button type="button" class="v3d-btn mint v3h-home">🏠 내 방으로</button></div></div>' +
    '</div>');

  /* ================= 영상으로 남기기 ================= */
  let recording = false, behaving = null;
  const vf = $('.v3c-vf'), flash = $('.v3c-flash'), fly = $('.v3c-fly'), saved = $('.v3c-saved'), recBtn = $('.v3c-btn'), albumBtn = $('.v3c-albumbtn');

  /* 쌓인 특징대로: 창가 방석 → 배 뒤집고 눕기 → (TV에 씰룩) 고개 갸웃 */
  function behave() {
    return new Promise(res => {
      R.poseOnCushion(() => {
        behaving = setTimeout(() => { R.tv(true); R.startTilt(); res(); }, 700);
      });
    });
  }
  function lineOf() {
    const L = V.look;
    return (L.cushion && L.belly ? '창가에서 배 뒤집고 낮잠' : '창가에서 낮잠') + (L.tilt ? ' · 씰룩 TV엔 갸웃' : '');
  }
  function renderAlbumBadge() {
    const n = (V.look.album || []).length, b = albumBtn.querySelector('b');
    b.hidden = !n; b.textContent = n;
  }
  /* 방금 그린 3D 화면 → 9:16 썸네일 */
  function capture() {
    return new Promise(res => {
      V.captureNext = canvas => {
        const W = canvas.width, H = canvas.height, ch = Math.min(H, W / 0.5625), cw = ch * 0.5625;
        const c = document.createElement('canvas'); c.width = 216; c.height = 384;
        c.getContext('2d').drawImage(canvas, (W - cw) / 2, (H - ch) / 2 * 0.8, cw, ch, 0, 0, 216, 384);
        res(c.toDataURL('image/jpeg', 0.78));
      };
    });
  }
  function record() {
    if (recording) return Promise.resolve();
    recording = true;
    recBtn.hidden = true; saved.hidden = true; albumBtn.classList.add('v3c-wait');
    vf.hidden = false;
    V.caption('우리 아이를 닮은 순간을,<small>영상으로 남겨요</small>');
    V.hideBoriTag = true;
    const head = new THREE.Vector3(); V.bori.userData.head.getWorldPosition(head);
    const f = new THREE.Vector3(head.x, 0.1, head.z + 0.6); f.free = true;
    V.camFocus = f;
    const z0 = V.camZoom || 1, recEl = vf.querySelector('b'), dot = vf.querySelector('.v3c-rec i');
    return new Promise(res => {
      tween(REC_SEC * 1000, k => {
        V.camZoom = z0 + (0.42 - z0) * ease(k);                        // 천천히 보리에게 다가감
        recEl.textContent = '00:0' + Math.min(9, Math.floor(k * REC_SEC + 0.0001));
        dot.style.opacity = (Math.floor(k * REC_SEC * 2) % 2) ? 0.25 : 1;
      }, () => {
        recEl.textContent = '00:0' + Math.round(REC_SEC);
        capture().then(thumb => finish(thumb).then(res));
      });
    });
  }
  function finish(thumb) {
    return new Promise(res => {
      /* 찰칵: 하얀 플래시 */
      flash.hidden = false;
      tween(380, k => { flash.style.opacity = (1 - k).toFixed(2); }, () => { flash.hidden = true; });
      vf.hidden = true; V.caption('');
      /* 썸네일이 오른쪽 아래 앨범 아이콘으로 날아감 */
      const box = V.el.getBoundingClientRect(), s = box.width / (V.el.offsetWidth || box.width);
      const ab = albumBtn.getBoundingClientRect();
      const tx = (ab.left + ab.width / 2 - box.left) / s, ty = (ab.top + ab.height / 2 - box.top) / s;
      const W = V.el.clientWidth, H = V.el.clientHeight, sx = W / 2, sy = H * 0.42;
      fly.src = thumb;
      fly.style.transform = 'translate(' + sx + 'px,' + sy + 'px) translate(-50%,-50%)';   // 처음 한 프레임이 왼쪽 위에 보이지 않게
      fly.hidden = false;
      tween(DEMO_REC.fly * 0.7, k => {
        const e = ease(k);
        const x = sx + (tx - sx) * e, y = sy + (ty - sy) * e - Math.sin(k * Math.PI) * 60, sc = 1 - 0.86 * e;
        fly.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-50%) scale(' + sc.toFixed(3) + ') rotate(' + (-8 * e).toFixed(1) + 'deg)';
      }, () => {
        fly.hidden = true;
        const entry = { date: today(), line: lineOf(), thumb };
        setLook({ album: [entry].concat(V.look.album || []).slice(0, 4), stickers: [] });
        renderAlbumBadge();
        tween(400, k => { albumBtn.style.transform = 'scale(' + (1 + Math.sin(k * Math.PI) * 0.35).toFixed(3) + ')'; });
        albumBtn.classList.remove('v3c-wait');
        V.hideBoriTag = false; V.camFocus = null; V.camZoom = 1;
        showSaved(entry);
        recording = false;
        res();
      });
    });
  }
  function cardHtml(e, i) {
    return '<div class="v3c-day"><img src="' + e.thumb + '" alt=""><div><b>보리의 하루</b><small>' + e.date + '</small><p>' + e.line + '</p>' +
      '<button type="button" class="v3d-btn mint v3c-share" data-i="' + i + '">공유하기</button></div></div>';
  }
  function showSaved(entry) {
    saved.innerHTML = '<div class="v3c-sh"><b>📒 앨범에 저장했어요</b><button type="button" class="v3c-x" aria-label="닫기">✕</button></div>' + cardHtml(entry, 0);
    saved.hidden = false;
    saved.querySelector('.v3c-x').addEventListener('click', () => { saved.hidden = true; recBtn.hidden = false; });
    saved.querySelector('.v3c-share').addEventListener('click', () => { if (!V.demoOn) fadeTo('share3d'); });
  }
  function openAlbum() {
    const list = V.look.album || [];
    R.openPop('<h4>📒 보리의 앨범</h4>' + (list.length ? list.map(cardHtml).join('') : '<p class="v3c-empty">아직 남긴 영상이 없어요.<br>🎥 영상으로 남기기를 눌러 보세요</p>'));
    R.popCard().querySelectorAll('.v3c-share').forEach(b => b.addEventListener('click', () => { R.closePop(); setLook({ stickers: [], albumPick: +b.dataset.i }); fadeTo('share3d'); }));
  }
  recBtn.addEventListener('click', () => { if (!V.demoOn) record(); });
  albumBtn.addEventListener('click', () => { if (!V.demoOn && !recording) openAlbum(); });

  /* ================= 스티커 붙여 공유 ================= */
  const story = $('.v3h-story'), layerEl = $('.v3h-layer'), bg = $('.v3h-bg'), sheet = $('.v3h-sheet'), done = $('.v3h-done');
  let placed = [], sel = null;
  function stickerEl(p) {
    const def = STICKERS.find(s => s.id === p.id);
    const el = document.createElement('div');
    el.className = 'v3h-st ' + (def.w ? 'seal' : 'chip');
    el.innerHTML = def.html(V.look.tag) + '<button type="button" class="v3h-rot" aria-label="회전">↻</button>';
    if (def.w) el.style.width = def.w + 'px';
    layerEl.appendChild(el);
    p.el = el;
    place(p);
    el.addEventListener('pointerdown', e => {
      if (e.target.closest('.v3h-rot')) return;
      e.preventDefault(); select(p);
      const r = layerEl.getBoundingClientRect(), s = r.width / layerEl.offsetWidth;
      const ox = p.x, oy = p.y, sx = e.clientX, sy = e.clientY;
      const mv = ev => { p.x = ox + (ev.clientX - sx) / s / layerEl.offsetWidth; p.y = oy + (ev.clientY - sy) / s / layerEl.offsetHeight; place(p); };
      const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); save(); };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
    });
    el.querySelector('.v3h-rot').addEventListener('click', e => { e.stopPropagation(); if (!V.demoOn) rotate(p); });
    return el;
  }
  /* 미리보기 밖으로 못 나가게 */
  function place(p) {
    const el = p.el, W = layerEl.offsetWidth, H = layerEl.offsetHeight;
    const hw = el.offsetWidth / 2 / W, hh = el.offsetHeight / 2 / H;
    p.x = Math.max(hw + 0.02, Math.min(1 - hw - 0.02, p.x)); p.y = Math.max(hh + 0.02, Math.min(1 - hh - 0.02, p.y));
    el.style.left = (p.x * 100).toFixed(2) + '%'; el.style.top = (p.y * 100).toFixed(2) + '%';
    el.style.transform = 'translate(-50%,-50%) rotate(' + p.rot + 'deg)';
  }
  function select(p) { placed.forEach(q => q.el.classList.toggle('sel', q === p)); sel = p; }
  function rotate(p) { p.rot = p.rot >= 16 ? -16 : p.rot + 8; place(p); save(); }
  function save() { setLook({ stickers: placed.map(p => ({ id: p.id, x: +p.x.toFixed(3), y: +p.y.toFixed(3), rot: p.rot })) }); }
  function addSticker(id) {
    const [x, y] = SLOTS[placed.length % SLOTS.length];
    const p = { id, x, y, rot: Math.round((Math.random() * 2 - 1) * 8) };
    placed.push(p); stickerEl(p); select(p);
    tween(320, k => { p.el.style.transform = 'translate(-50%,-50%) rotate(' + p.rot + 'deg) scale(' + (0.4 + 0.6 * ease(k) + Math.sin(k * Math.PI) * 0.15).toFixed(3) + ')'; }, () => place(p));
    save();
    return p;
  }
  ui.querySelectorAll('[data-st]').forEach(b => b.addEventListener('click', () => { if (!V.demoOn) addSticker(b.dataset.st); }));   // 자동 재생은 직접 붙임 (탭 표시가 클릭까지 해서 두 번 붙지 않게)
  $('.v3h-post').addEventListener('click', () => { select(null); sheet.hidden = false; });
  $('.v3h-cancel').addEventListener('click', () => { sheet.hidden = true; });
  ui.querySelectorAll('[data-app]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.app === 'story') posted();
    else { b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 500); }
  }));
  $('.v3h-again').addEventListener('click', () => { done.hidden = true; });
  $('.v3h-home').addEventListener('click', () => { if (!V.demoOn) fadeTo('myroom3d'); });
  function posted() {
    sheet.hidden = true;
    const mini = done.querySelector('.v3h-mini');
    mini.innerHTML = ''; const cl = story.cloneNode(true); cl.querySelectorAll('.v3h-rot').forEach(x => x.remove()); cl.querySelectorAll('.sel').forEach(x => x.classList.remove('sel'));
    mini.appendChild(cl);
    done.hidden = false;
    const hearts = done.querySelector('.v3h-hearts'); hearts.innerHTML = '';
    for (let i = 0; i < 7; i++) {                                // 하트가 떠오름
      const h = document.createElement('i'); h.textContent = ['💗', '💙', '🤍'][i % 3]; hearts.appendChild(h);
      const x0 = 30 + Math.random() * 40, dl = i * 220, dur = 1500 + Math.random() * 500;
      h.style.left = x0 + '%'; h.style.opacity = 0;
      setTimeout(() => tween(dur, k => { h.style.transform = 'translate(' + (Math.sin(k * 6 + i) * 14).toFixed(1) + 'px,' + (-k * 190).toFixed(1) + 'px) scale(' + (0.7 + k * 0.6).toFixed(2) + ')'; h.style.opacity = (k < 0.2 ? k * 5 : 1 - (k - 0.2) / 0.8).toFixed(2); }), dl);
    }
    const ok = done.querySelector('.v3h-ok');
    tween(500, k => { ok.style.transform = 'scale(' + (0.6 + 0.4 * ease(k) + Math.sin(k * Math.PI) * 0.15).toFixed(3) + ')'; });
  }
  /* 앨범이 비어 있으면(바로 #share3d 로 온 경우) 지금 장면을 한 장 남겨 둠 */
  function ensureShot() {
    if ((V.look.album || []).length) return Promise.resolve();
    R.poseOnCushion(null, true); R.tv(true); R.startTilt();
    V.bori.updateMatrixWorld(true);
    const head = new THREE.Vector3(); V.bori.userData.head.getWorldPosition(head);
    const f = new THREE.Vector3(head.x, 0.1, head.z + 0.6); f.free = true; V.camFocus = f; V.camZoom = 0.5; V.hideBoriTag = true; snap();
    /* 카메라가 자리 잡을 때까지 (스토리 화면 뒤에서) 실제로 그려진 프레임 30개쯤 기다렸다 찍음 */
    const n0 = V.frameNo || 0;
    return new Promise(res => {
      const wait = () => ((V.frameNo || 0) - n0 < 30 ? requestAnimationFrame(wait) : capture().then(thumb => {
        setLook({ album: [{ date: today(), line: lineOf(), thumb }], stickers: [] });
        V.camFocus = null; V.camZoom = 1; V.hideBoriTag = false; res();
      }));
      wait();
    });
  }
  function openShare() {
    sheet.hidden = true; done.hidden = true;
    return ensureShot().then(() => {
      const list = V.look.album || [], e = list[Math.min(list.length - 1, V.look.albumPick || 0)];
      bg.src = e ? e.thumb : '';
      layerEl.innerHTML = ''; placed = []; sel = null;
      (V.look.stickers || []).forEach(s => { const p = { id: s.id, x: s.x, y: s.y, rot: s.rot || 0 }; placed.push(p); stickerEl(p); });
    });
  }

  return {
    enter(mode) {
      clearTimeout(behaving); recording = false;
      vf.hidden = true; flash.hidden = true; fly.hidden = true; saved.hidden = true; recBtn.hidden = false; albumBtn.classList.remove('v3c-wait');
      renderAlbumBadge();
      if (mode === 'record' || mode === 'share') {
        if (!(V.look.stripes && V.look.cushion && V.look.belly && V.look.tilt)) setLook({ stripes: true, cushion: true, belly: true, tilt: true });   // 닮아 가기가 끝난 보리
        R.showCushion();
      }
      if (mode === 'share') { V.capBottom = 212; return openShare(); }
    },
    behave, record, addSticker, rotate, openShare, posted,
    get placed() { return placed; }, place, recBtn, albumBtn, sheet, done
  };
}

/* ---- 자동 재생 ---- */
export async function recordDemo(T, ctx) {
  const D = DEMO_REC, rec = ctx.rec;
  T.mark('@start');
  T.caption('우리 아이를 닮은 보리의 하루');
  const b0 = performance.now();
  await Promise.race([rec.behave(), T.wait(D.behave + 1500)]);
  if (!await T.wait(Math.max(900, D.behave - (performance.now() - b0)))) return;   // 갸웃하는 모습이 보이게
  T.mark('보리 행동');
  T.caption('');
  T.tapEl(rec.recBtn);
  if (!await T.wait(D.press)) return;
  await rec.record();
  if (!T.alive()) return;
  T.mark('녹화·저장');
  if (!await T.wait(D.card)) return;
  T.mark('보리의 하루 카드');
}
export async function shareDemo(T, ctx) {
  const D = DEMO_SHARE, rec = ctx.rec, ui = ctx.ui;
  T.mark('@start');
  T.caption('씰룩 스티커를 붙여,<small>어디서 퍼져도 씰룩으로 이어져요</small>');
  if (!await T.wait(D.intro)) return;
  T.caption('');
  T.mark('미리보기·자막');
  const btn = id => ui.querySelector('[data-st="' + id + '"]');
  T.tapEl(btn('seal1')); const s1 = rec.addSticker('seal1');
  if (!await T.wait(D.sticker)) return;
  /* 끌어서 옮기기 (손가락이 끄는 것처럼 탭 표시가 따라감) */
  const from = { x: s1.x, y: s1.y }, to = { x: 0.8, y: 0.75 };
  const lay = ui.querySelector('.v3h-layer');
  const tapAtFrac = (x, y) => { const r = lay.getBoundingClientRect(), b = ctx.V.el.getBoundingClientRect(), s = b.width / (ctx.V.el.offsetWidth || b.width); T.tap((r.left - b.left) / s + x * lay.offsetWidth, (r.top - b.top) / s + y * lay.offsetHeight); };
  tapAtFrac(from.x, from.y);
  await new Promise(r => tween(D.drag, k => { s1.x = from.x + (to.x - from.x) * ease(k); s1.y = from.y + (to.y - from.y) * ease(k); rec.place(s1); }, r));
  tapAtFrac(to.x, to.y);
  T.tapEl(btn('tag')); rec.addSticker('tag');
  if (!await T.wait(D.sticker)) return;
  T.tapEl(btn('hash')); const s3 = rec.addSticker('hash');
  if (!await T.wait(D.sticker)) return;
  T.tapEl(s3.el.querySelector('.v3h-rot')); rec.rotate(s3);
  if (!await T.wait(D.rotate)) return;
  T.mark('스티커 3개');
  T.tapEl(ui.querySelector('.v3h-post'));
  if (!await T.wait(D.post)) return;
  if (!await T.wait(D.sheet)) return;
  T.tapEl(ui.querySelector('[data-app="story"]'));
  if (!await T.wait(D.done)) return;
  T.mark('공유 완료');
}
