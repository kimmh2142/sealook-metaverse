/* 3D 장면 색 팔레트 — 값은 css/design-tokens.css 의 --sl3-이름 에서만 정함 (디자인 통일 3)
   C('grass') → '#…' 문자열. three.js Color·캔버스 fillStyle 에 그대로 씀. 없는 이름이면 눈에 띄는 분홍 + 콘솔 경고. */
const cache = new Map();
let style = null;
export function C(name) {
  let v = cache.get(name);
  if (v) return v;
  style = style || getComputedStyle(document.documentElement);
  v = style.getPropertyValue('--sl3-' + name).trim();
  if (!v) { console.warn('[palette3d] 없는 색 이름:', name); v = '#ff00ff'; }
  cache.set(name, v);
  return v;
}
/* 투명도가 매번 바뀌는 캔버스 색: CA('이름', 0.5) → 'rgba(r,g,b,0.5)' */
export function CA(name, a) {
  const h = C(name).replace('#', ''), f = h.length === 3 ? h.split('').map(x => x + x).join('') : h;
  return 'rgba(' + parseInt(f.slice(0, 2), 16) + ',' + parseInt(f.slice(2, 4), 16) + ',' + parseInt(f.slice(4, 6), 16) + ',' + a + ')';
}
