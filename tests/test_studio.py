"""Local tests. No API key, model, or connection outside this machine."""

import http.client
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import threading
import unittest
from unittest.mock import patch

import studio


def reply(content):
    return json.dumps({"choices": [{"message": {"content": content}}]}).encode()


class MockModel(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        body = self.rfile.read(int(self.headers["Content-Length"]))
        self.server.calls.append((self.path, self.headers.get("Authorization"), json.loads(body)))
        self.send_response(self.server.code)
        if self.server.code == 302:
            self.send_header("Location", "/do-not-follow")
        self.end_headers()
        self.wfile.write(self.server.payload)


class BridgeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.model = ThreadingHTTPServer(("127.0.0.1", 0), MockModel)
        cls.base = f"http://127.0.0.1:{cls.model.server_port}/v1"
        cls.server = studio.make_server(None, 0)
        cls.host = f"127.0.0.1:{cls.server.server_port}"
        for server in (cls.model, cls.server):
            threading.Thread(target=server.serve_forever, args=(0.02,), daemon=True).start()
            cls.addClassCleanup(server.server_close)
            cls.addClassCleanup(server.shutdown)

    def setUp(self):
        self.model.calls = []
        self.model.code = 200
        self.model.payload = reply('```json\n{"shots": [{"id": "F001"}]}\n```')
        self.server.config = studio.Config("mock", self.base, "", True)

    def request(self, path="/api/direct", method="POST", body=b'{"prompt":"test"}', **overrides):
        headers = {"Content-Type": "application/json", "Origin": "http://" + self.host}
        headers.update(overrides)
        conn = http.client.HTTPConnection(self.host, timeout=5)
        try:
            conn.request(method, path, body, {k: v for k, v in headers.items() if v is not None})
            response = conn.getresponse()
            text = response.read()
            if response.getheader("Content-Type") == "application/json":
                text = json.loads(text)
            return response.status, text
        finally:
            conn.close()

    def test_offline(self):
        with patch.dict(os.environ, {}, clear=True):
            self.server.config = studio.Config.load()
        self.assertEqual(self.request("/api/status", "GET", Origin=None),
                         (200, {"ready": False, "model": "", "local": False}))
        self.assertEqual(self.request()[0], 503)
        self.assertFalse(self.model.calls)

    def test_status_and_index(self):
        self.server.config = studio.Config("mock", self.base, "fake-secret", True)
        self.assertEqual(self.request("/api/status", "GET"),
                         (200, {"ready": True, "model": "mock", "local": True}))
        with patch.object(studio, "INDEX") as index:
            index.read_bytes.return_value = b"<html></html>"
            for url in ("/", "/index.html?test"):
                self.assertEqual(self.request(url, "GET"), (200, b"<html></html>"))
        self.assertEqual(self.request("/studio.py", "GET")[0], 404)
        self.assertFalse(self.model.calls)

    def test_prompt_and_fenced_output(self):
        text = "夜车，一镜到站。"
        body = json.dumps({"prompt": text}, ensure_ascii=False).encode()
        self.assertEqual(self.request(body=body), (200, {"result": {"shots": [{"id": "F001"}]}}))
        self.assertEqual(self.model.calls, [("/v1/chat/completions", None, {
            "model": "mock", "stream": False, "messages": [{"role": "user", "content": text}]
        })])

    def test_auth_and_raw_object(self):
        self.server.config = studio.Config("mock", self.base, "fake-secret", True)
        self.model.payload = reply('{"title": "夜车"}')
        self.assertEqual(self.request(), (200, {"result": {"title": "夜车"}}))
        self.assertEqual(self.model.calls[0][1], "Bearer fake-secret")

    def test_no_redirect_or_raw_error(self):
        self.model.payload = b"fake-secret"
        for status in [302, 401, 429]:
            self.model.code = status
            code, data = self.request()
            self.assertEqual(code, 502)
            self.assertNotIn("fake-secret", data["error"])
        self.assertEqual(len(self.model.calls), 3)

    def test_invalid_response(self):
        for payload in (b"bad", b"{}", reply("[]"), reply('{"n": NaN}'), reply(None)):
            self.model.payload = payload
            self.assertEqual(self.request()[0], 502)
        with patch.object(studio, "MAX_RESPONSE", 10):
            self.assertEqual(self.request()[0], 502)

    def test_untrusted_origin(self):
        for headers in ({"Host": "elsewhere.invalid"}, {"Origin": None},
                        {"Origin": "null"}, {"Origin": "https://elsewhere.invalid"},
                        {"Sec-Fetch-Site": "cross-site"}):
            self.assertEqual(self.request(**headers)[0], 403)
        self.assertFalse(self.model.calls)

    def test_reject_bad_request(self):
        for body in (b'{"prompt":""}', b'{"prompt":"x","base":"override"}', b"null", b"bad"):
            self.assertEqual(self.request(body=body)[0], 400)
        self.assertEqual(self.request(**{"Content-Type": "text/plain"})[0], 415)
        with patch.object(studio, "MAX_REQUEST", 10):
            self.assertEqual(self.request()[0], 413)
        with self.server.slot:
            self.assertEqual(self.request()[0], 409)
        self.assertFalse(self.model.calls)

    def test_key_isolation(self):
        with patch.dict(os.environ, {"OPENAI_API_KEY": "fake-secret", "YAN_MODEL": "mock"}, clear=True):
            self.assertEqual(studio.Config.load().key, "fake-secret")
            os.environ["YAN_BASE_URL"] = self.base
            self.assertEqual(studio.Config.load().key, "")
            self.assertTrue(studio.Config.load().ready)
            os.environ["YAN_BASE_URL"] = "https://elsewhere.invalid/v1"
            self.assertFalse(studio.Config.load().ready)
            for base in ["http://elsewhere.invalid", "https://test@elsewhere.invalid", "file:///tmp"]:
                os.environ["YAN_BASE_URL"] = base
                with self.assertRaises(ValueError):
                    studio.Config.load()
