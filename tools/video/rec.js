// node rec.js <url> <outDir>  — CDP 스크린캐스트로 프레임(시각 포함) 저장 + 챕터 표시(__vidMarks)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const [url, out] = process.argv.slice(2);
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: +(process.env.VH || 800) }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text() + ' ' + (m.location().url || '')); });
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  p.on('requestfailed', r => errs.push('REQFAIL ' + r.url()));
  await p.goto(url);
  await p.waitForFunction(() => window.__vidReady, null, { timeout: 120000, polling: 100 });
  const cdp = await ctx.newCDPSession(p);
  const frames = []; let n = 0;
  cdp.on('Page.screencastFrame', async ev => {
    const f = String(n++).padStart(5, '0') + '.jpg';
    fs.writeFileSync(path.join(out, f), Buffer.from(ev.data, 'base64'));
    frames.push({ f, ts: ev.metadata.timestamp });
    try { await cdp.send('Page.screencastFrameAck', { sessionId: ev.sessionId }); } catch (e) {}
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 780, maxHeight: 2000, everyNthFrame: 1 });
  await p.waitForTimeout(500);
  const t0 = await p.evaluate(() => { window.__vidStart(); return Date.now() / 1000; });
  await p.waitForFunction(() => window.__vidDone, null, { timeout: 240000, polling: 100 });
  await p.waitForTimeout(500);
  await cdp.send('Page.stopScreencast');
  const marks = await p.evaluate(() => window.__vidMarks);
  const subs = await p.evaluate(() => window.__vidSubs || []);
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify({ t0, marks, subs, frames, errs }, null, 1));
  const gaps = frames.slice(1).map((x, i) => x.ts - frames[i].ts).sort((a, b) => b - a);
  console.log('frames', frames.length, 'span', (frames[frames.length - 1].ts - frames[0].ts).toFixed(1), 's  worst gaps', gaps.slice(0, 6).map(g => g.toFixed(2)).join(' '));
  console.log('marks', marks.map(m => m.ch + '@' + (m.t - marks[0].t).toFixed(1)).join('  '));
  console.log('first frame vs start', (frames[0].ts - t0).toFixed(2));
  console.log('errors', errs.filter(e => !/404|favicon/.test(e)));
  await b.close();
})();
