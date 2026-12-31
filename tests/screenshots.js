import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 1800 },
    deviceScaleFactor: 1.5,
  });
  for (const [port, scenario, status, name] of [
    [8393, 'Metical quote', 'COMPATIBLE', '01-studio'],
    [8394, 'Currency conflict', 'INCOMPATIBLE', '02-commerce'],
    [8395, 'Unknown scale', 'INDETERMINATE', '03-payments'],
  ]) {
    await p.goto('http://127.0.0.1:' + port);
    await p.waitForSelector('#ns-key', { state: 'attached' });
    await p.selectOption('#cases', scenario);
    await p.waitForFunction(
      (s) => document.getElementById('decision').innerText.startsWith(s + ' ·'),
      status,
    );
    if (port !== 8393) assert.ok(await p.isDisabled('#write'));
    const { y, height } = await p.locator('#lab').boundingBox();
    await p.screenshot({
      path: 'submission/screenshots/' + name + '.png',
      clip: { x: 0, y: 0, width: 1440, height: Math.ceil(y + height + 14) },
    });
    if (port === 8393) {
      await p.click('#compare-all');
      await p.click('#comparisons summary');
      await p.locator('#impact').screenshot({ path: 'submission/screenshots/05-benchmark.png' });
    }
    console.log(name, await p.innerText('#decision'));
  }
} finally {
  await browser.close();
}
