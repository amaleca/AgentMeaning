import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifyProfile } from '../validate-hocon.mjs';
function files(site) {
  return [site + '.hocon', 'agent-manifest.json', site + '.network.json'].map((f) =>
    JSON.parse(readFileSync('dist/' + site + '/' + f)),
  );
}
for (const site of ['studio', 'commerce', 'payments'])
  test(site + ' HOCON and published network agree', () => verifyProfile(site, ...files(site)));
for (const [label, mutate, pattern] of [
  ['unknown tool', (a) => a.tools.push('unknown'), /Unresolved/],
  ['cycle', (a) => a.tools.push(a.name), /cycle/],
  ['unknown argument', (a) => a.function.parameters.required.push('missing'), /required/],
])
  test('Reject ' + label, () => {
    const args = files('studio');
    mutate(args[0].tools[1]);
    assert.throws(() => verifyProfile('studio', ...args), pattern);
  });
