import test from 'node:test';
import assert from 'node:assert/strict';
import { RemoteRegistry } from '../dist/studio/runtime/remote.js';
import { manifestAllowsPeer } from '../dist/studio/runtime/engine.js';
import { consumeRemoteBudget } from '../dist/studio/runtime/runner.js';
import { allowedDownstreamSly, filterSlyData } from '../dist/studio/runtime/kernel.js';
import { readFileSync } from 'node:fs';
const file = (n) => JSON.parse(readFileSync('dist/studio/' + n + '.json'));
test('declared origins only, private context denied', () => {
  const manifest = file('agent-manifest');
  assert.equal(manifestAllowsPeer('https://unknown.example', manifest), false);
  assert.ok(manifestAllowsPeer(manifest.allowed_peers[0], manifest));
  for (const agent of file('studio.network').tools)
    assert.deepEqual(filterSlyData({ private: 'never' }, allowedDownstreamSly(agent) || []), {});
});
test('cycle, depth, repeat and duration', () => {
  const r = new RemoteRegistry({ maxDepth: 1 }),
    url = 'https://shop.example';
  assert.throws(() => r.checkCycle([r.cacheKey(url, 'shop')], url, 'shop'), /cycle/);
  assert.throws(() => r.checkCycle(['other'], url, 'shop'), /depth/);
  const ctx = {
    deadline: 1000,
    maxRemoteCalls: 2,
    maxCallsPerPeer: 1,
    remoteCalls: 0,
    peerCalls: new Map(),
  };
  assert.equal(consumeRemoteBudget(ctx, 'a', 1), null);
  assert.ok(consumeRemoteBudget(ctx, 'a', 1));
  assert.ok(consumeRemoteBudget(ctx, 'b', 1001));
});
