/* 상점 상품 모양 (기본 도형) — 상점 진열대와 내 방(데려온 물건)이 같이 씀 */
import * as THREE from '../../lib/three/three.module.min.js';
import { makeSeal } from './characters.js';
import { cyl, sphere, mat } from './kit3d.js';
import { C } from './palette3d.js';

export const ITEMS = {
  scratcher: { name: '물범 스크래처', emo: '🐾', why: '박박 긁기 좋아하는 아이에게', use: 'scratch' },
  fish: { name: '물고기 쿠션', emo: '🐟', why: '꼭 끌어안고 자는 아이에게', use: 'sit' },
  doll: { name: '씰룩 인형', emo: '🤍', why: '씰룩을 보면 고개를 갸웃하는 보리에게', use: 'play' },
  yarn: { name: '털실 공', emo: '🧶', why: '굴리며 노는 아이에게', use: 'play' },
  hammock: { name: '창가 해먹', emo: '☀️', why: '창가를 좋아하는 보리에게', use: 'sit' },
  rod: { name: '깃털 낚싯대', emo: '🎣', why: '밤에 우다다하는 보리에게', use: 'play' },
  tent: { name: '숨숨집 텐트', emo: '⛺', why: '낯가림 있는 보리에게', use: 'sit' },
  bed: { name: '구름 방석', emo: '☁️', why: '꿀잠 자는 보리에게', use: 'sit' }
};

/* 위에 앉을 때 높이 (sit 용) */
export const SEAT = { fish: 0.42, hammock: 0.5, tent: 0.08, bed: 0.3 };

export function makeGood(id) {
  const g = new THREE.Group();
  if (id === 'scratcher') {                                 // 물범 스크래처: 회색 점박이 물범이 엎드린 모양 + 긁는 띠
    const b = sphere(g, 0.32, C('goods-01'), 0, 0.25, 0); b.scale.set(0.85, 0.75, 1.35);
    sphere(g, 0.22, C('goods-02'), 0, 0.38, 0.36);
    [-1, 1].forEach(s => sphere(g, 0.035, C('goods-03'), s * 0.08, 0.42, 0.55));
    sphere(g, 0.03, C('goods-04'), 0, 0.37, 0.58);
    [[0.18, 0.42, -0.25], [-0.2, 0.36, 0.05], [0.12, 0.46, 0.12], [-0.1, 0.48, -0.32]].forEach(p => { const s = sphere(g, 0.05, C('goods-05'), p[0], p[1], p[2]); s.scale.y = 0.5; });
    [-0.1, 0.08].forEach(z => { const r = cyl(g, 0.3, 0.3, 0.06, 14, C('goods-06'), 0, 0.25, z); r.rotation.x = Math.PI / 2; });
  } else if (id === 'fish') {
    const b = sphere(g, 0.36, C('goods-07'), 0, 0.3, 0); b.scale.set(0.55, 0.75, 1.3);
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.42, 4), mat(C('goods-08'))); t.position.set(0, 0.3, -0.58); t.rotation.x = -Math.PI / 2; t.scale.z = 0.4; t.castShadow = true; g.add(t);
    [-1, 1].forEach(s => sphere(g, 0.045, C('goods-03'), s * 0.17, 0.38, 0.28));
    [0, 0.18].forEach(z => { const st = cyl(g, 0.36, 0.36, 0.05, 14, C('goods-09'), 0, 0.3, z - 0.05); st.rotation.x = Math.PI / 2; st.scale.set(0.56, 1, 0.78); });
  } else if (id === 'doll') {
    const s = makeSeal(); s.scale.setScalar(0.36); s.position.y = -0.03; s.rotation.y = -0.4; g.add(s);
  } else if (id === 'yarn') {
    sphere(g, 0.3, C('goods-10'), 0, 0.3, 0);
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 6, 24), mat(C('goods-11'))); r.position.y = 0.3; r.rotation.y = 0.6; g.add(r);
    const r2 = r.clone(); r2.rotation.set(1.2, 0, 0.4); g.add(r2);
  } else if (id === 'hammock') {
    [-0.4, 0.4].forEach(x => cyl(g, 0.04, 0.04, 0.6, 6, C('goods-12'), x, 0.3, 0));
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.07, 8, 16, Math.PI), mat(C('goods-13'))); h.rotation.z = Math.PI; h.position.y = 0.5; h.castShadow = true; g.add(h);
  } else if (id === 'rod') {
    const st = cyl(g, 0.03, 0.03, 0.9, 6, C('goods-14'), 0, 0.45, 0); st.rotation.z = 0.5;
    [C('goods-15'), C('goods-16'), C('goods-17')].forEach((c, i) => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 5), mat(c)); f.position.set(0.32 + i * 0.05, 0.12 + i * 0.05, i * 0.05 - 0.05); f.rotation.z = Math.PI; g.add(f); });
  } else if (id === 'tent') {
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.75, 4), mat(C('goods-18'))); t.position.y = 0.375; t.rotation.y = Math.PI / 4; t.castShadow = true; g.add(t);
    sphere(g, 0.2, C('goods-19'), 0, 0.2, 0.3).scale.set(1, 1.1, 0.3);
  } else {                                                  // 구름 방석
    [[0, 0], [0.25, 0.1], [-0.25, 0.08], [0.05, -0.22]].forEach(p => { const s = sphere(g, 0.3, C('goods-11'), p[0], 0.15, p[1]); s.scale.y = 0.45; });
  }
  return g;
}
