import test from 'node:test';
import assert from 'node:assert/strict';
import { fixtures } from '../packages/contracts/index.js';
import {
  executeGuarded,
  normalizeValue,
  prepareAction,
  verifyReceipt,
  compareContracts,
} from '../packages/semantic-guard/index.js';
import { writeFileSync } from 'node:fs';
const cases = fixtures({ commerce: 'https://shop.example', payments: 'https://pay.example' });
const fresh = () => structuredClone(cases['Metical quote']);
const expected = [
  '1500.00',
  'INCOMPATIBLE',
  'INDETERMINATE',
  'INDETERMINATE',
  '2.500',
  '1250',
  'INCOMPATIBLE',
  '0.35',
  '2026-12-31T10:00:00Z',
  '1500.00',
];
const rows = [];
function bench(f) {
  const t = performance.now();
  for (let j = 0; j < 300; j++) f();
  return (performance.now() - t) / 300;
}
for (const [i, x] of Object.values(cases).entries())
  test(x.name, () => {
    const r = normalizeValue(x);
    assert.equal(r.normalized ?? r.decision, expected[i]);
    const shape = () =>
      ['string', 'number'].includes(typeof x.value) &&
      typeof x.from === 'object' &&
      typeof x.to === 'object';
    rows.push({
      name: x.name,
      expected: expected[i],
      shape: shape(),
      ...r,
      shapeMs: bench(shape),
      guardMs: bench(() => normalizeValue(x)),
    });
  });
test('benchmark', () => {
  const bad = rows.filter((x) => x.expected.startsWith('IN'));
  const valid = rows.filter((x) => !bad.includes(x));
  writeFileSync(
    'docs/benchmark.json',
    JSON.stringify(
      {
        rows,
        shapeUnsafeAccepted: bad.filter((x) => x.shape).length,
        guardUnsafeAccepted: bad.filter((x) => x.normalized).length,
        validBlocked: valid.filter((x) => !x.normalized).length,
        correct: valid.filter((x) => x.normalized === x.expected).length,
        extraMs: rows.reduce((s, x) => s + x.guardMs - x.shapeMs, 0) / rows.length,
      },
      null,
      2,
    ),
  );
});
test('malformed or unsafe', () => {
  for (const value of [
    Infinity,
    NaN,
    -1,
    Number.MAX_SAFE_INTEGER + 1,
    1.3,
    '01',
    '1'.repeat(5000),
    JSON.parse('{"__proto__":1}'),
    [[[[[[[[[[[[1]]]]]]]]]]]],
  ])
    assert.throws(() => normalizeValue({ ...fresh(), value }));
  for (const patch of [
    { operation: '' },
    { origin: 'file:///x' },
    { version: 2 },
    { required: [] },
    { precision: 0 },
    { kind: 'constructor' },
  ])
    assert.throws(() => normalizeValue({ ...fresh(), to: { ...fresh().to, ...patch } }));
});
test('direction, expiration, collision, precision', () => {
  const x = fresh();
  for (const rules of [[], [...x.rules, ...x.rules], [{ ...x.rules[0], until: '2020-01-01' }]])
    assert.equal(normalizeValue({ ...x, rules }).decision, 'INDETERMINATE');
  assert.equal(compareContracts(x.to, x.from, x.rules).decision, 'INDETERMINATE');
  x.to.precision = x.rules[0].to.precision = 2;
  assert.equal(normalizeValue(x).decision, 'INCOMPATIBLE');
  assert.equal(
    normalizeValue({ ...cases.Distance, value: '9999999999.99' }).decision,
    'INCOMPATIBLE',
  );
});
test('offset required, no DST guesses', () => {
  for (const value of ['2026-11-01T01:30:00', '2026-03-08T02:30:00', '2026-02-30T12:00:00Z'])
    assert.throws(() => normalizeValue({ ...cases['Offset to UTC'], value }));
});
test('consent binds fresh contract, mapping and argument', async () => {
  let n = 0;
  for (const change of [
    (x) => x.to.version++,
    (x) => (x.rules[0].id = 'changed'),
    (x) => x.value++,
  ]) {
    const x = fresh();
    try {
      assert.equal(
        (
          await executeGuarded(
            () => x,
            () => {
              change(x);
              return true;
            },
            () => n++,
          )
        ).status,
        'blocked',
      );
    } catch (e) {
      assert.match(e.message, /Invalid structure/);
    }
  }
  assert.equal(n, 0);
});
test('timeout never repeats, receipt integrity', async () => {
  let n = 0;
  const run = (id) =>
    executeGuarded(
      fresh,
      () => true,
      () => {
        n++;
        return new Promise(() => {});
      },
      5,
      id,
    );
  const r = await run();
  assert.equal(r.status, 'unknown');
  assert.equal((await run(r.requestId)).status, 'blocked');
  assert.equal(n, 1);
  assert.ok(await verifyReceipt(r));
  assert.ok(!(await verifyReceipt({ ...r, status: 'confirmed' })));
  assert.ok(
    !JSON.stringify(await prepareAction({ ...fresh(), note: 'secret-marker' })).includes(
      'secret-marker',
    ),
  );
});
