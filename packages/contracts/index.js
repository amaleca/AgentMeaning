export function fixtures(origins) {
  const { commerce, payments } = origins;
  const source = {
    id: 'quote',
    origin: commerce,
    operation: 'get_quote',
    version: 1,
    kind: 'money',
    unit: 'MZN',
    scale: 2,
    format: 'integer',
    precision: 12,
    effect: 'read',
    required: ['value'],
  };
  const target = {
    ...source,
    id: 'settlement',
    origin: payments,
    operation: 'simulate_payment',
    format: 'decimal',
    effect: 'irreversible',
  };
  function pair(name, value, a = {}, b = {}, permit = true) {
    const from = { ...source, ...a },
      to = { ...target, ...b };
    const rule = {
      id: name,
      version: 1,
      issuer: 'AgentMeaning demo registry',
      since: '2026-01-01',
      until: '2028-01-01',
      from: structuredClone(from),
      to: structuredClone(to),
    };
    return { name, value, from, to, rules: permit ? [rule] : [] };
  }
  const unit = (kind, unit, scale = 0) => ({ kind, unit, scale, format: 'decimal' });
  const time = (zone) => ({ kind: 'time', format: 'iso', unit: 's', scale: 0, zone });
  const list = [
    pair('Metical quote', 150000),
    pair('Currency conflict', 150000, {}, { unit: 'USD' }, false),
    pair('Unknown scale', 150000, { scale: null }, {}, false),
    pair('Missing currency', 150000, { unit: null }, {}, false),
    pair('Volume', '2500', unit('volume', 'L'), unit('volume', 'm3', 3)),
    pair('Distance', '1.25', unit('length', 'km', 2), unit('length', 'm')),
    pair('Power vs energy', '5', unit('power', 'kW'), unit('energy', 'kWh'), false),
    pair('Percentage', '35', unit('ratio', '%'), unit('ratio', '1', 2)),
    pair('Offset to UTC', '2026-12-31T12:00:00+02:00', time('offset'), time('UTC')),
    pair('Order', 150000, {}, { origin: commerce, id: 'order', operation: 'create_demo_order' }),
  ];
  return Object.fromEntries(list.map((x) => [x.name, x]));
}
