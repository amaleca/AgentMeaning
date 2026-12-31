import { fixtures } from './index.js';
import { normalizeValue } from '../semantic-guard/index.js';

const expected = {
  'Metical quote': '1500.00',
  'Currency conflict': 'INCOMPATIBLE',
  'Unknown scale': 'INDETERMINATE',
  'Missing currency': 'INDETERMINATE',
  Volume: '2.500',
  Distance: '1250',
  'Power vs energy': 'INCOMPATIBLE',
  Percentage: '0.35',
  'Offset to UTC': '2026-12-31T10:00:00Z',
  Order: '1500.00',
};
export function compareFixtures(origins) {
  const cases = fixtures(origins);
  return Object.entries(expected).map(([name, target]) => {
    const input = cases[name];
    const shape =
      ['number', 'string'].includes(typeof input.value) &&
      typeof input.from === 'object' &&
      typeof input.to === 'object';
    const result = normalizeValue(input);
    const blocked = target === 'INCOMPATIBLE' || target === 'INDETERMINATE';
    return {
      name,
      shape,
      blocked,
      target,
      ...result,
      correct: blocked
        ? result.decision === target && result.normalized == null
        : result.decision === 'COMPATIBLE' && result.normalized === target,
    };
  });
}
