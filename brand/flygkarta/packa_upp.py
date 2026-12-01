"""packa_upp.py: tar emot zip-filerna från verktyget (public/verktyg/flygkarta/) och lägger kartrutorna i public/flyg/.

    python3 -I brand/flygkarta/packa_upp.py <mapp att packa upp i> <zip> [<zip> ...]

Filerna kommer utifrån, så de kontrolleras innan något kopieras: bara de namn verktyget skriver släpps igenom,
varje ruta ska vara en WebP-bild av rätt storlek, och allt som står i index.json ska finnas med.
"""
import json, os, re, shutil, struct, sys, zipfile

HAR = os.path.dirname(os.path.abspath(__file__)); ROT = os.path.dirname(os.path.dirname(HAR))
UT = os.path.join(ROT, "public", "flyg")
NAMN = re.compile(r"^(index\.json|[tf]/[0-9]/[0-9]{1,5}_[0-9]{1,5}\.webp)$")

def webpstorlek(b):
    # Bredd och höjd ur en WebP-fil (VP8, VP8L eller VP8X), utan att avkoda bilden.
    if len(b) < 30 or b[:4] != b"RIFF" or b[8:12] != b"WEBP": return None
    typ = b[12:16]
    if typ == b"VP8 ": return struct.unpack("<HH", b[26:30])[0] & 0x3FFF, struct.unpack("<HH", b[26:30])[1] & 0x3FFF
    if typ == b"VP8L": v = struct.unpack("<I", b[21:25])[0]; return (v & 0x3FFF) + 1, ((v >> 14) & 0x3FFF) + 1
    if typ == b"VP8X": return int.from_bytes(b[24:27], "little") + 1, int.from_bytes(b[27:30], "little") + 1
    return None

def main():
    arbete, zippar = sys.argv[1], sys.argv[2:]
    if not zippar: sys.exit(__doc__)
    if os.path.exists(arbete) and os.listdir(arbete): sys.exit(f"{arbete} ska vara en tom mapp")
    os.makedirs(arbete, exist_ok=True)
    index, antal, byte = None, 0, 0
    for z in zippar:
        with zipfile.ZipFile(z) as f:
            if f.testzip() is not None: sys.exit(f"{z} är skadad")
            for info in f.infolist():
                if not NAMN.match(info.filename): sys.exit(f"{z}: oväntat filnamn {info.filename!r}")
                if info.file_size > 400_000: sys.exit(f"{z}: {info.filename} är orimligt stor ({info.file_size} byte)")
                data = f.read(info)
                if info.filename == "index.json": index = json.loads(data); continue
                mal = os.path.join(arbete, info.filename); os.makedirs(os.path.dirname(mal), exist_ok=True)
                with open(mal, "wb") as ut: ut.write(data)
                antal += 1; byte += len(data)
    if not index: sys.exit("index.json saknas (den ligger i den första zip-filen)")
    R = index["ruta"]; saknas = fel = 0; per = {}
    for lag in ("t", "f"):
        for z, lista in index[lag].items():
            for x, y in lista:
                fil = os.path.join(arbete, lag, str(z), f"{x}_{y}.webp")
                if not os.path.exists(fil): saknas += 1; continue
                with open(fil, "rb") as f: st = webpstorlek(f.read(40))
                if st != (R, R): fel += 1
            per[f"{lag}{z}"] = len(lista)
    if saknas or fel: sys.exit(f"{saknas} rutor saknas och {fel} har fel storlek eller format. Inget är kopierat.")
    if antal != sum(per.values()): sys.exit(f"zip-filerna har {antal} rutor men index.json räknar upp {sum(per.values())}. Inget är kopierat.")
    shutil.rmtree(UT, ignore_errors=True); shutil.copytree(arbete, UT)
    with open(os.path.join(UT, "index.json"), "w") as f: json.dump(index, f, separators=(",", ":"))
    print(f"{antal} rutor, {byte / 1048576:.1f} MB, i public/flyg/. Per nivå: {per}. Rutstorlek {R}, origo {index['origo']}, verktygets version {index.get('version')}.")

if __name__ == "__main__": main()
