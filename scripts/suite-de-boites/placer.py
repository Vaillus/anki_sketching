"""Met « Suite de boîtes » à la place de « rotation boite » dans l'arbre : même parent, et « Exercice des
boîtes » passe dessous. « rotation boite » est gardée à côté sans enfant ; ses échéances ne changent pas.
Depuis le dossier de l'app, DATA_DIR comme l'app, une fois le nouveau code en place :
  uv run python placer.py <image.png>          applique (sauvegarde d'abord)
  uv run python placer.py --annuler <dossier>  remet l'arbre d'avant, sans toucher aux notes des autres cartes
"""
import sys,json,shutil,sqlite3,uuid,os,datetime
from pathlib import Path
sys.path.insert(0,os.getcwd())
from src.utilities.paths import get_data_dir,get_images_dir,get_positions_file
from src.graph.cards_db import get_cards_db_conn,migrate_cards_db
from src.graph.local_cards import create_local_card
from src.anki_sketching.api.routes import _rebuild_edges_and_blocking
OLD='local_2ac20964'; PARENT='1721162306335'; ENFANT='1721692472388'; T='Suite de boîtes'
V="L'écart est le même à chaque étape. Dessine la troisième boîte. Le niveau se change avec − et +."
D=Path(get_data_dir()); I=Path(get_images_dir()); PF=Path(get_positions_file())
def rows(p=D/'cards.db'):
    c=sqlite3.connect(p); c.row_factory=sqlite3.Row
    r={x['card_id']:dict(x) for x in c.execute('select * from cards')}; c.close(); return r
def edges():
    c=sqlite3.connect(D/'graph.db'); r=set(c.execute('select parent_card_id,child_card_id from edges')); c.close(); return r
def sql(q,a=()):
    c=sqlite3.connect(D/'cards.db'); c.execute(q,a); c.commit(); c.close()
def ecrire(pos):
    tmp=PF.with_suffix('.tmp'); tmp.write_text(json.dumps(pos,indent=2)); os.replace(tmp,PF)
def verifier(attendu,cid):
    assert _rebuild_edges_and_blocking(),'recalcul en echec'
    assert edges()==attendu,'aretes inattendues'
    r=rows(); print('cartes',len(r),'liens',len(attendu))
    for k in(cid,OLD):
        if k in r: print(k,[e for e in attendu if k in e],{c:r[k][c] for c in('exercise','level','is_new','interval','due_date','is_blocked')})
if sys.argv[1]=='--annuler':
    bk=Path(sys.argv[2]); avant=json.loads((bk/PF.name).read_text())
    new=[k for k,x in rows().items() if x['exercise']=='suite-de-boites']; assert len(new)==1,'etat inattendu'
    n=new[0]; pos=json.loads(PF.read_text()); attendu={e for e in edges() if n not in e}|{(OLD,ENFANT)}
    pos['cards'].pop(n); pos['cards'][OLD]=avant['cards'][OLD]
    pos['arrows']=[f for f in pos['arrows'] if n not in(f['from'],f['to'])]+[f for f in avant['arrows'] if (f['from'],f['to'])==(OLD,ENFANT)]
    ecrire(pos); sql('delete from cards where card_id=?',(n,))
    verifier(attendu,n); sys.exit()
b=rows(); pos=json.loads(PF.read_text()); e0=edges()
assert OLD in b and OLD in pos['cards'],'rotation boite absente'
assert json.loads(b[OLD]['texts_json'])['Front']=='rotation boite','titre inattendu'
assert not any(x.get('exercise') for x in b.values()),'deja applique'
assert {e for e in e0 if OLD in e}=={(PARENT,OLD),(OLD,ENFANT)}=={(f['from'],f['to']) for f in pos['arrows'] if OLD in(f['from'],f['to'])},"l'arbre a change"
bk=Path.home()/'anki_sketching-backups'/f"suite-de-boites-{datetime.datetime.now():%Y%m%d-%H%M%S}"; bk.mkdir(parents=True)
for n in('cards.db','graph.db'):
    s=sqlite3.connect(D/n); t=sqlite3.connect(bk/n); s.backup(t); t.close(); s.close()
shutil.copy2(PF,bk/PF.name); print('sauvegarde',bk)
c=get_cards_db_conn(); migrate_cards_db(c); c.close()
f=f'local_{uuid.uuid4().hex[:8]}.png'; shutil.copyfile(sys.argv[1],I/f)
cid=create_local_card(T,V,f,tags=json.loads(b[OLD]['tags_json'] or '["shape"]'))
sql("update cards set exercise='suite-de-boites',level=1 where card_id=?",(cid,))
# La nouvelle carte prend la place de l'ancienne, qui se range juste à droite.
q=pos['cards'][OLD]; pos['cards'][cid]=dict(q); w,h=q.get('width',300),q.get('height',250); y=pos['cards'][PARENT]['top']+330; x0=q['left']+w+24
def hit(x): return any(k!=OLD and x<o['left']+o.get('width',300)+12 and o['left']<x+w+12 and y<o['top']+o.get('height',250)+12 and o['top']<y+h+12 for k,o in pos['cards'].items())
x=next((x0+d for d in range(0,4000,20) if not hit(x0+d)),None); assert x is not None,'pas de place'
pos['cards'][OLD]={**q,'left':x,'top':y}
next(f for f in pos['arrows'] if (f['from'],f['to'])==(OLD,ENFANT))['from']=cid
pos['arrows'].append({'from':PARENT,'to':cid,'fromAnchor':'left','toAnchor':'top'})
ecrire(pos)
print('nouvelle carte',cid,pos['cards'][cid],'ancienne',pos['cards'][OLD])
verifier(e0-{(OLD,ENFANT)}|{(PARENT,cid),(cid,ENFANT)},cid)
