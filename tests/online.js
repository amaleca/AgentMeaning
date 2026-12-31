import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
const sites = JSON.parse(readFileSync('release/origins.json'));
const browser = await chromium.launch({ channel: 'chrome' });
const audit = { started: new Date(), sites, calls: [], approvals: [], errors: [] };
try {
  const page = await browser.newPage({ locale: 'pt-MZ' });
  page.setDefaultTimeout(90000);
  page.on('pageerror', (e) => console.log('page', e.message.slice(0, 120)));
  page.on('dialog', async (d) => {
    audit.approvals.push(d.message().split('\n')[0]);
    await d.accept();
  });
  page.on('request', (r) => {
    if (!r.url().endsWith('/chat/completions')) return;
    assert.equal(r.url(), sites.studio + '/api/v1/chat/completions');
    assert.ok(!r.headers().authorization);
    const { model, messages, tools } = r.postDataJSON();
    const replies = messages
      .filter((m) => m.role === 'tool')
      .map((m) => {
        const f = messages
          .flatMap((t) => t.tool_calls || [])
          .find((c) => c.id === m.tool_call_id)?.function;
        return {
          tool: f?.name,
          characters: m.content?.length,
          error: /^Error from tool/.test(m.content),
        };
      });
    const row = { model, available: tools?.map((t) => t.function.name), replies };
    audit.calls.push(row);
    console.log(JSON.stringify(row));
  });
  page.on('response', (r) => {
    if (r.status() >= 400) {
      audit.errors.push([new URL(r.url()).pathname, r.status()]);
      console.log('HTTP', r.status(), new URL(r.url()).pathname);
    }
  });
  await page.goto(sites.studio + '/?lang=pt#assistant');
  await page.waitForSelector('#ns-input');
  const question = 'Consulte as duas redes';
  await page.fill('#ns-input', question);
  await page.click('#ns-send');
  await page.waitForFunction(
    () =>
      document.querySelector('#ns-msgs').innerText.includes('1500.00 MZN') ||
      document.querySelector('#ns-msgs').innerText.includes('incompleta'),
  );
  audit.answer = await page.innerText('#ns-msgs');
  audit.trace = await page.innerText('#timeline');
  console.log(audit.answer.slice(-480), audit.trace.slice(0, 600));
  assert.equal(audit.approvals.length, 2);
  assert.ok(audit.calls.length >= 2);
  for (const name of ['pricing_agent', 'settlement_agent'])
    assert.ok(
      audit.calls.some((c) => c.replies.some((r) => r.tool === name && r.characters && !r.error)),
      name,
    );
  assert.doesNotMatch(audit.answer, /Modelo indisponível/);
  assert.equal(audit.errors.filter((e) => e[0].endsWith('/chat/completions')).length, 0);
  audit.passed = true;
} finally {
  writeFileSync(
    'docs/' + (sites.studio.includes('preview.') ? 'preview' : 'production') + '-dialogue.json',
    JSON.stringify(audit, null, 2),
  );
  await browser.close();
}
