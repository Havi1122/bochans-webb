# Bochans logga: "bochans." i kursiv serif (Instrument Serif Italic) med en rund punkt i färg.
# Bokstäverna görs om till konturer, så loggan ser likadan ut överallt utan att typsnittet laddas.
import io
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

INK, PAPER, DOT = "#121212", "#FFFFFF", "#F2A93B"
FONT = "node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2"

def num(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s

class Font:
    def __init__(self, path=FONT):
        tt = TTFont(path); tt.flavor = None
        buf = io.BytesIO(); tt.save(buf)
        self.tt = TTFont(io.BytesIO(buf.getvalue()))
        self.hb = hb.Font(hb.Face(hb.Blob(buf.getvalue())))
        self.upm = self.tt["head"].unitsPerEm
        self.gs = self.tt.getGlyphSet()
        self.order = self.tt.getGlyphOrder()

    def run(self, text, size, x0=0.0, base=0.0, tracking=0.0):
        """Formar texten. Ger [(glyfnamn, path-d, bbox)] i slutliga koordinater, baslinjen på y=base."""
        b = hb.Buffer(); b.add_str(text); b.guess_segment_properties()
        hb.shape(self.hb, b, {"kern": True, "liga": False})
        s, x, out = size / self.upm, 0, []
        for info, pos in zip(b.glyph_infos, b.glyph_positions):
            name = self.order[info.codepoint]
            t = (s, 0, 0, -s, x0 + (x + pos.x_offset) * s, base - pos.y_offset * s)
            sp = SVGPathPen(self.gs, ntos=num); self.gs[name].draw(TransformPen(sp, t))
            bp = BoundsPen(self.gs); self.gs[name].draw(TransformPen(bp, t))
            out.append((name, sp.getCommands(), bp.bounds))
            x += pos.x_advance + tracking * self.upm
        return out

def mark(font, text, size=100, dot_scale=1.6, tracking=0.0):
    """Text + rund punkt. Ger (bokstäver som en path, punkt (cx, cy, r), bbox)."""
    glyphs = font.run(text + ".", size, tracking=tracking)
    *letters, (_, _, pb) = glyphs
    d = "".join(g[1] for g in letters if g[1])
    boxes = [g[2] for g in letters if g[2]]
    r = (pb[2] - pb[0]) / 2 * dot_scale
    cx = (pb[0] + pb[2]) / 2 + r * 0.35
    cy = -r                          # vilar på baslinjen
    x1 = min(b[0] for b in boxes); y1 = min(b[1] for b in boxes)
    x2 = max(max(b[2] for b in boxes), cx + r); y2 = max(max(b[3] for b in boxes), 0)
    return d, (cx, cy, r), (x1, y1, x2, y2)

def wordmark_svg(font, ink=INK, dot=DOT, size=100, pad=0.04):
    d, (cx, cy, r), (x1, y1, x2, y2) = mark(font, "bochans", size)
    p = size * pad
    vb = (x1 - p, y1 - p, x2 - x1 + 2 * p, y2 - y1 + 2 * p)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{" ".join(num(v) for v in vb)}">'
            f'<path fill="{ink}" d="{d}"/><circle fill="{dot}" cx="{num(cx)}" cy="{num(cy)}" r="{num(r)}"/></svg>'), vb

def icon_parts(font, text="bo", fill=0.62, dot_scale=1.6):
    """Bokstäver och punkt placerade i en 100x100-ruta."""
    d, (cx, cy, r), (x1, y1, x2, y2) = mark(font, text, 100, dot_scale)
    k = 100 * fill / (x2 - x1)
    tx = 50 - (x1 + x2) / 2 * k
    ty = 50 - (y1 + y2) / 2 * k + 1.5   # lite ner: punkten och x-höjden bär tyngden
    return d, (cx, cy, r), f"translate({num(tx)} {num(ty)}) scale({k:.4f})"

def icon_svg(font, text="bo", bg=INK, ink=PAPER, dot=DOT, rx=22.5, full=False, fill=0.62, scale=1.0):
    d, (cx, cy, r), t = icon_parts(font, text, fill)
    rect = f'<rect width="100" height="100" fill="{bg}"/>' if full else f'<rect width="100" height="100" rx="{rx}" fill="{bg}"/>'
    outer = f"translate(50 50) scale({scale}) translate(-50 -50) " if scale != 1 else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">{rect}<g transform="{outer}{t}">'
            f'<path fill="{ink}" d="{d}"/><circle fill="{dot}" cx="{num(cx)}" cy="{num(cy)}" r="{num(r)}"/></g></svg>')
