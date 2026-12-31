import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const studio = process.env.STUDIO_ORIGIN || 'http://127.0.0.1:8393';
const payments = process.env.PAYMENTS_ORIGIN || 'http://127.0.0.1:8395';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ locale: 'en-US' });
  page.setDefaultTimeout(75000);
  let delayed = 0, modelCalls = 0, prompts = 0;
  page.on('request', r => { if (r.url().endsWith('/chat/completions')) modelCalls++; });
  page.on('dialog', async d => { prompts++; await d.accept(); });
  await page.route(payments + '/bridge/action-bridge.html', async route => {
    if (++delayed === 1) await new Promise(resolve => setTimeout(resolve, 12000));
    await route.continue();
  });
  await page.goto(studio + '/?lang=en');
  await page.waitForSelector('#walk');
  await page.click('#walk');
  await page.waitForSelector('#handoff');
  assert.ok(delayed >= 1);
  assert.equal(prompts, 2);
  assert.equal(modelCalls, 0);
  assert.match(await page.innerText('#flow-sdk'), /1500\.00 MZN/);
  assert.match(await page.innerText('#flow-status'), /Both reads verified without AI/);
  console.log('PASS: 12-second delayed cross-origin bridge succeeds, exactly two approvals, no model or write');
  await page.unroute(payments + '/bridge/action-bridge.html');
  await page.reload();
  await page.route(payments + '/payments.network.json', route => route.fulfill({
    json: { tools: [] }, headers: { 'Access-Control-Allow-Origin': '*' },
  }));
  await page.waitForSelector('#walk');
  await page.click('#walk');
  await page.waitForSelector('#export-flow');
  const downloaded = page.waitForEvent('download');
  await page.click('#export-flow');
  const report = JSON.parse(readFileSync(await (await downloaded).path(), 'utf8'));
  assert.equal(report.status, 'unavailable');
  assert.equal(report.failure.stage, 'network');
  assert.equal(report.failure.code, 'VERSION_OR_EVIDENCE_MISMATCH');
  assert.equal(report.reads.length, 1);
  assert.equal(report.comparison, undefined);
  assert.equal(modelCalls, 0);
  console.log('PASS: changed partner rejected; safe diagnostic exported, no comparison or model call');
} finally { await browser.close(); }
