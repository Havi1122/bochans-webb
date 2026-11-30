#!/usr/bin/env python3
"""Tar fram bilderna till startsidans stad: en tuschteckning av Helsingborg, samma vy som foto, och en djupkarta.

    python3 -I brand/stad.py <linjemodell.pth> <djupmodell.onnx>

Källor (ingen av dem ligger i repot):
  foto          Unsplash photo-1671528256735-bfd3d7e1b2e5 (fri licens), hämtas till brand/hero-src/
  linjemodell   "informative drawings" (Chan m.fl. 2022, MIT), vikterna sk_model.pth från lllyasviel/Annotators
  djupmodell    Depth Anything V2 Small (Apache-2.0), onnx-community/depth-anything-v2-small, onnx/model.onnx
Kräver: opencv-python-headless, numpy, pillow, torch (cpu), onnxruntime.

Skriver till public/img/:
  stad-linje-{1000,1600,2000}.webp   teckningen (vit botten, tuschlinjer, svag lavering)
  stad-foto-{1000,1600,2000}.webp    fotot, ljusare och lite mättare så att färgen bär mot vitt.
                                     Alfakanalen är en landmask: genomskinligt där det är himmel eller öppet vatten,
                                     så att färgen aldrig lägger sig som en dimma ovanför husen.
  stad-djup.webp                     djup, ljust = nära kameran
Scenen är 2:1. Nålarnas lägen i src/App.jsx anges som andelar av den här bilden.
"""
import os
import sys
import urllib.request

import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC_DIR = os.path.join(HERE, "hero-src")
OUT = os.path.join(ROOT, "public", "img")
PHOTO = "https://images.unsplash.com/photo-1671528256735-bfd3d7e1b2e5?w=3200&q=92&fm=jpg"

W, H = 2000, 1000          # scenen
CROP_Y, CROP_H = 801, 1600  # rader ur originalet (3200 x 2401)
HORIZON = 0.25              # horisontens läge, andel av scenens höjd
LINE_W = 1700               # bredd som linjemodellen ritar i; lägre = färre och kraftigare streck
PAPER = (255, 255, 255)
INK = (0x15, 0x15, 0x14)
WASH = (0xCF, 0xCA, 0xC1)   # --c4
INK_K = 0.88                # hur mörk teckningen är som helhet; 1 = helsvart tusch


