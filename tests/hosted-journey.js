import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
const origins = JSON.parse(readFileSync('release/origins.json', 'utf8'));
const rounds = Number(process.argv[2] || 2);
if (!Number.isInteger(rounds) || rounds < 1 || rounds > 3) throw Error('Use 1–3 rounds');
const browser = await chromium.launch({ channel: 'chrome' });
const audit = [];
try {
  for (let i = 0; i < rounds; i++) {
    const context = await browser.newContext({ locale: 'en-US' });
    const page = await context.newPage();
    page.setDefaultTimeout(180000);
    const row = { round: i + 1, timestamp: new Date().toISOString(), approvals: [], calls: [], errors: [] };
    audit.push(row);
    page.on('dialog', async d => {
      const msg = d.message();
      const expected = [origins.commerce, origins.payments].some(origin => msg.startsWith('Studio → ' + origin + '\n')) && /Load this network, read the public action/.test(msg);
      if (expected) { row.approvals.push(msg.split('\n')[0]); await d.accept(); }
      else { row.errors.push('Unexpected dialog'); await d.dismiss(); }
    });
    page.on('response', r => {
      if (r.url().endsWith('/chat/completions') && r.request().method() === 'POST') {
        row.calls.push({ origin: new URL(r.url()).origin, status: r.status(), authorizationPresent: Boolean(r.request().headers().authorization) });
      }
    });
    await page.goto(origins.studio + '/?lang=en');
    await page.waitForSelector('#assistant-status:text("Cloudflare Workers AI")');
    await page.click('#walk-ai');
    await page.waitForSelector('#export-flow');
    const download = page.waitForEvent('download');
    await page.click('#export-flow');
    row.report = JSON.parse(readFileSync(await (await download).path(), 'utf8'));
    row.status = await page.innerText('#flow-status');
    console.log(JSON.stringify({ round: row.round, status: row.status, reads: row.report.reads.map(r => [r.origin, r.modelStatus, r.elapsed]), failure: row.report.failure, modelCalls: row.calls.length, errors: row.errors }));
    assert.equal(row.approvals.length, 2);
    assert.equal(row.report.reads.length, 2);
    assert.ok(row.report.reads.every(r => r.modelStatus === 'completed'));
    assert.equal(row.report.comparison.normalized, '1500.00');
    assert.equal(row.report.comparison.decision, 'COMPATIBLE');
    assert.match(row.status, /Both reads verified. Model sessions completed. No payment executed./);
    assert.ok(row.calls.length >= 2 && row.calls.every(c => c.status === 200 && !c.authorizationPresent && c.origin === origins.studio));
    assert.ok(row.report.events.some(e => e.name === 'pricing_agent' && e.status === 'ok'));
    assert.ok(row.report.events.some(e => e.name === 'settlement_agent' && e.status === 'ok'));
    assert.equal(row.errors.length, 0);
    row.passed = true;
    await context.close();
  }
} finally {
  writeFileSync('docs/' + (origins.studio.includes('preview.') ? 'preview' : 'production') + '-hosted-journey.json', JSON.stringify(audit, null, 2));
  await browser.close();
}
