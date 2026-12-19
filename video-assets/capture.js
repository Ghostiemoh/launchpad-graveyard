// Records the live site as 1080p clips via CDP screencast (sharper than recordVideo).
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path'); const { execSync } = require('child_process');
const BASE = 'https://launchpad-graveyard.vercel.app';
const ACR = 'AejoXuZM4ATs1bv2wk8iKiBUKNoBnxnnS4bzUDPxpump';
const MEL = 'FwPMTVa1tw5BfcJuQXyqZtgLydX4U5qcMebAx5HWpump';
const WALLET = '8egwmms9RV5HN891vM9Aez2zH815TurH2Lwzw5tr7Gev';
const OUT = path.join(__dirname, 'capture');

const cursorJs = `
addEventListener('DOMContentLoaded', () => {
  const c = document.createElement('div');
  c.id = '__cur';
  c.style.cssText = 'position:fixed;left:0;top:0;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:rgba(99,239,179,.95);box-shadow:0 0 0 6px rgba(99,239,179,.18),0 0 24px rgba(99,239,179,.5);z-index:2147483647;pointer-events:none;transition:transform .12s ease;opacity:0';
  document.body.appendChild(c);
  addEventListener('mousemove', e => { c.style.opacity = 1; c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }, true);
  addEventListener('mousedown', () => c.style.transform = 'scale(.7)', true);
  addEventListener('mouseup', () => c.style.transform = 'scale(1)', true);
});`;

async function smoothScrollTo(page, y, ms) {
  await page.evaluate(([y, ms]) => new Promise(res => {
    document.documentElement.style.scrollBehavior = 'auto';
    const s = scrollY, d = y - s, t0 = performance.now();
    const ease = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2;
    const step = now => { const t = Math.min(1, (now - t0) / ms); scrollTo(0, s + d * ease(t)); t < 1 ? requestAnimationFrame(step) : res(); };
    requestAnimationFrame(step);
  }), [y, ms]);
}
async function scrollToEl(page, sel, offset, ms) {
  const y = await page.evaluate(([sel, off]) => { const e = document.querySelector(sel); return e.getBoundingClientRect().top + scrollY - off; }, [sel, offset]);
  await smoothScrollTo(page, y, ms);
}
async function glide(page, from, to, ms) {
  const steps = Math.round(ms / 16);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, e = t < .5 ? 2*t*t : 1 - Math.pow(-2*t + 2, 2) / 2;
    await page.mouse.move(from[0] + (to[0]-from[0]) * e, from[1] + (to[1]-from[1]) * e);
    await page.waitForTimeout(16);
  }
}
async function typeSlow(page, sel, text) { await page.click(sel); for (const ch of text) { await page.keyboard.type(ch); await page.waitForTimeout(18); } }