def sstep(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bgr(rgb):
    return np.array(rgb[::-1], np.float32) / 255.0


def source():
    os.makedirs(SRC_DIR, exist_ok=True)
    path = os.path.join(SRC_DIR, "src.jpg")
    if not os.path.exists(path):
        req = urllib.request.Request(PHOTO, headers={"User-Agent": "bochans-webb"})
        with urllib.request.urlopen(req, timeout=90) as r, open(path, "wb") as f:
            f.write(r.read())
    img = cv2.imread(path)
    assert img is not None and img.shape[1] == 3200, "oväntat källfoto"
    crop = img[CROP_Y:CROP_Y + CROP_H]
    return cv2.resize(crop, (W, H), interpolation=cv2.INTER_AREA)


# ---------- linjeteckning ----------
def lineart(photo, weights):
    import torch
    import torch.nn as nn

    norm = nn.InstanceNorm2d

    class Res(nn.Module):
        def __init__(self, n):
            super().__init__()
            self.conv_block = nn.Sequential(
                nn.ReflectionPad2d(1), nn.Conv2d(n, n, 3), norm(n), nn.ReLU(inplace=True),
                nn.ReflectionPad2d(1), nn.Conv2d(n, n, 3), norm(n))

        def forward(self, x):
            return x + self.conv_block(x)

    class Generator(nn.Module):
        def __init__(self, cin=3, cout=1, blocks=3):
            super().__init__()
            self.model0 = nn.Sequential(nn.ReflectionPad2d(3), nn.Conv2d(cin, 64, 7), norm(64), nn.ReLU(inplace=True))
            m1, i, o = [], 64, 128
            for _ in range(2):
                m1 += [nn.Conv2d(i, o, 3, stride=2, padding=1), norm(o), nn.ReLU(inplace=True)]
                i, o = o, o * 2
            self.model1 = nn.Sequential(*m1)
            self.model2 = nn.Sequential(*[Res(i) for _ in range(blocks)])
            m3, o = [], i // 2
            for _ in range(2):
                m3 += [nn.ConvTranspose2d(i, o, 3, stride=2, padding=1, output_padding=1), norm(o), nn.ReLU(inplace=True)]
                i, o = o, o // 2
            self.model3 = nn.Sequential(*m3)
            self.model4 = nn.Sequential(nn.ReflectionPad2d(3), nn.Conv2d(64, cout, 7), nn.Sigmoid())

        def forward(self, x):
            return self.model4(self.model3(self.model2(self.model1(self.model0(x)))))

    net = Generator()
    net.load_state_dict(torch.load(weights, map_location="cpu", weights_only=True))
    net.eval()
    lh = LINE_W // 2
    small = cv2.resize(photo, (LINE_W, lh), interpolation=cv2.INTER_AREA)
    pad = 64  # modellen stökar till ytterkanten, så rita lite utanför och skär bort det
    small = cv2.copyMakeBorder(small, pad, pad, pad, pad, cv2.BORDER_REFLECT_101)
    hh, ww = (small.shape[0] // 8) * 8, (small.shape[1] // 8) * 8
    small = small[:hh, :ww]
    x = torch.from_numpy(cv2.cvtColor(small, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0).permute(2, 0, 1)[None]
    with torch.no_grad():
        y = net(x)[0, 0].numpy()
    y = y[pad:pad + lh, pad:pad + LINE_W]
    return cv2.resize(y, (W, H), interpolation=cv2.INTER_LANCZOS4).clip(0, 1)  # 1 = papper


def ink_layer(photo, la):
    yy = np.linspace(0, 1, H, dtype=np.float32)[:, None] * np.ones((1, W), np.float32)
    lum = cv2.cvtColor(photo, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.0
    lifted = (np.power(lum, 0.62) * 255).astype(np.uint8)
    simp = cv2.edgePreservingFilter(cv2.cvtColor(lifted, cv2.COLOR_GRAY2BGR), flags=cv2.RECURS_FILTER, sigma_s=30, sigma_r=0.32)
    tone = cv2.GaussianBlur(cv2.cvtColor(simp, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.0, (0, 0), 2.0)

    sky = 1 - sstep(yy, HORIZON - 0.02, HORIZON + 0.004)
    far = 1 - sstep(yy, HORIZON, 0.62)            # 1 vid horisonten, 0 i förgrunden

    ink = np.clip((1 - la) * 1.28, 0, 1)
    ink = ink * (1.0 - 0.50 * far)                # luftperspektiv: staden långt bort ritas lättare

    # lavering: tre mjuka steg, bara i skuggor och mörka tak
    wash = np.zeros_like(tone)
    for edge, add in ((0.68, 0.10), (0.52, 0.16), (0.36, 0.16)):
        wash += add * (1 - sstep(tone, edge - 0.03, edge + 0.03))
    wash = wash * (1.0 - 0.65 * far) * (1 - sky)

    out = np.ones((H, W, 3), np.float32) * bgr(PAPER)
    out += (bgr(WASH) - out) * wash[..., None]
    out += (bgr(INK) - out) * ink[..., None]
    # teckningen tonar ut mot vitt i sidled, så att den aldrig slutar i en rak kant
    xx = np.linspace(0, 1, W, dtype=np.float32)[None, :, None]
    side = sstep(xx, 0.0, 0.06) * sstep(1 - xx, 0.0, 0.06)
    return (1 - (1 - out) * INK_K * side).clip(0, 1)


def photo_layer(photo):
    x = np.power(photo.astype(np.float32) / 255.0, 0.78)
    g = cv2.cvtColor(x, cv2.COLOR_BGR2GRAY)[..., None]
    return (g + (x - g) * 1.16).clip(0, 1)


def land_mask(ink):
    """1 där det finns stad, 0 på himmel och öppet vatten. Vattnet hittas som tomt papper som hänger ihop med sundet."""
    dark = 1 - cv2.cvtColor(ink, cv2.COLOR_BGR2GRAY)
    empty = (cv2.GaussianBlur(dark, (0, 0), 7.0) < 0.030).astype(np.uint8)
    empty = cv2.erode(empty, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))  # stäng smala läckor in mot land
    sea = np.zeros((H, W), np.uint8)
    for u, v in ((0.9, 0.30), (0.7, 0.29), (0.52, 0.262), (0.97, 0.36)):   # punkter som ligger i sundet
        x, y = int(u * W), int(v * H)
        if empty[y, x]:
            fill = np.zeros((H + 2, W + 2), np.uint8)
            cv2.floodFill(empty.copy(), fill, (x, y), 1)
            sea |= fill[1:-1, 1:-1]
    sea = cv2.dilate(sea, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
    sea[: int((HORIZON + 0.012) * H)] = 1
    return 1 - cv2.GaussianBlur(sea.astype(np.float32), (0, 0), 9.0)


def depth_layer(photo, model):
    import onnxruntime as ort

    sess = ort.InferenceSession(model, providers=["CPUExecutionProvider"])
    name = sess.get_inputs()[0].name
    iw, ih = 1036, 518
    rgb = cv2.cvtColor(cv2.resize(photo, (iw, ih), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
    rgb = (rgb - np.array([0.485, 0.456, 0.406], np.float32)) / np.array([0.229, 0.224, 0.225], np.float32)
    d = np.squeeze(sess.run(None, {name: rgb.transpose(2, 0, 1)[None]})[0]).astype(np.float32)
    d = (d - d.min()) / (d.max() - d.min() + 1e-9)
    d = cv2.resize(d, (512, 256), interpolation=cv2.INTER_AREA)
    return cv2.GaussianBlur(d, (0, 0), 1.6).clip(0, 1)


def save(arr, name, widths, quality, alpha=None):
    rgb = cv2.cvtColor((arr * 255).round().astype(np.uint8), cv2.COLOR_BGR2RGB)
    im = Image.fromarray(rgb)
    if alpha is not None:
        im.putalpha(Image.fromarray((alpha * 255).round().astype(np.uint8)))
    for w in widths:
        out = im if w == im.width else im.resize((w, round(w * im.height / im.width)), Image.LANCZOS)
        path = os.path.join(OUT, f"{name}-{w}.webp")
        out.save(path, "WEBP", quality=quality, method=6, alpha_quality=40)
        print(f"{os.path.relpath(path, ROOT):40s} {os.path.getsize(path) / 1024:6.0f} kB")


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    weights, depth_model = sys.argv[1:3]
    photo = source()
    la = lineart(photo, weights)
    ink = ink_layer(photo, la)
    save(ink, "stad-linje", (1000, 1600, 2000), 74)
    save(photo_layer(photo), "stad-foto", (1000, 1600, 2000), 72, alpha=land_mask(ink))
    d = depth_layer(photo, depth_model)
    path = os.path.join(OUT, "stad-djup.webp")
    Image.fromarray((d * 255).round().astype(np.uint8)).save(path, "WEBP", quality=92, method=6)
    print(f"{os.path.relpath(path, ROOT):40s} {os.path.getsize(path) / 1024:6.0f} kB")


if __name__ == "__main__":
    main()
