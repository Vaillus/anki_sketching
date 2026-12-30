"""Transforme la carte « Master échauffement » en exercice généré (specs/exercises.md). Elle garde
identifiant, place, liens, tags, échéance et intervalle. Depuis le dossier de l'app :
  uv run python scripts/formes/installer_echauffement.py                          sauvegarde puis applique
  uv run python scripts/formes/installer_echauffement.py --annuler <sauvegarde>   remet la carte d'avant
"""
import sys, json, shutil, sqlite3, uuid, os, datetime
from pathlib import Path
sys.path.insert(0, os.getcwd())
from src.utilities.paths import get_data_dir, get_images_dir, get_positions_file

CARTE = 'local_00f427da'
CONSIGNE = "Complète les lignes avec des ronds et des ellipses qui touchent les bords. Repasse chaque forme plusieurs fois : la précision compte plus que la propreté du trait."
D, I, PF = Path(get_data_dir()), Path(get_images_dir()), Path(get_positions_file())
CHAMPS = ('texts_json', 'image_filenames_json', 'exercise', 'level')

def cartes(p):
    assert p.is_file(), f'{p} absent'
    c = sqlite3.connect(p); c.row_factory = sqlite3.Row
    r = {x['card_id']: dict(x) for x in c.execute('select * from cards')}; c.close(); return r
def poser(valeurs):
    c = sqlite3.connect(D / 'cards.db')
    with c: assert c.execute(f"update cards set {', '.join(x + '=?' for x in CHAMPS)} where card_id=?", [*valeurs, CARTE]).rowcount == 1
    c.close()

avant = cartes(D / 'cards.db')
if sys.argv[1:2] == ['--annuler']:
    assert avant[CARTE]['exercise'] == 'echauffement', 'état inattendu'
    poser([cartes(Path(sys.argv[2]) / 'cards.db')[CARTE][x] for x in CHAMPS])
else:
    image = Path(__file__).with_name('echauffement.png')
    t = avant.get(CARTE); assert t and image.is_file(), 'carte ou image absente'
    assert json.loads(t['texts_json'] or '{}').get('Front', '').lower().startswith('master échauffement') and not t['exercise'], 'carte inattendue'
    bk = Path.home() / 'anki_sketching-backups' / f"echauffement-{datetime.datetime.now():%Y%m%d-%H%M%S}"; (bk / 'images').mkdir(parents=True)
    for n in ('cards.db', 'graph.db'):
        s, d = sqlite3.connect(D / n), sqlite3.connect(bk / n); s.backup(d); d.close(); s.close()
    shutil.copy2(PF, bk / PF.name)
    for f in json.loads(t['image_filenames_json'] or '[]'):
        if (I / f).is_file(): shutil.copy2(I / f, bk / 'images' / f)
    print('sauvegarde', bk, 'texte avant', t['texts_json'])
    nom = f'local_{uuid.uuid4().hex[:8]}.png'; shutil.copyfile(image, I / nom)
    poser([json.dumps({**json.loads(t['texts_json']), 'Back': CONSIGNE}), json.dumps([nom]), 'echauffement', 1])
apres = cartes(D / 'cards.db')
assert {k: v for k, v in apres.items() if k != CARTE} == {k: v for k, v in avant.items() if k != CARTE}, "d'autres cartes ont changé"
assert all(apres[CARTE][k] == avant[CARTE][k] for k in apres[CARTE] if k not in CHAMPS), "un autre champ de la carte a changé"
print(len(apres), 'cartes', {k: apres[CARTE][k] for k in (*CHAMPS, 'due_date', 'interval', 'is_blocked')})
