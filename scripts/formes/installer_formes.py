"""Remplace des cartes par les exercices de formes (specs/exercises.md), fusionne « Ellipses en perspective »
dans « Demi petits axes » et ajoute « Ellipses dans des rectangles ».
Les cartes remplacées gardent identifiant, place, liens, tags, échéance et intervalle.
Depuis le dossier de l'app, DATA_DIR comme l'app, une fois le nouveau code en place :
  uv run python installer_formes.py <dossier des images> [--sans rectangles,tour]   sauvegarde puis applique
  uv run python installer_formes.py --annuler <dossier de sauvegarde>          remet les cartes d'avant ; les notes données depuis sont gardées
"""
import sys, json, shutil, sqlite3, uuid, os, datetime
from pathlib import Path
sys.path.insert(0, os.getcwd())
from src.utilities.paths import get_data_dir, get_images_dir, get_positions_file
from src.graph.local_cards import create_local_card
from src.anki_sketching.api.routes import _rebuild_edges_and_blocking

MASTER, AXES, FUSION = 'local_00f427da', '1721160317692', 'local_d5fc5a1b'
# carte : (exercice, titre attendu avant, nouveau titre, consigne)
CARTES = {
    '1721161532151': ('trapezes', 'dessine des ellipse dans des trapèzes', 'Ellipses dans des trapèzes', "Chaque trapèze est un carré vu en perspective. Dessine le cercle qui tient dedans."),
    AXES: ('petits-axes', 'tracer des demi petits axes', 'Demi petits axes', "Dessine une ellipse autour de chaque axe : son grand axe doit être bien perpendiculaire."),
    'local_f6ec609c': ('tour', "Tour d'ellipses", "Tour d'ellipses", "HL est la ligne d'horizon. Près d'elle, les ellipses sont presque plates ; plus tu montes ou descends, plus elles s'ouvrent."),
    'local_36f302bb': ('points', 'courbe reliant points', 'Courbe reliant des points', "Fais passer une courbe fluide par tous les points."),
    '1721160506870': ('miroir', 'faire une courbe, puis sa version miroir', 'Courbe miroir', "Dessine l'autre moitié, de l'autre côté de l'axe."),
    'local_05e06498': ('reflet', 'symmetry', 'Symmetry', "Le cadre en pointillés est un miroir debout. Dessine le reflet de la forme noire."),
}
RECT = ('rectangles', 'Ellipses dans des rectangles', "Dessine l'ellipse qui touche le milieu des quatre côtés.")
D, I, PF = Path(get_data_dir()), Path(get_images_dir()), Path(get_positions_file())
SANS = sys.argv[sys.argv.index('--sans') + 1].split(',') if '--sans' in sys.argv else []
if sys.argv[1] == '--annuler': SANS = json.loads((Path(sys.argv[2]) / 'sans.json').read_text())
assert set(SANS) <= {'rectangles'} | {v[0] for v in CARTES.values()} - {'petits-axes'}, 'exercice inconnu dans --sans'
CARTES = {k: v for k, v in CARTES.items() if v[0] not in SANS}
CHAMPS = ('texts_json', 'image_filenames_json', 'exercise', 'level')

def rows(p=None):
    c = sqlite3.connect(p or D / 'cards.db'); c.row_factory = sqlite3.Row
    r = {x['card_id']: dict(x) for x in c.execute('select * from cards')}; c.close(); return r
def edges(p=None):
    c = sqlite3.connect(p or D / 'graph.db'); r = set(c.execute('select parent_card_id, child_card_id from edges')); c.close(); return r
def ecrire(pos):
    tmp = PF.with_suffix('.tmp'); tmp.write_text(json.dumps(pos, indent=2)); os.replace(tmp, PF)
def verifier(attendu, nombre):
    assert _rebuild_edges_and_blocking(), 'recalcul en échec'
    e, r = edges(), rows()
    assert e == attendu, f'liens inattendus : en trop {e - attendu}, manquants {attendu - e}'
    assert len(r) == nombre, f'{len(r)} cartes au lieu de {nombre}'
    print(len(r), 'cartes,', len(e), 'liens')
    for k in [*CARTES, FUSION, *(k for k, x in r.items() if x['exercise'] == RECT[0])]:
        if k in r: print(k, {c: r[k][c] for c in ('exercise', 'level', 'due_date', 'interval', 'is_blocked')})
def titre(x): return json.loads(x['texts_json'] or '{}').get('Front', '')

