// Record only rendered Chrome content from a fresh English profile. Silent by design.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
const { studio } = JSON.parse(readFileSync('release/origins.json'));
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });
const p = await ctx.newPage();
p.setDefaultTimeout(45000);
p.on('dialog', (d) => d.accept());
let recording = true,
  active = p,
  recorder,
  encode;
try {
  await p.goto(studio + '/?lang=en');
  await p.waitForSelector('#walk-ai:enabled');
  const ff = spawn(
    process.env.FFMPEG || 'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      '5',
      '-vcodec',
      'mjpeg',
      '-i',
      'pipe:0',
      '-an',
      '-vcodec',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '17',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      'submission/AgentMeaning-browser.mp4',
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  );
  encode = once(ff, 'close');
  recorder = (async () => {
    const start = Date.now();
    let count = 0;
    while (recording) {
      const bytes = await active.screenshot({ type: 'jpeg', quality: 92 });
      do {
        if (!ff.stdin.write(bytes)) await once(ff.stdin, 'drain');
        count++;
      } while (count * 200 < Date.now() - start);
      await sleep(Math.max(0, start + count * 200 - Date.now()));
    }
    ff.stdin.end();
    console.log('Seconds', count / 5);
  })();
  async function show(selector, seconds) {
    await active
      .locator(selector)
      .first()
      .evaluate((e) => e.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    await sleep(seconds * 1000);
  }
  await sleep(4500);
  await show('#journey', 3);
  await p.click('#walk-ai');
  await p.waitForSelector('#flow-status:text("Model sessions completed")');
  await show('#flow-status', 4);
  await p.click('#journey summary');
  await show('#flow-log', 6);
  const popup = ctx.waitForEvent('page');
  await p.click('#handoff');
  const pay = await popup;
  await pay.waitForSelector('#decision:text("COMPATIBLE")');
  active = pay;
  await show('#lab', 4);
  pay.once('dialog', (d) => d.accept());
  await pay.click('#write');
  await pay.waitForSelector('#state:text("page: 1")');
  await show('#state', 4);
  active = p;
  await p.bringToFront();
  await show('#lab', 3);
  for (const name of ['Currency conflict', 'Unknown scale']) {
    await p.selectOption('#cases', name);
    await show('#decision', 4);
  }
  await show('#impact', 2);
  await p.click('#compare-all');
  await p.click('#comparisons summary');
  await show('#impact', 6);
  await show('#docs', 4);
} finally {
  recording = false;
  if (recorder) await recorder;
  if (encode && (await encode)[0] !== 0) throw Error('Encoding failed');
  await browser.close();
}
