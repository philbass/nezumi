"""Génère les visuels du jeu Nezumi avec Gemini (clé : secret GEMINI_CLE).

Sorties dans art/ : brut/<nom>.png (rendu Gemini), <nom>.webp (allégé), journal.txt.
Usage : python generer.py [nom1 nom2 ...]   (sans argument : toutes les images manquantes)
"""
import base64, io, json, os, sys, time, urllib.request, urllib.error
from pathlib import Path

ICI = Path(__file__).parent
SORTIE = Path("art")
BRUT = SORTIE / "brut"
CLE = os.environ["GEMINI_CLE"]
API = "https://generativelanguage.googleapis.com/v1beta"

STYLE = (
    "Use the FIRST reference image only as a STYLE reference (rendering quality, chibi proportions, rich costume "
    "details, painterly 3D jungle-like layered background with depth): do NOT copy its character, its costume or its "
    "pose. Use the SECOND reference image only for the body shape: very round, chubby, cute. "
    "Stylized 3D cartoon render, high-end animated feature film look, chibi proportions (big head, small chubby "
    "body), soft fur with subsurface scattering, detailed fabric, rope, leather and wood textures, warm cinematic "
    "rim light, vibrant natural colors, ultra detailed. "
    "The character is an anthropomorphic MOUSE with big round ears (pink inside), large shiny turquoise eyes, "
    "a small pink nose, two tiny front teeth, a long thin pink tail. "
)
HEROS = (" Full body, standing, facing the viewer, centered, on a small mossy stone platform, inside a rich "
         "illustrated Japanese-fantasy environment with foreground leaves, mid-ground and soft-focus background "
         "for depth. Vertical mobile game character screen. No text, no logo, no watermark, no UI.")
DECOR = ("Use the FIRST reference image only as a STYLE reference for the painterly stylized 3D environment, "
         "lighting and depth. Stylized 3D cartoon environment, animated feature film look, rich details, layered "
         "foreground / mid-ground / background, atmospheric light, seen from the height of a mouse. NO character, "
         "no animal, no text, no logo, no watermark, no UI. ")

IMAGES = {
    "kiko_ninja": (STYLE + "Kiko, a black-furred mouse ninja girl, confident smirk, red cloth headband with long "
                   "flowing ribbons, dark indigo layered ninja outfit with wraps, rope belt with a small wooden "
                   "die charm, bandaged paws, holding a white game die." + HEROS + " Setting: a bamboo forest at dusk with paper lanterns.", "9:16"),
    "taro_sumo": (STYLE + "Taro, a very round brown-furred mouse sumo wrestler, little topknot of fur, cheerful "
                  "closed-eye smile, thick braided white and red mawashi belt with tassels and rope ornaments, "
                  "chubby furry belly, proud stance." + HEROS + " Setting: a wooden dojo courtyard with cherry trees.", "9:16"),
    "yuzu_cheffe": (STYLE + "Yuzu, a chubby white-furred mouse sushi chef girl, tall white chef hat, indigo happi "
                    "coat with wave patterns, apron, holding a tiny wooden board with cheese sushi, proud smile."
                    + HEROS + " Setting: a cozy night street food stall with lanterns and steam.", "9:16"),
    "bo_vagabond": (STYLE + "Bō, a chubby grey-furred mouse wanderer, wide straw kasa hat with red cord, patched "
                    "travel cloak, bamboo walking stick with a small cloth bundle, wooden prayer beads, mischievous grin."
                    + HEROS + " Setting: a misty mountain path with a red torii gate.", "9:16"),
    "goda_sage": (STYLE + "Sensei Gōda, an old chubby sand-colored mouse sage, long white beard and bushy eyebrows, "
                  "round wooden glasses, layered brown and gold robes, wooden staff with a hanging cheese charm, "
                  "calm closed-eye smile." + HEROS + " Setting: a temple garden with a stone lantern and koi pond.", "9:16"),
    "momo_the": (STYLE + "Momo, a chubby ginger-furred mouse tea seller girl, pink flower hairpin, pastel kimono with "
                 "cherry blossom pattern, small wooden backpack tea stall with tiny cups, warm smile."
                 + HEROS + " Setting: a tea house terrace with falling cherry blossom petals.", "9:16"),
    "fond_grenier": (DECOR + "Interior of a cozy old Japanese rice granary: giant rice sacks, wooden beams, hanging "
                     "paper lanterns glowing warm orange, light shafts with dust particles, tiny mouse-sized "
                     "furniture. The center is a little calmer for a game logo and buttons.", "9:16"),
    "fond_jardin": (DECOR + "A magical Japanese garden at blue hour: giant moss-covered stones, koi pond reflections, "
                    "floating cherry blossom petals, glowing fireflies, a stone lantern, large foreground leaves.", "9:16"),
    "fond_table": (DECOR + "Top-down view of a low wooden Japanese table used as a game board, tatami around, a few "
                   "cheese crumbs, small sake cups and a teapot on the edges, warm lantern light, vignette, the "
                   "center of the table is empty and clean for dice and cards.", "9:16"),
}

