import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const p = await browser.newPage({ locale: 'en-US' });
  p.setDefaultTimeout(5000);
  for (const port of [8393, 8394, 8395]) {
    await p.goto('http://127.0.0.1:' + port);
    await p.waitForSelector('#ns-key', { state: 'attached' });
    assert.equal(await p.locator('nav select').count(), 0);
    await p.selectOption('#cases', 'Currency conflict');
    await p.waitForSelector('#decision:text("INCOMPATIBLE")');
    const receipt = await p.textContent('#result');
    await p.fill('#ns-input', 'Teste');
    await p.evaluate(() => {
      history.replaceState(null, '', '?lang=pt');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    assert.equal(await p.inputValue('#ns-input'), 'Teste');
    assert.equal(await p.inputValue('#cases'), 'Currency conflict');
    assert.equal(await p.textContent('#result'), receipt);
    assert.match(await p.textContent('#decision'), /INCOMPATÍVEL/);
    await p.reload();
    await p.waitForSelector('#ns-key', { state: 'attached' });
    assert.equal(await p.getAttribute('html', 'lang'), 'pt-MZ');
    await p.waitForSelector('#decision:text("COMPATÍVEL")');
    assert.match(await p.innerText('#agent-app'), /Iniciar sessão/);
    for (const width of [320, 360, 390, 480, 650, 760, 768, 1024, 1440]) {
      await p.setViewportSize({ width, height: 820 });
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    if (port !== 8393) {
      p.once('dialog', (d) => {
        assert.match(d.message(), /Confirma esta/);
        d.dismiss();
      });
      await p.click('#write');
      await p.waitForSelector('#decision:text("cancelada")');
    }
    await p.evaluate(() => {
      history.replaceState(null, '', '?lang=en');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    assert.equal(await p.innerText('#check'), 'Validate again');
    console.log(port, 'OK');
  }
} finally {
  await browser.close();
}
