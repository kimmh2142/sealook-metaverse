// node flow.js <url> — #demo-video 흐름 점검: 들른 앱 화면, 3D 장면, '두부' 노출, 들어가기 횟수, 콘솔 에러
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 1 })).newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('response', r => { if (r.status() >= 400) errs.push('HTTP ' + r.status() + ' ' + r.url()); });
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  await p.addInitScript(() => {
    window.__enterCount = 0;
    addEventListener('load', () => {
      const ev = window.enterVillage; if (ev) window.enterVillage = function () { window.__enterCount++; return ev.apply(this, arguments); };
    });
  });
  await p.goto(process.argv[2]);
  await p.waitForFunction(() => window.__vidReady, null, { timeout: 120000 });
  await p.evaluate(() => window.__vidStart());
  const pages = [], scenes = [], hits = new Set(); let dubu = 0, studio = 0;
  while (!(await p.evaluate(() => window.__vidDone))) {
    const s = await p.evaluate(() => {
      const fr = document.querySelector('.v3dOverlay iframe');
      let sc = null, txt = '';
      try { const V = fr && fr.contentWindow.__v3d; sc = V && V.S && V.S.def.id + (V.S === V.ctx.room ? ':' + V.ctx.room.mode : ''); txt = fr ? fr.contentDocument.body.innerText : ''; } catch (e) {}
      const vis = fr && !fr.closest('.vidHidden');
      return { page: typeof page !== 'undefined' ? page : null, sc: vis ? sc : null, body: document.body.innerText + (vis ? txt : '') };
    });
    if (pages[pages.length - 1] !== s.page) pages.push(s.page);
    if (s.sc && scenes[scenes.length - 1] !== s.sc) scenes.push(s.sc);
    if (/두부/.test(s.body)) dubu++;
    if (/포토 스튜디오/.test(s.body) && s.page === 'album') studio++;   // 앨범 안 포토 스튜디오 묶음 (2차: 생애주기의 포토 스튜디오 화면은 넣음)
    for (const w of ['보리의 하루', '헤이븐', '에이블', '동광로', '바우뫼로', '532-5119', '2058-1882', '별빛 언덕 입장', '포토북']) if (s.body.includes(w)) hits.add(w);
    await p.waitForTimeout(150);
  }
  console.log(JSON.stringify({ pages, scenes, enterCount: await p.evaluate(() => window.__enterCount), dubu, studio, words: [...hits], errs }, null, 1));
  await b.close();
})();
