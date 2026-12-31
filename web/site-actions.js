import { monetaryPreview } from './packages/contracts/chat.js';
import { translate } from './language.js';
import { config } from './config.js';
import { fixtures } from './packages/contracts/index.js';
import { executeGuarded, prepareAction } from './packages/semantic-guard/index.js';
const { site, origins, actions } = config;
export const reviewPin =
  site === 'payments' && location.hash.startsWith('#review=') ? location.hash.slice(8) : null;
const cases = fixtures(origins),
  base = site === 'commerce' ? 'Order' : 'Metical quote';
export const names = Object.keys(cases).filter(
  (n) =>
    n !== 'Order' &&
    (site === 'studio' || ['Metical quote', 'Currency conflict', 'Unknown scale'].includes(n)),
);
export const sample = (name) => structuredClone(cases[name === 'Metical quote' ? base : name]);
let selected = sample(names[0]),
  last = null,
  count = 0;
export function select(input) {
  const rule = cases[site === 'studio' ? input.name : base];
  if (!rule || !Object.hasOwn(cases, rule.name)) throw Error('Unknown case');
  selected = structuredClone({ ...input, rules: rule.rules });
}
export const current = () => structuredClone(selected);
const pub = {
  get_quote: () => ({ item: 'Field kit', value: cases.Order.value, contract: cases.Order.from }),
  get_contract: () => ({ contract: cases['Metical quote'].to }),
};
const notify = (result) => {
  last = result;
  window.dispatchEvent(new CustomEvent('receipt', { detail: { result, count } }));
  return result;
};
export async function run(name, args = {}) {
  if (!actions.includes(name)) throw Error('Invalid action');
  if (name === 'preview_amount') {
    const { value, currency, scale } = args;
    if (
      Object.keys(args).length !== 3 ||
      typeof value !== 'string' ||
      !['MZN', 'USD', 'EUR', 'unknown'].includes(currency) ||
      !['0', '2', 'unknown'].includes(scale)
    )
      throw Error('Bad preview');
    return monetaryPreview(
      {
        value,
        unit: currency === 'unknown' ? null : currency,
        scale: scale === 'unknown' ? null : Number(scale),
      },
      origins,
    );
  }
  if (Object.keys(args).length) throw Error('Invalid action');
  if (Object.hasOwn(pub, name)) return pub[name]();
  if (name === 'get_test_cases') return { cases: names };
  if (name === 'export_report') return { receipt: last };
  if (site === 'studio') return notify(await prepareAction(current()));
  if (location.origin !== origins[site] || window.top !== window) throw Error('Local only');
  const result = await executeGuarded(
    current,
    (p) =>
      (reviewPin === null || p.fingerprint === reviewPin) &&
      confirm(translate('Confirm synthetic operation only?') + '\n' + JSON.stringify(p, null, 2)),
    (p) => {
      if (
        p.origin !== location.origin ||
        p.operationId !== name ||
        p.original !== cases[base].value ||
        p.normalized !== '1500.00'
      )
        throw Error('Denied');
      count++;
      return { confirmed: true, requestId: p.requestId };
    },
  );
  notify(result);
  return result.status === 'confirmed'
    ? result
    : { ok: false, reason: result.status, receipt: result };
}
const describe = {
  preview_amount:
    'Read-only check of one chat amount. Use unknown when scale or currency is unclear. Never execute a payment.',
  get_quote: 'Read the public Field kit quote including currency and scale.',
  get_contract: 'Read the public demo settlement contract.',
  get_test_cases: 'List synthetic test cases.',
  compare_contracts: 'Compare both selected contracts and normalize the current value.',
  validate_payload: 'Validate the selected payload under the current directional mapping.',
  export_report: 'Return the latest local receipt as JSON.',
  create_demo_order:
    'Request one simulated Field kit order for the selected quote. Requires local confirmation.',
  simulate_payment:
    'Request simulated settlement of the selected Field kit quote. Requires local confirmation.',
};
function definition(name) {
  return {
    name,
    description: describe[name],
    effect: ['create_demo_order', 'simulate_payment'].includes(name) ? 'irreversible' : 'read',
    inputSchema:
      name === 'preview_amount'
        ? {
            type: 'object',
            properties: {
              value: { type: 'string' },
              currency: { type: 'string', enum: ['MZN', 'USD', 'EUR', 'unknown'] },
              scale: { type: 'string', enum: ['0', '2', 'unknown'] },
            },
            required: ['value', 'currency', 'scale'],
            additionalProperties: false,
          }
        : { type: 'object', properties: {}, additionalProperties: false },
    execute: (args) => run(name, args),
  };
}
export function registerActions(registry) {
  for (const name of actions) registry.register(definition(name));
}
export function registerPublic(registry) {
  for (const name of actions.filter((n) => Object.hasOwn(pub, n)))
    registry.register({
      ...definition(name),
      availability: 'bridge',
      callerOrigins: [origins.studio],
    });
}
