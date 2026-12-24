"""Contours des lettres du titre, pour les dresser en volume dans la scène : public/modeles/lettres.json."""
import json, os
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.basePen import decomposeQuadraticSegment
ici = os.path.dirname(os.path.abspath(__file__))
f = TTFont(os.path.join(ici, "../public/polices/dela-gothic-one.woff2"))
g, c, u = f.getGlyphSet(), f.getBestCmap(), f["head"].unitsPerEm
out = {}
for ch in sorted(set("8 Américain")):
    p = DecomposingRecordingPen(g); g[c[ord(ch)]].draw(p)
    traits = []
    for op, a in p.value:
        # Une courbe TrueType enchaîne plusieurs points de contrôle : on la coupe en courbes simples.
        for pts in (decomposeQuadraticSegment(a) if op == "qCurveTo" else [a]):
            traits.append([op[0], *[round(v / u, 4) for pt in pts for v in pt]])
    out[ch] = {"avance": round(g[c[ord(ch)]].width / u, 4), "traits": traits}
json.dump(out, open(os.path.join(ici, "../public/modeles/lettres.json"), "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
huit = "".join({"m": "M", "l": "L", "q": "Q", "c": "Z"}[o] + " ".join(f"{v * (-60 if i % 2 else 60) + (71 if i % 2 else 0):.1f}" for i, v in enumerate(p)) for o, *p in out["8"]["traits"])
dx = 50 - out["8"]["avance"] * 30
open(os.path.join(ici, "../public/images/icone.svg"), "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="17" y="4" width="66" height="92" rx="11" fill="#fff" stroke="#000" stroke-width="6"/><path transform="translate({dx:.1f})" fill="#d5232b" d="{huit}"/></svg>')
print({k: (len(v["traits"]), sorted({t[0] for t in v["traits"]})) for k, v in out.items()})
