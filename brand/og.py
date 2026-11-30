from playwright.sync_api import sync_playwright
NM = "/home/claude/bochans-web/node_modules/@fontsource"
icon = open("icon-rounded.svg").read()
html = f"""<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:"Inter Tight";font-weight:600;src:url(file://{NM}/inter-tight/files/inter-tight-latin-600-normal.woff2)}}
@font-face{{font-family:"Inter";font-weight:500;src:url(file://{NM}/inter/files/inter-latin-500-normal.woff2)}}
html,body{{margin:0;width:1200px;height:630px;background:#FBFAF8}}
.w{{display:flex;align-items:center;gap:64px;height:630px;padding:0 96px;box-sizing:border-box}}
.i svg{{width:260px;height:260px;display:block}}
h1{{font:600 120px/1 "Inter Tight";letter-spacing:-.045em;color:#121212;margin:0 0 18px}}
p{{font:500 42px/1.25 Inter;color:#55524C;margin:0 0 34px;letter-spacing:-.01em}}
.c{{display:flex;gap:14px}} .c span{{font:500 26px/1 Inter;padding:14px 22px;border-radius:999px}}
.a{{background:#121212;color:#fff}} .b{{border:2px solid #121212;color:#121212}}
.u{{position:absolute;right:96px;bottom:52px;font:500 26px Inter;color:#948D82}}
</style></head><body><div class="w"><div class="i">{icon}</div><div>
<h1>Bochans</h1><p>Lediga hyresrätter i Helsingborg,<br>och vilka du kan få.</p>
<div class="c"><span class="a">Du kvalar in</span><span class="b">Först till kvarn</span></div></div></div>
<div class="u">bochans.se</div></body></html>"""
open("/tmp/og.html", "w").write(html)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    pg = b.new_page(viewport={"width": 1200, "height": 630})
    pg.goto("file:///tmp/og.html"); pg.wait_for_timeout(400)
    pg.screenshot(path="/home/claude/bochans-web/public/og.png")
    b.close()
print("ok")
