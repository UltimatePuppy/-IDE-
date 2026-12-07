"""Start the Orbit workbench on this computer with Python 3.9+."""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent / "web"
PORT = 48671
HOST = f"127.0.0.1:{PORT}"

def run_project(job):
    name = job["name"]
    files = job["files"]
    if name not in files or any(not re.fullmatch(r"[\w.-]+", f) or f in (".", "..") for f in files):
        raise ValueError("파일 이름을 확인하세요.")
    pack = job["pack"]
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        for path, source in files.items():
            (root / path).write_text(source, encoding="utf-8")
        binary = str(root / ("orbit.out.exe" if os.name == "nt" else "orbit.out"))
        if pack["ext"] == "py":
            commands = [[sys.executable, name]]
        elif pack["ext"] == "c":
            cc = next((shutil.which(c) for c in ("cc", "gcc", "clang", "cl") if shutil.which(c)), None)
            if not cc:
                raise ValueError("C 컴파일러를 설치하고 PATH를 설정하세요.")
            sources = [f for f in files if f.endswith(".c")]
            commands = [[cc, *sources, "/Fe:" + binary] if Path(cc).stem.lower() == "cl" else [cc, *sources, "-o", binary], [binary]]
        else:
            commands = [args for args in (pack.get("build"), pack["run"]) if args]
        output = ""
        for args in commands:
            args = [a.replace("{file}", name).replace("{out}", binary) for a in args]
            result = subprocess.run(args, cwd=tmp, input=job.get("stdin", ""), text=True, encoding="utf-8", errors="replace", stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=60)
            output += result.stdout
            if result.returncode:
                break
        return {"output": output, "code": result.returncode}

def install(body):
    pkg = body["package"]
    if not re.fullmatch(r"[A-Za-z0-9][\w.+-]{0,127}", pkg):
        raise ValueError("패키지 이름을 확인하세요.")
    manager = body["manager"]
    commands = {"winget":["winget","install","--exact","--id",pkg],
                "apt":["sudo","apt","install",pkg],"dnf":["sudo","dnf","install",pkg],
                "pip":[sys.executable,"-m","pip","install",pkg]}
    args = commands[manager]
    if not shutil.which(manager if manager != "pip" else sys.executable):
        raise ValueError("이 OS에서 사용할 수 없는 패키지 관리자입니다.")
    if os.name == "nt":
        subprocess.Popen(args, creationflags=subprocess.CREATE_NEW_CONSOLE)
    else:
        terminal = next((shutil.which(t) for t in ("x-terminal-emulator","gnome-terminal","konsole","xterm") if shutil.which(t)), None)
        if not terminal:
            raise ValueError("터미널에서 직접 실행하세요: " + " ".join(args))
        subprocess.Popen([terminal, "--" if "gnome-terminal" in terminal else "-e", *args])
    return {}

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_POST(self):
        if self.headers.get("Host") != HOST or self.headers.get("Origin") != "http://" + HOST or self.headers.get("X-Orbit-Local") != "1":
            self.send_error(403)
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if size < 1 or size > 16_000_000:
                raise ValueError("요청 크기를 확인하세요.")
            body = json.loads(self.rfile.read(size))
            actions = {"/api/install":install, "/api/run":run_project}
            result = actions[self.path](body)
            status = 200
        except Exception as error:
            result, status = {"error":str(error)}, 400
        raw = json.dumps(result).encode()
        self.send_response(status)
        self.send_header("Content-Type","application/json")
        self.send_header("Content-Length",str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", PORT), Handler) as server:
        url = "http://" + HOST
        print("Orbit IDE:", url, flush=True)
        threading.Timer(0.4, lambda:webbrowser.open(url)).start()
        server.serve_forever()