async function record(browser, name, fn) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(cursorJs);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const dir = path.join(OUT, name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const frames = []; let recording = false;
  cdp.on('Page.screencastFrame', async f => {
    if (recording) { const file = path.join(dir, String(frames.length).padStart(5, '0') + '.jpg'); fs.writeFileSync(file, Buffer.from(f.data, 'base64')); frames.push([file, f.metadata.timestamp]); }
    await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  await fn(page, () => { recording = true; });
  await page.waitForTimeout(300);
  frames.push([frames[frames.length - 1][0], Date.now() / 1000]);
  await cdp.send('Page.stopScreencast');
  await ctx.close();
  // concat list with real durations -> constant 30fps mp4
  let list = '';
  for (let i = 0; i < frames.length - 1; i++) list += `file '${frames[i][0]}'\nduration ${Math.max(0.001, frames[i+1][1] - frames[i][1]).toFixed(4)}\n`;
  list += `file '${frames[frames.length - 1][0]}'\n`;
  fs.writeFileSync(path.join(dir, 'list.txt'), list);
  execSync(`ffmpeg -y -loglevel error -f concat -safe 0 -i ${dir}/list.txt -vf "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p" -c:v libx264 -crf 14 -preset slow ${OUT}/${name}.mp4`);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('recorded', name, frames.length, 'frames');
}

(async () => {
  const browser = await chromium.launch();
  const only = process.argv[2];
  const clips = {
    walletpage: async (p, go) => { go(); await p.goto(BASE + '/w/' + WALLET, { waitUntil: 'commit' }); await p.waitForLoadState('networkidle'); await p.waitForTimeout(5000); await smoothScrollTo(p, 380, 3000); await p.waitForTimeout(2000); },
    home: async (p, go) => { go(); await p.goto(BASE + '/', { waitUntil: 'commit' }); await p.waitForTimeout(10500); },
    lifespans: async (p, go) => {
      await p.goto(BASE + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(3000); go();
      await p.waitForTimeout(600);
      await scrollToEl(p, '#lifespans', 60, 2200); await p.waitForTimeout(800);
      const box = await p.locator('#lifespans svg').first().boundingBox();
      const y = box.y + box.height * 0.45;
      await p.mouse.move(box.x + 20, y); await glide(p, [box.x + 20, y], [box.x + box.width * 0.18, y], 2500);
      await p.waitForTimeout(1500); await glide(p, [box.x + box.width * 0.18, y], [box.x + box.width * 0.62, y], 3500);
      await p.waitForTimeout(2500); await glide(p, [box.x + box.width * 0.62, y], [box.x + box.width * 0.92, y], 2500); await p.waitForTimeout(1500);
    },
    method: async (p, go) => {
      await p.goto(BASE + '/#method', { waitUntil: 'networkidle' }); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(1500);
      await scrollToEl(p, '#method', 260, 10); await p.waitForTimeout(800); go();
      await p.waitForTimeout(600); await scrollToEl(p, '#method', 40, 2500); await p.waitForTimeout(6000);
      const y = await p.evaluate(() => scrollY); await smoothScrollTo(p, y + 520, 7000); await p.waitForTimeout(9000);
    },
    graduation: async (p, go) => {
      await p.goto(BASE + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
      const y = await p.evaluate(() => { const h = [...document.querySelectorAll('h2')].find(e => /graduat/i.test(e.textContent)); return h.getBoundingClientRect().top + scrollY; });
      await smoothScrollTo(p, y - 500, 10); await p.waitForTimeout(800); go();
      await p.waitForTimeout(500); await smoothScrollTo(p, y - 160, 2500); await p.waitForTimeout(9500);
    },
    lookup: async (p, go) => {
      await p.goto(BASE + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
      await scrollToEl(p, '#check', 400, 10); await p.waitForTimeout(800); go();
      await p.waitForTimeout(400); await scrollToEl(p, '#mint', 380, 1800); await p.waitForTimeout(400);
      const b = await p.locator('#mint').boundingBox(); await glide(p, [1500, 900], [b.x + 120, b.y + b.height / 2], 900);
      await typeSlow(p, '#mint', ACR); await p.waitForTimeout(400); await p.keyboard.press('Enter');
      const link = p.locator('form:has(#mint) ~ * a[href^="/t/"], a[href="/t/' + ACR + '"]').first();
      await link.waitFor({ timeout: 60000 }); await p.waitForTimeout(800);
      await p.mouse.move(1500, 1000);
      const y = await p.evaluate(() => scrollY); await smoothScrollTo(p, y + 260, 1800); await p.waitForTimeout(4500);
      const lb = await link.boundingBox(); await glide(p, [1500, 1000], [lb.x + lb.width / 2, lb.y + lb.height / 2], 1000);
      await p.waitForTimeout(300); await link.click();
      await p.waitForURL(/\/t\//, { timeout: 60000 }); await p.waitForLoadState('networkidle'); await p.waitForTimeout(4000);
      await p.mouse.move(1600, 1000); await smoothScrollTo(p, 320, 2500); await p.waitForTimeout(2500);
    },
    certificate: async (p, go) => { go(); await p.goto(BASE + '/t/' + MEL, { waitUntil: 'commit' }); await p.waitForLoadState('networkidle'); await p.waitForTimeout(6000); await smoothScrollTo(p, 260, 2500); await p.waitForTimeout(2000); },
    wallet: async (p, go) => {
      await p.goto(BASE + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
      await scrollToEl(p, '#owner', 420, 10); await p.waitForTimeout(800); go();
      await p.waitForTimeout(400);
      const b = await p.locator('#owner').boundingBox(); await glide(p, [1500, 900], [b.x + 120, b.y + b.height / 2], 900);
      await typeSlow(p, '#owner', WALLET); await p.waitForTimeout(400); await p.keyboard.press('Enter');
      await p.getByText(/launchpad tokens/i).first().waitFor({ timeout: 90000 }); await p.waitForTimeout(1200);
      await p.mouse.move(1600, 1000);
      const y = await p.evaluate(() => scrollY); await smoothScrollTo(p, y + 380, 2200); await p.waitForTimeout(5000);
    },
    report: async (p, go) => { go(); await p.goto(BASE + '/report', { waitUntil: 'commit' }); await p.waitForLoadState('networkidle'); await p.waitForTimeout(2500); await smoothScrollTo(p, 700, 5000); await p.waitForTimeout(1500); },
  };
  for (const [name, fn] of Object.entries(clips)) if (!only || only === name) await record(browser, name, fn);
  await browser.close();
})();
