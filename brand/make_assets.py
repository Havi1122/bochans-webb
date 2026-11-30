# Ritar om allt som bär loggan: React-komponenten, ikoner, favicon och manifest.
# Kör från projektroten:  python3 brand/make_assets.py   (kräver rsvg-convert, fonttools, uharfbuzz, brotli, pillow)
import json, subprocess, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from PIL import Image
from logo import Font, mark, wordmark_svg, icon_svg, icon_parts, num, INK, PAPER, DOT, DOT_DARK, NAMN, IKON

# Loggans utseende: namnet i Inter Tight ExtraBold med en punkt ("Lediq."), appikonen är de två första bokstäverna ("Le.")
FONT = "node_modules/@fontsource/inter-tight/files/inter-tight-latin-800-normal.woff2"
STYLE = dict(tracking=-0.02)
ICON = dict(text=IKON, fill=0.66, dot_color=DOT_DARK, **STYLE)

ROOT = Path(__file__).resolve().parent.parent
P, B = ROOT / "public", ROOT / "brand"
f = Font(str(ROOT / FONT))

def png(svg, path, size):
    subprocess.run(["rsvg-convert", "-w", str(size), "-h", str(size), "-o", str(path)], input=svg.encode(), check=True)

# 1) React-komponenter
d, (cx, cy, r), (x1, y1, x2, y2) = mark(f, NAMN, 100, **STYLE)
pad = 1.5
# Rutan slutar vid baslinjen (y = 0). En svans under den (q, g, p) hänger nedanför rutan, som i vanlig text,
# så att loggan linjerar efter bokstävernas höjd och inte efter svansen. .wordmark har overflow:visible.
vb = " ".join(num(v) for v in (x1 - pad, y1 - pad, x2 - x1 + 2 * pad, -y1 + 2 * pad))
ratio = (x2 - x1 + 2 * pad) / (-y1 + 2 * pad)
id_, (icx, icy, ir), it = icon_parts(f, **ICON)
(ROOT / "src/brand.jsx").write_text(f"""// Skapad av brand/make_assets.py – ändra där, inte här.
const DOT = "{DOT}";       // punkten på ljus botten
const DOT_DARK = "{DOT_DARK}";  // punkten på mörk botten

// "{NAMN}." – bokstäverna får textfärgen (currentColor), punkten har accentfärgen. dark = loggan står på mörk botten.
// height är bokstävernas höjd: rutan slutar vid baslinjen och en svans (q) hänger nedanför, som i vanlig text.
export function Wordmark({{ height = 28, title = "{NAMN}", className = "wordmark", dark = false }}) {{
  return (
    <svg className={{className}} viewBox="{vb}" height={{height}} width={{Math.round(height * {ratio:.4f})}} role="img" aria-label={{title}}>
      <path fill="currentColor" d="{d}" />
      <circle fill={{dark ? DOT_DARK : DOT}} cx="{num(cx)}" cy="{num(cy)}" r="{num(r)}" />
    </svg>
  );
}}

// Appikonen "{IKON}."
export function AppIcon({{ size = 36, className = "mark" }}) {{
  return (
    <svg className={{className}} width={{size}} height={{size}} viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" rx="22.5" fill="{INK}" />
      <g transform="{it}">
        <path fill="{PAPER}" d="{id_}" />
        <circle fill={{DOT_DARK}} cx="{num(icx)}" cy="{num(icy)}" r="{num(ir)}" />
      </g>
    </svg>
  );
}}
""")

# 2) Logga som filer
(B / "wordmark.svg").write_text(wordmark_svg(f, **STYLE)[0])
(B / "wordmark-vit.svg").write_text(wordmark_svg(f, ink=PAPER, dot_color=DOT_DARK, **STYLE)[0])
(B / "icon-master.svg").write_text(icon_svg(f, full=True, **ICON))      # fyrkantig: iOS/Android rundar själva
(B / "icon-rounded.svg").write_text(icon_svg(f, **ICON))
png(icon_svg(f, full=True, **ICON), "/tmp/i1024.png", 1024)
Image.open("/tmp/i1024.png").convert("RGB").save(B / "icon-1024.png")   # App Store vill inte ha genomskinlighet

# 3) Webbikoner
(P / "favicon.svg").write_text(icon_svg(f, **ICON))
png(icon_svg(f, full=True, **ICON), "/tmp/ati.png", 180); Image.open("/tmp/ati.png").convert("RGB").save(P / "apple-touch-icon.png")
png(icon_svg(f, **ICON), P / "icon-192.png", 192)
png(icon_svg(f, **ICON), P / "icon-512.png", 512)
png(icon_svg(f, full=True, scale=0.84, **ICON), P / "icon-maskable-512.png", 512)
frames = []
for s, fill in ((16, 0.78), (32, 0.72), (48, 0.69)):   # lite större bokstäver i de minsta storlekarna
    png(icon_svg(f, **{**ICON, "fill": fill}), f"/tmp/fav{s}.png", s); frames.append(Image.open(f"/tmp/fav{s}.png").convert("RGBA"))
frames[2].save(P / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)], append_images=frames[:2])
man = {"name": NAMN, "short_name": NAMN, "description": "Lediga hyresrätter i Helsingborg, och vilka du kan få.",
       "lang": "sv", "start_url": "./", "scope": "./", "display": "standalone",
       "background_color": "#FFFFFF", "theme_color": "#FFFFFF",
       "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
                 {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"},
                 {"src": "icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}
(P / "site.webmanifest").write_text(json.dumps(man, ensure_ascii=False, indent=1) + "\n")
print("klart:", ", ".join(sorted(p.name for p in P.iterdir())))
