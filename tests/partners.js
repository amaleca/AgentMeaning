import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const p = await browser.newPage();
  const key = crypto.randomUUID(),
    events = [],
    requests = [];
  p.setDefaultTimeout(10000);
  p.on('request', (r) => {
    if ([8394, 8395].includes(+new URL(r.url()).port)) {
      assert.ok(!JSON.stringify([r.headers(), r.postData(), r.url()]).includes(key));
      requests.push(new URL(r.url()).pathname);
    }
  });
  let step = 0,
    plan = [];
  await p.route('http://127.0.0.1:18492/**', async (route) => {
    const req = route.request();
    if (!req.url().endsWith('completions')) return route.fulfill({ json: { data: [] } });
    assert.equal(req.headers().authorization, 'Bearer ' + key);
    assert.ok(
      !req.postData().includes(key) && !req.postData().includes('synthetic-private-marker'),
    );
    const body = req.postDataJSON();
    const tools = body.tools?.map((t) => t.function.name) || [];
    if (step === 2 && plan[0] === 'compatibility_specialist')
      assert.ok(body.messages.some((m) => m.role === 'tool' && m.content.includes('1500.00')));
    const name = plan[step++];
    console.log(step, tools, name);
    if (name && !tools.includes(name)) return route.abort();
    const delta = name
      ? {
          tool_calls: [
            {
              index: 0,
              id: 'call_' + step,
              type: 'function',
              function: {
                name,
                arguments: name.startsWith('website_')
                  ? '{}'
                  : JSON.stringify({ request: 'Read the public data' }),
              },
            },
          ],
        }
      : { content: 'Synthetic provider answer' };
    if (body.messages.some((m) => m.role === 'tool' && m.content.includes('MZN')))
      events.push('MZN evidence in tool result');
    const chunk = { choices: [{ delta, finish_reason: name ? 'tool_calls' : 'stop' }] };
    return route.fulfill({
      contentType: 'text/event-stream',
      body: 'data: ' + JSON.stringify(chunk) + '\n\ndata: [DONE]\n\n',
    });
  });
  await p.goto('http://127.0.0.1:8393/');
  await p.waitForSelector('#ns-key', { state: 'attached' });
  await p.evaluate(() =>
    document.querySelectorAll('#agent-app details').forEach((d) => (d.open = true)),
  );
  await p.fill('#ns-router', 'http://127.0.0.1:18492/v1');
  await p.fill('#ns-model', 'qwen2.5-0.5b-instruct');
  await p.fill('#ns-key', key);
  await p.click('#ns-apply');
  await p.waitForSelector('#assistant-status:text("Session configured")');
  assert.equal(requests.length, 0);
  p.once('dialog', (d) => d.dismiss());
  await p.locator('#peers button').first().click();
  assert.equal(requests.length, 0);
  for (const [i, agent, read] of [
    [0, 'pricing_agent', 'website_get_quote'],
    [1, 'settlement_agent', 'website_get_contract'],
  ]) {
    step = 0;
    plan = [agent, read, null, null];
    p.once('dialog', (d) => d.accept());
    await p.locator('#peers button').nth(i).click();
    await p.waitForFunction(() => !document.querySelector('#peers button').disabled);
    console.log(await p.locator('#timeline').innerText(), requests.slice(-5));
    assert.equal(step, 4);
    assert.equal(events.length, i + 1);
  }
  step = 0;
  plan = ['compatibility_specialist', 'website_compare_contracts', null, null];
  await p.fill('#ns-input', 'Check the selected synthetic amount');
  await p.click('#ns-send');
  await p.waitForSelector('#timeline li:text("compatibility_specialist · ok")');
  assert.equal(step, 4);
  events.push('Studio delegated to compatibility_specialist and invoked website_compare_contracts');
  const timeline = await p.locator('#timeline').innerText();
  assert.match(timeline, /SDK · COMPATIBLE · 1500.00 MZN/);
  await p.reload();
  await p.waitForSelector('#ns-key', { state: 'attached' });
  await p.evaluate(() =>
    document.querySelectorAll('#agent-app details').forEach((d) => (d.open = true)),
  );
  await p.fill('#ns-router', 'http://127.0.0.1:18492/v1');
  await p.fill('#ns-model', 'qwen2.5-0.5b-instruct');
  await p.fill('#ns-key', key);
  await p.click('#ns-apply');
  await p.waitForSelector('#assistant-status:text("Session configured")');
  const before = step;
  await p.route('**/commerce.network.json', (route) =>
    route.fulfill({ json: { tools: [] }, headers: { 'Access-Control-Allow-Origin': '*' } }),
  );
  await p.route('**/payments.network.json', (route) =>
    route.fulfill({
      status: 302,
      headers: { location: 'http://127.0.0.1:8394/redirected', 'Access-Control-Allow-Origin': '*' },
    }),
  );
  for (const i of [0, 1]) {
    p.once('dialog', (d) => d.accept());
    await p.locator('#peers button').nth(i).click();
    await p.waitForFunction(() => !document.querySelector('#peers button').disabled);
    assert.equal(step, before);
  }
  assert.equal(await p.locator('#timeline li').filter({ hasText: 'request failed' }).count(), 2);
  assert.ok(!requests.includes('/redirected'));
  events.push('Altered network and redirect refused before inference');
  // Bare reference runtime. No Studio scripts or custom routing hooks.
  await p.unroute('**/commerce.network.json');
  await p.goto('http://127.0.0.1:8393/agent-manifest.json');
  step = 0;
  plan = ['commerce', 'pricing_agent', null, null, null];
  const offset = requests.length;
  const audit = await p.evaluate(async (key) => {
    const { Engine } = await import('/runtime/engine.js');
    const engine = new Engine({
      byokKey: key,
      routerOverride: 'http://127.0.0.1:18492/v1',
      modelOverride: 'qwen2.5-0.5b-instruct',
    });
    await engine.loadTop();
    const consents = [],
      contexts = [];
    engine.onConsent = async (info) => {
      consents.push(info.peerOrigin);
      return info.peerOrigin === '127.0.0.1:8394' ? 'allow' : 'decline';
    };
    // Observe only, forwarding the invocation unchanged.
    const resolve = engine.resolveRemote.bind(engine);
    engine.resolveRemote = async (...args) => {
      const session = await resolve(...args);
      const invoke = session.invoke.bind(session);
      session.invoke = (request, ...rest) => {
        contexts.push(Object.keys(request.sly_data));
        return invoke(request, ...rest);
      };
      return session;
    };
    await engine.runTurn('Read public data', { slyData: { private: 'synthetic-private-marker' } });
    return { consents, contexts };
  }, key);
  assert.deepEqual(audit, { consents: ['127.0.0.1:8394'], contexts: [[]] });
  assert.ok(requests.slice(offset).includes('/commerce.network.json'));
  assert.equal(step, 5);
  events.push(
    'Bare reference Engine loaded Commerce after consent, delegated to pricing_agent with caller router and empty peer private context',
  );
  writeFileSync(
    'docs/partners.json',
    JSON.stringify(
      { router: 'scripted SSE test double, no inference', events, requests, timeline },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
