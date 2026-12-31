import test from 'node:test';
import assert from 'node:assert/strict';
import { monetaryPreview } from '../packages/contracts/chat.js';
import { verifyReceipt } from '../packages/semantic-guard/index.js';
const origins = { commerce: 'https://commerce.example', payments: 'https://payments.example' };
const run = (value, scale, unit = 'MZN') => monetaryPreview({ value, unit, scale }, origins);
test('Chat amounts have distinct signed-off rules and are independent of the selected quote', async () => {
  const cents = await run('98765', 2),
    major = await run('98765', 0);
  assert.equal(cents.normalized, '987.65');
  assert.equal(major.normalized, '98765.00');
  assert.notEqual(cents.fingerprint, major.fingerprint);
  assert.equal((await run('12.3', 0)).normalized, '12.30');
  assert.ok(await verifyReceipt(cents));
});
test('No default currency, scale or FX', async () => {
  for (const args of [
    ['123', null],
    ['123', 2, null],
  ])
    assert.equal((await run(...args)).decision, 'INDETERMINATE');
  for (const unit of ['USD', 'EUR'])
    assert.equal((await run('123', 2, unit)).decision, 'INCOMPATIBLE');
});
test('Chat preview rejects ambiguous, excessive and unsupported precision', async () => {
  for (const args of [
    ['1.234', 0],
    ['2.35', 2],
    ['23', 3],
    ['-10', 0],
    ['9999999999999', 2],
    ['1e5', 2],
  ])
    await assert.rejects(run(...args));
});
