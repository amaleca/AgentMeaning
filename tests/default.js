import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const browser = await chromium.launch({ channel: 'chrome' });
const results = [];
try {
  for (const port of [8393, 8394, 8395]) {
    const page = await browser.newPage();
    const origin = 'http://127.0.0.1:' + port;
    await page.goto(origin + '/agent-manifest.json');
    const calls = [];
    await page.route('**/*', (route) => {
      const req = route.request();
      if (req.url().startsWith(origin + '/') || req.url() === 'http://127.0.0.1:18493/session')
        return route.continue();
      if (req.url() === 'http://127.0.0.1:18492/v1/chat/completions') {
        calls.push(req.postDataJSON().model);
        return route.continue();
      }
      return route.abort();
    });
    const result = await page.evaluate(async () => {
      const { Engine } = await import('/runtime/engine.js');
      const session = await fetch('http://127.0.0.1:18493/session', {
        method: 'POST',
        headers: { 'X-AgentMeaning': 'local' },
        credentials: 'omit',
        redirect: 'error',
      });
      if (!session.ok) throw Error('Local session unavailable');
      const engine = new Engine({ byokKey: await session.text() });
      await engine.loadTop();
      const answer = await engine.runTurn(
        'Explain in one short sentence what currency means. Do not call tools.',
      );
      return {
        router: engine.top.manifest.llm_router.base_url,
        model: engine.callerModel(),
        characters: answer.text.trim().length,
      };
    });
    assert.equal(result.router, 'http://127.0.0.1:18492/v1');
    assert.equal(result.model, 'qwen2.5-1.5b-instruct');
    assert.ok(result.characters > 0 && calls.length && calls.every((m) => m === result.model));
    results.push({ origin, ...result, calls: calls.length });
    console.log(results.at(-1));
    await page.close();
  }
  writeFileSync('docs/default-local.json', JSON.stringify({ time: new Date(), results }, null, 2));
} finally {
  await browser.close();
}
