import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const b = await chromium.launch({ channel: 'chrome' });
try {
  const p = await b.newPage();
  p.setDefaultTimeout(12000);
  const evidence = { chat: [], contacts: [], modelCalls: 0 };
  p.on('pageerror', (e) => console.log(e.message));
  p.on('request', (r) => {
    const u = new URL(r.url());
    if ([8394, 8395].includes(+u.port) && u.pathname === '/agent-manifest.json')
      evidence.contacts.push(u.origin);
    if (u.pathname.endsWith('/chat/completions') && r.method() === 'POST') evidence.modelCalls++;
  });
  await p.goto('http://127.0.0.1:8393/');
  await p.evaluate(() => {
    history.replaceState(null, '', '?lang=pt');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await p.click('#local-ai');
  await p.waitForSelector('#assistant-status:text("Qwen local configurado")');
  async function ask(text, re) {
    const answers = p.locator('#ns-msgs .ns-msg.bot:not(.ns-turn-status)');
    const n = await answers.count();
    await p.fill('#ns-input', text);
    await p.click('#ns-send');
    const last = answers.nth(n);
    await last.waitFor({ timeout: 125000 });
    await p.waitForFunction(() => !document.querySelector('#ns-newchat').disabled, null, {
      timeout: 125000,
    });
    const answer = await last.innerText();
    console.log(answer.slice(0, 390));
    assert.match(answer, re);
    evidence.chat.push({ text, answer });
    return answer;
  }
  await ask('Quais sao os agente que podem me ajudar aqui?', /pricing_agent/);
  await ask('150000 MZN', /1500.00 MZN/);
  await ask('escala 2', /1500.00 MZN/);
  await ask('98765 MZN', /987.65 MZN/);
  await ask('escala 0', /98765.00 MZN/);
  await ask('327 USD escala 2', /incompatível/);
  await ask('125 MZN', /Falta a escala/);
  p.once('dialog', (d) => d.dismiss());
  await ask('Sim, consulte as duas redes.', /incompleta/);
  assert.equal(evidence.contacts.length, 0);
  assert.equal(evidence.modelCalls, 0);
  await ask('150000 MZN', /Falta a escala/);
  let confirmations = 0;
  p.on('dialog', (d) => {
    confirmations++;
    d.accept();
  });
  await ask('Sim, consulte as duas redes.', /1500.00 MZN/);
  assert.equal(confirmations, 2);
  assert.equal(evidence.contacts.length, 2);
  assert.ok(evidence.modelCalls >= 2);
  evidence.trace = await p.innerText('#steps');
  await p.click('#ns-newchat');
  await p.evaluate(() => {
    history.replaceState(null, '', '?lang=en');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await ask('Which agents are available?', /Coordinates semantic checks/);
  await ask('122 MZN scale 2', /1.22 MZN/);
  await p.evaluate(() => {
    history.replaceState(null, '', '?lang=pt');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await ask('O que é interoperabilidade semântica? Responde numa frase.', /./);
  evidence.model = await p.innerText('.ns-llmbadge');
  writeFileSync('docs/conversation.json', JSON.stringify(evidence, null, 2));
} finally {
  await b.close();
}
