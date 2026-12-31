import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const source = JSON.parse(readFileSync('package.json'));
for (const task of ['build', 'test', 'browser']) {
  if (!source.scripts[task]) throw Error('Missing test script');
  execFileSync('npm', ['run', task], { stdio: 'inherit' });
}
