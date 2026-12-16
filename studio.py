"""YAN Director 的可选本地模型桥。使用 Python 3.10+，无需安装依赖。"""

import argparse
from dataclasses import dataclass, field
import http.client
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import threading
from urllib.parse import urlsplit
import webbrowser


INDEX = Path(__file__).with_name("index.html")
DEFAULT_BASE = "https://api.openai.com/v1"
MAX_REQUEST = 512 * 1024
MAX_RESPONSE = 4 * 1024 * 1024
TIMEOUT = 120


class Problem(Exception):
    """Only authored messages can reach the client, never raw provider errors."""

    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


@dataclass(frozen=True)
class Config:
    model: str
    base: str
    key: str = field(repr=False)
    local: bool = False

    @classmethod
    def load(cls):
        model = os.getenv("YAN_MODEL", "").strip()
        base = os.getenv("YAN_BASE_URL", DEFAULT_BASE).strip().rstrip("/")
        url = urlsplit(base)
        local = url.hostname in {"localhost", "127.0.0.1", "::1"}
        if (not url.hostname or url.port == 0 or not base.isascii()
                or url.username is not None or url.query or url.fragment
                or "\\" in base or any(ord(c) < 33 or ord(c) == 127 for c in base)
                or not (url.scheme == "https" or (local and url.scheme == "http"))):
            raise ValueError("invalid model URL")
        key = os.getenv("YAN_API_KEY", "").strip()
        # Never forward a pre-existing OpenAI credential to a new host.
        if base == DEFAULT_BASE and not key:
            key = os.getenv("OPENAI_API_KEY", "").strip()
        if not key.isascii() or any(ord(c) < 33 or ord(c) == 127 for c in key):
            raise ValueError("invalid key")
        return cls(model, base, key, local)

    @property
    def ready(self):
        return bool(self.model and (self.local or self.key))


def decode_result(data):
    try:
        choice = json.loads(data.decode("utf-8"))["choices"][0]
        if choice.get("finish_reason") == "length":
            raise Problem(502, "模型输出被截断，请减少镜头数或分段生成。")
        content = choice["message"]["content"].strip()
        if content.startswith("```") and content.endswith("```"):
            content = content[3:-3].strip()
            if content[:4].lower() == "json":
                content = content[4:].strip()
        result = json.loads(content)
        if not isinstance(result, dict):
            raise ValueError()
        # Reject non-finite numbers before handing off to the browser.
        json.dumps(result, allow_nan=False)
        return result
    except (ValueError, TypeError, KeyError, IndexError, AttributeError, RecursionError):
        raise Problem(502, "模型没有返回有效的 JSON 对象。请精简输入或换用能按格式输出的模型。") from None


def direct(config, prompt):
    if not config.ready:
        raise Problem(503, "请配置模型名称及所需密钥后重启服务。")
    url = urlsplit(config.base)
    headers = {"Content-Type": "application/json", "Accept": "application/json"}
    if config.key:
        headers["Authorization"] = "Bearer " + config.key
    body = json.dumps({
        "model": config.model,
        "messages": [{"role": "user", "content": prompt}],
        "stream": False,
    }).encode("ascii")

    # Direct connection only. No proxy discovery, cookies, redirects or retries.
    client = http.client.HTTPSConnection if url.scheme == "https" else http.client.HTTPConnection
    conn = client(url.hostname, url.port, timeout=TIMEOUT)
    try:
        conn.request("POST", url.path + "/chat/completions", body, headers)
        with conn.getresponse() as response:
            if response.status != 200:
                detail = {
                    400: "请检查模型是否支持 Chat Completions 以及输入长度。",
                    401: "请检查密钥。",
                    403: "请检查模型访问权限。",
                    404: "请检查接口地址与模型名称。",
                    429: "请检查额度或稍后重试。",
                }.get(response.status, "请检查服务地址或稍后重试。")
                raise Problem(502, f"模型接口返回 HTTP {response.status}。{detail}")
            data = response.read(MAX_RESPONSE + 1)
            if len(data) > MAX_RESPONSE:
                raise Problem(502, "模型回复超过 4 MiB，请分段生成。")
            return decode_result(data)
    except TimeoutError:
        raise Problem(504, "等待模型超时。请先核对服务端任务状态，避免重复扣费。") from None
    except (http.client.HTTPException, OSError, ValueError):
        raise Problem(502, "无法连接模型服务，请检查网络、地址和服务状态。") from None
    finally:
        conn.close()


