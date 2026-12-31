import { config } from './config.js';
import { sample } from './site-actions.js';
import { prepareAction, verifyReceipt } from './packages/semantic-guard/index.js';
const $ = (id) => document.getElementById(id);
const sites = ['commerce', 'payments'];
const label = (en, pt) => (document.documentElement.lang.startsWith('pt') ? pt : en);
let running = false;
export function installJourney(engine, readers, settings, isReading) {
  $('journey').hidden = false;
  const local = location.hostname === '127.0.0.1';
  const controls = ['walk', 'walk-ai', 'local-ai', 'ns-apply'];
  const display = (name, state, detail = '') => {
    const card = $('flow-' + name);
    card.querySelector('strong').textContent = state;
    card.querySelector('span').textContent = detail;
    card.dataset.state = state;
  };
  const status = (text) => ($('flow-status').textContent = text);
  const enable = (busy) => {
    for (const id of controls) if ($(id)) $(id).disabled = busy;
  };
  enable(false);
  const configured = Boolean(settings.byokKey || engine.publisherFundedLLM);
  $('walk-ai').textContent = configured
    ? 'Run with AI'
    : local
      ? 'Start local Qwen and run'
      : 'Configure AI';
  function log(message) {
    const li = document.createElement('li');
    li.textContent = message;
    $('flow-log').append(li);
  }
  async function start(ai) {
    if (running || isReading()) return;
    if (ai && !configured) {
      if (!local) {
        location.hash = 'assistant';
        return;
      }
      status('Starting local Qwen');
      enable(true);
      try {
        await $('local-ai').onclick();
        if ($('walk-ai').onclick === aiHandler) {
          status('Local Qwen unavailable. Start npm run local-ai on this Mac.');
          return;
        }
        await $('walk-ai').onclick();
      } finally {
        enable(false);
      }
      return;
    }
    running = true;
    enable(true);
    $('handoff').hidden = true;
    $('export-flow').hidden = true;
    $('flow-log').replaceChildren();
    const report = {
      started: new Date().toISOString(),
      router: ai ? settings.router || engine.top.manifest.llm_router.base_url : null,
      mode: ai ? 'website actions + model' : 'website actions only',
      reads: [],
      events: [],
      status: 'incomplete',
    };
    const trace = ({ detail: e }) => {
      if (e.phase !== 'end' || !['agent', 'tool', 'model_call'].includes(e.kind)) return;
      if (
        ![config.origins.commerce, config.origins.payments].some(
          (u) => new URL(u).host === e.origin,
        )
      )
        return;
      const item = {
        origin: e.origin,
        kind: e.kind,
        name: e.agent || e.tool || e.respModel || e.kind,
        status: e.status,
        ms: Math.round(e.durationMs),
      };
      report.events.push(item);
      log([item.origin, item.name, item.status, item.ms + ' ms'].join(' · '));
    };
    engine.trace.addEventListener('event', trace);
    for (const n of [...sites, 'sdk']) display(n, 'Waiting');
    let active = 'commerce';
    try {
      for (const name of sites) {
        active = name;
        const origin = config.origins[name];
        const operation = name === 'commerce' ? 'get_quote' : 'get_contract';
        status(
          ai
            ? 'AI enabled. Only verified website data enters the calculation.'
            : 'Website actions only. No model request.',
        );
        display(name, 'Awaiting approval', origin);
        const begin = performance.now();
        const reply = await readers[name](true, ai, (phase) =>
          display(name, phase, origin + ' · ' + operation),
        );
        const elapsed = Math.round(performance.now() - begin);
        if (!reply?.receipt) {
          report.status = reply?.declined ? 'declined' : 'unavailable';
          display(name, reply?.declined ? 'Declined' : 'Unavailable', origin);
          log([origin, operation, report.status, elapsed + ' ms'].join(' · '));
          if (reply?.failure) {
            report.failure = { origin, operation, ...reply.failure };
            log([reply.failure.stage, reply.failure.code].join(' · '));
          }
          status('Stopped. No combined decision or payment.');
          return;
        }
        const { receipt, modelStatus } = reply;
        const { contract, value } = receipt.result;
        report.reads.push({
          origin,
          operation,
          elapsed,
          modelStatus,
          requestId: receipt.requestId,
          result: receipt.result,
          ...(reply.failure ? { failure: reply.failure } : {}),
        });
        log([origin, operation, receipt.requestId, elapsed + ' ms'].join(' · '));
        display(
          name,
          name === 'commerce'
            ? value + ' ' + contract.unit
            : contract.unit + ' · ' + contract.format,
          label('Scale ', 'Escala ') + contract.scale + ' · ' + elapsed + ' ms',
        );
      }
      active = 'sdk';
      const [quote, target] = report.reads.map((r) => r.result);
      const result = await prepareAction({
        ...sample('Metical quote'),
        from: quote.contract,
        to: target.contract,
        value: quote.value,
      });
      if (!(await verifyReceipt(result))) throw Error('Invalid receipt');
      report.comparison = result;
      report.status = result.status;
      display(
        'sdk',
        result.decision,
        result.normalized ? result.normalized + ' ' + target.contract.unit : '—',
      );
      log('SDK · ' + result.requestId + ' · ' + result.digest);
      if (result.status !== 'proposed') {
        status('Stopped. No combined decision or payment.');
        return;
      }
      const failed = report.reads.some((r) => r.modelStatus === 'failed');
      status(
        failed
          ? 'AI incomplete. Website data verified. No payment executed.'
          : ai
            ? 'Both reads verified. Model sessions completed. No payment executed.'
            : 'Both reads verified without AI. No payment executed.',
      );
      $('handoff').hidden = false;
      $('handoff').onclick = () =>
        window.open(
          config.origins.payments +
            '/?lang=' +
            document.documentElement.lang.split('-')[0] +
            '#review=' +
            result.fingerprint,
          '_blank',
          'noopener,noreferrer',
        );
    } catch {
      display(active, 'Unavailable');
      status('Stopped. No combined decision or payment.');
    } finally {
      engine.trace.removeEventListener('event', trace);
      report.finished = new Date().toISOString();
      $('export-flow').hidden = false;
      $('export-flow').onclick = () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }),
        );
        a.download = 'agentmeaning-run.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      };
      running = false;
      enable(false);
    }
  }
  const aiHandler = () => start(true);
  $('walk-ai').onclick = aiHandler;
  $('walk').onclick = () => start(false);
}
