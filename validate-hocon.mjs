import assert from 'node:assert/strict';
import { AgentNetwork, validateNetwork } from './vendor/skills/agentify-website/runtime/kernel.js';

// AgentMeaning's deliberately narrow browser profile, not a general HOCON parser.
export function verifyProfile(site, source, manifest, published) {
  const [entry] = manifest.networks;
  assert.equal(entry.name, site);
  assert.equal(entry.hocon, './' + site + '.network.json');
  assert.ok(Number.isSafeInteger(source.max_steps) && source.max_steps > 0);
  assert.match(source.llm_config.model_name, /\S/);
  const actions = manifest.actions.agentTools.map((a) => 'website_' + a);
  const agents = new Map(source.tools.map((a) => [a.name, a]));
  assert.ok(agents.size >= 2 && agents.size === source.tools.length, 'Duplicate or missing agent');
  const peers = Object.keys(source.link_labels);
  for (const target of peers) {
    const url = new URL(target);
    assert.ok(
      manifest.allowed_peers.includes(url.origin) &&
        target === url.origin + '/' + source.link_labels[target],
      'Invalid partner',
    );
  }
  const seen = new Set(),
    active = new Set();
  function visit(name) {
    assert.ok(!active.has(name), 'Delegation cycle');
    if (seen.has(name)) return;
    seen.add(name);
    if (actions.includes(name) || peers.includes(name)) return;
    const agent = agents.get(name);
    assert.ok(agent, 'Unresolved tool ' + name);
    assert.match(name, /^[a-z][a-z0-9_]*$/);
    assert.match(agent.instructions, /\S/);
    assert.match(agent.function.description, /\S/);
    const schema = agent.function.parameters;
    assert.equal(schema.type, 'object');
    assert.equal(schema.properties.request.type, 'string');
    assert.ok(
      schema.required.includes('request') &&
        schema.required.every((k) => Object.hasOwn(schema.properties, k)),
      'Invalid required fields',
    );
    active.add(name);
    agent.tools.forEach(visit);
    active.delete(name);
  }
  visit(entry.front_man);
  for (const name of [...agents.keys(), ...actions, ...peers])
    assert.ok(seen.has(name), 'Unreachable ' + name);
  assert.deepEqual(published, {
    ...source,
    tools: [...source.tools, ...actions.map((name) => ({ name, toolbox: name }))],
  });
  const network = new AgentNetwork(published, site);
  assert.equal(network.findFrontMan(), entry.front_man);
  assert.deepEqual(validateNetwork(network).errors, []);
}
