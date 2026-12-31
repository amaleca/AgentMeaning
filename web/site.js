import { compareFixtures } from './packages/contracts/benchmark.js';
import { installJourney } from './journey.js';
import { installChat } from './chat.js';
import { initLanguage, translate } from './language.js';
import { config } from './config.js';
import { reviewPin, names, select, current, sample, run } from './site-actions.js';
import { prepareAction } from './packages/semantic-guard/index.js';
const { site, origins, actions } = config,
  $ = (id) => document.getElementById(id),
  json = (x) => JSON.stringify(x, null, 2);
$('brand').textContent = 'AgentMeaning / ' + site.toUpperCase();
$('connections').hidden = site !== 'studio';
$('clear').onclick = () => location.reload();
if (site !== 'studio') {
  document.querySelector('h1').textContent =
    site === 'commerce' ? 'Field kit · Demo store' : 'Settlement sandbox';
  $('lead').textContent =
    site === 'commerce'
      ? 'One synthetic item, priced in minor units.'
      : 'Only the approved MZN quote can settle here.';
  if (site === 'payments' && location.hash.startsWith('#review=')) {
    $('handoff-status').hidden = false;
    $('handoff-status').textContent =
      'Review the Studio quote here. Confirm only after checking the amount.';
  }
  $('write').hidden = false;
  $('write').textContent = actions[1].replaceAll('_', ' ');
  $('write').onclick = () => run(actions[1]).catch(invalid);
}
function invalid() {
  $('save').disabled = true;
  $('right').textContent = '—';
  $('baseline').textContent = 'Revalidate';
  $('decision').dataset.bad = true;
  $('decision').textContent = 'INVALID · Check the required fields and precision.';
  $('write').disabled = true;
  $('result').textContent = '';
}
function show(r) {
  $('save').disabled = true;
  if (site === 'payments' && reviewPin !== null && reviewPin !== r.fingerprint) {
    $('handoff-status').textContent = 'The proposal changed. Return to Studio for a new review.';
    $('write').disabled = true;
    $('decision').dataset.bad = true;
    $('decision').textContent = 'Review blocked';
    $('result').textContent = '';
    return;
  }
  $('save').disabled = false;
  $('result').textContent = json(r);
  $('decision').textContent = r.decision + ' · ' + (r.reason || r.rule) + ' · ' + r.status;
  $('decision').dataset.bad = r.decision !== 'COMPATIBLE';
  $('write').disabled = r.decision !== 'COMPATIBLE';
  $('right').textContent = (r.normalized ?? '—') + ' ' + (current().to.unit ?? '?');
}
window.addEventListener('receipt', ({ detail: { result, count } }) => {
  show(result);
  $('state').textContent = 'Confirmed simulations in this page: ' + count;
});
async function check() {
  try {
    const { value, from } = JSON.parse($('input').value),
      to = JSON.parse($('output').value);
    $('baseline').textContent =
      'JSON shape · ' +
      (['number', 'string'].includes(typeof value) && from && to ? 'accepted' : 'rejected');
    $('left').textContent = String(value).slice(0, 48) + ' ' + (from.unit ?? '?');
    if (site === 'studio') select({ name: $('cases').value, from, to, value });
    if (site === 'studio') await run('compare_contracts');
    else show(await prepareAction(current()));
  } catch {
    invalid();
  }
}
for (const name of names) $('cases').add(new Option(name, name));
$('cases').onchange = () => {
  const x = sample($('cases').value);
  select(x);
  $('input').value = json({ value: x.value, from: x.from });
  $('output').value = json(x.to);
  check();
};
for (const el of [$('input'), $('output')]) {
  el.readOnly = site !== 'studio';
  el.oninput = () => {
    select({ ...sample(names[0]), value: null });
    invalid();
    $('right').textContent = 'Revalidate';
  };
}
$('cases').onchange();
$('check').onclick = check;
$('save').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([$('result').textContent], { type: 'application/json' }));
  a.download = 'receipt.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
