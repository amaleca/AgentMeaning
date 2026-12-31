function requireValid(x) {
  if (!x) throw new TypeError('Invalid structure or value');
}
function canonical(x, d = 0, budget = { left: 1024 }) {
  requireValid(d <= 10 && --budget.left >= 0);
  if (
    x === null ||
    typeof x === 'boolean' ||
    Number.isSafeInteger(x) ||
    (typeof x === 'string' && x.length <= 4096)
  )
    return JSON.stringify(x);
  requireValid(typeof x === 'object' && Object.getOwnPropertySymbols(x).length === 0);
  const array = Array.isArray(x),
    keys = Object.keys(x);
  requireValid(array ? keys.length === x.length : Object.getPrototypeOf(x) === Object.prototype);
  const parts = (array ? keys : keys.sort()).map((k) => {
    requireValid(
      k.length < 100 &&
        !['__proto__', 'constructor', 'prototype'].includes(k) &&
        'value' in Object.getOwnPropertyDescriptor(x, k),
    );
    return (array ? '' : JSON.stringify(k) + ':') + canonical(x[k], d + 1, budget);
  });
  const s = array ? '[' + parts + ']' : '{' + parts + '}';
  requireValid(new TextEncoder().encode(s).length <= 32768);
  return s;
}
async function hash(x) {
  return [
    ...new Uint8Array(
      await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode('AgentMeaning/v1/' + canonical(x)),
      ),
    ),
  ]
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('');
}
const factors = {
  volume: { L: 0, m3: 3 },
  length: { km: 3, m: 0 },
  ratio: { '%': -2, 1: 0 },
  money: { MZN: 0, USD: 0, EUR: 0 },
  time: { s: 0 },
  power: { kW: 0 },
  energy: { kWh: 0 },
};
export function validateContract(c) {
  canonical(c);
  requireValid(
    c &&
      Object.keys(c).every((k) =>
        'id origin operation version kind unit scale format precision effect required zone'
          .split(' ')
          .includes(k),
      ),
  );
  const url = new URL(c.origin);
  requireValid(
    url.origin === c.origin &&
      (url.protocol === 'https:' ||
        (url.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(url.hostname))),
  );
  for (const k of ['id', 'operation'])
    requireValid(typeof c[k] === 'string' && /^[a-z][a-z_0-9]{0,63}$/.test(c[k]));
  requireValid(
    c.version === 1 &&
      Object.hasOwn(factors, c.kind) &&
      ['read', 'irreversible'].includes(c.effect) &&
      canonical(c.required) === '["value"]',
  );
  requireValid(
    c.unit == null || (Object.hasOwn(factors[c.kind], c.unit) && typeof c.unit === 'string'),
  );
  requireValid(c.scale == null || (Number.isInteger(c.scale) && c.scale >= 0 && c.scale <= 12));
  requireValid(Number.isInteger(c.precision) && c.precision > 0 && c.precision <= 36);
  requireValid(
    c.kind === 'time'
      ? c.format === 'iso' && c.scale === 0 && [undefined, 'UTC', 'offset'].includes(c.zone)
      : ['integer', 'decimal'].includes(c.format) && !Object.hasOwn(c, 'zone'),
  );
  return true;
}
function units(c, v) {
  requireValid(typeof v === 'string' || Number.isSafeInteger(v));
  if (c.format === 'iso') {
    requireValid(
      typeof v === 'string' &&
        /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(Z|[+-]\d\d:\d\d)$/.test(v) &&
        !v.endsWith('-00:00') &&
        (c.zone !== 'UTC' || v.endsWith('Z')),
    );
    requireValid(
      new Date(v.slice(0, 19) + 'Z').toISOString().startsWith(v.slice(0, 19)) &&
        Number.isFinite(Date.parse(v)),
    );
    return new Date(v).toISOString().replace('.000Z', 'Z');
  }
  requireValid(/^(0|[1-9]\d*)(\.\d+)?$/.test(String(v)));
  const [a, b = ''] = String(v).split('.');
  requireValid(c.format === 'integer' ? !b : typeof v === 'string' && b.length === c.scale);
  const n = BigInt(a + b);
  requireValid(n.toString().length <= c.precision);
  return n;
}
export function compareContracts(a, b, rules = []) {
  canonical([a, b, rules]);
  validateContract(a);
  validateContract(b);
  requireValid(Array.isArray(rules));
  const deny = (reason) => ({ decision: 'INCOMPATIBLE', reason }),
    unknown = (reason) => ({ decision: 'INDETERMINATE', reason });
  if (a.kind !== b.kind) return deny('Different quantity kinds');
  if ([a, b].some((c) => c.scale == null || c.unit == null || (c.kind === 'time' && !c.zone)))
    return unknown('Missing scale, unit or zone');
  if (a.kind === 'money' && a.unit !== b.unit) return deny('No foreign exchange');
  const matches = rules.filter(
    (r) =>
      r.version === 1 &&
      typeof r.id === 'string' &&
      r.issuer &&
      canonical(r.from) === canonical(a) &&
      canonical(r.to) === canonical(b) &&
      Date.parse(r.since) <= Date.now() &&
      Date.now() < Date.parse(r.until),
  );
  if (matches.length !== 1) return unknown('Expected one active directional rule');
  return { decision: 'COMPATIBLE', rule: matches[0].id };
}
export function normalizeValue({ from: a, to: b, value, rules }) {
  canonical(value);
  requireValid(typeof value === 'string' || Number.isSafeInteger(value));
  if (a.format === 'iso' || a.scale != null) units(a, value);
  const check = compareContracts(a, b, rules);
  if (check.decision !== 'COMPATIBLE') return check;
  const n = units(a, value);
  if (a.kind === 'time') {
    units(b, n);
    return { ...check, normalized: n };
  }
  const shift = factors[a.kind][a.unit] - factors[b.kind][b.unit] + b.scale - a.scale;
  const div = 10n ** BigInt(Math.max(0, -shift));
  if (n % div) return { decision: 'INCOMPATIBLE', reason: 'Rounding forbidden' };
  const s = String((n * 10n ** BigInt(Math.max(0, shift))) / div);
  if (s.length > b.precision) return { decision: 'INCOMPATIBLE', reason: 'Output limit' };
  const p = s.padStart(b.scale + 1, '0');
  const normalized =
    b.format === 'decimal' && b.scale ? p.slice(0, -b.scale) + '.' + p.slice(-b.scale) : s;
  units(b, normalized);
  return { ...check, normalized };
}
async function seal(data) {
  return { ...data, digest: await hash(data) };
}
export async function verifyReceipt({ digest, ...data }) {
  return digest === (await hash(data));
}
export async function prepareAction(input, requestId = crypto.randomUUID()) {
  const x = JSON.parse(canonical(input));
  requireValid(
    Object.hasOwn(x, 'value') && typeof requestId === 'string' && /^[\da-f-]{36}$/.test(requestId),
  );
  const result = normalizeValue(x);
  return seal({
    ...result,
    requestId,
    operationId: x.to.operation,
    origin: x.to.origin,
    source: x.from.origin,
    versions: [x.from.version, x.to.version],
    fingerprint: await hash(x),
    ...(result.normalized != null ? { original: x.value } : {}),
    timestamp: new Date().toISOString(),
    status: result.normalized != null ? 'proposed' : 'blocked',
  });
}
const started = new Set();
export async function executeGuarded(read, approve, dispatch, ms = 5000, requestId) {
  const p = Object.freeze(await prepareAction(read(), requestId));
  if (p.status === 'blocked') return p;
  const { digest, ...fields } = p;
  const finish = (status) => seal({ ...fields, status, observedAt: new Date().toISOString() });
  if ((await approve(p)) !== true) return finish('cancelled');
  let current, q;
  try {
    current = canonical(read());
    q = await prepareAction(JSON.parse(current), p.requestId);
  } catch {
    return finish('blocked');
  }
  if (
    q.status !== 'proposed' ||
    q.fingerprint !== p.fingerprint ||
    current !== canonical(read()) ||
    normalizeValue(JSON.parse(current)).normalized !== p.normalized ||
    started.has(p.requestId)
  )
    return finish('blocked');
  started.add(p.requestId);
  let timer;
  try {
    const answer = await Promise.race([
      dispatch(p),
      new Promise((resolve) => {
        timer = setTimeout(resolve, ms);
      }),
    ]);
    return finish(
      answer?.confirmed === true && answer.requestId === p.requestId ? 'confirmed' : 'unknown',
    );
  } catch {
    return finish('unknown');
  } finally {
    clearTimeout(timer);
  }
}
