#!/usr/bin/env python3
"""Prépare les images du prototype (jeu/img/) à partir de art/ : portraits carrés, fonds allégés, logo détouré.

    python3 outils/preparer_images_jeu.py          (tout)
    python3 outils/preparer_images_jeu.py poses    (seulement les poses des souris, jeu/img/poses/)
"""
from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFilter

RACINE = Path(__file__).resolve().parent.parent
ART, SORTIE = RACINE / "art", RACINE / "jeu" / "img"
# hauteur du centre de la tête, en fraction de la hauteur de l'image
HEROS = {"kiko_ninja": .33, "taro_sumo": .32, "yuzu_cheffe": .32, "bo_vagabond": .41, "goda_sage": .35, "momo_the": .34}

SORTIE.mkdir(parents=True, exist_ok=True)

# poses des souris (art/<héros>_<pose>.webp, carrées) : portrait rond centré sur le haut du corps
POSES = ["reflechit", "content", "aie", "victoire", "defaite"]
(SORTIE / "poses").mkdir(exist_ok=True)
for h in HEROS:
    for pose in POSES:
        src = ART / f"{h}_{pose}.webp"
        if not src.exists():
            print("pose manquante :", src.name)
            continue
        im = Image.open(src).convert("RGB")
        w = im.width
        cote = int(w * 0.78)
        x0 = (w - cote) // 2
        im.crop((x0, 0, x0 + cote, cote)).resize((256, 256), Image.LANCZOS).save(SORTIE / "poses" / f"{h}_{pose}.webp", quality=80)
if sys.argv[1:] == ["poses"]:
    print("ok", sorted(q.name for q in (SORTIE / "poses").iterdir()))
    raise SystemExit

for h, cy in HEROS.items():
    im = Image.open(ART / f"{h}.webp").convert("RGB")
    w, hh = im.size
    cote = int(w * 0.8)
    x0, y0 = (w - cote) // 2, int(hh * cy - cote / 2)
    im.crop((x0, y0, x0 + cote, y0 + cote)).resize((256, 256), Image.LANCZOS).save(SORTIE / f"{h}_tete.webp", quality=82)
    im.resize((384, 688), Image.LANCZOS).save(SORTIE / f"{h}.webp", quality=78)

for f in ["fond_table", "fond_grenier", "fond_jardin"]:
    Image.open(ART / f"{f}.webp").convert("RGB").resize((540, 968), Image.LANCZOS).save(SORTIE / f"{f}.webp", quality=72)

# logo : le fond blanc devient transparent (remplissage depuis les coins), puis on ronge le liseré
# blanc de 2 px et on adoucit le bord. Les proportions d'origine sont gardées.
logo = Image.open(ART / "logo_c1.webp").convert("RGB")
fond = logo.copy()
for coin in [(0, 0), (fond.width - 1, 0), (0, fond.height - 1), (fond.width - 1, fond.height - 1)]:
    ImageDraw.floodfill(fond, coin, (255, 0, 255), thresh=70)
masque = Image.new("L", fond.size, 255)
px, pm = fond.load(), masque.load()
for y in range(fond.height):
    for x in range(fond.width):
        if px[x, y] == (255, 0, 255):
            pm[x, y] = 0
masque = masque.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(1.2))
logo = logo.convert("RGBA")
logo.putalpha(masque)
logo = logo.crop(masque.getbbox())
logo = logo.resize((512, round(512 * logo.height / logo.width)), Image.LANCZOS)
logo.save(SORTIE / "logo.webp", quality=88)
print("ok", sorted(p.name for p in SORTIE.iterdir()))
