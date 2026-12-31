import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const mode = process.argv[2];
if (!['preview', 'main'].includes(mode)) throw Error('Specify preview or main');
const prefix = mode === 'preview' ? 'preview.' : '';
const sites = JSON.parse(readFileSync('release/origins.json'));
for (const n of process.argv.slice(3)) {
  if (
    !['studio', 'commerce', 'payments'].includes(n) ||
    sites[n] !== 'https://' + prefix + 'agentmeaning-' + n + '.pages.dev'
  )
    throw Error('Unknown target');
  const dir = 'release/config-' + n;
  mkdirSync(dir, { recursive: true });
  const config = {
    name: 'agentmeaning-' + n,
    pages_build_output_dir: '../' + n,
    compatibility_date: '2025-10-01',
    ai: { binding: 'AI' },
    vars: { PUBLIC_ORIGIN: sites[n] },
  };
  writeFileSync(dir + '/wrangler.json', JSON.stringify(config, null, 2));
  execFileSync('wrangler', ['pages', 'deploy', '--branch', mode, '--commit-dirty=true'], {
    cwd: dir,
    stdio: 'inherit',
  });
}