function note(text) {
  const li = document.createElement('li');
  li.textContent = text;
  $('timeline').prepend(li);
}
$('source-archive').hidden = !config.sourceArchive;
initLanguage();
if (site === 'studio') {
  $('impact').hidden = false;
  $('compare-all').onclick = () => {
    const rows = compareFixtures(origins);
    const unsafe = rows.filter((r) => r.blocked);
    const valid = rows.filter((r) => !r.blocked);
    $('shape-count').textContent = unsafe.filter((r) => r.shape).length + ' / ' + unsafe.length;
    $('guard-count').textContent =
      unsafe.filter((r) => r.decision === 'COMPATIBLE').length + ' / ' + unsafe.length;
    $('valid-count').textContent = valid.filter((r) => r.correct).length + ' / ' + valid.length;
    $('comparison-list').replaceChildren(
      ...rows.map((r) => {
        const li = document.createElement('li');
        for (const value of [
          r.name,
          r.shape ? 'Shape accepted' : 'Shape rejected',
          r.decision,
          r.normalized ?? r.reason ?? r.rule,
        ]) {
          const span = document.createElement('span');
          span.textContent = value;
          li.append(span);
        }
        li.dataset.correct = String(r.correct);
        return li;
      }),
    );
    $('metrics').hidden = false;
    $('comparisons').hidden = false;
  };
}
// Provide isolated, volatile Web Storage to the stock runtime, including on loopback.
for (const name of ['localStorage', 'sessionStorage']) {
  const values = new Map();
  Object.defineProperty(window, name, {
    value: {
      getItem: (k) => values.get(k) ?? null,
      setItem: (k, v) => values.set(k, String(v)),
      removeItem: (k) => values.delete(k),
      clear: () => values.clear(),
    },
  });
}
Object.defineProperty(document, 'cookie', { get: () => '', set: () => {} });
const tasks = {
  commerce: 'Read the public demo quote',
  payments: 'Read the public settlement contract',
};
const nativeFetch = window.fetch.bind(window);
// Keep cancellation active while the response body streams, including on older WebKit.
function requestSignal(ms, parent) {
  if (
    typeof AbortSignal.timeout === 'function' &&
    (!parent || typeof AbortSignal.any === 'function')
  ) {
    const timeout = AbortSignal.timeout(ms);
    return parent ? AbortSignal.any([timeout, parent]) : timeout;
  }
  const controller = new AbortController();
  const cancel = () => controller.abort(parent.reason);
  if (parent?.aborted) {
    cancel();
    return controller.signal;
  }
  const timer = setTimeout(
    () => controller.abort(new DOMException('Request timed out', 'TimeoutError')),
    ms,
  );
  parent?.addEventListener('abort', cancel, { once: true });
  controller.signal.addEventListener(
    'abort',
    () => {
      clearTimeout(timer);
      parent?.removeEventListener('abort', cancel);
    },
    { once: true },
  );
  return controller.signal;
}
// Only fixed diagnostic codes leave the reader. Provider responses and arbitrary
// exception text may contain credentials or private data; never export them.
function readFailure(stage, error) {
  const message = String(error?.message || '');
  let code = 'REQUEST_FAILED';
  if (/Action bridge unavailable|Action bridge closed/i.test(message)) code = 'BRIDGE_UNAVAILABLE';
  else if (/timed out|timeout|deadline|AbortError/i.test(message + ' ' + (error?.name || '')))
    code = 'TIMEOUT';
  else if (/Unexpected partner version|Unexpected action data/i.test(message)) code = 'VERSION_OR_EVIDENCE_MISMATCH';
  else if (/Unapproved partner resource|Unsupported router|Read only/i.test(message)) code = 'POLICY_REFUSED';
  else if (/No evidence|Partner response refused|Partner response too large/i.test(message)) code = 'EVIDENCE_UNAVAILABLE';
  else if (/Empty model response/i.test(message)) code = 'MODEL_EMPTY';
  return { stage, code };
}
const approvals = new Map();
window.fetch = async (input, options = {}) => {
  const url = new URL(input.url || input, location.href);
  const peer = Object.keys(tasks).find((n) => origins[n] === url.origin);
  const external = url.origin !== location.origin;
  if (
    external &&
    url.pathname.endsWith('/models') &&
    !new Headers(options.headers).has('authorization')
  )
    throw Error('Choose a provider first');
  if (external && peer) {
    if (
      !approvals.get(peer)?.delete(url.pathname) ||
      !['/agent-manifest.json', '/' + peer + '.network.json', '/links.json'].includes(
        url.pathname,
      ) ||
      url.search ||
      options.headers ||
      input instanceof Request
    )
      throw Error('Unapproved partner resource');
    options = { method: 'GET' };
  } else if (
    external &&
    ![
      'https://api.otari.ai',
      'https://openrouter.ai',
      ...(location.hostname === '127.0.0.1' ? ['http://127.0.0.1:18492'] : []),
    ].includes(url.origin)
  )
    throw Error('Unsupported router');

  const response = await nativeFetch(input, {
    ...options,
    credentials: 'omit',
    redirect: 'error',
    signal: requestSignal(60000, options.signal ?? input.signal),
  });
  if (external && peer) {
    if (!response.ok || Number(response.headers.get('content-length')) > 131072 || !response.body)
      throw Error('Partner response refused');
    const reader = response.body.getReader(),
      blocks = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 131072) {
        await reader.cancel();
        throw Error('Partner response too large');
      }
      blocks.push(value);
    }
    const bytes = await new Blob(blocks).arrayBuffer();
    const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('');
    if (config.pins[url.href] !== sum) throw Error('Unexpected partner version');
    return new Response(bytes, { headers: response.headers });
  }
  return response;
};
function allow(peer, task, useModel = true) {
  if (!peer || tasks[peer] !== task) return false;
  const ok = confirm(
    'Studio → ' +
      origins[peer] +
      '\n' +
      translate(task) +
      '\n' +
      translate(
        useModel
          ? 'Load this network, read the public action for verification and use your current AI router?'
          : 'Load this network and read its synthetic website data without using AI?',
      ),
  );
  note(peer + ' · ' + task + ' · ' + (ok ? 'approved' : 'declined'));
  approvals.delete(peer);
  if (ok)
    approvals.set(
      peer,
      new Set(['/agent-manifest.json', '/' + peer + '.network.json', '/links.json']),
    );
  return ok;
}
const template = $('agent-app').cloneNode(true);
async function mount(settings = {}) {
  try {
    $('peers').replaceChildren();
    $('agent-app').replaceWith(template.cloneNode(true));
    const { boot } = await import('./runtime/index.js');
    const { engine } = await boot('#agent-app', {
      byokKey: settings.byokKey,
      router: settings.router,
      model: settings.model,
      originUrl: location.origin,
      sandboxWorkerUrl: location.origin + '/runtime/sandbox-worker.js',
    });
    const evidence = {};
    const readers = {};
    let reading = false;
    engine.trace.addEventListener('event', ({ detail: e }) => {
      if (
        e.kind === 'tool' &&
        e.phase === 'end' &&
        /^(website_get_quote|website_get_contract|settlement_agent|pricing_agent|compatibility_specialist)$/.test(
          e.tool,
        )
      )
        note(e.origin + ' → ' + e.tool + ' · ' + e.status);
    });
    engine.onConsent = (info) =>
      info.kind === 'network' &&
      allow(
        Object.keys(tasks).find((n) => new URL(origins[n]).host === info.peerOrigin),
        info.requestText,
      )
        ? 'allow'
        : 'decline';
    $('assistant-status').textContent =
      location.hostname === '127.0.0.1'
        ? 'Runtime loaded · Start local Qwen or choose a provider in AI model settings.'
        : 'Runtime loaded · Choose Otari or OpenRouter in AI model settings before chatting.';
    if (engine.publisherFundedLLM) {
      $('assistant-status').textContent =
        'Cloudflare Workers AI · No key required. Daily allowance applies.';
      $('ns-router').value = 'https://api.otari.ai/api/v1';
      $('ns-model').value = 'alibaba/qwen3.8-flash';
    }
    if (settings.byokKey)
      $('assistant-status').textContent = 'Session configured · Send a request to test inference.';
    if (settings.router === 'http://127.0.0.1:18492/v1' && settings.localTest) {
      $('assistant-status').textContent =
        'Local Qwen configured · Check the model status below. No Otari credits used.';
    }
    for (const [id, role] of Object.entries({
      'ns-key': 'key',
      'ns-apply': 'key-save',
      'ns-input': 'input',
      'ns-send': 'send',
    }))
      $(id).dataset.agentCheck = role;
    $('ns-apply').textContent = 'Start session';
    $('ns-apply').addEventListener(
      'click',
      (event) => {
        event.stopImmediatePropagation();
        const byokKey = $('ns-key').value.trim(),
          router = $('ns-router').value.trim().replace(/\/$/, '') || 'https://api.otari.ai/api/v1',
          model = $('ns-model').value.trim();
        const local = location.hostname === '127.0.0.1' && router === 'http://127.0.0.1:18492/v1';
        if (
          !byokKey ||
          byokKey === 'demo' ||
          (!local &&
            !['https://api.otari.ai/api/v1', 'https://openrouter.ai/api/v1'].includes(router))
        ) {
          $('assistant-status').textContent = 'Enter a key and an approved router URL.';
          return;
        }
        $('ns-key').value = '';
        mount({ byokKey, router, model });
      },
      true,
    );
    if (site === 'studio')
      for (const [peer, task] of Object.entries(tasks)) {
        const button = document.createElement('button');
        button.textContent = task;
        readers[peer] = async (fromChat = false, useModel = true, update = () => {}) => {
          let verified = null, stage = 'network';
          if (reading) return;
          delete evidence[peer];

          if (useModel && !engine.byokKey && !engine.publisherFundedLLM)
            return note('Set your provider key in Live agents first.');
          if (!allow(peer, task, useModel)) return { declined: true };
          update('Loading network');
          reading = true;
          const start = performance.now();
          for (const b of $('peers').children) b.disabled = true;
          try {
            const session = await engine
              .resolveRemote(origins[peer] + '/' + peer, [], null)
              .finally(() => approvals.delete(peer));
            const operation = peer === 'commerce' ? 'get_quote' : 'get_contract';
            const action = origins[peer] + '/' + peer + '#' + operation;
            const plan = engine.actions.prepare({ kind: 'action', action, arguments: {} });
            if (plan[0].entry.effect !== 'read') throw Error('Read only');
            stage = 'website-read';
            update('Reading website');
            const [receipt] = await engine.actions.execute(
              plan,
              async () => true,
              crypto.randomUUID(),
            );
            if (receipt.status !== 'succeeded') throw Error(receipt.error || 'No evidence');
            stage = 'evidence';
            const gold = sample('Metical quote');
            const expected =
              peer === 'commerce'
                ? { item: 'Field kit', value: gold.value, contract: gold.from }
                : { contract: gold.to };
            if (json(receipt.result) !== json(expected)) throw Error('Unexpected action data');
            verified = receipt;
            if (!useModel) return { receipt, modelStatus: 'off' };
            stage = 'model';
            update('Waiting for model');
            if (!fromChat) evidence[peer] = receipt.result;
            note(peer + ' · ' + operation + ' · verified ' + receipt.requestId);
            if (!fromChat && evidence.commerce && evidence.payments) {
              const proposal = await prepareAction({
                ...gold,
                from: evidence.commerce.contract,
                to: evidence.payments.contract,
                value: evidence.commerce.value,
              });
              note(
                'Bridge evidence → SDK · ' +
                  proposal.decision +
                  ' · ' +
                  proposal.normalized +
                  ' MZN · ' +
                  proposal.digest,
              );
            }
            note(peer + ' · network loaded · requesting model response');
            const { DeadlineClock } = await import('./runtime/runner.js');
            const composition = {
              remoteCalls: 1,
              peerCalls: new Map(),
              maxRemoteCalls: 1,
              maxCallsPerPeer: 1,
              agentCalls: 0,
              maxAgentCalls: 6,
              deadline: Date.now() + 60000,
            };
            composition.clock = new DeadlineClock(composition);
            const { result } = await session
              .invoke(
                {
                  user_message: { text: task, type: 1 },
                  sly_data: {},
                  chat_filter: { chat_filter_type: 'MINIMAL' },
                },
                { composition },
              )
              .finally(() => composition.clock.end());
            if (!result.text?.trim()) throw Error('Empty model response');
            note(peer + ' · model response (unverified) · ' + result.text.slice(0, 400));
            return { receipt, modelStatus: 'completed' };
          } catch (error) {
            const failure = readFailure(stage, error);
            note(peer + ' · request failed. Check consent, versions and provider settings.');
            note(peer + ' · ' + failure.stage + ' · ' + failure.code);
            if (verified) return { receipt: verified, modelStatus: 'failed', failure };
            return { failure };
          } finally {
            reading = false;
            note(peer + ' · ' + Math.round(performance.now() - start) + ' ms');
            for (const b of $('peers').children) b.disabled = false;
          }
        };
        button.onclick = () => readers[peer]();
        $('peers').append(button);
      }
    installChat(engine, (peer) => readers[peer](true));
    if (site === 'studio') installJourney(engine, readers, settings, () => reading);
  } catch {
    $('assistant-status').textContent = 'Runtime unavailable. Verify the manifest and network.';
  }
}
mount();

