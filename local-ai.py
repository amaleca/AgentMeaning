"""Loopback-only Qwen launcher for the three AgentMeaning development origins."""
import hashlib
import http.client
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import secrets
import subprocess
import sys
import time

base = Path('/private/tmp/unismart-inference')
models = {
    '74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db': 'qwen2.5-0.5b-instruct',
    'b46661073c18e5b56a41fa320975f866a00def1ff08feef4718e013258896f8c': 'qwen2.5-1.5b-instruct',
}
server, model = sys.argv[1:] or [base/'build/bin/llama-server', base/('qwen15.gguf' if (base/'qwen15.gguf').is_file() else 'model.gguf')]
with open(model,'rb') as stream:
    alias = models.get(hashlib.file_digest(stream,'sha256').hexdigest())
if not alias:
    raise SystemExit('Unrecognised or incomplete model file.')
origins = {f'http://127.0.0.1:{port}' for port in (8393,8394,8395)}
secret = secrets.token_hex(32)

class Session(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass

    def serve(self):
        origin = self.headers.get('Origin')
        if (self.path != '/session' or self.headers.get('Host') != '127.0.0.1:18493'
                or origin not in origins or model_process.poll() is not None
                or (self.command=='POST' and self.headers.get('X-AgentMeaning')!='local')):
            self.send_error(403)
            return
        data = secret.encode() if self.command=='POST' else b''
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin',origin)
        self.send_header('Access-Control-Allow-Methods','POST')
        self.send_header('Access-Control-Allow-Headers','X-AgentMeaning')
        self.send_header('Vary','Origin')
        self.send_header('Access-Control-Expose-Headers','X-Local-Model')
        self.send_header('X-Local-Model',alias)
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Type','text/plain')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    do_OPTIONS = do_POST = serve

with ThreadingHTTPServer(('127.0.0.1',18493),Session) as api:
    model_process = subprocess.Popen([server,'-m',model,'--host','127.0.0.1','--port','18492',
        '--alias',alias,'-t','4','-ngl','0','-c','8192','--temp','0.1','--seed','42','--jinja','--no-webui',
        '--api-key-file','/dev/stdin'],stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        model_process.stdin.write((secret+'\n').encode())
        model_process.stdin.close()
        for i in range(60):
            if model_process.poll() is not None:
                raise SystemExit('Local provider exited. Check port 18492 and llama.cpp installation.')
            client=http.client.HTTPConnection('127.0.0.1',18492,timeout=2)
            try:
                client.request('GET','/v1/models',headers={'Authorization':'Bearer '+secret})
                if client.getresponse().status==200:
                    break
            except OSError:
                pass
            finally:
                client.close()
            time.sleep(.5)
        else:
            raise SystemExit('Local provider unavailable.')
        print(alias,'ready on loopback. Stop with Ctrl+C.',flush=True)
        api.timeout=1
        while model_process.poll() is None:
            api.handle_request()
    except KeyboardInterrupt:
        pass
    finally:
        model_process.terminate()
        model_process.wait()
