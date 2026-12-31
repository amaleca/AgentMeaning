import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const published = process.argv.includes('--public');
if (published && process.argv.includes('--live')) throw Error('Local live test only');
const sites = published
  ? JSON.parse(readFileSync('release/origins.json', 'utf8'))
  : {
      studio: 'http://127.0.0.1:8393',
      commerce: 'http://127.0.0.1:8394',
      payments: 'http://127.0.0.1:8395',
    };
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 950 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(published ? 30000 : 10000);
  page.on('pageerror', (e) => console.log(e.message));
  let contacts = 0,
    models = 0,
    approvals = 0;
  page.on('request', (r) => {
    const u = new URL(r.url());
    if ([sites.commerce, sites.payments].includes(u.origin)) {
      contacts++;
      assert.ok(!r.headers().authorization && !r.headers().cookie);
    }
    if (u.pathname.endsWith('chat/completions') && r.method() === 'POST') models++;
  });
  await page.goto(sites.studio + '/');
  await page.evaluate(() => {
    history.replaceState(null, '', '?lang=pt');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await page.click('#compare-all');
  assert.equal(await page.innerText('#shape-count'), '4 / 4');
  assert.equal(await page.innerText('#guard-count'), '0 / 4');
  assert.equal(await page.innerText('#valid-count'), '6 / 6');
  assert.equal(await page.locator('#comparison-list li[data-correct=true]').count(), 10);
  await page.click('#guards');
  await page.waitForFunction(
    () => document.querySelector('#checks').innerText.split('✓').length === 5,
  );
  console.log(await page.innerText('#checks'));
  page.once('dialog', (d) => d.dismiss());
  await page.click('#walk');
  await page.waitForSelector('#flow-commerce[data-state=Declined]');
  assert.equal(contacts, 0);
  page.on('dialog', (d) => {
    approvals++;
    d.accept();
  });
  await page.click('#walk');
  await page.waitForSelector('#handoff');
  assert.equal(approvals, 2);
  assert.equal(models, 0);
  assert.ok(contacts > 0);
  assert.match(await page.innerText('#flow-sdk'), /1500.00 MZN/);
  console.log('Two consented reads, no inference');
  await page.screenshot({ path: published ? 'docs/public-workflow.png' : 'docs/workflow.png' });
  const next = ctx.waitForEvent('page');
  await page.click('#handoff');
  const pay = await next;
  await pay.waitForSelector('#decision:text("COMPATÍVEL")');
  assert.equal(new URL(pay.url()).origin, sites.payments);
  assert.equal(new URL(pay.url()).search, '?lang=pt');
  assert.match(new URL(pay.url()).hash, /^#review=[0-9a-f]{64}$/);
  assert.equal(await pay.locator('html').getAttribute('lang'), 'pt-MZ');
  pay.once('dialog', (d) => d.dismiss());
  await pay.click('#write');
  await pay.waitForSelector('#decision:text("cancelada")');
  pay.once('dialog', (d) => d.accept());
  await pay.click('#write');
  await pay.waitForSelector('#state:text("página: 1")');
  const wrong = await ctx.newPage();
  await wrong.goto(sites.payments + '/#review=wrong');
  await wrong.waitForSelector('#decision:text("Review blocked")');
  assert.ok(await wrong.isDisabled('#write'));
  console.log('Matching proposal verified, cancel and confirm, invalid digest refused');
  if (!process.argv.includes('--live')) process.exitCode = 0;
  else {
    await page.click('#walk-ai');
    await page.waitForSelector('#flow-status:text("Sessões do modelo concluídas")', {
      timeout: 145000,
    });
    assert.equal(approvals, 4);
    assert.ok(models >= 2);
    const file = page.waitForEvent('download');
    await page.click('#export-flow');
    const report = JSON.parse(readFileSync(await (await file).path(), 'utf8'));
    assert.equal(report.comparison.normalized, '1500.00');
    assert.equal(report.reads.length, 2);
    assert.equal(report.status, 'proposed');
    assert.ok(report.events.filter((e) => e.kind === 'agent').length >= 2);
    writeFileSync('docs/verified-flow.json', JSON.stringify(report, null, 2));
    console.log(report.events.map((e) => e.name));
    await page.screenshot({ path: 'docs/live-flow.png' });
  }
} finally {
  await browser.close();
}
