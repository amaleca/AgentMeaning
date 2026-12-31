import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const published = process.argv.includes('--public');
const origins = published ? JSON.parse(readFileSync('release/origins.json', 'utf8')) : null;
if (
  published &&
  !['studio', 'commerce', 'payments'].every(
    (n) => new URL(origins[n]).origin === origins[n] && origins[n].startsWith('https://'),
  )
)
  throw Error('Expected HTTPS origins');
for (const [i, site] of ['studio', 'commerce', 'payments'].entries()) {
  const base = published ? origins[site] : 'http://127.0.0.1:' + (8393 + i);
  for (const [type, args] of [
    [
      'check',
      ['conformance/check_site.mjs', base + '/', ...(published ? [] : ['--local-site']), '--json'],
    ],
    ...(i
      ? [
          [
            'partner',
            [
              'skills/agentify-website/scripts/check_partner.mjs',
              base + '/' + site,
              '--origin',
              published ? origins.studio : 'http://127.0.0.1:8393',
            ],
          ],
        ]
      : []),
  ]) {
    const child = spawn(process.execPath, args, {
      cwd: 'vendor',
      encoding: 'utf8',
      maxBuffer: 1e7,
      env: { HOME: process.env.HOME, PATH: process.env.PATH, TMPDIR: process.env.TMPDIR },
    });
    let stdout = '',
      stderr = '';
    child.stdout.on('data', (b) => (stdout += b));
    child.stderr.on('data', (b) => (stderr += b));
    child.on('close', (status) => {
      const path = (published ? 'docs/public-' : 'docs/final-') + site + '-' + type;
      writeFileSync(path + (type === 'check' ? '.json' : '.txt'), stdout);
      writeFileSync(
        path + '.log',
        JSON.stringify({
          status,
          args,
          node: process.version,
          sha: '7d00d2bb923befe3646601a513a8fcd0c816bb74',
        }) +
          '\n' +
          stderr,
      );
      console.log(path, status, stdout.slice(0, 100), stderr.slice(-150));
      if (status !== 0 || (type === 'check' && JSON.parse(stdout).result !== 'PASS'))
        process.exitCode = 1;
    });
  }
}
