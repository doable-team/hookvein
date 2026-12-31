"""Records the demo from real runs: a webhook fails, the handler is fixed, the replay passes.

    pip install pillow
    python scripts/demo.py <hookvein binary> [out.gif]     # needs a relay at HOOKVEIN_RELAY
"""
import os, subprocess, sys, tempfile, time, urllib.error, urllib.request

from PIL import Image, ImageDraw, ImageFont

BIN = os.path.abspath(sys.argv[1])
OUT = sys.argv[2] if len(sys.argv) > 2 else "docs-demo.gif"
home, project = tempfile.mkdtemp(), tempfile.mkdtemp()
env = {**os.environ, "HOOKVEIN_HOME": home}

HANDLER = """import http.server, json

class App(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        event = json.loads(self.rfile.read(int(self.headers["content-length"])))
        try:
            rupees = event["amount_inr"] / 100
            self.send_response(200)
        except KeyError:
            self.send_response(500)
        self.end_headers()

    def log_message(self, *args):
        pass

http.server.HTTPServer(("127.0.0.1", 8821), App).serve_forever()
"""
with open(f"{project}/app.py", "w") as f:
    f.write(HANDLER)

procs = []


def start_app():
    p = subprocess.Popen([sys.executable, "app.py"], cwd=project)
    procs.append(p)
    time.sleep(0.7)
    return p


def hookvein(*args):
    return subprocess.run([BIN, *args], env=env, capture_output=True, text=True, check=True).stdout.strip()


screens, lines = [], []


def show(text, color="fg", hold=1.0):
    for line in text.split("\n"):
        lines.append((line, color))
    screens.append((list(lines), hold))


try:
    app = start_app()
    listen = subprocess.Popen([BIN, "listen", "8821"], env=env, stderr=subprocess.PIPE, text=True)
    procs.append(listen)
    head = [listen.stderr.readline().rstrip() for _ in range(3)]
    url = head[0].split()[-1]
    show("$ hookvein listen 8821", "cmd", 0.6)
    show("\n".join(head), hold=1.4)
    try:
        urllib.request.urlopen(urllib.request.Request(url, data=b'{"event":"payment.captured","amount":49900}',
                                                      headers={"content-type": "application/json", "user-agent": "demo"}))
    except urllib.error.HTTPError:
        pass
    show(listen.stderr.readline().rstrip(), "bad", 1.6)

    show("\n$ hookvein show 1", "cmd", 0.4)
    body = hookvein("show", "1").split("Request body")[1].split("\nReply:")[0]
    show("Request body" + body.rstrip(), hold=2.0)

    show("\n# the field is called amount, not amount_inr", "dim", 0.8)
    show("$ sed -i 's/\"amount_inr\"/\"amount\"/' app.py", "cmd", 1.0)
    app.kill()
    app.wait()
    with open(f"{project}/app.py", "w") as f:
        f.write(HANDLER.replace('"amount_inr"', '"amount"'))
    start_app()

    show("\n$ hookvein replay 1", "cmd", 0.6)
    result = hookvein("replay", "1")
    show(result, "good", 3.5)
    assert "  200  " in result, result
finally:
    for p in procs:
        p.kill()

font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", 17)
colors = {"fg": "#c9d1d9", "cmd": "#ffffff", "bad": "#ff7b72", "good": "#7ee787", "dim": "#8b949e"}
rows = max(len(s) for s, _ in screens)
frames = []
for screen, _ in screens:
    img = Image.new("RGB", (900, 40 + 24 * rows), "#0d1117")
    draw = ImageDraw.Draw(img)
    for i, (line, color) in enumerate(screen):
        draw.text((24, 20 + 24 * i), line[:84], font=font, fill=colors[color])
    frames.append(img)
frames[0].save(OUT, save_all=True, append_images=frames[1:], duration=[int(h * 1000) for _, h in screens], loop=0, optimize=True)
print(f"{OUT}: {sum(h for _, h in screens):.1f} s, {os.path.getsize(OUT) // 1024} KiB")
