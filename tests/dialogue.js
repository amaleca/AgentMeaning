import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const report = { date: new Date(), public: {}, local: {} };
  for (const local of [false, true]) {
    const p = await browser.newPage();
    const entry = local ? report.local : report.public;
    entry.calls = [];
    p.on('request', (r) => {
      if (r.method() !== 'POST' || !r.url().endsWith('/chat/completions')) return;
      const { messages, model } = r.postDataJSON();
      const replies = [];
      for (const m of messages.filter((m) => m.role === 'tool')) {
        const call = messages
          .flatMap((x) => x.tool_calls || [])
          .find((t) => t.id === m.tool_call_id);
        replies.push({
          name: call?.function.name,
          characters: m.content?.length,
          error: /^Error from tool/.test(m.content),
        });
      }
      entry.calls.push({ model, replies });
    });
    entry.origin = local ? 'http://127.0.0.1:8393' : 'https://agentmeaning-studio.pages.dev';
    await p.goto(entry.origin);
    await p.waitForSelector('#walk-ai:enabled');
    entry.button = await p.innerText('#walk-ai');
    if (!local) {
      await p.click('#walk-ai');
      entry.destination = new URL(p.url()).hash;
      entry.peers = {};
      for (const name of ['studio', 'commerce', 'payments']) {
        const resp = await p.request.get(
          'https://agentmeaning-' + name + '.pages.dev/agent-manifest.json',
        );
        assert.ok(resp.ok());
        const m = await resp.json();
        entry.peers[name] = m.allowed_peers;
      }
      assert.equal(entry.calls.length, 0);
    } else {
      p.on('dialog', (d) => d.accept());
      await p.click('#walk-ai');
      await p.waitForSelector('#flow-status:text("Model sessions completed")', { timeout: 145000 });
      entry.outcome = await p.innerText('#flow-status');
    }
    await p.close();
  }
  writeFileSync('docs/dialogue.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
}
