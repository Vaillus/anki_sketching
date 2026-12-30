"""Ajoute la carte « Compléter le cube » juste avant « Suite de boîtes » (specs/exercises.md) :
parent → Compléter le cube → Suite de boîtes. Aucune autre carte, échéance ni flèche ne change.
Depuis le dossier de l'app, DATA_DIR comme l'app, une fois le nouveau code en place :
  uv run python scripts/cube/installer_cube.py                          sauvegarde puis applique
  uv run python scripts/cube/installer_cube.py --annuler <sauvegarde>   retire la carte et remet la flèche d'avant
"""
import sys, json, shutil, sqlite3, uuid, os, datetime
from pathlib import Path
sys.path.insert(0, os.getcwd())
from src.utilities.paths import get_data_dir, get_images_dir, get_positions_file
from src.graph.local_cards import create_local_card
from src.anki_sketching.api.routes import _rebuild_edges_and_blocking

PARENT, SUITE, CLE = '1721162306335', 'local_a127bda7', 'cube-coin'
TITRE, CONSIGNE = 'Compléter le cube', "Le point est le coin le plus proche de toi. Dessine les six arêtes qui manquent, en les faisant se resserrer vers le fond."
D, I, PF = Path(get_data_dir()), Path(get_images_dir()), Path(get_positions_file())

def cartes():
    assert (D / 'cards.db').is_file(), 'cards.db absent'
    c = sqlite3.connect(D / 'cards.db'); c.row_factory = sqlite3.Row
    r = {x['card_id']: dict(x) for x in c.execute('select * from cards')}; c.close(); return r
def liens():
    c = sqlite3.connect(D / 'graph.db'); r = set(c.execute('select parent_card_id, child_card_id from edges')); c.close(); return r
def sql(q, a):
    c = sqlite3.connect(D / 'cards.db')
    with c: assert c.execute(q, a).rowcount == 1
    c.close()
def ecrire(pos):
    tmp = PF.with_suffix('.tmp'); tmp.write_text(json.dumps(pos, indent=2)); os.replace(tmp, PF)
def verifier(avant, attendu, cid):
    assert _rebuild_edges_and_blocking(), 'recalcul en échec'
    e, r = liens(), cartes()
    assert e == attendu, f'liens inattendus : en trop {e - attendu}, manquants {attendu - e}'
    sans = lambda d: {k: {c: v for c, v in x.items() if c not in ('is_blocking', 'is_blocked', 'topo_depth')} for k, x in d.items() if k != cid}
    assert sans(r) == sans(avant), "d'autres cartes ont changé"
    print(len(r), 'cartes,', len(e), 'liens')
    for k in (PARENT, cid, SUITE):
        if k in r: print(k, {c: r[k][c] for c in ('exercise', 'level', 'is_new', 'interval', 'due_date', 'is_blocked')})
    print('blocage changé :', {k: (avant[k]['is_blocked'], x['is_blocked']) for k, x in r.items() if k in avant and avant[k]['is_blocked'] != x['is_blocked']})

b, e0, pos = cartes(), liens(), json.loads(PF.read_text())
fleche = lambda p, a, z: [f for f in p['arrows'] if (f['from'], f['to']) == (a, z)]
if sys.argv[1:2] == ['--annuler']:
    avant = json.loads((Path(sys.argv[2]) / PF.name).read_text())
    [cid] = [k for k, x in b.items() if x['exercise'] == CLE]
    pos['cards'].pop(cid); pos['arrows'] = [f for f in pos['arrows'] if cid not in (f['from'], f['to'])]
    if not fleche(pos, PARENT, SUITE): pos['arrows'] += fleche(avant, PARENT, SUITE)
    ecrire(pos); sql('delete from cards where card_id=?', (cid,))
    verifier(b, {x for x in e0 if cid not in x} | {(PARENT, SUITE)}, cid); sys.exit()

# Tout vérifier avant d'écrire quoi que ce soit.
image = Path(__file__).with_name('cube-coin.png')
assert image.is_file(), 'image absente'
assert not any(x['exercise'] == CLE for x in b.values()), 'déjà installé'
assert b[SUITE]['exercise'] == 'suite-de-boites' and {PARENT, SUITE} <= pos['cards'].keys(), "l'arbre a changé"
assert {x for x in e0 if x[1] == SUITE} == {(PARENT, SUITE)} and len(fleche(pos, PARENT, SUITE)) == 1, "Suite de boîtes n'a plus ce seul parent"
# L'emplacement libre le plus proche du milieu entre le parent et « Suite de boîtes ».
p, s = pos['cards'][PARENT], pos['cards'][SUITE]
lg, ht = lambda o: o.get('width', 300), lambda o: o.get('height', 250)
w, h = 240, 240
mx, my = (p['left'] + lg(p) / 2 + s['left'] + lg(s) / 2) / 2 - w / 2, (p['top'] + ht(p) / 2 + s['top'] + ht(s) / 2) / 2 - h / 2
libre = lambda x, y: not any(x < o['left'] + lg(o) + 16 and o['left'] < x + w + 16 and y < o['top'] + ht(o) + 16 and o['top'] < y + h + 16 for o in pos['cards'].values())
x, y = min(((mx + i * 20, my + j * 20) for i in range(-60, 61) for j in range(-60, 61) if libre(mx + i * 20, my + j * 20)), key=lambda q: (q[0] - mx) ** 2 + (q[1] - my) ** 2)

bk = Path.home() / 'anki_sketching-backups' / f"cube-{datetime.datetime.now():%Y%m%d-%H%M%S}"; bk.mkdir(parents=True)
for n in ('cards.db', 'graph.db'):
    a, z = sqlite3.connect(D / n), sqlite3.connect(bk / n); a.backup(z); z.close(); a.close()
shutil.copy2(PF, bk / PF.name); print('sauvegarde', bk)

nom = f'local_{uuid.uuid4().hex[:8]}.png'; shutil.copyfile(image, I / nom)
cid = create_local_card(TITRE, CONSIGNE, nom, tags=json.loads(b[SUITE]['tags_json'] or '["shape"]'))
sql('update cards set exercise=?, level=1 where card_id=?', (CLE, cid))
pos['cards'][cid] = {'left': round(x), 'top': round(y), 'zIndex': s.get('zIndex', 1), 'width': w, 'height': h}
[f] = fleche(pos, PARENT, SUITE)
pos['arrows'].append({'from': PARENT, 'to': cid, 'fromAnchor': f['fromAnchor'], 'toAnchor': f['toAnchor']})
f.update({'from': cid, 'fromAnchor': 'bottom'})
ecrire(pos)
print('nouvelle carte', cid, pos['cards'][cid], 'parent', p, 'suite', s)
verifier(b, e0 - {(PARENT, SUITE)} | {(PARENT, cid), (cid, SUITE)}, cid)
