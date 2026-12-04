#!/usr/bin/env python3
"""Regenerates the codec fixtures in this folder (needs ImageMagick 7 with
JPEG XL, OpenJPEG and libtiff, and Pillow).

- One small image per format and pixel layout, and expected.json: the size,
  layout and SHA-256 of the samples as ImageMagick (libjxl, OpenJPEG,
  libtiff) decodes them. The WasmCodecs tests and the cargo tests compare
  OpenSeadragon's decoders with these.
- corrupt.*: a valid header followed by garbage, for the error paths.
- pyramid.png cut into one Deep Zoom pyramid per format (pyramid-<ext>.dzi),
  for the viewer tests and test/demo/wasm-codecs.html.

Run from anywhere: python3 test/data/codecs/make-fixtures.py
"""
import hashlib
import json
import os
import shutil
import subprocess
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))


def magick(*args):
    subprocess.run(["magick", *args], check=True, cwd=HERE)


def raw(path, layout, depth):
    out = subprocess.run(["magick", path, "-depth", str(depth), "-endian", "LSB", layout + ":-"],
                         check=True, cwd=HERE, capture_output=True).stdout
    return out


def source_images():
    # An RGBA test card: gradients, primaries, a transparent corner.
    img = Image.new("RGBA", (64, 48))
    px = img.load()
    for y in range(48):
        for x in range(64):
            px[x, y] = (x * 4, y * 5, (x + y) * 2 % 256, 255 if x < 48 or y < 32 else (x * 7) % 256)
    d = ImageDraw.Draw(img)
    d.rectangle([4, 4, 14, 14], fill=(255, 0, 0, 255))
    d.rectangle([18, 4, 28, 14], fill=(0, 255, 0, 255))
    d.rectangle([32, 4, 42, 14], fill=(0, 0, 255, 255))
    img.save(os.path.join(HERE, "src-rgba.png"))
    img.convert("RGB").save(os.path.join(HERE, "src-rgb.png"))
    img.convert("L").save(os.path.join(HERE, "src-grey.png"))


FIXTURES = [
    # file, source, extra magick args, channels, bit depth
    ("rgb8.jxl", "src-rgb.png", ["-quality", "100"], 3, 8),
    ("rgba8.jxl", "src-rgba.png", ["-quality", "100"], 4, 8),
    ("grey8.jxl", "src-grey.png", ["-quality", "100"], 1, 8),
    ("rgb8.jp2", "src-rgb.png", ["-quality", "0"], 3, 8),
    ("rgba8.jp2", "src-rgba.png", ["-quality", "0"], 4, 8),
    ("grey8.jp2", "src-grey.png", ["-quality", "0"], 1, 8),
    ("rgb8.tif", "src-rgb.png", ["-compress", "Zip"], 3, 8),
    ("rgba8.tif", "src-rgba.png", ["-compress", "LZW"], 4, 8),
    ("grey16.tif", None, ["-compress", "LZW"], 1, 16),
    ("rgb16.tif", None, ["-compress", "None"], 3, 16),
]
LAYOUT = {1: "gray", 3: "rgb", 4: "rgba"}


def fixtures():
    expected = {}
    for name, source, args, channels, depth in FIXTURES:
        if source:
            magick(source, *args, "-depth", str(depth), name)
        elif name.startswith("grey16"):
            magick("-size", "64x48", "-depth", "16", "gradient:black-white", "-colorspace", "Gray",
                   *args, "-define", "tiff:alpha=unspecified", name)
        else:
            magick("-size", "64x48", "-depth", "16", "gradient:#000010-#FFEEDD", "-type", "TrueColor",
                   *args, name)
        samples = raw(name, LAYOUT[channels], depth)
        assert len(samples) == 64 * 48 * channels * depth // 8, (name, len(samples))
        expected[name] = {"width": 64, "height": 48, "channels": channels, "bitDepth": depth,
                          "sha256": hashlib.sha256(samples).hexdigest()}
    with open(os.path.join(HERE, "expected.json"), "w") as f:
        json.dump(expected, f, indent=4, sort_keys=True)
        f.write("\n")
    for ext in ("jxl", "jp2", "tif"):
        good = open(os.path.join(HERE, "rgb8." + ext), "rb").read()
        with open(os.path.join(HERE, "corrupt." + ext), "wb") as f:
            f.write(good[:24] + bytes((i * 37) % 251 for i in range(200)))


def pyramid():
    # 600 x 400 card with a grid and labels: 3 x 2 tiles of 256 at full size.
    img = Image.new("RGB", (600, 400), (240, 240, 235))
    d = ImageDraw.Draw(img)
    for x in range(0, 600, 50):
        d.line([x, 0, x, 400], fill=(180, 180, 200))
    for y in range(0, 400, 50):
        d.line([0, y, 600, y], fill=(180, 180, 200))
    d.ellipse([150, 50, 450, 350], outline=(200, 40, 40), width=8)
    d.rectangle([20, 20, 120, 120], fill=(30, 120, 200))
    d.text((260, 190), "OpenSeadragon", fill=(0, 0, 0))
    img.save(os.path.join(HERE, "pyramid.png"))
    tile = 256
    for ext, args in (("jxl", ["-quality", "90"]), ("jp2", ["-quality", "40"]), ("tif", ["-compress", "LZW"])):
        root = os.path.join(HERE, "pyramid-" + ext + "_files")
        shutil.rmtree(root, ignore_errors=True)
        w, h = img.size
        # Deep Zoom: the top level is ceil(log2(max side)); each level halves.
        top = (max(w, h) - 1).bit_length()
        for level in range(top, -1, -1):
            scale = 2 ** (top - level)
            lw, lh = max(1, -(-w // scale)), max(1, -(-h // scale))
            scaled = img.resize((lw, lh), Image.LANCZOS)
            os.makedirs(os.path.join(root, str(level)))
            for ty in range(-(-lh // tile)):
                for tx in range(-(-lw // tile)):
                    box = (tx * tile, ty * tile, min(lw, (tx + 1) * tile), min(lh, (ty + 1) * tile))
                    part = os.path.join(root, str(level), "%d_%d.png" % (tx, ty))
                    scaled.crop(box).save(part)
                    target = part[:-4] + "." + ext
                    extra = ["-depth", "16"] if ext == "tif" else []
                    magick(part, *args, *extra, target)
                    os.remove(part)
        with open(os.path.join(HERE, "pyramid-" + ext + ".dzi"), "w") as f:
            f.write('<?xml version="1.0" encoding="UTF-8"?><Image TileSize="%d" Overlap="0" Format="%s" '
                    'xmlns="http://schemas.microsoft.com/deepzoom/2008"><Size Width="%d" Height="%d"/></Image>'
                    % (tile, ext, w, h))


if __name__ == "__main__":
    source_images()
    fixtures()
    pyramid()
