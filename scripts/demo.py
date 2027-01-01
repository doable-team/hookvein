"""Records the demo from real runs: a webhook fails, the handler is fixed, the replay passes.

    pip install pillow fonttools brotli
    HOOKVEIN_RELAY=<relay> python scripts/demo.py <hookvein binary> [out.gif]

Every result shown is hookvein's real output. One step per screen: what happens, the command, the result.
"""
import io, os, pathlib, subprocess, sys, tempfile, time, urllib.error, urllib.request

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
BIN = os.path.abspath(sys.argv[1])
OUT = sys.argv[2] if len(sys.argv) > 2 else "demo.gif"
home, project = tempfile.mkdtemp(), tempfile.mkdtemp()
env = {**os.environ, "HOOKVEIN_HOME": home}

BUG, FIX = 'event["amout"]', 'event["amount"]'
HANDLER = """import http.server, json

class App(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        event = json.loads(self.rfile.read(int(self.headers["content-length"])))
        try:
            amount = event["amout"]
            self.send_response(200)
        except KeyError:
            self.send_response(500)
        self.end_headers()

    def log_message(self, *args):
        pass

http.server.HTTPServer(("127.0.0.1", 3000), App).serve_forever()
"""
procs = []


def start_app(source):
    pathlib.Path(project, "app.py").write_text(source)
    p = subprocess.Popen([sys.executable, "app.py"], cwd=project)
    procs.append(p)
    time.sleep(0.8)
    assert p.poll() is None, "the demo app did not start; is port 3000 in use?"
    return p


def hookvein(*args):
    return subprocess.run([BIN, *args], env=env, capture_output=True, text=True, check=True).stdout.strip()


try:
    app = start_app(HANDLER)
    listen = subprocess.Popen([BIN, "listen", "3000"], env=env, stderr=subprocess.PIPE, text=True)
    procs.append(listen)
    started = [listen.stderr.readline().rstrip() for _ in range(3)]
    try:
        urllib.request.urlopen(urllib.request.Request(started[0].split()[-1], data=b'{"event":"payment.captured","amount":49900}',
                                                      headers={"content-type": "application/json", "user-agent": "demo"}))
    except urllib.error.HTTPError:
        pass
    arrived = listen.stderr.readline().rstrip()
    body = hookvein("show", "1").split("Request body")[1].split("\n\nReply:")[0].split("\n", 1)[1].rstrip().split("\n")
    app.kill()
    app.wait()
    start_app(HANDLER.replace(BUG, FIX))
    replayed = hookvein("replay", "1")
    assert "500" in arrived and "  200  " in replayed, (arrived, replayed)
finally:
    for p in procs:
        p.kill()

# (title, label, command or None, result label, result lines, explanation, seconds)
STEPS = [
    ("get a public URL", "you run", "hookvein listen 3000", "result", started, "webhooks sent to this URL reach your app on port 3000", 4.5),
    ("a webhook arrives. your app fails", "hookvein prints", None, None, [arrived], "your app returned 500. hookvein saved the webhook as #1", 4.0),
    ("see what was sent", "you run", "hookvein show 1", "result: the request body", body, 'the field is called "amount"', 4.5),
    ("fix your code", "app.py", None, None, [f"- amount = {BUG}", f"+ amount = {FIX}"], "typo: \"amout\" should be \"amount\". then restart your app", 3.5),
    ("send the same webhook again", "you run", "hookvein replay 1", "result", [replayed], "fixed: your app returns 200. the replay is saved as #2", 5.5),
]

W, H, X = 1200, 620, 48
BG, PANEL, RED, LIGHT_RED = "#090909", "#161616", "#dc1f3a", "#ff4258"
WHITE, TEXT, GREY = "#ffffff", "#e6e6e6", "#a2a2a2"


def load(name, size):
    font = TTFont(ROOT / f"assets/fonts/{name}.woff2")
    font.flavor = None
    data = io.BytesIO()
    font.save(data)
    data.seek(0)
    return ImageFont.truetype(data, size)


head, label, mono = load("openmono-cond-500", 46), load("openmono-cond-500", 24), load("openmono-kinky-400", 26)


def result_line(draw, y, line):
    """One line of output, with the status code as a block and added or removed code coloured."""
    color = LIGHT_RED if line.startswith("- ") else WHITE if line.startswith("+ ") else TEXT
    for status, fill, ink in (("500", RED, BG), ("200", WHITE, BG)):
        at = line.find(f"  {status}  ")
        if at >= 0:
            before = line[:at + 2]
            draw.text((X + 24, y), before, font=mono, fill=color)
            x = X + 24 + mono.getlength(before)
            w = mono.getlength(status)
            draw.rectangle((x - 7, y - 3, x + w + 7, y + 37), fill=fill)
            draw.text((x, y), status, font=mono, fill=ink)
            draw.text((x + w, y), line[at + 2 + len(status):], font=mono, fill=color)
            return
    assert mono.getlength(line) < W - 2 * X - 48, f"too wide: {line}"
    draw.text((X + 24, y), line, font=mono, fill=color)


def frame(index, typed=None, done=True):
    title, what, command, result_label, lines, note, _ = STEPS[index]
    img = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(img)
    for i in range(len(STEPS)):
        x = X + i * 62
        draw.rectangle((x, 40, x + 50, 45), fill=RED if i <= index else "#333333")
    draw.text((X, 68), f"{index + 1}. {title}".upper(), font=head, fill=WHITE)
    y = 156
    draw.text((X, y), what.upper(), font=label, fill=GREY)
    y += 36
    if command:
        shown = command if typed is None else command[:typed]
        draw.rectangle((X, y, W - X, y + 68), fill=PANEL)
        draw.rectangle((X, y, X + 5, y + 68), fill=RED)
        draw.text((X + 24, y + 15), "$", font=mono, fill=LIGHT_RED)
        x = X + 24 + mono.getlength("$ ")
        draw.text((x, y + 15), shown, font=mono, fill=WHITE)
        if not done:
            x += mono.getlength(shown)
            draw.rectangle((x + 2, y + 16, x + 16, y + 50), fill=WHITE)
        y += 96
    if done:
        if result_label:
            draw.text((X, y), result_label.upper(), font=label, fill=GREY)
            y += 40
        else:
            y += 8
        for line in lines:
            result_line(draw, y, line)
            y += 44
        draw.text((X, H - 74), note, font=mono, fill=TEXT)
    return img


frames, times = [], []
for i, step in enumerate(STEPS):
    if step[2]:
        for n in range(0, len(step[2]) + 1, 3):
            frames.append(frame(i, n, False))
            times.append(90)
        frames.append(frame(i, None, False))
        times.append(450)
    frames.append(frame(i))
    times.append(int(step[6] * 1000))

# One palette for all frames, so colours do not shift.
sheet = Image.new("RGB", (W, H * len(STEPS)))
for i in range(len(STEPS)):
    sheet.paste(frame(i), (0, H * i))
palette = sheet.quantize(64, dither=Image.Dither.NONE)
frames = [f.quantize(palette=palette, dither=Image.Dither.NONE) for f in frames]
frames[0].save(OUT, save_all=True, append_images=frames[1:], duration=times, loop=0, optimize=False)
if os.environ.get("DEMO_SHEET"):
    sheet.save(os.environ["DEMO_SHEET"])
print(f"{OUT}: {sum(times) / 1000:.1f} s, {os.path.getsize(OUT) // 1024} KiB")
