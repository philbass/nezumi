"""QR code du lien public de Nezumi, affiché dans le panneau « Partager le jeu » de l'accueil.

Refaire l'image :  pip install qrcode && python3 outils/partage/qr_code.py
Correction d'erreur H (30 %) : l'icône posée au centre par le CSS ne gêne pas la lecture.
"""
from pathlib import Path

import qrcode

URL = "https://philbass.github.io/nezumi/"
SORTIE = Path(__file__).resolve().parents[2] / "jeu" / "img" / "qr_partage.svg"
ENCRE = "#2b2f66"  # indigo de la charte

qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_H, border=0)
qr.add_data(URL)
qr.make(fit=True)
m = qr.get_matrix()
n = len(m)

# un seul chemin : un carré par module noir
chemin = "".join(f"M{x} {y}h1v1h-1z" for y, ligne in enumerate(m) for x, v in enumerate(ligne) if v)
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}" shape-rendering="crispEdges">'
       f'<title>QR code vers {URL}</title><path fill="{ENCRE}" d="{chemin}"/></svg>\n')
SORTIE.write_text(svg, encoding="utf-8")
print(f"{SORTIE} : {n}×{n} modules, {len(svg)} octets")
