#!/usr/bin/env python3
"""Subset the display's fonts and write them into dist/mitsubishi-climate-card.js.

Needs: pip install fonttools brotli
Usage: python3 tools/embed-fonts.py Inter-300.ttf Inter-600.ttf Nunito-600.ttf Nunito-700.ttf
(static instances, e.g. from the font folder ESPHome makes for mitsubishi-climate-display)
"""

import base64
import io
import pathlib
import re
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

CARD = pathlib.Path(__file__).resolve().parent.parent / "dist/mitsubishi-climate-card.js"
DIGITS = " 0123456789,.–−°CF"
TEXT = "".join(map(chr, range(32, 127))) + "ÄÖÜäöüßéè·–…°−„“”"
FONTS = [("MCC Inter", "300", DIGITS), ("MCC Inter", "600", DIGITS), ("MCC Nunito", "600", TEXT), ("MCC Nunito", "700", TEXT)]

lines = []
for path, (family, weight, text) in zip(sys.argv[1:5], FONTS, strict=True):
    font = TTFont(path)
    opts = subset.Options(layout_features=["kern"], hinting=False)
    s = subset.Subsetter(opts)
    s.populate(text=text)
    s.subset(font)
    font.flavor = "woff2"
    out = io.BytesIO()
    font.save(out)
    data = base64.b64encode(out.getvalue()).decode()
    lines.append(f'  {{ family: "{family}", weight: "{weight}", data: "{data}" }},')
    print(family, weight, len(out.getvalue()), "bytes")

src = CARD.read_text()
new, n = re.subn(r"const FONTS = \[.*?\];", "const FONTS = [\n" + "\n".join(lines) + "\n];", src, flags=re.S)
assert n == 1
CARD.write_text(new)
