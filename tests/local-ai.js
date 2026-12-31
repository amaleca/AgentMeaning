import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const browser = await chromium.launch({ channel: 'chrome' });
const legacy = process.argv.includes('--legacy');
const checks = [];
let model;
try {
  const p = await browser.newPage({ locale: 'en-US' });
  if (legacy)
    await p.addInitScript(() => {
      Object.defineProperty(AbortSignal, 'any', { value: undefined });
    });
  const denied = await p.request.post('http://127.0.0.1:18493/session', {
    headers: { Origin: 'https://example.org', 'X-AgentMeaning': 'local' },
  });
  assert.equal(denied.status(), 403);
  for (const port of [8393, 8394, 8395]) {
    await p.goto('http://127.0.0.1:' + port);
    await p.waitForSelector('#ns-key', { state: 'attached' });
    await p.evaluate(() => {
      history.replaceState(null, '', '?lang=pt');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await p.click('#local-ai');
    await p.waitForSelector('#assistant-status:text("Qwen local configurado")', { timeout: 8000 });
    const reply = p.waitForResponse(
      (r) =>
        r.request().method() === 'POST' && r.url() === 'http://127.0.0.1:18492/v1/chat/completions',
      { timeout: 45000 },
    );
    await p.fill(
      '#ns-input',
      legacy && port === 8393
        ? 'Responde em português. Explica em poucas palavras o que é uma moeda.'
        : 'Explain the term currency in one sentence. Do not use tools.',
    );
    await p.click('#ns-send');
    const r = await reply;
    assert.equal(r.status(), 200);
    model = r.request().postDataJSON().model;
    const content = (await r.body())
      .toString('utf8')
      .split('\n')
      .filter((l) => l.startsWith('data: {'))
      .map((l) => JSON.parse(l.slice(6)).choices[0]?.delta?.content || '')
      .join('');
    assert.ok(content.trim().length);
    await p.waitForSelector('.ns-llmbadge.real', { timeout: 10000 });
    const answer = p
      .locator('#ns-msgs .ns-msg.user ~ .ns-msg.bot:not(.ns-turn-status)')

      .last();
    await answer.waitFor({ state: 'visible', timeout: 10000 });
    if (legacy && port === 8393) console.log((await answer.innerText()).slice(0, 200));
    assert.ok(
      (await answer.innerText()).trim() && !/⚠|AbortSignal|Ã¡|�/.test(await answer.innerText()),
    );
    checks.push({
      verified: true,
      visible: true,
      port,
      status: r.status(),
      characters: content.length,
    });
    console.log(checks.at(-1));
  }
  writeFileSync(
    legacy ? 'docs/local-ai-legacy.json' : 'docs/local-ai.json',
    JSON.stringify({ model, deniedOrigin: 403, checks }, null, 2),
  );
} finally {
  await browser.close();
}