LOGO = ("Game logo for a cute mobile dice game called \"NEZUMI\" (Japanese for mouse). Spell the word NEZUMI exactly, "
        "in capital letters, no other words except the optional Japanese kana ねずみ when asked. Stylized 3D render, glossy "
        "and chunky, premium mobile game title style, same rendering quality as the FIRST reference image. "
        "Main motif: a big bright red rising sun (Japanese rising sun disc). Centered, the whole logo fits with margin. ")
LOGO_FOND = " Plain solid white background, no scenery, no watermark."
IMAGES.update({
    "logo_c1": (LOGO + "The red sun disc sits behind the word; two round mouse ears (grey fur, pink inside) peek out from "
                "behind the top of the sun. The letters are thick, white with a deep indigo 3D extrusion and a thin gold edge. "
                "Small kana ねずみ in white on the sun above the word." + LOGO_FOND, "1:1"),
    "logo_c2": (LOGO + "A round red Japanese hanko seal style emblem: the red sun as a stamped seal with a cute mouse head "
                "silhouette in white inside it, and the word NEZUMI below in bold black brush-like 3D letters with a red "
                "shadow." + LOGO_FOND, "1:1"),
    "logo_c3": (LOGO + "Classic rising sun with red and cream radiating rays fanning out behind, the word NEZUMI in carved "
                "and lacquered wooden letters (warm wood with red lacquer edges), slightly arched." + LOGO_FOND, "1:1"),
    "logo_c4": (LOGO + "Ukiyo-e inspired: a red sun over stylized indigo and white curling waves (Hokusai-like but cute and "
                "rounded), the word NEZUMI in bold white 3D letters with indigo outline sitting on the waves; a little "
                "cheese wedge replaces the dot of nothing, tucked at the end of the word." + LOGO_FOND, "1:1"),
    "logo_c5": (LOGO + "The letter U of NEZUMI is shaped like a white game die seen from the front, and the letter M is "
                "topped by two round mouse ears. Red sun disc behind the middle of the word, letters in glossy orange-to-red "
                "gradient with a dark navy extrusion." + LOGO_FOND, "1:1"),
    "logo_c6": (LOGO + "Mobile app icon, square with rounded corners filling the whole image: deep indigo background, a big "
                "glossy red sun, and in front of it the head of a cute chubby black mouse ninja with a red headband and big "
                "turquoise eyes; short word NEZUMI in white bold 3D letters along the bottom. No white background.", "1:1"),
})

# Poses (expressions) des héros pour les animations en jeu : même souris, même costume, en buste.
# Chaque pose prend l'image du héros comme référence de personnage (troisième référence).
POSE = ("The THIRD reference image shows the exact character to draw: keep the SAME mouse, same fur color, same face, "
        "same costume, accessories and colors, same 3D rendering. Only the pose and the facial expression change. "
        "Head and upper body, the head large and centered in the upper middle of the frame, facing the viewer, "
        "background: the same setting as the third image, softly blurred. Square portrait for a round game avatar. "
        "No text, no logo, no watermark, no UI, no speech bubble. ")
