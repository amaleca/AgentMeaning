import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const browser = await chromium.launch({ channel: 'chrome' });
const report = [];
try {
  const p = await browser.newPage();
  for (const port of [8393, 8394, 8395]) {
    await p.goto('http://127.0.0.1:' + port);
    await p.waitForSelector('#ns-key', { state: 'attached', timeout: 6000 });
    if (port === 8393) await p.click('#compare-all');
    await p.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
    for (const width of [320, 360, 390, 480, 600, 768, 820, 991, 992, 1024, 1280, 1440, 1920]) {
      await p.setViewportSize({ width, height: width < 600 ? 844 : 800 });
      const issues = await p.evaluate(() => {
        const problems = [];
        if (document.documentElement.scrollWidth > innerWidth) problems.push('page');
        for (const el of document.querySelectorAll(
          'header,nav a,main,section,article,input,textarea,select,button,summary,.ns-header,.ns-settings-body,pre',
        )) {
          const r = el.getBoundingClientRect();
          if (
            r.width &&
            (r.left < -1 ||
              r.right > innerWidth + 1 ||
              (el.scrollWidth > el.clientWidth + 2 && el.tagName !== 'INPUT'))
          )
            problems.push([el.id || el.className || el.tagName, el.scrollWidth, el.clientWidth]);
        }
        return problems;
      });
      report.push({ port, width, issues });
      if (issues.length && port === 8393) console.log(width, issues.slice(0, 4));
    }
  }
  writeFileSync('docs/layout.json', JSON.stringify(report, null, 2));
  console.log('Layouts with issues', report.filter((r) => r.issues.length).length);
  if (report.some((r) => r.issues.length)) process.exitCode = 1;
} finally {
  await browser.close();
}
