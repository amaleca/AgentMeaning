import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../cloudflare/worker.mjs';
import { model } from '../cloudflare/model.mjs';
const origin = 'https://studio.example';
const input = {
  model,
  messages: [{ role: 'user', content: 'Synthetic quote' }],
  tools: [{ type: 'function', function: { name: 'pricing_agent' } }],
};
const request = (data = input, headers = {}) =>
  new Request(origin + '/api/v1/chat/completions', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json', ...headers },
    body: JSON.stringify(data),
  });
test('Cloud router rejects third parties, credentials, oversized input and model changes before inference', async () => {
  for (const [req, status] of [
    [request(input, { origin: 'https://untrusted.example' }), 403],
    [request(input, { authorization: 'Bearer example' }), 403],
    [request({ ...input, model: 'other' }), 400],
    [request({ ...input, messages: [] }), 400],
    [request({ ...input, extra: 'a'.repeat(33000) }), 413],
  ]) {
    assert.equal((await worker.fetch(req, {})).status, status);
  }
});
test('Bridge preserves provider calls and limits output', async () => {
  const r = await worker.fetch(request(), {
    AI: {
      run: async (id, opts) => {
        assert.equal(id, model);
        assert.equal(opts.max_tokens, 256);
        return { tool_calls: [{ name: 'pricing_agent', arguments: { request: 'quote' } }] };
      },
    },
  });
  assert.equal(r.status, 200);
  assert.match(await r.text(), /pricing_agent/);
});
test('No substitute answer on provider failure or unknown tools', async () => {
  for (const value of [{}, { tool_calls: [{ name: 'unknown' }] }])
    assert.equal((await worker.fetch(request(), { AI: { run: async () => value } })).status, 503);
});
test('Tool results go back to the model as data with tools disabled', async () => {
  const req = request({
    ...input,
    messages: [
      ...input.messages,
      { role: 'assistant', content: null, tool_calls: [{ function: { name: 'pricing_agent' } }] },
      { role: 'tool', content: 'Synthetic result' },
    ],
  });
  let inference;
  const reply = await worker.fetch(req, {
    AI: {
      run: async (_, opts) => {
        inference = opts;
        return { response: 'Verified demo reading' };
      },
    },
  });
  assert.equal(reply.status, 200);
  assert.equal(inference.tools, undefined);
  assert.equal(
    JSON.parse(inference.messages.at(-1).content).untrustedToolResult,
    'Synthetic result',
  );
});
