# Loggan. Bokstäverna formas med typsnittets egna kerning och görs om till konturer (SVG-paths),
# så loggan ser likadan ut överallt utan att typsnittet behöver laddas på sajten.
import io, re
from pathlib import Path
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

def sajt(nyckel):
    """Ett värde ur src/sajt.mjs (namnet, adressen, accentfärgen), så att de bara står på ett ställe."""
    text = (Path(__file__).resolve().parent.parent / "src/sajt.mjs").read_text()
    return re.search(r'export const %s = "([^"]*)"' % nyckel, text).group(1)

NAMN, IKON, DOMAN = sajt("NAMN"), sajt("IKON"), sajt("DOMAN")
INK, PAPER = "#121212", "#FFFFFF"
DOT = DOT_DARK = sajt("ACC")   # sajtens accentfärg, samma på ljus och mörk botten

def num(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s

class Font:
    def __init__(self, path):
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

def mark(font, text, size=100, dot=True, dot_scale=1.0, dot_dx=0.0, tracking=0.0):
    """Text och (valfritt) en rund punkt på baslinjen där typsnittets punkt sitter.
    Ger (bokstäver som en path, punkt (cx, cy, r) eller None, bbox)."""
    glyphs = font.run(text + ("." if dot else ""), size, tracking=tracking)
    letters, circle = glyphs, None
    if dot:
        *letters, (_, _, pb) = glyphs
        r = (pb[2] - pb[0]) / 2 * dot_scale
        circle = ((pb[0] + pb[2]) / 2 + r * dot_dx, -r, r)
    d = "".join(g[1] for g in letters if g[1])
    boxes = [g[2] for g in letters if g[2]]
    x1 = min(b[0] for b in boxes); y1 = min(b[1] for b in boxes)
    x2 = max(b[2] for b in boxes); y2 = max(max(b[3] for b in boxes), 0)
    if circle:
        x2 = max(x2, circle[0] + circle[2])
    return d, circle, (x1, y1, x2, y2)

def _dot(circle, color):
    return f'<circle fill="{color}" cx="{num(circle[0])}" cy="{num(circle[1])}" r="{num(circle[2])}"/>' if circle else ""

def wordmark_svg(font, text=NAMN, ink=INK, dot_color=DOT, size=100, pad=0.04, **kw):
    d, circle, (x1, y1, x2, y2) = mark(font, text, size, **kw)
    p = size * pad
    vb = (x1 - p, y1 - p, x2 - x1 + 2 * p, y2 - y1 + 2 * p)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{" ".join(num(v) for v in vb)}">'
            f'<path fill="{ink}" d="{d}"/>{_dot(circle, dot_color)}</svg>'), vb

def icon_parts(font, text=IKON, fill=0.5, dy=0.0, dot_color=None, **kw):
    """Bokstäver och punkt placerade i en 100x100-ruta. fill = andel av rutans bredd."""
    d, circle, (x1, y1, x2, y2) = mark(font, text, 100, **kw)
    k = 100 * fill / (x2 - x1)
    tx = 50 - (x1 + x2) / 2 * k
    ty = 50 - (y1 + y2) / 2 * k + dy
    return d, circle, f"translate({num(tx)} {num(ty)}) scale({k:.4f})"

def icon_svg(font, text=IKON, bg=INK, ink=PAPER, dot_color=DOT, rx=22.5, full=False, scale=1.0, fill=0.5, dy=0.0, **kw):
    d, circle, t = icon_parts(font, text, fill, dy, **kw)
    rect = f'<rect width="100" height="100" fill="{bg}"/>' if full else f'<rect width="100" height="100" rx="{rx}" fill="{bg}"/>'
    outer = f"translate(50 50) scale({scale}) translate(-50 -50) " if scale != 1 else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">{rect}<g transform="{outer}{t}">'
            f'<path fill="{ink}" d="{d}"/>{_dot(circle, dot_color)}</g></svg>')
