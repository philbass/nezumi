#!/usr/bin/env python3
"""Prépare les images du prototype (jeu/img/) à partir de art/ : portraits carrés, fonds allégés, logo détouré.

    python3 outils/preparer_images_jeu.py
"""
from pathlib import Path
from PIL import Image, ImageDraw

RACINE = Path(__file__).resolve().parent.parent
ART, SORTIE = RACINE / "art", RACINE / "jeu" / "img"
# hauteur du centre de la tête, en fraction de la hauteur de l'image
HEROS = {"kiko_ninja": .33, "taro_sumo": .32, "yuzu_cheffe": .32, "bo_vagabond": .41, "goda_sage": .35, "momo_the": .34}

SORTIE.mkdir(parents=True, exist_ok=True)
for h, cy in HEROS.items():
    im = Image.open(ART / f"{h}.webp").convert("RGB")
    w, hh = im.size
    cote = int(w * 0.8)
    x0, y0 = (w - cote) // 2, int(hh * cy - cote / 2)
    im.crop((x0, y0, x0 + cote, y0 + cote)).resize((256, 256), Image.LANCZOS).save(SORTIE / f"{h}_tete.webp", quality=82)
    im.resize((384, 688), Image.LANCZOS).save(SORTIE / f"{h}.webp", quality=78)

for f in ["fond_table", "fond_grenier"]:
    Image.open(ART / f"{f}.webp").convert("RGB").resize((540, 968), Image.LANCZOS).save(SORTIE / f"{f}.webp", quality=72)

# logo : le fond blanc devient transparent (remplissage depuis les coins)
logo = Image.open(ART / "logo_c1.webp").convert("RGBA")
masque = Image.new("L", logo.size, 0)
rgb = logo.convert("RGB")
for coin in [(0, 0), (logo.width - 1, 0), (0, logo.height - 1), (logo.width - 1, logo.height - 1)]:
    ImageDraw.floodfill(rgb, coin, (255, 0, 255), thresh=40)
px, pm = rgb.load(), masque.load()
for y in range(logo.height):
    for x in range(logo.width):
        pm[x, y] = 0 if px[x, y] == (255, 0, 255) else 255
logo.putalpha(masque)
logo = logo.crop(logo.getbbox()).resize((512, int(512 * logo.height / logo.width)), Image.LANCZOS)
logo.save(SORTIE / "logo.webp", quality=88)
print("ok", sorted(p.name for p in SORTIE.iterdir()))
