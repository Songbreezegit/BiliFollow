"""Short-lived local installation page. Serve only the reviewed bundle and its link."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from time import monotonic
from urllib.parse import urlsplit
import argparse
import re
import secrets

BUNDLE = Path(__file__).resolve().parents[1] / 'BiliFollow.user.js'


def serve(minutes):
    code = BUNDLE.read_bytes()
    assert code.startswith(b'// ==UserScript==')
    version = re.search(rb'// @version\s+([\d.]+)', code).group(1).decode('ascii')
    root = '/' + secrets.token_urlsafe(15) + '/'
    menu = f"""<!doctype html><html lang="zh-CN"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>B站关注管理器 · 油猴安装</title>
    <style>
    *{{box-sizing:border-box}}body{{margin:0;background:#fafafa;color:#202020;padding:28px;min-height:100vh;
      display:grid;place-items:center;font:15px/1.8 "Microsoft YaHei UI",sans-serif}}
    main{{max-width:490px;border:1px solid #dddf;background:white;border-radius:16px;padding:42px 40px}}
    h1{{margin:6px 0 18px;font-size:27px;line-height:1.45}}p{{margin:0 0 25px;color:#555}}
    a{{text-align:center;background:#e72d48;color:white;display:block;text-decoration:none;
      padding:10px 14px;border-radius:8px;font-weight:600}}a:hover{{background:#c41b35}}
    strong{{color:#c41b35;font-size:13px}}
    </style><main><strong>油猴脚本　v{version}</strong><h1>B站关注管理器</h1>
    <p>安装后刷新 B 站关注页，点击右下角的蓝色小电视。</p>
    <a href="BiliFollow.user.js">用篡改猴安装</a></main></html>""".encode('utf-8')

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_HEAD(self):
            self.do_GET(True)

        def do_GET(self, head=False):
            if self.headers.get('Host') != address:
                self.send_error(403)
                return
            path = urlsplit(self.path).path
            if path == root:
                body, mime = menu, 'text/html'
            elif path == root + BUNDLE.name:
                body, mime = code, 'application/javascript'
            else:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header('Content-Type', mime + '; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Cache-Control','no-store')
            self.send_header('Referrer-Policy','no-referrer')
            self.send_header('X-Content-Type-Options','nosniff')
            self.send_header('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'")
            self.end_headers()
            if not head:
                self.wfile.write(body)
            print('Sent', mime, len(body), flush=True)

    with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as httpd:
        address = '127.0.0.1:' + str(httpd.server_port)
        print('http://' + address + root, flush=True)
        end = monotonic() + 60 * minutes
        httpd.timeout = 1
        while monotonic() < end:
            httpd.handle_request()


if __name__ == '__main__':
    args = argparse.ArgumentParser()
    args.add_argument('--minutes', type=int, default=10, choices=range(1,61))
    serve(args.parse_args().minutes)
