# Delningsbilden (1200x630) som syns när någon delar sajten. Kör från projektroten: python3 brand/og.py
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from logo import DOT, DOMAN
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent
NM = ROOT / "node_modules/@fontsource"
icon = (ROOT / "brand/icon-rounded.svg").read_text()
word = (ROOT / "brand/wordmark.svg").read_text()
html = f"""<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:"Inter";font-weight:500;src:url(file://{NM}/inter/files/inter-latin-500-normal.woff2)}}
html,body{{margin:0;width:1200px;height:630px;background:#FBFAF8}}
.w{{display:flex;align-items:center;gap:72px;height:630px;padding:0 100px;box-sizing:border-box}}
.i svg{{width:250px;height:250px;display:block;border-radius:56px;box-shadow:0 30px 60px -28px rgba(0,0,0,.45)}}
.t svg{{height:96px;width:auto;display:block;margin:0 0 30px -6px}}
p{{font:500 40px/1.28 Inter;color:#55524C;margin:0 0 34px;letter-spacing:-.012em}}
.c{{display:flex;gap:14px}} .c span{{font:500 25px/1 Inter;padding:14px 22px;border-radius:999px}}
.a{{background:{DOT};color:#121212}} .b{{border:2px solid #121212;color:#121212}}
.u{{position:absolute;right:100px;bottom:50px;font:500 25px Inter;color:#948D82}}
</style></head><body><div class="w"><div class="i">{icon}</div><div class="t">{word}
<p>Lediga hyresrätter i Helsingborg,<br>och vilka du kan få.</p>
<div class="c"><span class="a">Du kvalar in</span><span class="b">Utan kö</span></div></div></div>
<div class="u">{DOMAN}</div></body></html>"""
Path("/tmp/og.html").write_text(html)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    pg = b.new_page(viewport={"width": 1200, "height": 630})
    pg.goto("file:///tmp/og.html"); pg.wait_for_timeout(500)
    pg.screenshot(path=str(ROOT / "public/og.png"))
    b.close()
print("og.png klar")
