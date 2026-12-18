"""Local, disposable comparison of the three reading screens. Run from repo root."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]


class Preview(SimpleHTTPRequestHandler):
    def do_GET(self):
        if urlsplit(self.path).path != "/":
            return super().do_GET()
        html = (ROOT / "index.html").read_text()
        # The comparison uses only in-memory data. Never load the production auth module.
        html = re.sub(r'<script type="module" src="auth.js[^"]*"></script>', '', html)
        html = html.replace("</head>", """
        <script src="/tests/home-data.js"></script>
        <script src="/tests/setup.js"></script>
        <script>
          window.testDay=31; // Thursday, October 1 (day 4 of the church plan)
          const part={read:[0,1,2],log:[0,1,2].map(p=>({p,d:"2026-09-"+(28+p)}))};
          localStorage.setItem("ogonek-rv-year1",JSON.stringify({
            v:3,planChosen:true,nt:part,ot:part,xp:90,best:3
          }));
        </script></head>""")
        content = html.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)


if __name__ == "__main__":
    print("http://localhost:8001/tests/homes.html", flush=True)
    ThreadingHTTPServer(("127.0.0.1", 8001), Preview).serve_forever()