class Handler(BaseHTTPRequestHandler):
    timeout = 10

    def log_message(self, *args):
        pass

    def _check(self):
        port = self.server.server_port
        host = self.headers.get("Host")
        origins = self.headers.get_all("Origin", [])
        if (host not in {f"127.0.0.1:{port}", f"localhost:{port}"}
                or len(self.headers.get_all("Host", [])) != 1
                or ((origins or self.command == "POST") and origins != ["http://" + host])
                or self.headers.get("Sec-Fetch-Site", "none") not in {"same-origin", "none"}):
            raise Problem(403, "仅允许从当前本机工作台访问。")

    def _prompt(self):
        if (self.headers.get_content_type() != "application/json"
                or len(self.headers.get_all("Content-Type", [])) != 1):
            raise Problem(415, "请发送 application/json。")
        length = self.headers.get("Content-Length", "")
        if ("Transfer-Encoding" in self.headers or len(self.headers.get_all("Content-Length", [])) != 1
                or not length.isascii() or not length.isdecimal() or len(length) > 9):
            raise Problem(400, "请求长度无效。")
        if int(length) > MAX_REQUEST:
            raise Problem(413, "请求超过 512 KiB，请精简文字。")
        try:
            data = json.loads(self.rfile.read(int(length)).decode("utf-8"))
            if (isinstance(data, dict) and set(data) == {"prompt"}
                    and isinstance(data["prompt"], str) and data["prompt"].strip()):
                data["prompt"].encode("utf-8")
                return data["prompt"]
        except (ValueError, RecursionError):
            pass
        raise Problem(400, "请仅提供非空字符串 prompt。")

    def _dispatch(self):
        self._check()
        config = self.server.config
        route = self.path.partition("?")[0]
        if self.command == "GET":
            if route in ("/", "/index.html"):
                try:
                    return INDEX.read_bytes()
                except OSError:
                    raise Problem(404, "请将 index.html 放在 studio.py 旁。") from None
            if route == "/api/status":
                return dict(ready=config.ready, model=config.model, local=config.local)
        if self.command == "POST" and route == "/api/direct":
            prompt = self._prompt()
            if not self.server.slot.acquire(blocking=False):
                raise Problem(409, "已有生成请求进行中，请稍候。")
            try:
                return {"result": direct(config, prompt)}
            finally:
                self.server.slot.release()
        raise Problem(404, "没有这个接口。")

    def do_GET(self):
        status = 200
        try:
            body = self._dispatch()
        except Problem as error:
            status, body = error.status, {"error": str(error)}
        except TimeoutError:
            status, body = 408, {"error": "本地请求超时。"}
        except Exception:
            status, body = 500, {"error": "本地服务发生错误。"}
        html = isinstance(body, bytes)
        if not html:
            body = json.dumps(body, allow_nan=False).encode("ascii")
        try:
            self.send_response(status)
            self.send_header("Content-Type", "text/html; charset=utf-8" if html else "application/json")
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("X-Frame-Options", "DENY")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        except OSError:
            pass

    do_POST = do_GET


def make_server(config, port):
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    server.config = config
    server.slot = threading.Lock()
    return server


def main():
    parser = argparse.ArgumentParser(description="YAN Director 本地工作台")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    try:
        config = Config.load()
    except ValueError:
        parser.error("模型配置无效。请检查 YAN_BASE_URL 和密钥格式。")
    try:
        server = make_server(config, args.port)
    except (OSError, OverflowError):
        parser.error("端口不可用，请用 --port 指定其他端口。")
    with server:
        url = f"http://127.0.0.1:{server.server_port}/"
        print(f"YAN Director  {url}   Ctrl+C 停止", flush=True)
        if not args.no_browser:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
