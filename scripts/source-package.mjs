import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
// Deliberate allowlist: no Git history, deployment credentials, archives, screenshots,
// environment secrets, raw audit traces, local caches, or unrelated files.
const roots = [
  '.env.example', '.gitignore', 'LICENSE', 'NOTICE', 'README.md', 'SECURITY.md', 'package.json',
  'package-lock.json', 'build.mjs', 'check.mjs', 'serve.mjs', 'validate-hocon.mjs', 'local-ai.py',
  'apps', 'cloudflare', 'packages', 'scripts', 'tests', 'vendor', 'web',
  'docs/ARCHITECTURE.md', 'docs/MAINTENANCE.md', 'docs/DEVPOST.md', 'docs/CHALLENGE_COMPLIANCE.md',
  'submission/Description.md', 'submission/Recording.md', 'submission/Checklist.md',
];
const safeType = /\.(?:mjs|js|json|hocon|html|css|md|txt|py|sh)$/;
const secret = /(?:gh[pousr]_[A-Za-z0-9]{30,}|sk-(?:live|proj|or|ant)-[A-Za-z0-9_-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[A-Z0-9]{16})/;
const output = resolve(process.argv[2] || 'release/studio/community/agentmeaning-source.zip');
const temp = mkdtempSync(join(tmpdir(), 'agentmeaning-source-'));
const target = join(temp, 'AgentMeaning');
let count = 0;
function stage(path) {
  const name = basename(path), info = lstatSync(path);
  if (info.isSymbolicLink()) throw Error('Symlink not allowed: ' + path);
  if (info.isDirectory()) {
    for (const child of readdirSync(path).sort()) {
      if (child.startsWith('.') || child === 'node_modules' || child === '__pycache__') continue;
      stage(join(path,child));
    }
    return;
  }
  if (!info.isFile() || /-audit\.js$/.test(name)) return;
  if (!safeType.test(name) && !['.env.example','.gitignore','LICENSE','NOTICE'].includes(name)) return;
  const bytes = readFileSync(path);
  if (secret.test(bytes.toString('utf8')) && path !== 'scripts/source-package.mjs') throw Error('Potential credential in ' + path);
  if (/\/Users\/[^/\s]+\/|\/home\/[^/\s]+\//.test(bytes.toString('utf8')) && path !== 'scripts/source-package.mjs') throw Error('Machine-specific home path found in ' + path);
  mkdirSync(dirname(join(target,path)),{recursive:true});
  cpSync(path, join(target,path)); count++;
}
try {
  for (const path of roots) if (existsSync(path)) stage(path); else throw Error('Missing source component ' + path);
  mkdirSync(join(target,'submission/screenshots'),{recursive:true});
  mkdirSync(dirname(output),{recursive:true});
  rmSync(output,{force:true});
  execFileSync('zip',['-q','-X','-r',output,'AgentMeaning'],{cwd:temp});
  execFileSync('unzip',['-tq',output],{stdio:'inherit'});
  console.log('Open-source archive: '+count+' files · '+output);
} finally { rmSync(temp,{recursive:true,force:true}); }
