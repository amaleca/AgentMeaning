"""Exercise a real local model with an ephemeral key. Run from the repository root."""
import hashlib
import http.client
import os
from pathlib import Path
import secrets
import subprocess
import sys
import time

server, model = sys.argv[1:]
digest = hashlib.sha256()
with Path(model).open('rb') as stream:
    for block in iter(lambda: stream.read(1048576), b''):
        digest.update(block)
if digest.hexdigest() != '74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db':
    raise SystemExit('Expected the reviewed Qwen2.5-0.5B-Instruct Q4_K_M file.')
print('Model SHA-256', digest.hexdigest(), flush=True)
secret = secrets.token_hex(32)
cmd = [server, '-m', model, '--host', '127.0.0.1', '--port', '18492',
       '--alias', 'qwen2.5-0.5b-instruct', '-t', '4', '-ngl', '0', '-c', '8192',
       '--jinja','--no-webui', '--api-key-file', '/dev/stdin']

def status(path, headers=None):
    connection = http.client.HTTPConnection('127.0.0.1', 18492, timeout=3)
    try:
        if path.endswith('/chat/completions'):
            connection.request('POST', path, body='{}',headers={'Content-Type':'application/json'})
        else:
            connection.request('GET', path, headers=headers or {})
        return connection.getresponse().status
    finally:
        connection.close()

with subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                      stderr=subprocess.STDOUT, text=True) as process:
    try:
        process.stdin.write(secret+'\n')
        process.stdin.close()
        process.stdin = None
        for i in range(50):
            if process.poll() is not None:
                raise SystemExit('Local provider exited before startup.')
            try:
                if status('/health') == 200:
                    break
            except OSError:
                pass
            time.sleep(0.5)
        else:
            raise SystemExit('Local model did not start.')
        denied = status('/v1/chat/completions')
        print('Unauthenticated POST status', denied)
        if denied != 401 or process.poll() is not None:
            raise SystemExit('Expected provider authentication.')
        if status('/v1/models', {'Authorization': 'Bearer '+secret}) != 200:
            raise SystemExit('Provider did not accept ephemeral key.')
        print('GET /v1/models with temporary bearer 200', flush=True)
        result = subprocess.run(['node', 'tests/browser.js', '--live'], input=secret, text=True,
                                env={**os.environ, 'AGENTMEANING_LIVE':'1'},
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=155)
        print(result.stdout.replace(secret, '[redacted]'))
        result.check_returncode()
    finally:
        if process.poll() is None:
            process.terminate()
        try:
            output = process.communicate(timeout=8)[0]
        except subprocess.TimeoutExpired:
            process.kill()
            output = process.communicate()[0]
        for line in output.splitlines():
            if any(word in line for word in ('general.name ', 'eval time', 'POST /v1/chat/completions', 'error:')):
                print(line.replace(secret, '[redacted]'))
