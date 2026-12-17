/* 씰룩 마을 — 장소 화면들 (극장 · 우리 집 · 광장 · 상점 · 쉼터 · 별빛 언덕)
   app.js 가 공통 도구(K)를 넘겨 주면 화면과 동작을 돌려줍니다. */
window.SEALOOK_PLACES = function (K) {
  'use strict';
  var D = K.D, $ = K.$, st = K.st;
  var pet = D.pet, NB = D.neighbors;
  function ga(n) { var c = n.charCodeAt(n.length - 1) - 0xAC00; return (c >= 0 && c % 28) ? '이' : '가'; }
  function ya(n) { var c = n.charCodeAt(n.length - 1) - 0xAC00; return (c >= 0 && c % 28) ? '아' : '야'; }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function each(list, fn) { return list.map(fn).join(''); }

  /* 머리 위 말풍선 */
  function say(id, text, ms) {
    var el = document.getElementById(id);
    if (!el) return;
    var old = el.querySelector('.say'); if (old) old.remove();
    var b = document.createElement('span'); b.className = 'say'; b.textContent = text;
    el.appendChild(b);
    setTimeout(function () { b.remove(); }, ms || 1900);
  }
  /* 위로 떠오르는 이모지 */
  function floatUp(box, x, y, emoji) {
    if (!box) return;
    var f = document.createElement('span'); f.className = 'floaty'; f.textContent = emoji;
    f.style.left = x + '%'; f.style.top = y + '%';
    box.appendChild(f);
    setTimeout(function () { f.remove(); }, 1600);
  }

  /* 요소 머리 위치(box 기준 %) — 화면 배율과 무관 */
  function headIn(box, id) {
    var el = document.getElementById(id);
    if (!el || !box) return null;
    var tgt = el.querySelector('.avw') || el;
    var r = tgt.getBoundingClientRect(), s = box.getBoundingClientRect();
    return { x: (r.left + r.width / 2 - s.left) / s.width * 100, y: (r.top - s.top) / s.height * 100 };
  }
  /* 반응 이모지가 '위로' 떠오르는 연출 (라이브 하트 방식). 다른 캐릭터를 겨냥하지 않음.
     to 가 있으면 그쪽(예: 스크린)으로 둥실 올라가며 작아지고, 없으면 바로 위로 떠올라 사라짐. */
  function rise(box, from, emoji, o) {
    if (!box || !from) return;
    o = o || {};
    var el = document.createElement('span');
    el.className = 'rise' + (o.big ? ' big' : '') + (o.small ? ' small' : ''); el.textContent = emoji;
    box.appendChild(el);
    var sway = (Math.random() * 2 - 1) * (o.sway || 3);
    var to = o.to || { x: from.x + sway, y: from.y - (o.up || 18) };
    to = { x: to.x + (Math.random() * 2 - 1) * (o.spread || 0), y: to.y };
    var mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2;
    var anim = el.animate([
      { left: from.x + '%', top: from.y + '%', transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
      { left: from.x + '%', top: (from.y - 2) + '%', transform: 'translate(-50%,-50%) scale(1.15)', opacity: 1, offset: .12 },
      { left: (mx + sway) + '%', top: (my + 2) + '%', transform: 'translate(-50%,-50%) scale(.95) rotate(' + (sway * 3) + 'deg)', opacity: 1, offset: .5 },
      { left: (mx - sway * .6) + '%', top: (my - (my - to.y) * .5) + '%', transform: 'translate(-50%,-50%) scale(.75) rotate(' + (-sway * 2) + 'deg)', opacity: .9, offset: .75 },
      { left: to.x + '%', top: to.y + '%', transform: 'translate(-50%,-50%) scale(' + (o.endScale || .35) + ')', opacity: 0 }
    ], { duration: o.dur || 2000, easing: 'ease-out' });
    anim.onfinish = function () { el.remove(); if (o.done) o.done(); };
  }

  var S = {}, A = {};

  /* =================== 3. 극장 — 시안 그림(theater) 배경 + HTML 덧씌우기 ===================
     · 그림을 화면 높이에 맞추고 좌우로 밀어서 둘러봄(지도와 같은 방식). 처음엔 스크린과 보리가 가운데.
     · #thZoom 안의 모든 것(그림·스크린 레이어·이름표·반응·빛)은 그림 기준 % 좌표 → 그림과 함께 움직임.
     · 그림 가운데 목도리 두른 치즈냥 = 보리(우리 아이). 반응은 머리 위에서 스크린 쪽으로 떠오르기만 함. */
  var HALLS = {
    sealook: { name: '씰룩관', now: '씰룩의 바다 산책 EP.12' },
    play: { name: '놀이관', now: '통통 털실 대소동' },
    premier: { name: '프리미어관', now: '이번 주 신작 첫 상영 대기 중' }
  };
  var TH = {
    ratio: 16 / 9,
    screen: { x: 17.8, y: 15.5, w: 30.2, h: 38.2 },            /* 그림 속 스크린(파란 화면) 영역 */
    focusX: 34,                                                /* 처음 화면 가운데에 둘 지점(스크린~보리) */
    heads: [                                                   /* 그림 속 아이들 머리 꼭대기 */
      { id: 'mocha', name: '모카', x: 18.6, y: 61.6 },
      { id: 'seolgi', name: '설기', x: 26.2, y: 60.6 },
      { id: 'me', name: pet.name + ' (우리 아이)', x: 36.4, y: 62.4, me: true },
      { id: 'luna', name: '루나', x: 47.8, y: 60.2 }
    ],
    lanterns: [{ x: 7, y: 66.5 }, { x: 68.2, y: 63.4 }, { x: 92.6, y: 55.6 }, { x: 13, y: 94.2 }],
    cheerEvery: 10                                             /* 스크린에 닿은 반응이 이만큼 쌓이면 씰룩 리액션 */
  };
  var REACT = { greet: '👋', shell: '🐚', heart: '💙' };
  var EMOTES = [['💕', '좋아!'], ['😹', '재밌다!'], ['👏', '짝짝짝'], ['😮', '우와…'], ['😴', '졸려…'], ['✨', '반짝!']];
  var thArrived = 0, TCAM = null;

  function fishSchool(cls, n) {
    var html = '';
    for (var i = 0; i < n; i++) {
      html += '<i style="left:' + ((i * 37) % 100) + '%;top:' + ((i * 53) % 90) + '%;animation-delay:-' + (i * .37).toFixed(2) + 's">🐟</i>';
    }
    return '<div class="school ' + cls + '">' + html + '</div>';
  }
  function film(h) {
    var cap = '<span class="film-cap">지금 상영 · ' + HALLS[h].now + '</span>';
    if (h === 'play') {
      return '<div class="film-ov play"><span class="toy yarn">🧶</span><span class="toy bird">🐦</span><span class="toy mouse">🐭</span></div>' + cap;
    }
    if (h === 'premier') {
      return '<div class="film-ov prem"><small>PREMIERE · 이번 주 신작</small><b>씰룩과 겨울 바다</b>' +
        '<div class="cd" id="cd">04:02:23</div><span>첫 상영까지</span></div>' + cap;
    }
    /* 씰룩관: 그림 속 바다 위로 반투명 물고기 떼가 좌→우로 천천히, 빛줄기는 은은하게 */
    return '<div class="film-ov sea"><i class="rays"></i><i class="rays r2"></i>' +
      fishSchool('s1', 7) + fishSchool('s2', 5) +
      '<div class="swim-seal" id="swimSeal">' + K.sealShape(44) + '</div></div>' + cap;
  }
  function dust(n) {
    var html = '';
    for (var i = 0; i < n; i++) {
      html += '<i style="left:' + (rnd(96) + 2) + '%;top:' + (rnd(80) + 12) + '%;animation-duration:' + (9 + rnd(9)) +
        's;animation-delay:-' + rnd(15) + 's;--dx:' + (rnd(40) - 20) + 'px"></i>';
    }
    return '<div class="dust">' + html + '</div>';
  }
  function fmt(n) { return Number(n).toLocaleString('ko-KR'); }

  S.theater = function () {
    var s = st(), h = HALLS[s.hall] ? s.hall : 'sealook', sc = TH.screen;
    if (s.shellTotal == null) s.shellTotal = 1284;
    return {
      tabs: true,
      html: K.topbar('씰룩 극장', { right: '<span class="th-count">🐚 씰룩에게 보낸 조개 <b id="shellTotal">' + fmt(s.shellTotal) + '</b></span>' }) +
        '<div class="th-scene" id="thScene"><div class="th-stage" id="thStage"><div class="th-zoom" id="thZoom">' +
          '<img class="th-img" src="assets/web/theater-hd.jpg" alt="씰룩 극장 시안" draggable="false">' +
          each(TH.lanterns, function (l) { return '<i class="lantern" style="left:' + l.x + '%;top:' + l.y + '%"></i>'; }) +
          '<div class="film-layer" id="film" style="left:' + sc.x + '%;top:' + sc.y + '%;width:' + sc.w + '%;height:' + sc.h + '%">' + film(h) +
            '<span class="live-badge">● LIVE</span><span class="watchers">함께 보는 이웃 23</span></div>' +
          dust(16) +
          each(TH.heads, function (a) {
            return '<div class="anchor' + (a.me ? ' me' : '') + '" id="head-' + a.id + '" style="left:' + a.x + '%;top:' + a.y + '%">' +
              '<span class="htag' + (a.me ? ' me' : '') + '">' + (a.me ? '💛 ' : '') + a.name + '</span></div>';
          }) +
        '</div></div>' +
        '<span class="swipe-hint l">← 밀어서</span><span class="swipe-hint r">둘러보기 →</span>' + K.zoomCtl() + '</div>' +
        '<div class="th-top"><div class="seg">' + each(Object.keys(HALLS), function (k) {
          return '<button class="' + (k === h ? 'on' : '') + '" data-act="hall" data-h="' + k + '">' + HALLS[k].name + '</button>';
        }) + '</div></div>' +
        '<span class="ai-label th">AI 생성 시안</span>' +
        '<div class="th-bottom">' +
          '<div class="th-limit"><span>오늘 남은 관람 시간 <b>' + s.watchLeft + '분</b> / 60분</span><i><em style="width:' + (s.watchLeft / 60 * 100) + '%"></em></i></div>' +
          '<div class="actbar five">' +
            '<button data-act="react" data-r="greet"><span class="ae">👋</span>인사</button>' +
            '<button data-act="react" data-r="shell"><span class="ae">🐚</span>조개<em class="given" id="given">' + s.given + '</em></button>' +
            '<button data-act="react" data-r="heart"><span class="ae">💙</span>하트</button>' +
            '<button data-act="emote"><span class="ae">😊</span>이모트</button>' +
            '<button data-act="ticket"><span class="ae">🎟️</span>티켓</button>' +
          '</div>' +
        '</div>',
      mount: function () {
        thArrived = 0;
        theaterCam();
        K.later(function () { document.querySelectorAll('#thScene .swipe-hint').forEach(function (e) { e.classList.add('gone'); }); }, 2000);
        /* 몇 초마다 그림 속 한 아이 머리 위에서 반응이 스크린 쪽으로 떠오름 */
        K.every(function () {
          var a = TH.heads[rnd(TH.heads.length)];
          sendUp(a.id, ['shell', 'heart', 'heart', 'greet', '✨'][rnd(5)], false);
        }, 2600);
        if (h === 'premier') {
          var left = 4 * 3600 + 2 * 60 + 23;
          K.every(function () {
            left = Math.max(0, left - 1);
            var el = $('#cd'); if (!el) return;
            var t = [Math.floor(left / 3600), Math.floor(left % 3600 / 60), left % 60];
            el.textContent = t.map(function (v) { return (v < 10 ? '0' : '') + v; }).join(':');
          }, 1000);
        }
      }
    };
  };
  /* 그림을 화면 높이에 맞추고 좌우 드래그(끝에서 멈춤, 놓으면 살짝 관성). 처음엔 스크린과 보리가 가운데. */
  function theaterCam() {
    var scn = $('#thScene'), stg = $('#thStage');
    if (!scn || !stg) return;
    /* 그림 영역 = 상단 바 아래 ~ 행동 버튼 위 (상영관 탭·관람 시간 줄만 그림 위에 얹힘) */
    var view = scn.parentNode, tb = view.querySelector('.topbar'), bot = $('.th-bottom'), ab = bot && bot.querySelector('.actbar');
    if (tb && ab) {
      scn.style.top = (tb.offsetTop + tb.offsetHeight + 4) + 'px';
      scn.style.bottom = (view.clientHeight - (bot.offsetTop + ab.offsetTop) + 6) + 'px';
    }
    var H = scn.clientHeight, W = Math.round(H * TH.ratio);
    stg.style.width = W + 'px'; stg.style.height = H + 'px';
    TCAM = K.panZoom({ view: scn, content: stg, w: W, h: H, max: 2.5, onStart: function () {
      document.querySelectorAll('#thScene .swipe-hint').forEach(function (el) { el.classList.add('gone'); });
    } });
    TCAM.centerOn(TH.focusX / 100 * W, H / 2, false);   /* 처음엔 스크린과 보리가 가운데 */
  }
  /* 반응 보내기: 그 아이 이름표 위에서 떠올라 스크린 쪽으로 (인사는 제자리 위로) */
  function sendUp(id, kind, mine) {
    var box = $('#thZoom'), a = null, sc = TH.screen;
    TH.heads.forEach(function (x) { if (x.id === id) a = x; });
    if (!box || !a) return;
    var tagPct = 34 * (TCAM ? 1 / TCAM.z : 1) / box.offsetHeight * 100;                    /* 이름표 높이만큼 위에서 시작 → 이름표 안 가림 */
    var from = { x: a.x, y: a.y - tagPct - 1.5 };
    var toScreen = { x: sc.x + sc.w / 2 + (a.x - 33) * .3, y: sc.y + sc.h * .8 };
    var o = kind === 'greet'
      ? { up: mine ? 14 : 10, sway: 2, dur: 1800, endScale: .7, big: mine, small: !mine }
      : { to: toScreen, spread: 7, sway: kind === 'heart' ? 4 : 2.5, dur: mine ? 2200 : 2600, big: mine, small: !mine };
    o.done = function () {
      if (kind === 'greet') return;
      if (kind === 'shell') { var s = st(); s.shellTotal = (s.shellTotal || 1284) + 1; var t = $('#shellTotal'); if (t) t.textContent = fmt(s.shellTotal); }
      if (++thArrived % TH.cheerEvery === 0) sealCheer();
    };
    rise(box, from, REACT[kind] || kind, o);
    if (mine) { var tg = $('#head-me .htag'); if (tg) { tg.classList.remove('pop'); void tg.offsetWidth; tg.classList.add('pop'); } }
  }
  /* 반응이 쌓이면 스크린 속 씰룩이 한 번 꼬리 흔들기/박수 */
  function sealCheer() {
    var f = $('#film'); if (!f) return;
    var seal = $('#swimSeal');
    if (seal) { seal.classList.remove('cheer'); void seal.offsetWidth; seal.classList.add('cheer'); }
    var t = document.createElement('span'); t.className = 'screen-thanks';
    t.textContent = ['👏 고마워요!', '🐾 꼬리 살랑살랑', '💙 다들 최고!'][rnd(3)];
    f.appendChild(t); setTimeout(function () { t.remove(); }, 1800);
  }
  A.hall = function (el) { st().hall = el.dataset.h; K.save(); K.render(); };
  A.react = function (el) {
    var kind = el.dataset.r, s = st();
    sendUp('me', kind, true);
    if (kind === 'shell') {
      s.given++;
      var g = $('#given'); if (g) { g.textContent = s.given; g.classList.remove('bump'); void g.offsetWidth; g.classList.add('bump'); }
    }
    K.save();
  };
  /* 이모트: 다음 단계(캐릭터 동작)와 연결할 자리 — 지금은 보리 머리 위에서 스크린 쪽으로 떠오름 */
  A.emote = function () {
    K.openLayer('<div class="sheet emote-sheet"><div class="grab"></div><h3>이모트</h3><p class="hint">보리가 씰룩에게 마음을 보내요</p>' +
      '<div class="emote-grid">' + each(EMOTES, function (e, i) {
        return '<button data-act="doEmote" data-i="' + i + '"><span>' + e[0] + '</span>' + e[1] + '</button>';
      }) + '</div></div>');
  };
  A.doEmote = function (el) {
    var e = EMOTES[+el.dataset.i]; K.closeLayer();
    [0, 250, 500].forEach(function (d) { setTimeout(function () { sendUp('me', e[0], true); }, d); });
  };
  A.ticket = function () {
    var s = st(), h = HALLS[s.hall] || HALLS.sealook;
    K.openLayer('<div class="sheet"><div class="grab"></div><h3>관람 티켓</h3><p class="hint">오늘 함께 본 기록이 티켓으로 남아요</p>' +
      '<div class="ticket"><div class="tk-l"><small>SEALOOK THEATER</small><b>' + h.name + '</b><p>' + h.now + '</p>' +
        '<div class="tk-meta"><span>2026.12.19</span><span>' + pet.tag + ' ' + pet.name + '</span><span>함께 본 이웃 23</span></div></div>' +
        '<div class="tk-r">' + K.petAv(54) + '<small>ADMIT ONE</small></div></div>' +
      '<button class="btn" style="margin-top:18px" data-act="keepTicket">📒 우리 집 앨범에 보관하기</button></div>');
  };
  A.keepTicket = function () {
    st().ticket = true; K.save(); K.closeLayer();
    K.toast('🎟️ 우리 집 앨범에 티켓을 보관했어요');
  };

  /* =================== 4. 우리 집 =================== */
  var SEASONS = {
    winter: { n: '겨울', e: '❄️', fall: '❄' },
    spring: { n: '봄', e: '🌸', fall: '🌸' },
    summer: { n: '여름', e: '☀️', fall: '' },
    autumn: { n: '가을', e: '🍁', fall: '🍂' }
  };
  var FURN = [
    { id: 'box', e: '📦', n: '숨숨집' }, { id: 'sofa', e: '🛋️', n: '소파' }, { id: 'yarn', e: '🧶', n: '털실' },
    { id: 'bear', e: '🧸', n: '인형' }, { id: 'cactus', e: '🌵', n: '화분' }, { id: 'lamp', e: '💡', n: '스탠드' }, { id: 'tv', e: '📺', n: '씰룩 TV' }
  ];
  var SLOTS = [{ x: 17, y: 80 }, { x: 83, y: 78 }, { x: 72, y: 97 }, { x: 27, y: 97 }];
  function furnById(id) { return FURN.filter(function (f) { return f.id === id; })[0]; }

  S.home = function () {
    var s = st(), se = SEASONS[s.season] ? s.season : 'winter', fall = '';
    if (SEASONS[se].fall) for (var i = 0; i < 8; i++) {
      fall += '<span class="wfall" style="left:' + (i * 13 % 100) + '%;animation-delay:-' + (i * .6) + 's;animation-duration:' + (3 + i % 3) + 's">' + SEASONS[se].fall + '</span>';
    }
    return {
      tabs: true,
      html: K.topbar('우리 집', { right: '<span class="pill-time">' + pet.tag + ' ' + pet.name + '네</span>' }) +
        '<div class="content home">' +
          '<div class="seg season">' + each(Object.keys(SEASONS), function (k) {
            return '<button class="' + (k === se ? 'on' : '') + '" data-act="season" data-s="' + k + '">' + SEASONS[k].e + ' ' + SEASONS[k].n + '</button>';
          }) + '</div>' +
          '<div class="room s-' + se + '">' +
            '<div class="win"><div class="view-out">' + fall + (se === 'summer' ? '<span class="sun">☀️</span><i class="wsea"></i>' : '') + '</div></div>' +
            '<span class="wallframe">🖼️</span>' +
            '<div class="floor"></div><div class="rug"></div>' +
            each(SLOTS, function (p, i) {
              var f = furnById(s.furn[i]);
              return '<button class="fslot ' + (f ? 'has' : '') + '" data-act="unplace" data-i="' + i + '" style="left:' + p.x + '%;top:' + p.y + '%">' +
                (f ? '<span class="fe">' + f.e + '</span>' : '<span class="fplus">+</span>') + '</button>';
            }) +
            '<div class="room-pet">' + K.petAv(58, { name: pet.name }) + '</div>' +
          '</div>' +
          '<div class="tray"><b>가구 놓기</b><span>눌러서 놓고, 놓인 가구를 누르면 치워요</span></div>' +
          '<div class="trayrow">' + each(FURN, function (f) {
            return '<button class="titem" data-act="place2" data-id="' + f.id + '"><span>' + f.e + '</span>' + f.n + '</button>';
          }) + '</div>' +
          '<div class="feats">' +
            '<button class="feat" data-act="letter"><span class="fi">💌</span><span class="ft"><b>씰룩 편지</b><small>입양일에 편지가 도착했어요</small></span><em class="new">NEW</em></button>' +
            '<button class="feat" data-act="album"><span class="fi">📒</span><span class="ft"><b>앨범 꺼내기</b><small>찍고 · 모으고 · 나누기</small></span></button>' +
            '<button class="feat" data-act="compare"><span class="fi">🔍</span><span class="ft"><b>닮아 가는 우리 아이</b><small>처음 캐릭터 → 기록 30개 후</small></span></button>' +
          '</div>' +
        '</div>'
    };
  };
  A.season = function (el) { st().season = el.dataset.s; K.save(); K.render(); };
  A.place2 = function (el) {
    var s = st(), i = s.furn.indexOf(null);
    if (i < 0) { K.toast('자리가 다 찼어요. 놓인 가구를 누르면 치울 수 있어요'); return; }
    s.furn[i] = el.dataset.id; K.save(); K.render();
    var sl = document.querySelectorAll('.fslot')[i]; if (sl) sl.classList.add('popin');
  };
  A.unplace = function (el) {
    var s = st(), i = +el.dataset.i;
    if (!s.furn[i]) { K.toast('아래 가구를 눌러 이 자리에 놓아 보세요'); return; }
    s.furn[i] = null; K.save(); K.render();
  };
  A.letter = function () {
    K.openLayer('<div class="modal letter-m" id="letterM"><div class="env">💌</div><h3>씰룩 편지가 도착했어요</h3>' +
      '<p>' + pet.name + ga(pet.name) + ' 가족이 된 날,<br>씰룩 마을에서 보낸 편지예요.</p>' +
      '<button class="btn" data-act="openLetter">편지 열기</button></div>');
  };
  A.openLetter = function () {
    var s = st(), t0 = D.traits[0][s.answers[0]], t1 = D.traits[1][s.answers[1]];
    var m = $('#letterM'); if (!m) return;
    m.className = 'modal letter-paper';
    m.innerHTML =
      '<div class="lp-head">' + K.slot('assets/sealook/seal-letter.png', K.sealShape(46), 'contain', 'width:52px;height:46px') + '<small>입양 3주년 · 2026.12.19</small></div>' +
      '<div class="lp-body">' +
        '<p>' + pet.name + ' 보호자님께,</p>' +
        '<p>오늘은 ' + pet.name + ga(pet.name) + ' 가족이 된 지 3년 되는 날이에요.</p>' +
        '<p>' + t0.line.replace(/고$/, '던') + ' 모습,<br>' + (s.answers[1] === 0 ? '밤마다 우다다 달리던 발소리' : '밤마다 옆에서 꾹꾹이 하던 온기') + '까지<br>씰룩 마을이 모두 기억하고 있을게요.</p>' +
        '<p>앞으로도 오래오래, 이웃으로 함께 지내요.</p>' +
        '<p class="sign">— 씰룩 마을에서, 씰룩 드림</p>' +
      '</div>' +
      '<button class="btn small" data-act="closeLayer">답장 대신 꼭 안아 주기 🤍</button>';
  };

  /* 앨범 — Snap · Keep · Share */
  var ALBUM = [
    { e: '😺', c: '#ffd9a8', t: '창가 낮잠' }, { e: '🐱', c: '#c9e7ff', t: '씰룩 보는 중' },
    { e: '😸', c: '#ffe0ea', t: '첫 우다다' }, { e: '📦', c: '#f3e2c7', t: '택배 상자 점령' },
    { e: '😻', c: '#e5dcff', t: '생일 케이크' }, { e: '🐈', c: '#d8f2e4', t: '겨울 햇살' }
  ];
  A.album = function () {
    var s = st();
    var items = '<button class="aitem tagi" data-act="albumView" data-k="tag"><div class="ap tagp"><small>MY SEA FRIEND</small><b>' + pet.tag + '</b></div><span>첫 태그</span></button>';
    if (s.ticket) items += '<button class="aitem" data-act="albumView" data-k="ticket"><div class="ap tkp">🎟️<small>씰룩관 EP.12</small></div><span>관람 티켓</span></button>';
    items += each(ALBUM, function (a, i) {
      return '<button class="aitem" data-act="albumView" data-k="' + i + '" style="--tilt:' + ((i % 3) - 1) * 2 + 'deg">' +
        K.slot('assets/cats/album-' + (i + 1) + '.jpg', a.e, 'ap', 'background:linear-gradient(135deg,#fff,' + a.c + ')') + '<span>' + a.t + '</span></button>';
    });
    K.openLayer('<div class="sheet tall"><div class="grab"></div>' +
      '<div class="alb-head"><h3>' + pet.name + '의 앨범</h3><span>기록 ' + (12 + (s.ticket ? 1 : 0)) + '개</span></div>' +
      '<div class="ssk"><span>📸 Snap<small>찍고</small></span><i>›</i><span class="on">📒 Keep<small>모으고</small></span><i>›</i><span>💌 Share<small>나누기</small></span></div>' +
      '<div class="agrid">' + items + '</div></div>');
  };
  A.albumView = function (el) {
    var k = el.dataset.k, inner;
    if (k === 'tag') inner = '<div class="ap tagp big"><small>MY SEA FRIEND</small><b>' + pet.tag + '</b>' + K.petAv(70) + '</div>';
    else if (k === 'ticket') inner = '<div class="ap tkp big">🎟️<small>씰룩관 · EP.12 · 2026.12.19</small></div>';
    else { var a = ALBUM[+k]; inner = K.slot('assets/cats/album-' + (+k + 1) + '.jpg', a.e, 'ap big', 'background:linear-gradient(135deg,#fff,' + a.c + ')'); }
    K.openLayer('<div class="modal share-m">' + '<div class="polar">' + inner +
      '<span class="stamp-tag">#씰룩마을 #' + pet.name + '</span></div>' +
      '<div class="row" style="margin-top:18px"><button class="btn ghost small" data-act="album">앨범으로</button>' +
      '<button class="btn small" data-act="fakeShare">💌 공유하기</button></div></div>');
  };
  A.fakeShare = function () { K.closeLayer(); K.toast('💌 공유 준비 완료! (시연용 연출이에요)'); };
  A.compare = function () {
    K.openLayer('<div class="modal cmp"><h3>닮아 가는 우리 아이</h3>' +
      '<div class="cmp-row">' +
        '<div class="cmp-c"><small>처음 캐릭터</small>' + K.petAv(92) + '<span>태그 발급 날</span></div>' +
        '<div class="cmp-arrow">→</div>' +
        '<div class="cmp-c after"><small>기록 30개 후</small>' + K.petAv(92, { v: 'detail' }) + '<span class="cmp-acc">🧶</span><span>털 무늬 · 표정까지</span></div>' +
      '</div>' +
      '<p>기록이 쌓일수록 털 무늬와 표정,<br>좋아하는 물건까지 ' + pet.name + '를 닮아 가요.</p>' +
      '<div class="cmp-bar"><i style="width:40%"></i></div><small class="cmp-n">지금 기록 12개 · 30개까지 18개 남았어요</small>' +
      '<button class="btn small" style="margin-top:16px" data-act="closeLayer">좋아요</button></div>');
  };

  /* =================== 5. 광장 =================== */
  var STK = [
    { id: 'tag', h: '<span class="stk-tag">' + pet.tag + '</span>', x: 24, y: 12 },
    { id: 'seal', h: K.sealShape(58), x: 80, y: 80 },
    { id: 'nb', h: '<span class="stk-txt">씰룩 마을 이웃</span>', x: 32, y: 88 },
    { id: 'shell', h: '<span class="stk-e">🐚</span>', x: 84, y: 16 },
    { id: 'heart', h: '<span class="stk-e">💙</span>', x: 12, y: 56 },
    { id: 'udada', h: '<span class="stk-txt pink">오늘의 우다다</span>', x: 64, y: 50 }
  ];
  S.plaza = function () {
    var s = st();
    var walkers = [0, 3, 4, 2].map(function (n, i) {
      var nb = NB[n];
      return '<div class="pwalk" id="pw-' + i + '" style="left:' + [16, 70, 30, 84][i] + '%;top:' + [78, 74, 96, 95][i] + '%;animation-duration:' + (5 + i) + 's">' +
        K.av({ color: nb.color, dark: nb.dark, size: 34, name: nb.name, delay: i * .3 }) + '</div>';
    }).join('');
    return {
      tabs: true,
      html: K.topbar('광장', { right: '<span class="live">지금 광장에 41명</span>' }) +
        '<div class="content plaza">' +
          '<div class="pscene" id="pScene"><div class="fountain"><span>⛲</span></div><div class="board">📋 이번 주 태그 친구</div>' + walkers +
            '<div class="pwalk me" id="pw-me" style="left:54%;top:98%">' + K.petAv(40, { name: pet.name, me: true }) + '</div>' +
            '<div class="preact"><button data-act="preact" data-r="👋">👋</button><button data-act="preact" data-r="💙">💙</button><button data-act="preact" data-r="🐚">🐚</button></div></div>' +
          '<div class="sec"><h2>이번 주 태그 친구</h2><p class="sec-sub">직접 채팅은 없어요 · 같은 마을 이웃으로 함께 지내요</p></div>' +
          '<div class="fcards">' + each(NB, function (nb, i) {
            return '<div class="fcard" id="fc-' + i + '">' + K.av({ color: nb.color, dark: nb.dark, size: 58 }) +
              '<b>' + nb.name + ' <small>' + nb.tag + '</small></b><p>' + nb.trait + '</p><em>' + nb.rel + '</em></div>';
          }) + '</div>' +
          '<div class="sec"><h2>씰룩 스티커로 자랑하기</h2><p class="sec-sub">스티커를 눌러 붙이고, SNS로 공유해요</p></div>' +
          '<div class="stk-canvas">' + K.slot('assets/cats/my-pet.jpg', '<span class="stk-pet">🐱</span>', 'stk-photo', 'background:linear-gradient(135deg,#ffe8c9,' + pet.color + ')') +
            each(STK, function (k) {
              return s.stickers.indexOf(k.id) >= 0 ? '<div class="stk-on" style="left:' + k.x + '%;top:' + k.y + '%">' + k.h + '</div>' : '';
            }) + '</div>' +
          '<div class="stk-pal">' + each(STK, function (k) {
            return '<button class="' + (s.stickers.indexOf(k.id) >= 0 ? 'on' : '') + '" data-act="stk" data-id="' + k.id + '">' + k.h + '</button>';
          }) + '</div>' +
          '<div class="pad"><button class="btn" data-act="shareSheet">📤 SNS에 공유하기</button></div>' +
        '</div>',
      mount: function () {
        /* 이웃들도 각자 자리에서 위로 반응을 올려 보냄 (누구를 겨냥하지 않음) */
        K.every(function () {
          plazaUp('pw-' + rnd(4), ['💙', '👋', '🐚', '✨'][rnd(4)], false);
        }, 1500);
      }
    };
  };
  /* 광장 반응: 머리 위에서 하늘로 떠오르기만 함 */
  function plazaUp(id, emoji, mine) {
    var box = $('#pScene'), from = headIn(box, id);
    if (!from) return;
    rise(box, { x: from.x, y: from.y - 2 }, emoji, { up: mine ? 55 : 40, sway: emoji === '💙' ? 6 : 3, dur: mine ? 2000 : 2300, big: mine, small: !mine, endScale: .5 });
  }
  A.preact = function (el) {
    plazaUp('pw-me', el.dataset.r, true);
    var b = $('#pw-me .bod'); if (b && el.dataset.r === '👋') { b.classList.remove('emoting'); void b.offsetWidth; b.classList.add('emoting'); }
  };
  A.stk = function (el) {
    var s = st(), id = el.dataset.id, i = s.stickers.indexOf(id);
    if (i >= 0) s.stickers.splice(i, 1); else s.stickers.push(id);
    K.save();
    var sc = $('.content'), y = sc ? sc.scrollTop : 0;
    K.render();
    sc = $('.content'); if (sc) sc.scrollTop = y;
  };
  A.shareSheet = function () {
    K.openLayer('<div class="sheet"><div class="grab"></div><h3>어디에 공유할까요?</h3><p class="hint">#씰룩마을 #' + pet.name + ' 태그가 함께 붙어요</p>' +
      '<div class="share-row">' +
        '<button data-act="fakeShare"><span>📷</span>인스타그램<br>스토리</button>' +
        '<button data-act="fakeShare"><span>💬</span>카카오톡</button>' +
        '<button data-act="fakeShare"><span>🔗</span>링크 복사</button>' +
      '</div></div>');
  };

  /* =================== 6. 상점 =================== */
  var GOODS = [
    [{ e: '☀️', n: '창가 햇살 해먹', why: '창가 감상가 ' + pet.name + '를 위해', p: '32,000' },
     { e: '📦', n: '포근 숨숨 하우스', why: '이불 속을 좋아하는 ' + pet.name + '를 위해', p: '28,000' }],
    [{ e: '🧶', n: '우다다 터널 장난감', why: '밤의 우다다 대장에게', p: '19,000' },
     { e: '🧸', n: '꾹꾹이 말랑 방석', why: '꾹꾹이 장인에게', p: '24,000' }],
    [{ e: '🐟', n: '바스락 물고기 인형', why: '혼자서도 조용히 놀 수 있게', p: '12,000', ed: true },
     { e: '🎣', n: '씰룩 낚싯대 장난감', why: '호기심 많은 아이와 함께 놀기', p: '15,000', ed: true }]
  ];
  S.shop = function () {
    var s = st(), T = K.traitOf();
    var picks = GOODS.map(function (g, i) { return g[s.answers[i]]; });
    return {
      tabs: true,
      html: K.topbar('씰룩 상점') +
        '<div class="content shop">' +
          '<div class="shscene"><div class="shelves">' + each(['🧶', '🐟', '🧸', '📦', '🎀', '🐚', '🧶', '🎁'], function (e) { return '<span>' + e + '</span>'; }) + '</div>' +
            '<div class="keeper">' + K.slot('assets/sealook/seal-shop.png', K.sealShape(84), 'contain', 'width:96px;height:84px') +
              '<span class="kbubble">' + pet.name + '에게 딱 맞는 걸<br>골라 봤어요!</span></div>' +
            '<div class="scounter"></div></div>' +
          '<div class="sec"><h2>' + pet.name + ' 맞춤 추천</h2><p class="sec-sub"><span class="chip">' + T.title + '</span> 성향을 보고 골랐어요</p></div>' +
          '<div class="goods">' + each(picks, function (g, i) {
            var liked = s.liked[g.n];
            return '<div class="good">' + K.slot('assets/shop/item-' + (i + 1) + '.png', g.e, 'gimg contain') +
              '<div class="ginfo">' + (g.ed ? '<em class="ed">씰룩 에디션</em>' : '') + '<b>' + g.n + '</b><p>' + g.why + '</p><strong>' + g.p + '원</strong></div>' +
              '<button class="heart ' + (liked ? 'on' : '') + '" data-act="like" data-n="' + g.n + '">' + (liked ? '♥' : '♡') + '</button></div>';
          }) + '</div>' +
          '<p class="note">시연용 화면이라 결제 기능은 없어요.</p>' +
        '</div>'
    };
  };
  A.like = function (el) {
    var s = st(), n = el.dataset.n; s.liked[n] = !s.liked[n]; K.save();
    el.classList.toggle('on', s.liked[n]); el.textContent = s.liked[n] ? '♥' : '♡';
    if (s.liked[n]) K.toast('♥ 찜 목록에 담았어요');
  };

  /* =================== 7. 쉼터 =================== */
  var STAGES = [
    { e: '🍼', n: '아기', age: '0~1살', v: 'kitten', size: 58,
      title: '처음 만난 작은 이웃', pts: ['캐릭터가 작고 눈이 커요', '마을 곳곳을 처음 탐험해요', '예방접종 일정을 안내해 드려요'] },
    { e: '🌱', n: '청년', age: '1~6살', v: '', size: 76,
      title: '가장 활발한 시기', pts: ['극장·광장에서 이웃과 가장 많이 만나요', '놀이관 추천이 늘어나요', '1년에 한 번 건강검진 알림'] },
    { e: '🍂', n: '중년', age: '7~10살', v: 'detail', size: 76,
      title: '여유가 생기는 시기', pts: ['낮잠 자리가 우리 집에 생겨요', '관람 시간이 조금 짧아져요', '6개월마다 건강검진 알림'] },
    { e: '🌙', n: '시니어', age: '11살~', v: 'detail senior', size: 76,
      title: '천천히, 오래 함께', pts: ['캐릭터가 천천히 걷고 털 끝이 하얘져요', '쉼터에 전용 쿠션 자리가 생겨요', '관절·식사 돌봄 체크를 안내해요'] }
  ];
  var CARE = [{ id: 'water', e: '💧', n: '물 마시기' }, { id: 'brush', e: '✨', n: '빗질하기' }, { id: 'meal', e: '🍽️', n: '식사' }, { id: 'vet', e: '🩺', n: '검진 알림' }];
  S.shelter = function () {
    var s = st(), g = STAGES[s.stage] || STAGES[1];
    return {
      tabs: true,
      html: K.topbar('쉼터') +
        '<div class="content shelter">' +
          '<div class="shead"><div class="nap">' + K.petAv(76, { v: 'sleep' }) + '<span class="zz">z z</span></div>' +
            '<div class="stext"><b>나이 들며 달라지는 모습,<br>함께 돌봐요</b><small>지금 ' + pet.name + '는 3살 · 청년</small></div></div>' +
          '<div class="stages">' + each(STAGES, function (x, i) {
            return '<button class="stg ' + (i === s.stage ? 'on' : '') + (i === 1 ? ' now' : '') + '" data-act="stage" data-i="' + i + '"><span>' + x.e + '</span><b>' + x.n + '</b><small>' + x.age + '</small></button>';
          }) + '</div>' +
          '<div class="stcard"><div class="st-av">' + K.petAv(g.size, { v: g.v }) + '</div><div><b>' + g.n + ' · ' + g.title + '</b>' +
            '<ul>' + each(g.pts, function (p) { return '<li>' + p + '</li>'; }) + '</ul></div></div>' +
          '<div class="sec"><h2>오늘의 돌봄</h2></div>' +
          '<div class="care">' + each(CARE, function (c) {
            return '<button class="' + (s.care[c.id] ? 'on' : '') + '" data-act="care" data-id="' + c.id + '"><span>' + c.e + '</span>' + c.n + '<i>' + (s.care[c.id] ? '✓' : '') + '</i></button>';
          }) + '</div>' +
          '<p class="note">건강 정보는 안내용이에요. 정확한 상태는 수의사와 상담해 주세요.</p>' +
        '</div>'
    };
  };
  A.stage = function (el) { st().stage = +el.dataset.i; K.save(); K.render(); };
  A.care = function (el) { var s = st(); s.care[el.dataset.id] = !s.care[el.dataset.id]; K.save(); K.render(); };

  /* =================== 8. 별빛 언덕 =================== */
  S.hill = function () {
    var s = st(), spot = s.answers[0] === 0 ? '창가 자리' : '이불 속 자리', stars = '';
    for (var i = 0; i < 46; i++) {
      stars += '<i class="star" style="left:' + ((i * 37) % 100) + '%;top:' + ((i * 53) % 62) + '%;animation-delay:-' + (i % 7) * .6 + 's;--z:' + (1 + i % 3) + 'px"></i>';
    }
    return {
      night: true,
      html: K.topbar('별빛 언덕') +
        '<div class="hill">' + stars + '<span class="shoot"></span>' +
          '<div class="mystar ' + (s.starLit ? 'lit' : '') + '" id="mystar">★</div>' +
          '<div class="hill-text"><p class="h1">' + pet.name + ga(pet.name) + ' 좋아하던 ' + spot + '.</p>' +
            '<p class="h2">그 아이는 늘 있던 자리에<br>그대로 있습니다.</p>' +
            '<p class="h3" id="h3">' + (s.starLit ? '오늘도 고마워, ' + pet.name + ya(pet.name) + '.' : '') + '</p></div>' +
          '<div class="ridge"></div>' +
          '<div class="lights"><i style="left:12%;bottom:120px"></i><i style="left:84%;bottom:140px"></i><i style="left:70%;bottom:104px"></i></div>' +
          '<div class="sill"><div class="glowwin"></div><div class="sill-pet">' + K.petAv(64) + '</div></div>' +
          '<div class="hill-btns">' +
            '<button class="hbtn" data-act="lightStar">✨ 별 하나 밝히기</button>' +
            '<button class="hbtn ghost" data-act="go" data-to="map">조용히 내려가기</button>' +
          '</div>' +
        '</div>'
    };
  };
  A.lightStar = function () {
    var s = st(); s.starLit = true; K.save();
    var m = $('#mystar'); if (m) m.classList.add('lit');
    var h = $('#h3'); if (h) { h.textContent = '오늘도 고마워, ' + pet.name + ya(pet.name) + '.'; h.classList.add('show'); }
  };

  return { screens: S, acts: A };
};
