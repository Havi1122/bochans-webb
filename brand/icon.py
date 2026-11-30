# Bochans app-ikon: b:ets stam bär taket, o:et är det tända fönstret.
import subprocess

def svg(r=11, sw=8.5, g=5, B=77, E=47, P=24, bg="#121212", fg="#FFFFFF", o="#F2C46B", rx=26, scale=1.0, full=False):
    span = 4*r + sw + g
    L = 50 - span/2; R = 50 + span/2
    t = f"translate(50 50) scale({scale}) translate(-50 -50)"
    bgel = f'<rect width="100" height="100" fill="{bg}"/>' if full else f'<rect width="100" height="100" rx="{rx}" fill="{bg}"/>'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">{bgel}'
            f'<g transform="{t}" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="{sw}">'
            f'<path d="M{L:g} {B}V{E}L50 {P}L{R:g} {E}" stroke="{fg}"/>'
            f'<circle cx="{L+r:g}" cy="{B-r}" r="{r}" stroke="{fg}"/>'
            f'<circle cx="{R-r:g}" cy="{B-r}" r="{r}" stroke="{o}"/></g></svg>')

def png(svg_text, path, size):
    subprocess.run(["rsvg-convert", "-w", str(size), "-h", str(size), "-o", path], input=svg_text.encode(), check=True)
