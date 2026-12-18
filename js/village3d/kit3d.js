/* 3D 실내 장면 공용 도구 — 기본 도형·간판·조명·바다·DOM 패널
   마을(places3d)과 같은 재질(mat)·색감을 써서 한 세계처럼 보이게 함. */
import * as THREE from '../../lib/three/three.module.min.js';
import { mat } from './characters.js';
import { skyTexture } from './world.js';
import { C, CA } from './palette3d.js';

export { mat };
export function box(parent, w, h, d, color, x, y, z, o = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, o));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}
export function cyl(parent, rt, rb, h, seg, color, x, y, z, o = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color, o));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}
export function sphere(parent, r, color, x, y, z, o = {}) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat(color, o));
  m.position.set(x, y, z); m.castShadow = true;
  parent.add(m); return m;
}
/* 글자 간판 (캔버스 텍스처) */
export function sign(parent, text, w, h, bg, fg, x, y, z, font) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = Math.round(512 * h / w);
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = fg;
  g.font = '900 ' + Math.round(c.height * (font || 0.56)) + 'px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2 + c.height * 0.04);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  m.position.set(x, y, z);
  parent.add(m); return m;
}
/* 캔버스에 그린 그림을 텍스처로 (매 프레임 다시 그릴 수 있음) */
export function canvasTex(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { c, g: c.getContext('2d'), tex };
}

/* 장면 기본: 하늘·안개·반구광·햇빛(그림자 1회 계산) */
export function baseScene(o = {}) {
  const scene = new THREE.Scene();
  scene.background = o.bg ? new THREE.Color(o.bg) : skyTexture();
  if (o.fog !== false) scene.fog = new THREE.Fog(o.fog || C('fog'), o.fogNear || 30, o.fogFar || 80);
  const hemi = new THREE.HemisphereLight(o.sky || C('light-sky'), o.ground || C('light-ground'), o.hemi || 1.6);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(o.sun || C('sun'), o.sunI || 2.2);
  sun.position.set(...(o.sunPos || [8, 16, 10]));
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const r = o.shadowR || 12;
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 60 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun);
  return { scene, hemi, sun };
}

/* 잔잔한 바다 (마을과 같은 색·움직임, 가벼운 버전) */
export function sea(scene, size, y) {
  const geo = new THREE.PlaneGeometry(size, size, 28, 28);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: C('sea'), roughness: 0.35, metalness: 0.05, transparent: true, opacity: 0.94, flatShading: true }));
  m.position.y = y == null ? -0.5 : y;
  m.receiveShadow = true;
  scene.add(m);
  const base = geo.attributes.position.array.slice();
  return {
    mesh: m,
    update(t) {
      const p = geo.attributes.position.array;
      for (let i = 0; i < p.length; i += 3) p[i + 1] = Math.sin(base[i] * 0.18 + t * 0.9) * 0.09 + Math.cos(base[i + 2] * 0.15 + t * 0.7) * 0.09;
      geo.attributes.position.needsUpdate = true;
    }
  };
}

/* 앞이 트인 방 (바닥 + 뒷벽 + 옆벽 2개) — 카메라가 앞쪽 위에서 내려다봄 */
export function room(scene, o) {
  const g = new THREE.Group(); scene.add(g);
  const W = o.w, D = o.d, H = o.h || 4.2;
  const floor = box(g, W, 0.3, D, o.floor, 0, -0.15, 0); floor.castShadow = false;
  if (o.planks) for (let i = 1; i < o.planks; i++) {        // 마루 결
    const s = box(g, 0.04, 0.01, D, o.plankLine || C('kit-01'), -W / 2 + i * W / o.planks, 0.005, 0); s.castShadow = false;
  }
  const back = box(g, W + 0.6, H, 0.3, o.wall, 0, H / 2, -D / 2 - 0.15);
  back.castShadow = false;
  [-1, 1].forEach(s => { const sw = box(g, 0.3, H, D + 0.3, o.side || o.wall, s * (W / 2 + 0.15), H / 2, 0); sw.castShadow = false; });
  if (o.trim) {                                                // 벽 아래 띠
    box(g, W, 0.35, 0.1, o.trim, 0, 0.18, -D / 2 + 0.02);
    [-1, 1].forEach(s => box(g, 0.1, 0.35, D, o.trim, s * (W / 2 - 0.02), 0.18, 0));
  }
  return g;
}

/* DOM 도우미 */
export function div(cls, html, parent) {
  const e = document.createElement('div');
  e.className = cls;
  if (html != null) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
}
/* 이름표 */
export function nameTag(layer, text, cls) { return div('v3d-name' + (cls ? ' ' + cls : ''), text, layer); }
/* 말풍선 (몇 초 뒤 사라짐) */
export function bubble(layer, actor, text, ms) {
  if (actor.bubble) actor.bubble.remove();
  const b = div('v3d-bubble', null, layer);
  b.textContent = text;
  actor.bubble = b;
  setTimeout(() => { if (actor.bubble === b) { b.remove(); actor.bubble = null; } }, ms || 2600);
  return b;
}
/* 샘플 사진 자리 (assets/samples/ 에 사진이 없어서 그림 자리만) */
export const SAMPLES = [
  { emo: '☀️', cap: '창가 낮잠', bg: C('kit-02') },
  { emo: '🐾', cap: '꼬리 클로즈업', bg: C('kit-03') },
  { emo: '🙃', cap: '배 뒤집고 잠', bg: C('kit-04') },
  { emo: '🐟', cap: '간식 타임', bg: C('kit-05') },
  { emo: '📺', cap: '씰룩 보는 중', bg: C('kit-06') },
  { emo: '🧶', cap: '장난감 사냥', bg: C('kit-07') },
  { emo: '🥱', cap: '하품', bg: C('kit-08') },
  { emo: '🍞', cap: '식빵 자세', bg: C('kit-09') }
];
export function sampleThumb(s, i, video) {
  return '<span class="v3d-thumb" style="background:linear-gradient(140deg,' + C('kit-thumb') + ',' + s.bg + ')"><i>' + s.emo + '</i>' +
    (video ? '<em>▶ 0:0' + (3 + i % 6) + '</em>' : '') + '<small>' + s.cap + '</small></span>';
}

/* 빛 번짐 (블룸 후처리 대신 가벼운 스프라이트): 가로등·창·별 둘레에 더해지는 동그란 빛 — 디자인 통일 3 */
let glowTex = null;
export function glow(color, size, x, y, z, opacity = 0.55) {
  if (!glowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, CA('ill-lamp', 1)); gr.addColorStop(0.35, CA('ill-lamp', 0.35)); gr.addColorStop(1, CA('ill-lamp', 0));
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace;
  }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: true }));
  sp.position.set(x, y, z); sp.scale.setScalar(size);
  return sp;
}