POSES = {
    "reflechit": "Thinking hard: one paw on the chin, eyes looking up to the side, mouth slightly pursed, one ear tilted.",
    "content": "Delighted: big open-mouth laugh, eyes squeezed happily, both paws raised at shoulder height, cheeks blushing.",
    "aie": "Dismayed and surprised: ears pulled back, eyes wide open, small sweat drop on the forehead, paws up defensively, tiny worried mouth.",
    "victoire": "Triumphant victory: both arms raised high, huge proud grin, eyes sparkling, a few confetti and cherry petals in the air.",
    "defaite": "Sad defeat: ears drooping, eyes teary and looking down, small pout, shoulders slumped, holding the paws together.",
}
# Détails qui doivent rester visibles sur chaque pose (les premiers essais les perdaient parfois)
GARDER = {
    "kiko_ninja": "Kiko MUST keep her red cloth headband tied on her forehead with its long ribbons, in every pose.",
    "taro_sumo": "Taro MUST keep his brown fur, the little round topknot (chonmage bun) of fur clearly visible on top of his head between the ears, and his braided white and red mawashi belt, in every pose.",
    "yuzu_cheffe": "Yuzu MUST keep her tall white chef hat on her head and her indigo happi coat with wave patterns, in every pose. Close framing: head and shoulders fill the frame.",
    "bo_vagabond": "Bō MUST keep his wide straw kasa hat with red cord on his head (face fully visible under it) and his patched cloak, in every pose.",
    "goda_sage": "Sensei Gōda MUST keep his long white beard, bushy white eyebrows and round wooden glasses, in every pose.",
    "momo_the": "Momo MUST keep her warm ginger-orange fur (never grey or pink fur), her pink flower hairpin and her pastel kimono with cherry blossom pattern, in every pose.",
}
REF_HEROS = {}
for h in GARDER:
    for pose, texte in POSES.items():
        IMAGES[f"{h}_{pose}"] = (STYLE + POSE + GARDER[h] + " " + texte, "1:1")
        REF_HEROS[f"{h}_{pose}"] = h

REFS = {"fond": ["reference_style.png"], "": ["reference_style.png", "reference_dodu.png"]}

journal = []
def note(t):
    print(t, flush=True)
    journal.append(t)

def appel(url, corps=None):
    req = urllib.request.Request(url, data=json.dumps(corps).encode() if corps else None,
                                 headers={"Content-Type": "application/json", "x-goog-api-key": CLE})
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.loads(r.read())

def modeles():
    noms, page = [], ""
    while True:
        r = appel(f"{API}/models?pageSize=200" + (f"&pageToken={page}" if page else ""))
        for m in r.get("models", []):
            n = m["name"].split("/")[-1]
            if "image" in n and "generateContent" in m.get("supportedGenerationMethods", []):
                noms.append(n)
        page = r.get("nextPageToken")
        if not page:
            break
    return sorted(noms, key=lambda n: (0 if "pro" in n else 1, 0 if "preview" not in n else 1, n))

def inline(chemin):
    return {"inlineData": {"mimeType": "image/png", "data": base64.b64encode(Path(chemin).read_bytes()).decode()}}

def generer(modele, consigne, format_, refs):
    corps = {"contents": [{"role": "user", "parts": [inline(r) for r in refs] + [{"text": consigne}]}],
             "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": format_}}}
    r = appel(f"{API}/models/{modele}:generateContent", corps)
    for cand in r.get("candidates", []):
        for p in cand.get("content", {}).get("parts", []):
            d = p.get("inlineData") or p.get("inline_data")
            if d:
                return base64.b64decode(d["data"])
    raise RuntimeError("pas d'image dans la réponse : " + json.dumps(r)[:600])

def main():
    from PIL import Image
    BRUT.mkdir(parents=True, exist_ok=True)
    demandes = sys.argv[1:] or [n for n in IMAGES if not (SORTIE / f"{n}.webp").exists()]
    dispo = modeles()
    note(f"Modèles d'images disponibles : {dispo}")
    if not dispo:
        raise SystemExit("Aucun modèle d'images accessible avec cette clé.")
    for nom in [n for n in IMAGES if n in demandes]:
        consigne, format_ = IMAGES[nom]
        refs = [ICI / r for r in REFS["fond" if nom.startswith(("fond","logo")) else ""]]
        if nom in REF_HEROS:
            refs.append(BRUT / f"{REF_HEROS[nom]}.png")
        png = None
        for modele in dispo[:3]:
            for essai in range(2):
                try:
                    png = generer(modele, consigne, format_, refs)
                    note(f"✓ {nom} ({modele})")
                    break
                except urllib.error.HTTPError as e:
                    note(f"✗ {nom} ({modele}) HTTP {e.code} : {e.read().decode()[:400]}")
                    if e.code in (400, 403, 404):
                        break
                    time.sleep(10)
                except Exception as e:
                    note(f"✗ {nom} ({modele}) : {e}")
                    time.sleep(5)
            if png:
                break
        if not png:
            continue
        (BRUT / f"{nom}.png").write_bytes(png)
        img = Image.open(io.BytesIO(png)).convert("RGB")
        img.thumbnail((1400, 1400))
        img.save(SORTIE / f"{nom}.webp", "WEBP", quality=88, method=6)
        note(f"  → {nom}.webp {img.size}")

if __name__ == "__main__":
    try:
        main()
    finally:
        SORTIE.mkdir(parents=True, exist_ok=True)
        with open(SORTIE / "journal.txt", "a") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M:%S") + "\n" + "\n".join(journal) + "\n\n")
