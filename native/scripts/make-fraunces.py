"""Cuts the static Fraunces instances in assets/fonts from Google Fonts' variable Fraunces (OFL), with the web's
"SOFT" 100 / "WONK" 0 (app/typography.css) at fixed optical sizes. Needs fonttools:
  python -m venv v && v/bin/pip install fonttools && v/bin/python make-fraunces.py <dir with Fraunces[...].ttf as Fraunces.ttf / Fraunces-Italic.ttf> ../assets/fonts
"""
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
src, out = sys.argv[1], sys.argv[2]
# (output name, source, wght, opsz, italic)
specs = [
  ("MuseFrauncesDisplay-Italic500", "Fraunces-Italic.ttf", 500, 32),
  ("MuseFrauncesDisplay-Italic400", "Fraunces-Italic.ttf", 400, 32),
  ("MuseFrauncesEditorial-500", "Fraunces.ttf", 500, 20),
  ("MuseFrauncesNumeric-620", "Fraunces.ttf", 620, 30),
  ("MuseFrauncesQuote-Italic400", "Fraunces-Italic.ttf", 400, 16),
]
for name, f, w, o in specs:
  font = TTFont(f"{src}/{f}")
  inst = instantiateVariableFont(font, {"wght": w, "opsz": o, "SOFT": 100, "WONK": 0})
  for rec in inst["name"].names:
    if rec.nameID in (1, 16): rec.string = name
    elif rec.nameID in (4,): rec.string = name
    elif rec.nameID == 6: rec.string = name
    elif rec.nameID in (2, 17): rec.string = "Regular"
  inst.save(f"{out}/{name}.ttf")
  print("wrote", name)
