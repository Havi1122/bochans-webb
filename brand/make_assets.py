import io, json
from icon import svg, png
from PIL import Image
P = "/home/claude/bochans-web/public/"
B = "/home/claude/bochans-web/brand/"
open(B+"icon-master.svg", "w").write(svg(full=True))          # fyrkantig, utan rundning (iOS/Android rundar själva)
open(B+"icon-rounded.svg", "w").write(svg())
open(P+"favicon.svg", "w").write(svg())
png(svg(full=True), B+"icon-1024-alpha.png", 1024)
Image.open(B+"icon-1024-alpha.png").convert("RGB").save(B+"icon-1024.png")   # App Store vill inte ha genomskinlighet
png(svg(full=True), "/tmp/ati.png", 180); Image.open("/tmp/ati.png").convert("RGB").save(P+"apple-touch-icon.png")
png(svg(), P+"icon-192.png", 192)
png(svg(), P+"icon-512.png", 512)
png(svg(full=True, scale=0.86), P+"icon-maskable-512.png", 512)
ims = []
for s in (16, 32, 48):
    png(svg(), f"/tmp/fav{s}.png", s); ims.append(Image.open(f"/tmp/fav{s}.png").convert("RGBA"))
ims[2].save(P+"favicon.ico", sizes=[(16,16),(32,32),(48,48)], append_images=ims[:2])
man = {"name": "Bochans", "short_name": "Bochans", "description": "Alla lediga hyresrätter i Helsingborg, och vilka du kan få.",
       "lang": "sv", "start_url": "./", "scope": "./", "display": "standalone",
       "background_color": "#FFFFFF", "theme_color": "#FFFFFF",
       "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
                 {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"},
                 {"src": "icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}
open(P+"site.webmanifest", "w").write(json.dumps(man, ensure_ascii=False, indent=1))
print("ok")
