import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
const sites = JSON.parse(readFileSync('release/origins.json', 'utf8'));
const key = 'synthetic-' + randomUUID(); // not a real provider credential
const router = 'https://openrouter.ai/api/v1';
const browser = await chromium.launch({ channel: 'chrome' });
let contacts = 0, approvals = 0, model = 0, realPublisher = 0;
const violations = [];
const plan = ['pricing_agent','website_get_quote',null,null,'settlement_agent','website_get_contract',null,null];
try {
  const page = await browser.newPage({ locale: 'en-US' });
  page.setDefaultTimeout(90000);
  page.on('request', r => {
    const u = new URL(r.url());
    if ([sites.commerce, sites.payments].includes(u.origin)) {
      contacts++;
      if (JSON.stringify([r.headers(), r.postData(), r.url()]).includes(key) || r.headers().authorization || r.headers().cookie) violations.push('peer credential');
    }
    if (r.url() === sites.studio + '/api/v1/chat/completions' && r.method() === 'POST') realPublisher++;
  });
  // Intercept every OpenRouter request, so the fictitious key never leaves the test browser.
  await page.route('https://openrouter.ai/**', async route => {
    const req = route.request();
    const headers = {'access-control-allow-origin': sites.studio, 'access-control-allow-headers':'*', 'access-control-allow-methods':'GET,POST,OPTIONS'};
    if (req.method() === 'OPTIONS') return route.fulfill({status:204,headers});
    if (!req.url().endsWith('/chat/completions')) return route.fulfill({json:{data:[]}, headers});
    if (req.headers().authorization !== 'Bearer ' + key || req.postData().includes(key)) violations.push('bad router credential handling');
    const name = plan[model++];
    const body = req.postDataJSON();
    if (name && !body.tools?.some(t => t.function.name === name)) { violations.push('unexpected tool plan'); return route.abort(); }
    const delta = name ? {tool_calls:[{index:0,id:'call_'+model,type:'function',function:{name,arguments:name.startsWith('website_')?'{}':JSON.stringify({request:'Read public data'})}}]} : {content:'Synthetic provider answer; no funds moved.'};
    return route.fulfill({contentType:'text/event-stream',headers,body:'data: '+JSON.stringify({choices:[{delta,finish_reason:name?'tool_calls':'stop'}]})+'\n\ndata: [DONE]\n\n'});
  });
  await page.goto(sites.studio + '/?lang=en');
  await page.waitForSelector('#ns-key', {state:'attached'});
  await page.evaluate(() => document.querySelectorAll('#agent-app details').forEach(d => d.open=true));
  await page.fill('#ns-router', router);
  await page.fill('#ns-model', 'synthetic-model');
  await page.fill('#ns-key',key);
  await page.click('#ns-apply');
  await page.waitForSelector('#assistant-status:text("Session configured")');
  assert.equal(contacts,0);
  page.once('dialog', d => d.dismiss());
  await page.click('#walk-ai');
  await page.waitForSelector('#flow-commerce[data-state=Declined]');
  assert.equal(contacts,0);
  assert.equal(model,0);
  page.on('dialog', d => {
    if ([sites.commerce, sites.payments].some(o => d.message().startsWith('Studio → '+o+'\n'))) { approvals++; return d.accept(); }
    violations.push('unexpected dialog'); return d.dismiss();
  });
  await page.click('#walk-ai');
  await page.waitForSelector('#handoff');
  assert.equal(approvals,2);
  assert.equal(model,8);
  assert.equal(realPublisher,0);
  assert.deepEqual(violations,[]);
  assert.match(await page.innerText('#flow-sdk'), /1500\.00 MZN/);
  assert.match(await page.innerText('#flow-status'), /Model sessions completed/);
  const volatile = await page.evaluate(k => !JSON.stringify([document.cookie, location.href, Object.keys(localStorage), Object.keys(sessionStorage)]).includes(k),key);
  assert.ok(volatile);
  await page.reload();
  await page.waitForSelector('#assistant-status:text("Cloudflare Workers AI")');
  assert.equal(await page.locator('#ns-key').inputValue(), '');
  console.log(JSON.stringify({passed:true, contacts, approvals, syntheticRouterCalls:model, realPublisher, violations}));
  writeFileSync('docs/hosted-byok.json',JSON.stringify({passed:true, origins:sites, contacts, approvals, syntheticRouterCalls:model, realPublisher, violations, note:'Fictitious key; all external provider requests intercepted. No live inference.'},null,2));
} finally { await browser.close(); }