if (
  ['8393', '8394', '8395'].some((port) => location.origin === 'http://127.0.0.1:' + port) &&
  window.top === window
) {
  const button = $('local-ai');
  button.hidden = false;
  button.onclick = async () => {
    button.disabled = true;
    try {
      const response = await nativeFetch('http://127.0.0.1:18493/session', {
        method: 'POST',
        headers: { 'X-AgentMeaning': 'local' },
        redirect: 'error',
        credentials: 'omit',
        cache: 'no-store',
        signal: requestSignal(4000),
      });
      if (!response.ok) throw Error();
      const model = response.headers.get('X-Local-Model') || 'qwen2.5-0.5b-instruct';
      if (!['qwen2.5-0.5b-instruct', 'qwen2.5-1.5b-instruct'].includes(model)) throw Error();
      const byokKey = await response.text();
      if (!/^[0-9a-f]{64}$/.test(byokKey)) throw Error();
      await mount({
        byokKey,
        router: 'http://127.0.0.1:18492/v1',
        model,
        localTest: true,
      });
    } catch {
      $('assistant-status').textContent =
        'Local Qwen unavailable. Start npm run local-ai on this Mac.';
    } finally {
      button.disabled = false;
    }
  };
}

// Local negative fixtures only. Never contact a denied host during diagnostics.
$('guards').onclick = async () => {
  const output = $('checks');
  output.hidden = false;
  output.textContent = '';
  try {
    const { AgentNetwork, validateNetwork } = await import('./runtime/kernel.js');
    const { RemoteRegistry } = await import('./runtime/remote.js');
    const { consumeRemoteBudget } = await import('./runtime/runner.js');
    const { manifestAllowsPeer } = await import('./runtime/engine.js');
    const manifest = await (await fetch('./agent-manifest.json')).json();
    const reg = new RemoteRegistry(),
      url = 'https://denied.invalid';
    const errors = validateNetwork(new AgentNetwork({ tools: [] }, 'invalid')).errors;
    let cycle = '';
    try {
      reg.checkCycle([reg.cacheKey(url, 'loop')], url, 'loop');
    } catch (e) {
      if (/cycle/i.test(e.message)) cycle = e.message;
    }
    const budget = consumeRemoteBudget(
      { deadline: Date.now() + 5000, remoteCalls: 1, maxRemoteCalls: 1, peerCalls: new Map() },
      url,
    );
    const pt = document.documentElement.lang === 'pt-MZ';
    output.textContent = [
      [pt ? 'Rede inválida' : 'Invalid network', errors.join(' ')],
      [pt ? 'Ciclo' : 'Cycle', cycle],
      [pt ? 'Limite de chamadas' : 'Call budget', budget],
      [pt ? 'Origem recusada' : 'Denied origin', !manifestAllowsPeer(url, manifest) && url],
    ]
      .map(
        ([name, reason]) =>
          (reason ? '✓ ' : '✗ ') +
          name +
          ' — ' +
          (reason || (pt ? 'Falha na protecção' : 'Guard failed')),
      )
      .join('\n');
  } catch {
    output.textContent =
      document.documentElement.lang === 'pt-MZ' ? 'Teste indisponível' : 'Test unavailable';
  }
};
