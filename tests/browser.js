import { chromium } from 'playwright';
import { writeFileSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ channel: 'chrome' });
const live = process.argv.includes('--live');
const report = { chrome: browser.version(), checks: [] };
const pass = (x) => {
  console.log(x);
  report.checks.push(x);
};
try {
  const p = await browser.newPage({ viewport: { width: 1360, height: 940 } });
  p.setDefaultTimeout(7000);
  p.on('pageerror', (e) => console.log('page error', e.name, live ? '' : e.message.slice(0, 130)));
  const base = 'http://127.0.0.1:8393/';
  await p.goto(base);
  await p.waitForFunction(
    () => document.querySelector('#assistant-status').textContent !== 'Connecting…',
  );
  console.log(await p.locator('#assistant-status').innerText());
  await p.waitForSelector('#ns-key', { state: 'attached' });
  const key = live ? readFileSync(0, 'utf8').trim() : crypto.randomUUID();
  async function setup() {
    await p.evaluate(() =>
      document.querySelectorAll('#agent-app details').forEach((d) => (d.open = true)),
    );
    await p.fill('#ns-router', 'http://127.0.0.1:18492/v1');
    await p.fill('#ns-model', 'qwen2.5-0.5b-instruct');
    await p.fill('#ns-key', key);
    await p.click('#ns-apply');
    await p.waitForSelector('#assistant-status:text("Session configured")');
  }
  if (live) {
    await setup();
    const reply = p.waitForResponse(
      (r) => r.request().method() === 'POST' && r.url().endsWith('/chat/completions'),
      { timeout: 90000 },
    );
    await p.fill(
      '#ns-input',
      'In one sentence explain why missing currency prevents safe payment. Do not use tools.',
    );
    await p.click('#ns-send');
    const r = await reply;
    if (!r.ok()) console.log((await r.text()).slice(0, 180));
    assert.equal(r.status(), 200);
    const data = await r.text();
    const content = data
      .split('\n')
      .filter((line) => line.startsWith('data: {'))
      .map((line) => JSON.parse(line.slice(6)).choices[0]?.delta?.content || '')
      .join('');
    assert.ok(content.trim().length > 0 && !content.includes(key));
    report.contentCharacters = content.length;
    report.model = 'Qwen2.5-0.5B-Instruct Q4_K_M';
    report.endpoint = 'http://127.0.0.1:18492/v1/chat/completions';
    pass('Qwen local chat HTTP 200 with content, bytes ' + data.length);
  } else {
    await p.waitForSelector('#decision[data-bad=false]');
    await p.screenshot({ path: 'docs/studio.png' });
    await p.selectOption('#cases', 'Currency conflict');
    await p.waitForSelector('#decision[data-bad=true]');
    await p.setViewportSize({ width: 390, height: 844 });
    await p.screenshot({ path: 'docs/mobile.png' });
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    pass('Studio mobile + blocked currency');
    await p.setViewportSize({ width: 1360, height: 940 });
    for (const port of [8394, 8395]) {
      await p.goto('http://127.0.0.1:' + port);
      await p.waitForSelector('#decision[data-bad=false]');
      p.once('dialog', (d) => d.dismiss());
      await p.click('#write');
      await p.waitForSelector('#decision:text("cancelled")');
      p.once('dialog', (d) => d.accept());
      await p.click('#write');
      await p.waitForSelector('#state:text("page: 1")');
      for (const name of ['Currency conflict', 'Unknown scale']) {
        await p.selectOption('#cases', name);
        await p.waitForFunction(() => document.querySelector('#write').disabled);
        const result = await p.evaluate(async () => {
          const a = await import('./site-actions.js');
          let tool;
          a.registerActions({ register: (t) => (tool = t) });
          return tool.execute({});
        });
        assert.equal(result.reason, 'blocked');
        assert.match(await p.locator('#state').textContent(), /page: 1$/);
      }
      pass(port + ' cancel, approve, two denied tool writes');
    }
    await p.goto(base);
    await p.waitForSelector('#ns-key', { state: 'attached' });
    await setup();
    assert.equal((await p.context().cookies()).length, 0);
    await p.reload();
    await p.waitForSelector('#ns-key', { state: 'attached' });
    assert.equal(await p.inputValue('#ns-key'), '');
    pass('No cookies or restored key');
  }
  writeFileSync('docs/' + (live ? 'live' : 'browser') + '.json', JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
