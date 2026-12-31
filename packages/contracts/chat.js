import { prepareAction } from '../semantic-guard/index.js';
import { fixtures } from './index.js';
export function monetaryPreview(amount, origins) {
  return preview(amount, fixtures(origins)['Metical quote']);
}
export async function preview(amount, source) {
  const { unit, value, scale } = amount;
  if (
    !/^(0|[1-9]\d{0,11})(\.\d{1,2})?$/.test(value) ||
    ![0, 2, null].includes(scale) ||
    (scale === 2 && value.includes('.'))
  )
    throw Error('precision');
  // Major-unit representation is an explicitly pinned, separate rule.
  const x = structuredClone(source);
  if (scale === 0) {
    x.from = { ...x.from, format: 'decimal' };
    x.rules = x.rules.map((r) => ({
      ...r,
      id: 'MZN major units',
      from: { ...r.from, format: 'decimal' },
    }));
    const [a, b = ''] = value.split('.');
    x.value = a + '.' + b.padEnd(2, '0');
  } else x.value = value;
  if (scale === null) x.from.scale = null;
  x.from.unit = unit;

  return prepareAction(x);
}
