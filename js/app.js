/* 씰룩 마을 — 시연용 프로토타입 (바닐라 JS, 해시 라우터) */
(function () {
  'use strict';
  var D = window.SEALOOK_DATA;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var STORE = 'sealook-demo-v1';

  /* ---------- 상태 ---------- */
  function fresh() {
    return {
      step: 'intro', q: 0, answers: [0, 0, 0], mapAt: 'gate',
      hall: 'sealook', watchLeft: 32, given: 0, ticket: false,
      season: 'winter', furn: ['box', 'yarn', null, null],
      stickers: ['tag', 'seal'], liked: {}, stage: 1, care: {}, starLit: false
    };
  }
  var S = (function () {
    try { return Object.assign(fresh(), JSON.parse(sessionStorage.getItem(STORE)) || {}); }
    catch (e) { return fresh(); }
  })();
  function save() { try { sessionStorage.setItem(STORE, JSON.stringify(S)); } catch (e) {} }

  var timers = [];
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function every(fn, ms) { timers.push(setInterval(fn, ms)); }
  function clearTimers() { timers.forEach(function (t) { clearTimeout(t); clearInterval(t); }); timers = []; }

  /* ---------- 공통 조각 ---------- */
  function av(o) {
    o = o || {};
    var size = o.size || 64;
    /* 구조: .avw(위치 기준) > .bod(숨쉬기·점프 모션) > .av(머리·몸통 + 음영)  /  .shadow(발밑 그림자, 모션과 분리) */
    return '<div class="avw ' + (o.cls || '') + '" style="--s:' + size + 'px;--d:' + (o.delay || 0) + 's">' +
      (o.name ? '<span class="ntag ' + (o.me ? 'me' : '') + '">' + o.name + '</span>' : '') +
      '<div class="bod"><div class="av ' + (o.human ? 'human ' : '') + (o.dark ? 'dark ' : '') + (o.ghost ? 'ghost ' : '') + (o.v || '') + '" style="--c:' + (o.color || D.pet.color) + (o.hat ? ';--hat:' + o.hat : '') + '">' +
      '<i class="shade"></i><i class="mz"></i><i class="e l"></i><i class="e r"></i><i class="bl l"></i><i class="bl r"></i><b class="m">' + (o.human ? '‿' : (o.ghost ? '?' : 'ω')) + '</b>' +
      (o.human ? '<i class="hatears"></i><i class="parka"></i>' : '') +
      (o.scarf ? '<i class="scarf"></i>' : '') +
      '</div></div><span class="shadow"></span></div>';
  }
  /* 씰룩 자리표시 도형 — 회사 제공 이미지(assets/sealook/)로 교체 예정 */
  function sealShape(size) {
    return '<div class="sealph" style="--s:' + size + 'px"><i class="e l"></i><i class="e r"></i><b class="nose"></b><i class="bl l"></i><i class="bl r"></i></div>';
  }
  function petAv(size, extra) { return av(Object.assign({ color: D.pet.color, size: size, scarf: true }, extra || {})); }
  function guardianAv(size) { return av({ human: true, color: D.guardian.color, hat: D.guardian.hat, size: size }); }
  /* assets/ 에 파일을 넣으면 자동으로 이미지가 보이고, 없으면 대체 그림이 보입니다. */
  function slot(src, fallback, cls, style) {
    return '<div class="slot ' + (cls || '') + '" style="' + (style || '') + '">' + fallback +
      '<img src="' + src + '" alt="" onerror="this.remove()"></div>';
  }
  function topbar(title, opt) {
    opt = opt || {};
    return '<header class="topbar">' +
      (opt.noBack ? '<span style="width:8px"></span>' : '<button class="icon-btn" data-act="back" aria-label="뒤로">←</button>') +
      '<h1>' + title + '</h1>' + (opt.right || '') + '</header>';
  }
  function traitOf() {
    var a = S.answers, t0 = D.traits[0][a[0]], t1 = D.traits[1][a[1]], t2 = D.traits[2][a[2]];
    return {
      title: t2.adj + ' ' + t0.noun,
      line: t0.line + ', ' + t1.line,
      chips: [t0.chip, t1.chip, t2.chip]
    };
  }

  /* ---------- 화면들 ---------- */
  var SCREENS = {};

  /* 1. 입구 — 태그 등록 */
  SCREENS.entry = function () {
    var st = S.step;
    if (st === 'intro') {
      var flakes = '';
      for (var i = 0; i < 14; i++) {
        flakes += '<span class="flake" style="left:' + (i * 7.3 % 100) + '%;animation-duration:' + (5 + (i % 5)) + 's;animation-delay:-' + (i * .7) + 's">❄</span>';
      }
      return {
        html:
          '<div class="content">' +
          '<div class="scene">' +
            '<div class="aurora"></div>' + flakes +
            '<div class="berg b1"></div><div class="berg b2"></div>' +
            '<div class="sea"></div><div class="snow"></div>' +
            '<div class="igloo"></div>' +
            '<div class="signpost"><div class="board">씰룩 마을 입구</div><div class="pole"></div></div>' +
            '<div class="booth">' +
              slot('assets/sealook/seal-host.png', sealShape(84), 'host contain') +
              '<div class="counter"></div>' +
              '<div class="plate"><small>MY SEA FRIEND</small><b>#????</b></div>' +
            '</div>' +
            '<div class="me-walk">' + guardianAv(46) + '</div>' +
          '</div>' +
          '<div class="entry-body">' +
            '<div class="eyebrow">❄️ 씰룩 마을에 오신 걸 환영해요</div>' +
            '<div class="headline">휴대폰 속 사진이,<br><em>마을 속 우리 아이</em>가 됩니다.</div>' +
            '<p class="lead">사진 한 장과 짧은 질문 3개면 우리 아이의 이웃 등록 태그가 발급돼요.</p>' +
            '<button class="btn" data-act="upload">📷 우리 아이 사진 한 장 올리기</button>' +
          '</div></div>'
      };
    }

    if (st === 'photo') {
      return {
        html: topbar('입구 · 태그 등록') +
          '<div class="content"><div class="center-col">' +
            '<div class="polaroid">' +
              slot('assets/cats/my-pet.jpg', '🐱', 'ph', 'background:linear-gradient(135deg,#ffe3bf,' + D.pet.color + ')') +
              '<div class="cap">우리 아이, ' + D.pet.name + '</div>' +
            '</div>' +
            '<span class="check">✓ 사진이 올라갔어요</span>' +
            '<p class="lead">이제 우리 아이에 대해<br>딱 3가지만 알려 주세요.</p>' +
            '<button class="btn" data-act="startQ">질문 3개에 답하기</button>' +
          '</div></div>'
      };
    }

    if (st === 'q') {
      var Q = D.questions[S.q], dots = '';
      for (var k = 0; k < 3; k++) dots += '<i class="' + (k === S.q ? 'on' : '') + '"></i>';
      return {
        html: topbar('입구 · 태그 등록') +
          '<div class="content"><div class="qwrap" key="' + S.q + '">' +
            '<div class="dots">' + dots + '<span>' + (S.q + 1) + ' / 3</span></div>' +
            '<div class="qtext">' + Q.q + '</div>' +
            Q.opts.map(function (o, i) {
              return '<button class="opt" data-act="answer" data-i="' + i + '"><span class="oe">' + o.e + '</span>' + o.t + '</button>';
            }).join('') +
          '</div></div>'
      };
    }

    if (st === 'loading') {
      return {
        html: topbar('입구 · 태그 등록', { noBack: true }) +
          '<div class="loading">' +
            '<div class="ring">' + av({ ghost: true, size: 110 }) + '</div>' +
            '<div><div class="ltext" id="ltext">사진 속 표정을 보고 있어요</div>' +
            '<div class="lsub">우리 아이를 마을 이웃으로 옮기는 중…</div></div>' +
          '</div>',
        mount: function () {
          var msgs = ['사진 속 표정을 보고 있어요', '털 색을 고르고 있어요', '성향을 캐릭터로 옮기는 중…', '태그 번호를 새기고 있어요'];
          var n = 0;
          every(function () { n = Math.min(n + 1, msgs.length - 1); var el = $('#ltext'); if (el) el.textContent = msgs[n]; }, 800);
          later(function () { S.step = 'card'; save(); render(); }, 3300);
        }
      };
    }

    /* card */
    var T = traitOf();
    return {
      html: topbar('입구 · 태그 등록') +
        '<div class="content">' +
          '<div class="done-top"><div class="eyebrow">🎉 이웃 등록 완료</div><h2>우리 아이의 태그가 발급됐어요</h2></div>' +
          '<div class="tagcard">' +
            '<div class="tc-head"><small>MY SEA FRIEND</small><b>' + D.pet.tag + '</b></div>' +
            '<div class="tc-body">' +
              petAv(120) +
              '<div class="name">' + D.pet.name + '</div>' +
              '<div class="title">' + T.title + '</div>' +
              '<p class="oneline">' + T.line + '</p>' +
              '<div class="chips">' + T.chips.map(function (c) { return '<span class="chip">' + c + '</span>'; }).join('') + '</div>' +
              '<p class="disclaimer">※ 재미로 보는 성향이에요. 진단이 아니에요.</p>' +
            '</div>' +
          '</div>' +
          '<div class="done-cta"><button class="btn" data-act="go" data-to="map">씰룩 마을로 들어가기 →</button></div>' +
        '</div>'
    };
  };

  /* 2. 마을 지도 — 시안 그림(town) 배경 + HTML 덧씌우기
     · .world = 그림 + 장소 표시 + 캐릭터 + NPC 가 한 레이어. 좌표는 모두 그림 기준 %.
     · 그림은 화면 세로에 꽉 차게(16:9 유지), 좌우로 넘치는 부분은 드래그로 둘러봄(관성 포함).
     · 캐릭터(.actor)는 그림과 분리된 요소 → 다음 단계(걷기·NPC·이모트)에서 바로 움직일 수 있음. */
  var npcSpots = [
    { x: 56, y: 52.5, n: 0 }, { x: 44.5, y: 60.5, n: 2 }, { x: 38, y: 56.5, n: 3 }, { x: 58.5, y: 66, n: 1 }
  ];
  var IMG_RATIO = 16 / 9;
  function placeById(id) { return D.places.filter(function (p) { return p.id === id; })[0] || D.places[D.places.length - 1]; }
  /* 멀리(위) 있으면 작게, 가까이(아래) 있으면 크게 */
  function depthK(y) { return (0.76 + y / 100 * 0.5).toFixed(3); }
  function walkerPos(p) {
    return {
      g: { left: 'calc(' + p.x + '% + 24px)', top: 'calc(' + p.y + '% + 14px)', k: depthK(p.y) },
      c: { left: 'calc(' + p.x + '% + 56px)', top: 'calc(' + p.y + '% + 16px)', k: depthK(p.y) }
    };
  }
  function actorStyle(a) { return 'left:' + a.left + ';top:' + a.top + ';--k:' + a.k; }

  SCREENS.map = function () {
    var at = walkerPos(placeById(S.mapAt));
    return {
      tabs: true,
      html: topbar('씰룩 마을', { right: '<span class="live">이웃 ' + D.online + '명이 함께 있어요</span>' }) +
        '<div class="map" id="map">' +
          '<div class="world" id="world">' +
            '<img class="world-img" src="assets/web/town-hd.jpg" alt="씰룩 마을 전경 시안" draggable="false">' +
            npcSpots.map(function (s, i) {
              var nb = D.neighbors[s.n];
              return '<div class="npc actor" style="left:' + s.x + '%;top:' + s.y + '%;--k:' + depthK(s.y) + '">' +
                av({ color: nb.color, dark: nb.dark, size: 34, name: nb.name, delay: i * .5 }) + '</div>';
            }).join('') +
            D.places.map(function (p) {
              return '<button class="pin ' + (p.night ? 'night ' : '') + (p.below ? 'below' : '') + '" data-act="place" data-id="' + p.id + '" style="left:' + p.x + '%;top:' + p.y + '%">' +
                '<span class="lb"><i>' + p.emoji + '</i>' + p.name + '</span><span class="dot"></span></button>';
            }).join('') +
            '<div class="walker actor" id="wG" style="' + actorStyle(at.g) + '">' + guardianAv(46) + '</div>' +
            '<div class="walker actor pet" id="wC" style="' + actorStyle(at.c) + '">' + petAv(40, { delay: .4 }) + '</div>' +
          '</div>' +
          '<div class="mychip">' + petAv(26) + '<span>' + D.pet.tag + ' ' + D.pet.name + ' <small>· 함께 산책 중</small></span></div>' +
          '<span class="swipe-hint l">← 밀어서</span><span class="swipe-hint r">둘러보기 →</span>' +
          '<div class="maphint">가고 싶은 곳을 눌러 보세요</div>' +
          '<span class="ai-label">AI 생성 시안</span>' + zoomCtl() +
        '</div>',
      mount: mapMount
    };
  };

  /* ---- 확대·이동 컨트롤러 (지도·극장 공용) ----
     · content(그림+덧씌운 요소 한 레이어)를 translate + scale 로 움직임. 최소 = 화면 높이에 꽉 찬 크기, 최대 = max 배.
     · 한 손가락/마우스 드래그(관성), 두 손가락 핀치, 휠(커서 기준), 더블탭(그 지점 확대 ↔ 원래대로), + − ⟲ 버튼.
     · content 에 --iz(=1/배율)를 넘겨 줌 → 장소 표시·이름표·캐릭터는 CSS 에서 역배율로 글자 크기 유지.
     · 드래그·핀치 직후의 클릭은 막음 → 장소 표시는 손을 떼고 '탭'했을 때만 눌림. */
  function zoomCtl() {
    return '<div class="zctl"><button data-z="in" aria-label="확대">+</button><button data-z="out" aria-label="축소">−</button><button data-z="reset" aria-label="원래대로">⟲</button></div>';
  }
  function panZoom(o) {
    var view = o.view, el = o.content, max = o.max || 2.5;
    var P = { x: 0, y: 0, z: 1, w: o.w, h: o.h, dragAt: 0 };
    var vw = view.clientWidth, vh = view.clientHeight;
    function alive() { return document.body.contains(view); }
    function clampZ(z) { return Math.min(max, Math.max(1, z)); }
    function clamp() {
      var cw = P.w * P.z, ch = P.h * P.z;
      P.x = cw <= vw ? (vw - cw) / 2 : Math.min(0, Math.max(vw - cw, P.x));
      P.y = ch <= vh ? (vh - ch) / 2 : Math.min(0, Math.max(vh - ch, P.y));
    }
    function apply(smooth) {
      clamp();
      el.classList.toggle('follow', !!smooth);
      el.style.transform = 'translate3d(' + P.x + 'px,' + P.y + 'px,0) scale(' + P.z + ')';
      el.style.setProperty('--iz', (1 / P.z).toFixed(4));
      view.classList.toggle('zoomed', P.z > 1.02);
    }
    function zoomAt(cx, cy, nz) {                     /* (cx,cy) 화면 지점이 제자리에 있도록 배율 변경 */
      nz = clampZ(nz);
      var wx = (cx - P.x) / P.z, wy = (cy - P.y) / P.z;
      P.z = nz; P.x = cx - wx * nz; P.y = cy - wy * nz; apply(false);
    }
    function local(e) {                               /* 폰 프레임 축소(scale)까지 고려한 화면 좌표 */
      var r = view.getBoundingClientRect(), k = (r.width / view.offsetWidth) || 1;
      return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
    }
    /* 부드러운 배율 이동 (버튼·더블탭·휠) */
    var anim = 0, tz = 1, z0 = 1, t0 = 0, ax = 0, ay = 0, DUR = 280;
    function animZoom(nz, cx, cy) {                   /* 시간 기준(0.28초) → 프레임이 느려도 같은 속도 */
      tz = clampZ(nz); z0 = P.z; t0 = performance.now(); ax = cx; ay = cy;
      if (!anim) anim = requestAnimationFrame(step);
    }
    function step() {
      if (!alive()) { anim = 0; return; }
      var t = Math.min(1, (performance.now() - t0) / DUR), e = 1 - Math.pow(1 - t, 3);
      zoomAt(ax, ay, z0 + (tz - z0) * e);
      anim = t < 1 ? requestAnimationFrame(step) : 0;
    }
    function stopAll() { cancelAnimationFrame(anim); anim = 0; cancelAnimationFrame(glideRaf); el.classList.remove('follow'); }

    /* 포인터: 드래그·핀치·더블탭 */
    var pts = {}, n = 0, moved = false, sx = 0, sy = 0, bx = 0, by = 0, vx = 0, vy = 0, lt = 0, lx = 0, ly = 0;
    var pinch = null, lastTap = null, glideRaf = 0, started = false;
    function begin() { if (!started && o.onStart) { started = true; o.onStart(); } }
    function panBase(p) { sx = lx = p.x; sy = ly = p.y; bx = P.x; by = P.y; vx = vy = 0; lt = performance.now(); }
    function two() { var k = Object.keys(pts); return [pts[k[0]], pts[k[1]]]; }
    view.addEventListener('pointerdown', function (e) {
      if (e.target.closest('.zctl')) return;
      stopAll();
      pts[e.pointerId] = local(e); n = Object.keys(pts).length;
      if (n === 1) { moved = false; panBase(pts[e.pointerId]); }
      if (n === 2) {
        var a = two(), d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, m = { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 };
        pinch = { d: d, z: P.z, wx: (m.x - P.x) / P.z, wy: (m.y - P.y) / P.z };
        moved = true; begin();
        try { view.setPointerCapture(e.pointerId); } catch (err) {}
      }
    });
    view.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return;
      var p = pts[e.pointerId] = local(e);
      if (n >= 2 && pinch) {
        var a = two(), d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, m = { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 };
        P.z = clampZ(pinch.z * d / pinch.d); P.x = m.x - pinch.wx * P.z; P.y = m.y - pinch.wy * P.z; apply(false);
        return;
      }
      var dx = p.x - sx, dy = p.y - sy;
      if (!moved && Math.hypot(dx, dy) > 6) {
        moved = true; view.classList.add('dragging'); begin();
        try { view.setPointerCapture(e.pointerId); } catch (err) {}
      }
      if (!moved) return;
      P.x = bx + dx; P.y = by + dy; apply(false);
      var now = performance.now(), dt = Math.max(8, now - lt);
      vx = (p.x - lx) / dt * 16; vy = (p.y - ly) / dt * 16; lx = p.x; ly = p.y; lt = now;
    });
    function up(e) {
      if (!pts[e.pointerId]) return;
      var p = pts[e.pointerId]; delete pts[e.pointerId]; n = Object.keys(pts).length;
      if (n === 1) { pinch = null; var k = Object.keys(pts)[0]; panBase(pts[k]); return; }   /* 핀치 → 한 손가락 이동으로 이어짐 */
      if (n > 0) return;
      view.classList.remove('dragging'); pinch = null;
      if (moved) {
        P.dragAt = Date.now();
        if (performance.now() - lt > 80) vx = vy = 0;
        (function glide() {
          if (!alive() || Math.hypot(vx, vy) < 0.3) return;
          var bx0 = P.x, by0 = P.y; vx *= 0.92; vy *= 0.92; P.x += vx; P.y += vy; apply(false);
          if (P.x === bx0 && P.y === by0) return;
          glideRaf = requestAnimationFrame(glide);
        })();
        return;
      }
      /* 탭: 300ms 안에 같은 자리 두 번 → 그 지점 확대 ↔ 원래대로 */
      var now = Date.now();
      if (lastTap && now - lastTap.t < 320 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 30) {
        lastTap = null; P.dragAt = now; begin();
        animZoom(P.z > 1.05 ? 1 : 2, p.x, p.y);
      } else lastTap = { t: now, x: p.x, y: p.y };
    }
    view.addEventListener('pointerup', up);
    view.addEventListener('pointercancel', up);
    view.addEventListener('click', function (e) {
      if (Date.now() - P.dragAt < 320) { e.stopPropagation(); e.preventDefault(); }
    }, true);
    view.addEventListener('dblclick', function (e) { e.preventDefault(); });
    /* 휠(트랙패드 핀치 포함): 커서 기준 */
    view.addEventListener('wheel', function (e) {
      e.preventDefault(); cancelAnimationFrame(glideRaf); el.classList.remove('follow'); begin();   /* 진행 중인 확대에 이어서 쌓임 */
      var p = local(e), base = anim ? tz : P.z;
      animZoom(base * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), p.x, p.y);
    }, { passive: false });
    /* + − ⟲ 버튼 */
    view.querySelectorAll('.zctl button').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation(); begin();
        var f = b.dataset.z, base = anim ? tz : P.z;
        animZoom(f === 'in' ? base * 1.5 : f === 'out' ? base / 1.5 : 1, vw / 2, vh / 2);
      });
    });
    return {
      get z() { return P.z; }, w: P.w, h: P.h,
      /* 그림 속 한 점(배율 1 기준 px)을 화면 가운데로 — 현재 배율 유지 */
      centerOn: function (wx, wy, smooth) {
        if (!smooth) stopAll();
        P.x = vw / 2 - wx * P.z; P.y = vh / 2 - wy * P.z; apply(smooth);
      }
    };
  }

  /* ---- 지도: 확대·이동 + 카메라 팔로우 ---- */
  var PZ = null;
  function mapMount() {
    var map = $('#map'), world = $('#world');
    var h = map.clientHeight, w = Math.round(h * IMG_RATIO);
    world.style.width = w + 'px'; world.style.height = h + 'px';
    PZ = panZoom({ view: map, content: world, w: w, h: h, max: 2.5, onStart: hideSwipeHints });
    var p = placeById(S.mapAt);
    PZ.centerOn(p.x / 100 * w + 30, p.y / 100 * h, false);   /* 처음엔 내 캐릭터 쪽이 가운데 */
    later(hideSwipeHints, 2000);
  }
  function hideSwipeHints() {
    document.querySelectorAll('.swipe-hint').forEach(function (h) { h.classList.add('gone'); });
  }

  /* 3~8. 극장·우리 집·광장·상점·쉼터·별빛 언덕 → js/places.js */
  var EXT = window.SEALOOK_PLACES({
    D: D, $: $, st: function () { return S; }, save: save, render: function () { render(); },
    later: later, every: every, panZoom: panZoom, zoomCtl: zoomCtl, av: av, petAv: petAv, guardianAv: guardianAv, sealShape: sealShape,
    slot: slot, topbar: topbar, traitOf: traitOf, openLayer: function (h) { openLayer(h); },
    closeLayer: function () { closeLayer(); }, go: function (r) { go(r); }, toast: function (m) { toast(m); }
  });
  Object.keys(EXT.screens).forEach(function (k) { SCREENS[k] = EXT.screens[k]; });

  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  /* ---------- 탭바 ---------- */
  var TABS = [['map', '🗺️', '지도'], ['home', '🏠', '우리 집'], ['theater', '🎬', '극장'], ['plaza', '⛲', '광장'], ['shop', '🛍️', '상점']];
  function renderTabs(r, show) {
    var bar = $('#tabbar');
    bar.classList.toggle('show', !!show);
    bar.innerHTML = show ? TABS.map(function (t) {
      return '<button class="tab ' + (t[0] === r ? 'on' : '') + '" data-act="go" data-to="' + t[0] + '"><span class="ti">' + t[1] + '</span>' + t[2] + '</button>';
    }).join('') : '';
  }

  /* ---------- 라우터 ---------- */
  var ROUTES = Object.keys(SCREENS);
  function current() {
    var h = location.hash.replace('#', '') || 'entry';
    return ROUTES.indexOf(h) >= 0 ? h : 'entry';
  }
  var stack = [];
  function render() {
    clearTimers();
    closeLayer();
    var r = current(), sc = SCREENS[r]();
    var view = $('#view');
    view.className = 'view r-' + r + (sc.tabs ? ' with-tab' : '');
    view.innerHTML = sc.html;
    $('#phone').classList.toggle('night', !!sc.night);
    renderTabs(r, sc.tabs);
    if (sc.mount) sc.mount();
  }
  function go(r) {
    if (current() === r && location.hash) render();
    else location.hash = r;
  }
  window.addEventListener('hashchange', function () {
    var r = current();
    if (stack.length > 1 && stack[stack.length - 2] === r) stack.pop(); else stack.push(r);
    render();
  });

  function back() {
    var r = current();
    if (r === 'entry') {
      var prev = { photo: 'intro', loading: 'q', card: 'q' }[S.step];
      if (S.step === 'q') { if (S.q > 0) S.q--; else prev = 'photo'; }
      else if (S.step === 'card') S.q = 2;
      if (prev) S.step = prev;
      save(); render(); return;
    }
    if (stack.length > 1) history.back();
    else go(r === 'map' ? 'entry' : 'map');
  }

  /* ---------- 레이어(시트·모달) ---------- */
  function openLayer(html) { $('#layer').innerHTML = '<div class="dim" data-act="closeLayer"></div>' + html; }
  function closeLayer() { $('#layer').innerHTML = ''; }

  /* ---------- 동작 ---------- */
  var ACT = {
    back: back,
    go: function (el) { go(el.dataset.to); },
    closeLayer: closeLayer,
    reset: function () {
      S = fresh(); save(); stack = ['entry'];
      if (location.hash === '#entry') render(); else location.hash = 'entry';
    },
    upload: function () {
      openLayer('<div class="sheet"><div class="grab"></div><h3>사진 선택</h3><p class="hint">최근 항목 · 우리 아이 사진을 골라 주세요</p>' +
        '<div class="gallery">' + D.gallery.map(function (c, i) {
          return '<button class="gtile" data-act="pick" style="background:linear-gradient(135deg,#fff3e3,' + c + ')">' +
            slot('assets/cats/gallery-' + (i + 1) + '.jpg', (i % 2 ? '🐈' : '🐱'), '', 'position:absolute;inset:0;display:grid;place-items:center') + '</button>';
        }).join('') + '</div></div>');
    },
    pick: function (el) {
      el.classList.add('pick');
      later(function () {
        var sheet = $('.sheet');
        if (sheet) sheet.innerHTML = '<div class="grab"></div><div class="uploading"><b>우리 아이 사진을 올리는 중…</b><div class="bar"><i></i></div><p class="hint">잠깐이면 돼요</p></div>';
        later(function () { S.step = 'photo'; save(); render(); }, 1200);
      }, 250);
    },
    startQ: function () { S.step = 'q'; S.q = 0; save(); render(); },
    answer: function (el) {
      el.classList.add('sel');
      S.answers[S.q] = +el.dataset.i;
      later(function () {
        if (S.q < 2) S.q++; else S.step = 'loading';
        save(); render();
      }, 260);
    },
    place: function (el) {
      var id = el.dataset.id, p = placeById(id);
      if (id === 'hill') {
        openLayer('<div class="modal"><div style="font-size:46px">✨</div><h3>별빛 언덕</h3>' +
          '<p>보호자가 원할 때만<br>들어가는 조용한 곳이에요.<br>지금 들어가 볼까요?</p>' +
          '<div class="row"><button class="btn ghost small" data-act="closeLayer">다음에요</button>' +
          '<button class="btn small" style="background:#3a4a85;box-shadow:0 6px 0 #232e5e" data-act="walk" data-id="hill">조용히 들어가기</button></div></div>');
        return;
      }
      walkTo(p);
    },
    walk: function (el) { closeLayer(); walkTo(placeById(el.dataset.id)); }
  };

  function walkTo(p) {
    var g = $('#wG'), c = $('#wC');
    if (!g) return go(p.id === 'gate' ? 'entry' : p.id);
    document.querySelectorAll('.pin').forEach(function (x) { x.classList.toggle('target', x.dataset.id === p.id); });
    var hint = $('.maphint'); if (hint) hint.remove();
    hideSwipeHints();
    var pos = walkerPos(p);
    g.innerHTML = guardianAv(46) + '<span class="bubble">' + p.to + ' 가요!</span>';
    g.classList.add('moving'); c.classList.add('moving');
    g.style.left = pos.g.left; g.style.top = pos.g.top; g.style.setProperty('--k', pos.g.k);
    c.style.left = pos.c.left; c.style.top = pos.c.top; c.style.setProperty('--k', pos.c.k);
    if (PZ) PZ.centerOn(p.x / 100 * PZ.w + 30, p.y / 100 * PZ.h, true);   /* 카메라가 캐릭터를 따라감 — 지금 배율 유지 */
    S.mapAt = p.id; save();
    later(function () { go(p.id === 'gate' ? 'entry' : p.id); }, 1500);
  }

  Object.keys(EXT.acts).forEach(function (k) { ACT[k] = EXT.acts[k]; });

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el || !ACT[el.dataset.act]) return;
    ACT[el.dataset.act](el, e);
  });

  /* ---------- 화면 맞춤 (PC: 폰 프레임 축소, 모바일: 전체 화면) ---------- */
  function fit() {
    var bare = window.innerWidth <= 500;
    document.body.classList.toggle('bare', bare);
    if (!bare) {
      var s = Math.min(1, (window.innerHeight - 40) / 844, (window.innerWidth - 40) / 390);
      $('#stage').style.transform = 'scale(' + s + ')';
    }
  }
  window.addEventListener('resize', fit);
  fit();

  /* ---------- 시작 ---------- */
  stack = [current()];
  render();
})();
