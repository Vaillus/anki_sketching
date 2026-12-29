/**
 * practice/suite-de-boites.js — voir specs/exercises.md
 * Exercice généré : trois boîtes tournent du même angle à chaque étape, on dessine la troisième.
 * Une orientation = [c, r], deux nombres réels : c crans de 9° autour de la verticale, r crans de
 * 9° vers le haut. L'écart entre deux boîtes est toujours de 2 crans, soit 18°.
 */
{
const CRAN = 9, DIST = 11, S = Math.sqrt(3), RAD = Math.PI / 180;

const H = [[1, 0], [-1, 0]], V2 = [[0, 1], [0, -1]], D = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
/** Un cube se répète tous les 10 crans (90°) : entre 1 et 9, on voit toujours les deux mêmes faces de côté. */
const memes = cs => cs.every(c => c >= 1 && c <= 9);
const entre = (rs, a, b) => rs.every(r => r >= a && r <= b);
/** Du plus facile au plus difficile. `ok` reçoit les trois c et les trois r de la suite. */
const NIVEAUX = [
  { nom: 'Tourner', sens: H, ok: (cs, rs) => memes(cs) && entre(rs, 1, 3) },
  { nom: 'Basculer', sens: V2, ok: (cs, rs) => entre(cs, 2, 8) && entre(rs, 1, 7) },
  { nom: 'Tourner, vue de haut', sens: H, ok: (cs, rs) => memes(cs) && entre(rs, 5, 7) },
  { nom: 'Diagonale', sens: D, ok: (cs, rs) => memes(cs) && entre(rs, 1, 7) },
  { nom: 'Une face change', sens: [...H, ...H, ...D], ok: (cs, rs) => entre(rs, 1, 7) && [0, 10].some(f => (cs[0] - f) * (cs[2] - f) < 0 && Math.min(Math.abs(cs[0] - f), Math.abs(cs[2] - f)) >= 1) },
];
/** Une suite au hasard du niveau n : l'orientation de départ est n'importe quel angle, pas une case de la grille. */
function generer(n) {
  const { sens, ok } = NIVEAUX[n - 1], [dc, dr] = sens[Math.floor(Math.random() * sens.length)];
  for (;;) {
    const c = Math.random() * 10, r = Math.random() * 9, b = [0, 1, 2].map(i => [c + 2 * i * dc, r + 2 * i * dr]);
    if (ok(b.map(o => o[0]), b.map(o => o[1]))) return b;
  }
}
/** Sur 12 suites générées, garde la plus différente des dernières vues. */
function tirer(n, recentes = []) {
  const ecart = (a, b) => Math.hypot(...[0, 2].flatMap(i => [a[i][0] - b[i][0], a[i][1] - b[i][1]]));
  const note = b => Math.min(...recentes.map(v => ecart(b, v)));
  return Array.from({ length: recentes.length ? 12 : 1 }, () => generer(n)).map(b => [note(b), b]).reduce((a, b) => b[0] > a[0] ? b : a)[1];
}

// ── Cube en perspective, inscrit dans un cercle (x, y, R) ──
const V = Array.from({ length: 8 }, (_, i) => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
const FACES = [[[1, 3, 7, 5], [1, 0, 0]], [[0, 4, 6, 2], [-1, 0, 0]], [[2, 6, 7, 3], [0, 1, 0]], [[0, 1, 5, 4], [0, -1, 0]], [[4, 5, 7, 6], [0, 0, 1]], [[0, 2, 3, 1], [0, 0, -1]]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function cube(g, [c, r], { x, y, R }, { trait, epaisseur, travers }) {
  const a = -c * CRAN * RAD, e = r * CRAN * RAD, k = R * Math.sqrt(DIST * DIST - S * S) / S;
  const f = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], d = [Math.cos(a), 0, -Math.sin(a)];
  const u = [f[1] * d[2] - f[2] * d[1], f[2] * d[0] - f[0] * d[2], f[0] * d[1] - f[1] * d[0]];
  const P = V.map(q => { const z = DIST - dot(q, f); return [x + k * dot(q, d) / z, y - k * dot(q, u) / z]; });
  const chemin = ids => { g.beginPath(); ids.forEach((i, n) => n ? g.lineTo(...P[i]) : g.moveTo(...P[i])); g.closePath(); };
  const vue = n => dot(f, n) * DIST > 1 + 1e-9;
  g.save(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = trait;
  if (travers) { g.lineWidth = epaisseur * .5; g.setLineDash([epaisseur * 2.5, epaisseur * 2.5]); for (const [ids, n] of FACES) if (!vue(n)) { chemin(ids); g.stroke(); } g.setLineDash([]); }
  g.lineWidth = epaisseur;
  for (const [ids, n] of FACES) if (vue(n)) { chemin(ids); g.stroke(); }
  g.restore();
}

// ── L'exercice dans la feuille de dessin ──
const suites = new Map();   // carte → suite en cours et précédentes, tant qu'elle n'est pas notée

/** Côte à côte en paysage, l'une sous l'autre en portrait. */
const places = ({ l, h }) => {
  const g = 70, w = l - g, paysage = w > h - 64, bas = paysage ? 64 : 100;
  const R = paysage ? Math.min(w / 6, (h - bas) / 2) * .92 : Math.min(w / 2, (h - bas) / 6) * .92;
  return [0, 1, 2].map(n => paysage ? { x: g + w * (n + .5) / 3, y: (h - bas * .6) / 2, R } : { x: g + (w - g * .4) / 2, y: (h - bas) * (n + .5) / 3 + 6, R });
};

class SuiteDeBoites {
  constructor({ id, niveau, changerNiveau }) {
    this.id = id; this.changerNiveau = changerNiveau;
    this.niveau = Math.max(1, Math.min(NIVEAUX.length, niveau || 1));
    this.montre = this.travers = false; this.anim = null;
  }
  barre = `<div class="f-niveau" role="group" aria-label="Niveau de difficulté">
      <button class="f-btn" data-x="moins" aria-label="Niveau plus facile">−</button>
      <div><b></b><small></small></div>
      <button class="f-btn" data-x="plus" aria-label="Niveau plus difficile">+</button></div>`;
  pied = `<div class="f-pied">
      <button class="f-btn" data-x="avant" aria-label="Revenir à la suite précédente">‹</button>
      <button class="f-btn" data-x="travers">Arêtes cachées</button>
      <button class="f-btn" data-x="mouvement">Voir le mouvement</button>
      <button class="f-btn f-reponse" data-x="reponse"></button>
      <button class="f-btn" data-x="nouvelle">Nouvelle suite</button></div>`;
  aide = "L'écart est le même entre 1 et 2 qu'entre 2 et 3.<br>Dessine la troisième boîte. − et + changent le niveau.";

  ouvrir(feuille) {
    this.feuille = feuille;
    this.memo = suites.get(this.id);
    if (this.memo?.suite.niveau === this.niveau) return;
    this.memo = { passe: [], recentes: [], suite: null }; suites.set(this.id, this.memo);
    this.generer();
  }
  fermer() { cancelAnimationFrame(this.boucle); }
  oublier() { suites.delete(this.id); }

  generer() {
    const boites = tirer(this.niveau, this.memo.recentes);
    this.memo.recentes = [...this.memo.recentes, boites].slice(-8);
    this.memo.suite = { niveau: this.niveau, boites };
  }
  cacher() { cancelAnimationFrame(this.boucle); this.anim = null; this.montre = false; }
  nouvelle(garder = true) {
    const { passe, suite } = this.memo;
    if (garder) { passe.push({ suite, dessin: this.feuille.dessin() }); if (passe.length > 30) passe.shift(); }
    this.cacher(); this.generer(); this.feuille.remplacer();
  }
  async allerA(n) {
    if (n < 1 || n > NIVEAUX.length) return;
    const vierge = !this.feuille.dessin().traits.length && !this.montre;
    this.niveau = n; this.nouvelle(!vierge);
    await this.enregistrer();
  }
  async enregistrer() { if (!await this.changerNiveau(this.niveau)) this.feuille.dire("Niveau non enregistré : le serveur n'a pas répondu."); }
  agir(x) {
    if (x === 'moins') this.allerA(this.niveau - 1);
    else if (x === 'plus') this.allerA(this.niveau + 1);
    else if (x === 'nouvelle') this.nouvelle();
    else if (x === 'travers') { this.travers = !this.travers; this.feuille.placer(); }
    else if (x === 'mouvement') this.rejouer();
    else if (x === 'reponse') { const m = !this.montre; this.cacher(); this.montre = m; this.feuille.placer(); }
    else if (x === 'avant') {
      const p = this.memo.passe.pop(); if (!p) return;
      this.cacher(); this.memo.suite = p.suite; this.feuille.remplacer(p.dessin);
      if (p.suite.niveau !== this.niveau) { this.niveau = p.suite.niveau; this.enregistrer(); }
    }
  }
  /** La boîte orange va de la position 1 à la 3. */
  rejouer() {
    cancelAnimationFrame(this.boucle);
    const t0 = performance.now();
    const pas = now => {
      const t = Math.max(0, now - t0 - 350) / 2200;
      if (t >= 1) this.anim = null; else { this.anim = 2 * t * t * (3 - 2 * t); this.boucle = requestAnimationFrame(pas); }
      this.feuille.placer();
    };
    this.boucle = requestAnimationFrame(pas);
  }
  etat(f) {
    const $ = s => f.querySelector(s);
    $('.f-niveau b').textContent = `Niveau ${this.niveau} sur ${NIVEAUX.length}`;
    $('.f-niveau small').textContent = NIVEAUX[this.niveau - 1].nom;
    $('[data-x=moins]').disabled = this.niveau === 1; $('[data-x=plus]').disabled = this.niveau === NIVEAUX.length;
    $('[data-x=avant]').disabled = !this.memo?.passe.length;
    $('[data-x=mouvement]').disabled = !this.montre;
    $('[data-x=travers]').setAttribute('aria-pressed', this.travers);
    $('[data-x=reponse]').textContent = this.montre ? 'Cacher la réponse' : 'Voir la réponse';
  }
  dessiner(g, cadre) {
    if (!this.memo?.suite) return;
    const { boites } = this.memo.suite, P = places(cadre), ep = Math.max(2, P[0].R / 60), travers = this.travers;
    P.forEach((p, n) => {
      const vide = n === 2;
      g.lineWidth = 1.2; g.strokeStyle = vide ? '#a99be8' : '#e4e1ee';
      g.beginPath(); g.arc(p.x, p.y, p.R, 0, 7); g.stroke();
      g.font = `bold ${Math.max(15, p.R / 8)}px sans-serif`; g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillStyle = vide ? '#5a4aaa' : '#77718f'; g.fillText(n + 1, p.x - p.R, p.y - p.R);
      if (!vide) cube(g, boites[n], p, { trait: '#1b1b1f', epaisseur: ep, travers });
      else if (this.montre) {
        const t = (this.anim ?? 2) / 2, [a, , c] = boites;
        cube(g, [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t], p, { trait: '#f0641e', epaisseur: ep * 1.5, travers });
      } else { g.beginPath(); g.arc(p.x, p.y, 2.5, 0, 7); g.fill(); }
    });
  }
}
window.SuiteDeBoites = SuiteDeBoites;
}