if sys.argv[1] == '--annuler':
    bk = Path(sys.argv[2]); avant, r = rows(bk / 'cards.db'), rows()
    pos0, pos = json.loads((bk / PF.name).read_text()), json.loads(PF.read_text())
    ajoutees = [k for k, x in r.items() if x['exercise'] == RECT[0] and k not in avant]
    assert FUSION not in r and all(r[k]['exercise'] == v[0] for k, v in CARTES.items()), 'état inattendu'
    faites = json.loads((bk / 'fleches-ajoutees.json').read_text())
    retire = {k for k in ajoutees}
    pos['arrows'] = [f for f in pos['arrows'] if [f['from'], f['to']] not in faites and not {f['from'], f['to']} & retire]
    pos['arrows'] += [f for f in pos0['arrows'] if FUSION in (f['from'], f['to'])]
    for k in ajoutees: pos['cards'].pop(k, None)
    pos['cards'][FUSION] = pos0['cards'][FUSION]
    c = sqlite3.connect(D / 'cards.db')
    with c:
        for k in CARTES: c.execute(f"update cards set {', '.join(x + '=?' for x in CHAMPS)} where card_id=?", [*(avant[k][x] for x in CHAMPS), k])
        for k in ajoutees: c.execute('delete from cards where card_id=?', (k,))
        x = avant[FUSION]; c.execute(f"insert into cards ({', '.join(x)}) values ({', '.join('?' * len(x))})", list(x.values()))
    c.close(); ecrire(pos)
    e0, e = edges(bk / 'graph.db'), edges()
    parents, enfants = {a for a, b in e0 if b == FUSION}, {b for a, b in e0 if a == FUSION}
    ajoutes = {(a, b) for a in parents for b in enfants} - e0
    verifier({x for x in e if not set(x) & retire} - ajoutes | {x for x in e0 if FUSION in x}, len(r) - len(ajoutees) + 1)
    sys.exit()

images, avec_rect = Path(sys.argv[1]), 'rectangles' not in SANS
b, e0, pos = rows(), edges(), json.loads(PF.read_text())
# Tout vérifier avant d'écrire quoi que ce soit.
for k, (ex, vieux, *_) in CARTES.items():
    assert k in b and k in pos['cards'], f'{k} absente'
    assert titre(b[k]).startswith(vieux), f'titre inattendu pour {k} : {titre(b[k])!r}'
    assert not b[k]['exercise'], f'{k} a déjà un exercice'
    assert (images / f'{ex}.png').is_file(), f'image {ex}.png absente'
assert titre(b[FUSION]) == 'Ellipses en perspective' and FUSION in pos['cards'] and MASTER in b, "l'arbre a changé"
assert not any(FUSION in g['cards'] for g in pos.get('groups', {}).values()), 'Ellipses en perspective est dans un groupe'
if avec_rect: assert (images / 'rectangles.png').is_file()
parents, enfants = {a for a, x in e0 if x == FUSION}, {x for a, x in e0 if a == FUSION}
assert parents == {'1721161532151', AXES, 'local_f6ec609c'} and enfants == {'1721160606543', 'local_04446855'}, f"l'arbre a changé : {parents} {enfants}"

bk = Path.home() / 'anki_sketching-backups' / f"formes-{datetime.datetime.now():%Y%m%d-%H%M%S}"; bk.mkdir(parents=True)
for n in ('cards.db', 'graph.db'):
    s, t = sqlite3.connect(D / n), sqlite3.connect(bk / n); s.backup(t); t.close(); s.close()
shutil.copy2(PF, bk / PF.name); (bk / 'images').mkdir(); (bk / 'sans.json').write_text(json.dumps(SANS))
for k in [*CARTES, FUSION]:
    for f in json.loads(b[k]['image_filenames_json'] or '[]'):
        if (I / f).is_file(): shutil.copy2(I / f, bk / 'images' / f)
print('sauvegarde', bk)

def poser_image(ex):
    f = f'local_{uuid.uuid4().hex[:8]}.png'; shutil.copyfile(images / f'{ex}.png', I / f); return f
noms = {k: poser_image(v[0]) for k, v in CARTES.items()}
rect = create_local_card(RECT[1], RECT[2], poser_image(RECT[0]), tags=json.loads(b[MASTER]['tags_json'] or '["shape"]')) if avec_rect else None
c = sqlite3.connect(D / 'cards.db')
with c:
    for k, (ex, _, nom, consigne) in CARTES.items():
        c.execute('update cards set texts_json=?, image_filenames_json=?, exercise=?, level=1 where card_id=?', (json.dumps({'Front': nom, 'Back': consigne}), json.dumps([noms[k]]), ex, k))
    c.execute('delete from cards where card_id=?', (FUSION,))
    if rect: c.execute('update cards set exercise=?, level=1 where card_id=?', (RECT[0], rect))
c.close()
# Flèches : tout ce qui menait à la carte fusionnée mène maintenant directement à ses enfants (les bouts peuvent être des groupes).
entrees = [f for f in pos['arrows'] if f['to'] == FUSION]; sorties = [f for f in pos['arrows'] if f['from'] == FUSION]
pos['arrows'] = [f for f in pos['arrows'] if FUSION not in (f['from'], f['to'])]
deja = {(f['from'], f['to']) for f in pos['arrows']}; faites = []
for a in entrees:
    for s in sorties:
        if (a['from'], s['to']) not in deja:
            pos['arrows'].append({'from': a['from'], 'to': s['to'], 'fromAnchor': a['fromAnchor'], 'toAnchor': s['toAnchor']}); faites.append([a['from'], s['to']])
place = pos['cards'].pop(FUSION)
attendu = {x for x in e0 if FUSION not in x} | {(a, x) for a in parents for x in enfants}
if rect:   # la carte ajoutée prend l'emplacement libéré
    pos['cards'][rect] = place; pos['arrows'].append({'from': MASTER, 'to': rect, 'fromAnchor': 'bottom', 'toAnchor': 'top'}); attendu.add((MASTER, rect))
(bk / 'fleches-ajoutees.json').write_text(json.dumps(faites))
ecrire(pos)
verifier(attendu, len(b) - 1 + bool(rect))
