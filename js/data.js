/* 시연용 샘플 데이터 — 여기 값만 바꾸면 화면 문구가 바뀝니다. */
window.SEALOOK_DATA = {
  pet: { name: '보리', tag: '#0317', color: '#F5B66E' },
  guardian: { color: '#FFE0C7', hat: '#F3EBDD', parka: '#3FB6B2' },
  online: 128,

  /* 입구 — 짧은 질문 3개 */
  questions: [
    { q: '햇살 좋은 오후,\n우리 아이는 어디에?',
      opts: [{ e: '🌤️', t: '창가에서 바깥 구경' }, { e: '🛏️', t: '이불 속에 쏙' }] },
    { q: '밤이 되면\n우리 아이는?',
      opts: [{ e: '🏃', t: '우다다 질주!' }, { e: '🐾', t: '옆에서 꾹꾹이' }] },
    { q: '낯선 손님이 오면\n우리 아이는?',
      opts: [{ e: '👀', t: '숨어서 지켜봐요' }, { e: '👃', t: '먼저 다가가 킁킁' }] }
  ],
  /* 답변 → 성향 한 줄 (재미용) */
  traits: [
    [{ noun: '창가 감상가', line: '햇살 좋은 창가에서 바깥 구경을 즐기고', chip: '☀️ 창가 러버' },
     { noun: '포근함 수집가', line: '포근한 이불 속을 제일 좋아하고', chip: '🛏️ 이불 요정' }],
    [{ line: '밤이 되면 우다다 대장이 돼요.', chip: '🌙 밤의 우다다' },
     { line: '밤이 되면 보호자 옆에서 꾹꾹이를 해요.', chip: '🐾 꾹꾹이 장인' }],
    [{ adj: '조심스러운', chip: '👀 신중한 관찰자' },
     { adj: '호기심 많은', chip: '✨ 인사성 만점' }]
  ],

  /* 사진 고르기 시트의 샘플 타일 색 (assets/cats/gallery-1~6.jpg 로 교체 가능) */
  gallery: ['#F5B66E', '#C9CFD9', '#3D3D46', '#F4F1EA', '#B48A6A', '#F7C46C'],

  /* 마을 지도 — x,y 는 시안 그림(assets/web/town.jpg) 기준 % (건물 위치) */
  places: [
    { id: 'hill',    name: '별빛 언덕', to: '별빛 언덕으로', emoji: '✨', x: 55.5,   y: 12.6, night: true, below: true },
    { id: 'shelter', name: '쉼터',     to: '쉼터로',      emoji: '🌿', x: 45.8, y: 19.2, below: true },
    { id: 'theater', name: '극장',     to: '극장으로',    emoji: '🎬', x: 32.6, y: 66.3 },
    { id: 'plaza',   name: '광장',     to: '광장으로',    emoji: '⛲', x: 50.5,   y: 57.3 },
    { id: 'home',    name: '우리 집',  to: '우리 집으로', emoji: '🏠', x: 39.2, y: 33.4 },
    { id: 'shop',    name: '상점',     to: '상점으로',    emoji: '🛍️', x: 34.5, y: 53.1 },
    { id: 'gate',    name: '입구',     to: '입구로',      emoji: '🚪', x: 47.7,   y: 70.4 }
  ],

  /* 다른 집 아이들 (NPC) */
  neighbors: [
    { name: '모카', tag: '#0211', trait: '느긋한 햇살 낮잠러', rel: '어제 같이 씰룩관을 봤어요', color: '#B48A6A' },
    { name: '설기', tag: '#0298', trait: '수줍은 창밖 관찰자', rel: '보리에게 조개 2개를 보냈어요', color: '#F4F1EA' },
    { name: '까미', tag: '#0105', trait: '밤의 우다다 라이벌', rel: '이번 주 극장 옆자리 이웃', color: '#3D3D46', dark: true },
    { name: '치즈', tag: '#0333', trait: '간식 앞 직진 대장', rel: '광장에서 인사를 나눴어요', color: '#F7C46C' },
    { name: '루나', tag: '#0276', trait: '조용한 꾹꾹이 장인', rel: '같은 날 태그를 받았어요', color: '#C9CFD9' },
    { name: '호두', tag: '#0189', trait: '호기심 많은 상자 탐험가', rel: '놀이관 단골 이웃', color: '#9A7458' }
  ]
};
