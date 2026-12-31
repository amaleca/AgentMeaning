// Only explicit read intents enter this path. No simulated agent turns or writes.
import { config } from './config.js';
import { sample } from './site-actions.js';
import { preview } from './packages/contracts/chat.js';

const roles = {
  semantic_coordinator: ['Coordinates semantic checks', 'Coordena as verificações semânticas'],
  compatibility_specialist: [
    'Compares contracts and validates values',
    'Compara contratos e valida valores',
  ],
  commerce_agent: ['Handles quotes and demo orders', 'Gere cotações e encomendas de demonstração'],
  pricing_agent: [
    'Reads the catalog price, currency and scale',
    'Consulta o preço, a moeda e a escala no catálogo',
  ],
  payments_agent: ['Coordinates simulated payments', 'Coordena pagamentos simulados'],
  settlement_agent: ['Checks settlement requirements', 'Verifica os requisitos de liquidação'],
};
export const clean = (text) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[?!.,]+$/, '');
export function parseAmount(text, previous) {
  const s = clean(text);
  const scale = s.match(/\b(?:escala|scale)\s*[:=]?\s*(\d+)\b/);
  if (previous && /^(?:com |with )?(?:escala|scale)\s*[:=]?\s*\d+$/.test(s))
    return { ...previous, scale: Number(scale[1]) };
  if (
    previous &&
    /^(?:centavos|unidades menores|minor units|meticais|unidades principais|major units)$/.test(s)
  )
    return { ...previous, scale: /centavos|menores|minor/.test(s) ? 2 : 0 };
  const rest = s
    .replace(/(?:\s+(?:com|with|em))?\s*(?:escala|scale)\s*[:=]?\s*\d+$/, '')
    .replace(
      /^(?:validar?|verificar?|compare|validate|check|verifique|converta|convert|converter|calcule|analisar?|explique|explain)\s+/,
      '',
    )
    .trim();
  const m = rest.match(
    /^(?:(mzn|usd|eur|mt|meticais)\s*)?(\d+(?:[.,]\d+)?)(?:\s*(mzn|usd|eur|mt|meticais))?$/,
  );
  if (!m || (m[1] && m[3])) return null;
  const unit = m[1] || m[3];
  const value = m[2].replace(',', '.');
  return {
    value,
    unit: unit ? (['mt', 'meticais'].includes(unit) ? 'MZN' : unit.toUpperCase()) : null,
    scale: scale ? Number(scale[1]) : value.includes('.') ? 0 : null,
  };
}
export function installChat(engine, readPeer) {
  const $ = (id) => document.getElementById(id);
  const t = (en, pt) => (document.documentElement.lang.startsWith('pt') ? pt : en);
  const log = $('steps');
  const facts = $('chat-proof');
  const buttons = $('examples');
  log.replaceChildren();
  buttons.replaceChildren();
  facts.textContent = '';
  const spans = new Map();
  function step(label, status, ms) {
    const row = document.createElement('li');
    row.textContent = [label, status, ms == null ? '' : Math.round(ms) + ' ms']
      .filter(Boolean)
      .join(' · ');
    log.prepend(row);
    while (log.children.length > 32) log.lastChild.remove();
    return row;
  }
  engine.trace.addEventListener('event', ({ detail: e }) => {
    if (!['tool', 'agent', 'remote_fetch', 'remote_call'].includes(e.kind)) return;
    const source = engine.trace.spans.get(e.parent)?.agent || e.origin || config.site;
    const label =
      source +
      ' → ' +
      (e.agent || e.tool || e.peerOrigin || e.kind) +
      ' · ' +
      t(
        { agent: 'agent', tool: 'tool', remote_fetch: 'discovery', remote_call: 'network' }[e.kind],
        { agent: 'agente', tool: 'ferramenta', remote_fetch: 'descoberta', remote_call: 'rede' }[
          e.kind
        ],
      );
    if (e.phase === 'start') spans.set(e.id, step(label, t('running', 'em curso')));
    if (e.phase === 'end') {
      spans.get(e.id)?.remove();
      spans.delete(e.id);
      step(label, e.status, e.durationMs);
    }
  });
  let amount = null,
    awaiting = false;
  $('ns-newchat').addEventListener('click', () => {
    amount = null;
    awaiting = false;
    log.replaceChildren();
    facts.textContent = '';
  });
  const original = engine.runTurn.bind(engine);
  const local = t.bind(null, 'Local directory', 'Directório local');
  const safe = () =>
    t('Read only. No transaction executed.', 'Apenas consulta. Nenhuma transacção executada.');
  function directory() {
    return [
      local(),
      ...config.directory.map(
        ({ name, front, agent }) =>
          name +
          ' · ' +
          (name === config.site
            ? t('local', 'local')
            : t('partner · consent required', 'parceira · requer autorização')) +
          '\n' +
          [front, agent].map((n) => n + ' — ' + t(...roles[n])).join('\n'),
      ),
      t(
        'Try “150000 MZN” or “scale 2” after an amount.',
        'Experimente «150000 MZN» e depois «escala 2».',
      ),
    ].join('\n\n');
  }
  async function evaluate(x, pair) {
    const start = performance.now();
    facts.textContent = '';
    const check = async (input) => {
      if (pair || config.site !== 'studio') return preview(input, pair || sample('Metical quote'));
      const action = location.origin + '/studio#preview_amount';
      const plan = engine.actions.prepare({
        kind: 'action',
        action,
        arguments: {
          value: input.value,
          currency: input.unit || 'unknown',
          scale: String(input.scale ?? 'unknown'),
        },
      });
      const [receipt] = await engine.actions.execute(plan, async () => true, crypto.randomUUID());
      if (receipt.status !== 'succeeded' || !receipt.result?.digest)
        throw Error('No valid calculation');
      step('studio → website_preview_amount', receipt.result.decision, performance.now() - start);
      return receipt.result;
    };
    let r;
    try {
      r = await check(x);
    } catch {
      step('SDK', t('invalid input', 'entrada inválida'), performance.now() - start);
      return t(
        'Enter a non-negative amount without grouping. Use scale 0 for major units or 2 for integer minor units.',
        'Indique um valor positivo ou zero sem separadores de milhares. Use escala 0 para meticais ou 2 para centavos inteiros.',
      );
    }
    step('SDK → ' + r.decision, r.requestId, performance.now() - start);
    facts.textContent = JSON.stringify({ input: x, receipt: r }, null, 2);
    const prefix = 'SDK · ' + x.value + ' ' + (x.unit || '') + '\n';
    if (!x.unit)
      return (
        prefix + t('Which currency? Reply MZN or USD.', 'Qual é a moeda? Responda MZN ou USD.')
      );
    if (x.unit !== 'MZN')
      return (
        prefix +
        t(
          'Currency conflict. The destination requires MZN. No exchange rate is authorised.',
          'Moeda incompatível. O destino exige MZN. Não há conversão cambial autorizada.',
        )
      );
    if (x.scale === null) {
      awaiting = config.site === 'studio';
      const alternatives = [];
      for (const n of [0, 2]) {
        try {
          const a = await check({ ...x, scale: n });
          if (a.normalized)
            alternatives.push(t('Scale ', 'Escala ') + n + ' → ' + a.normalized + ' MZN');
        } catch {}
      }
      return (
        prefix +
        t(
          'Scale missing. Possible interpretations only:',
          'Falta a escala. Interpretações possíveis:',
        ) +
        '\n' +
        alternatives.join('\n') +
        '\n' +
        t('Reply “scale 0” or “scale 2”.', 'Responda «escala 0» ou «escala 2».') +
        (awaiting
          ? t(' Or shall I consult both networks?', ' Ou quer que consulte as duas redes?')
          : '')
      );
    }
    return (
      prefix +
      (r.decision === 'COMPATIBLE'
        ? t('Compatible', 'Compatível') +
          ' · ' +
          x.value +
          (x.scale === 2 ? ' ÷ 100' : '') +
          ' = ' +
          r.normalized +
          ' MZN. ' +
          safe()
        : t(
            'Blocked. Check the contract limits and active rule.',
            'Bloqueado. Verifique os limites e a regra do contrato.',
          ))
    );
  }
  async function consult(names) {
    awaiting = false;
    facts.textContent = '';
    const reads = {};
    const failed = [];
    const proof = [];
    for (const peer of names) {
      const start = performance.now();
      const pending = step(
        config.site + ' → ' + peer,
        t('consent and read', 'autorização e consulta'),
      );
      const result = await readPeer(peer);
      pending.remove();
      step(
        config.site + ' → ' + peer + ' · ' + (peer === 'commerce' ? 'get_quote' : 'get_contract'),
        result?.receipt?.requestId || t('unavailable or declined', 'indisponível ou recusada'),
        performance.now() - start,
      );
      if (!result?.receipt)
        return t(
          'Consultation incomplete. No combined decision.',
          'Consulta incompleta. Sem decisão conjunta.',
        );
      reads[peer] = result.receipt.result;
      proof.push({
        peer,
        requestId: result.receipt.requestId,
        result: result.receipt.result,
        model: result.modelStatus,
      });
      if (result.modelStatus !== 'completed') failed.push(peer);
    }
    facts.textContent = JSON.stringify(proof, null, 2);
    const warning = failed.length
      ? '\n' +
        t(
          'Model unavailable. Verified website data only',
          'Modelo indisponível. Apenas dados verificados do site',
        ) +
        ' · ' +
        failed.join(', ')
      : '';
    if (!reads.commerce)
      return (
        'Payments · ' +
        reads.payments.contract.unit +
        ' · ' +
        reads.payments.contract.format +
        ' · ' +
        t('scale ', 'escala ') +
        reads.payments.contract.scale +
        '. ' +
        safe() +
        warning
      );
    const { value, contract } = reads.commerce;
    const quote =
      t('Commerce quote', 'Cotação de Commerce') +
      ' · ' +
      value +
      ' ' +
      contract.unit +
      ' · ' +
      t('scale ', 'escala ') +
      contract.scale;
    if (!reads.payments) return quote + ' · ' + safe() + warning;
    const target = reads.payments.contract;
    const pair = { ...sample('Metical quote'), from: contract, to: target };
    const result = await evaluate(
      { value: String(value), unit: contract.unit, scale: contract.scale },
      pair,
    );
    facts.textContent = JSON.stringify(
      { reads: proof, comparison: JSON.parse(facts.textContent || 'null') },
      null,
      2,
    );
    const matches =
      amount?.value === String(value) &&
      amount.unit === contract.unit &&
      [null, contract.scale].includes(amount.scale);
    if (matches) amount = { ...amount, scale: contract.scale };
    return (
      quote +
      '\nPayments · ' +
      target.unit +
      ' · ' +
      target.format +
      '\n' +
      result +
      warning +
      (amount && !matches
        ? '\n' +
          t(
            'This quote differs from your input. Your amount has not been approved.',
            'Esta cotação difere do valor introduzido. O seu montante não foi aprovado.',
          )
        : '')
    );
  }
  async function route(text) {
    const s = clean(text);
    if (
      (/\b(agentes?|agents?|capacidades|capabilities)\b/.test(s) &&
        /\b(quais|qual|quem|que|tem|existem|listar?|mostr[aer]|disponiveis|who|what|which|list|available|help)\b/.test(
          s,
        )) ||
      /^(ajuda|help|o que podes fazer|what can you do)$/.test(s)
    ) {
      awaiting = false;
      step(config.site, local());
      return directory();
    }
    if (
      /^(?:como funciona|o que (?:e|faz)|what (?:is|does)|how does) (?:o |the )?(?:agentmeaning|semantic guard)(?: work| do)?$/.test(
        s,
      )
    )
      return t(
        'AgentMeaning checks currency, scale and contract compatibility before a simulation. Ask for the agents or enter an amount. A proposal needs separate approval.',
        'O AgentMeaning verifica a moeda, a escala e os contratos antes de uma simulação. Pergunte pelos agentes ou indique um montante. Uma proposta requer aprovação separada.',
      );
    if (
      /^(?:o que e|explique|what is|explain) (?:a )?(?:interoperabilidade semantica|semantic interoperability)$/.test(
        s,
      )
    )
      return t(
        'Semantic interoperability means that systems interpret data consistently. For instance, scale 2 converts 100 minor units into 1.00 MZN.',
        'A interoperabilidade semântica permite que sistemas diferentes interpretem os dados com o mesmo significado. Por exemplo, à escala 2, 100 centavos correspondem a 1,00 MZN.',
      );
    if (!awaiting && /^(sim|yes|ok|escala [0-9]+|scale [0-9]+)$/.test(s) && !amount)
      return t('What amount or action do you mean?', 'A que valor ou acção se refere?');
    if (awaiting && /^(nao|no|cancelar|cancel)$/.test(s)) {
      awaiting = false;
      return safe();
    }
    if (
      config.site === 'studio' &&
      ((awaiting && /^(sim|yes|ok)$/.test(s)) ||
        /^(sim[, ]*|yes[, ]*)?(consulte|consulta|consultar|consult|check|read|query|compare)\s+(as |the )?(duas redes|ambas as redes|both networks|both partners|commerce (e|and) payments|commerce|payments)$/.test(
          s,
        ))
    ) {
      return consult(
        /(duas|ambas|both|commerce (e|and))/.test(s) || !/(commerce|payments)/.test(s)
          ? ['commerce', 'payments']
          : [s.split(' ').at(-1)],
      );
    }
    awaiting = false;
    if (!amount && /^(?:escala|scale)[:= ]*\d+$/.test(s))
      return t('Enter an amount and currency first.', 'Indique primeiro um valor e uma moeda.');
    const parsed =
      amount && /^(mzn|usd|eur)$/.test(s)
        ? { ...amount, unit: s.toUpperCase() }
        : parseAmount(text, amount);
    if (parsed) {
      amount = parsed;
      return evaluate(amount);
    }
    if (
      amount &&
      /^(e |and )?(?:se (?:for )?)?(?:a )?(?:escala|scale) (?:for |is )?[0-9]+$/.test(s)
    ) {
      amount = { ...amount, scale: Number(s.split(' ').at(-1)) };
      return evaluate(amount);
    }
    if (amount && /^(e |and )?(usd|eur|mzn)$/.test(s)) {
      amount = { ...amount, unit: s.split(' ').at(-1).toUpperCase() };
      return evaluate(amount);
    }
    if (amount && /^(repita|repeat|por que|porque|why|explique|explain|qual o valor)$/.test(s))
      return evaluate(amount);
    if (
      /\d/.test(s) &&
      (/\b(mzn|usd|eur|meticais|escala|scale)\b/.test(s) ||
        /^(?:[a-z]{3}\s*)?[+-]?[\d., ]+(?:\s*[a-z]{3})?$/.test(s))
    ) {
      amount = null;
      return t(
        'Use one amount per message, for example “250000 MZN scale 2”.',
        'Use um valor por mensagem, por exemplo «250000 MZN escala 2».',
      );
    }
    return null;
  }
  engine.runTurn = async (text, opts) => {
    if (opts?.interaction) return original(text, opts);
    const answer = await route(text);
    if (answer !== null) return { text: answer, turnId: crypto.randomUUID() };
    const result = await original(
      t('Reply in English. ', 'Responde em português de Moçambique. ') + text,
      opts,
    );
    if (result.text)
      result.text =
        t(
          'Model explanation · verify against receipts',
          'Explicação da IA · confirme nos recibos',
        ) +
        '\n\n' +
        result.text;
    return result;
  };
  for (const [en, pt] of [
    ['Which agents are available?', 'Quais são os agentes disponíveis?'],
    ['150000 MZN', '150000 MZN'],
    ...(config.site === 'studio' ? [['Consult both networks', 'Consulte as duas redes']] : []),
  ]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = en;
    b.onclick = () => {
      $('ns-input').value = t(en, pt);
      $('ns-input').dispatchEvent(new Event('input', { bubbles: true }));
      $('ns-input').focus();
    };
    buttons.append(b);
  }
}
