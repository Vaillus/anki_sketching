/**
 * practice/dessin.js — voir specs/drawing.md
 * Feuille de dessin : on dessine au stylet sur l'image de la carte et tout autour.
 * Le stylet dessine, les doigts déplacent. Les traits sont gardés en vecteurs, donc
 * annuler, zoomer et tourner l'iPad ne les abîment pas.
 */
{
const ICONES = {
  crayon: '<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M14 6l4 4"/>',
  gomme: '<path d="M8 20l-5-5L14 4l7 7-9 9z"/><path d="M8.500 9.500l7 7M8 20h13"/>',
  annuler: '<path d="M9 5L4 10l5 5"/><path d="M4 10h10a6 6 0 010 12h-3"/>',
  retablir: '<path d="M15 5l5 5-5 5"/><path d="M20 10H10a6 6 0 000 12h3"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 17l5-5 4 4 3-3 6 5"/><circle cx="15.500" cy="9" r="1.500"/>',
  vider: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
};
const icone = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[n]}</svg>`;
const TAILLES = [[1.5, 'Trait très fin'], [3, 'Trait fin'], [6, 'Trait moyen'], [14, 'Trait épais']];
const COULEURS = [['#1b1b1f', 'Noir'], ['#2456c8', 'Bleu'], ['#d2342c', 'Rouge']];
const brouillons = new Map();   // « carte#image » → dessin en cours, tant que la carte n'est pas notée
const oublier = id => { for (const cle of brouillons.keys()) if (cle.startsWith(id + '#')) brouillons.delete(cle); };

/** iPad (Safari s'y annonce comme un Mac) ou tablette tactile ; ni téléphone, ni ordinateur. */
const estTablette = () => navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) >= 700;

/**
 * Ouvre la feuille. `image` peut manquer : la feuille est alors blanche.
 * `exercice` remplace l'image par un modèle dessiné, avec ses propres boutons (voir specs/exercises.md).
 * `noter(action, jours)` renvoie (une promesse de) false si la note n'a pas pu être
 * enregistrée : le dessin est alors conservé.
 */
function ouvrir({ id, indexImage = 0, texte, image, exercice, intervalle, max, presets, noter }) {
  const f = document.createElement('div');
  f.className = 'feuille';
  f.setAttribute('role', 'dialog');
  f.setAttribute('aria-label', 'Feuille de dessin');
  f.innerHTML = `
    <div class="f-barre">
      <button class="f-btn" data-a="fermer">← Cartes</button>
      ${exercice ? exercice.barre : ''}<button class="f-btn f-titre" data-a="texte" aria-expanded="false"></button>
      <button class="f-btn" data-a="annuler" aria-label="Annuler">${icone('annuler')}</button>
      <button class="f-btn" data-a="retablir" aria-label="Rétablir">${icone('retablir')}</button>
      <button class="f-btn" data-a="modele" aria-expanded="false">${icone('image')}Modèle</button>
      <button class="f-note ease-failed" data-a="failed">Failed<small>1j</small></button>
      <button class="f-note ease-maintain" data-a="maintain">Maintain<small>${intervalle}j</small></button>
      <button class="f-note ease-change" data-a="change" aria-expanded="false">Change</button>
      <div class="f-panneau f-texte" data-p="texte" hidden></div>
      <div class="f-panneau" data-p="modele" hidden>
        <label>Opacité du modèle<input type="range" id="f-opacite" min="0" max="100"></label>
        <button class="f-btn" data-a="bouger" aria-pressed="false">Déplacer le modèle</button>
        <button class="f-btn" data-a="replacer">Remettre à sa place</button>
        <button class="f-btn" data-a="recadrer">Recadrer la feuille</button>
      </div>
      <div class="f-panneau" data-p="change" hidden>
        <div class="f-pas"><button class="f-btn" data-a="moins" aria-label="Un jour de moins">−</button><b></b><button class="f-btn" data-a="plus" aria-label="Un jour de plus">+</button></div>
        <div class="f-presets">${presets.map(j => `<button class="f-btn" data-j="${j}">${j}j</button>`).join('')}</div>
        <button class="f-btn ok" data-a="ok">OK</button>
      </div>
    </div>
    <div class="f-zone">
      <img alt="" draggable="false"><canvas class="f-modele"></canvas><canvas class="f-encre"></canvas>${exercice ? exercice.pied : ''}<div class="f-rond" hidden></div>
      <div class="f-outils" role="toolbar" aria-label="Outils">
        <button data-o="crayon" aria-label="Crayon">${icone('crayon')}</button>
        <button data-o="gomme" aria-label="Gomme">${icone('gomme')}</button><hr>
        ${TAILLES.map(([t, nom], i) => `<button data-t="${i}" aria-label="${nom}"><i style="width:${[4, 7, 12, 19][i]}px;height:${[4, 7, 12, 19][i]}px"></i></button>`).join('')}<hr>
        ${COULEURS.map(([c, nom], i) => `<button data-c="${i}" aria-label="${nom}"><i class="couleur" style="background:${c}"></i></button>`).join('')}<hr>
        <button data-a="vider" aria-label="Vider la feuille">${icone('vider')}</button>
      </div>
      <div class="f-aide">Le stylet dessine. Deux doigts déplacent et zooment.<br>Une tape à deux doigts annule, à trois doigts rétablit.<br>Frotter à trois doigts vide la feuille.</div>
    </div>`;
  document.body.append(f);
  const $ = s => f.querySelector(s);
  $('.f-titre').textContent = texte;
  $('.f-texte').textContent = texte;
  $('[data-a=modele]').hidden = !image;
  $('.f-titre').hidden = !!exercice;
  if (exercice) $('.f-aide').innerHTML = exercice.aide;
  const zone = $('.f-zone'), img = $('img'), cm = $('.f-modele'), cv = $('.f-encre'), rond = $('.f-rond'), aide = $('.f-aide');
  const ctx = cv.getContext('2d');

  // d : le dessin (gardé si on ferme sans noter). v : la vue, écran = feuille × z + (x, y).
  const cle = `${id}#${indexImage}`;
  let d = brouillons.get(cle) || { traits: [], refaits: [], cadre: null, modele: null, dx: 0, dy: 0, opacite: 100 };
  brouillons.set(cle, d);
  const v = { x: 0, y: 0, z: 1 };
  let outil = 'crayon', taille = 1, tailleGomme = 2, couleur = 0, bouger = false, jours = intervalle, dpr = 1, L = 0, H = 0;

  // ── Rendu ──
  const placer = () => {
    if (exercice && d.cadre) {
      const g = cm.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cm.width, cm.height);
      g.setTransform(dpr * v.z, 0, 0, dpr * v.z, dpr * v.x, dpr * v.y);
      exercice.dessiner(g, d.cadre);
    }
    if (d.modele) img.style.cssText = `width:${d.modele.l}px;height:${d.modele.h}px;opacity:${d.opacite / 100};transform:translate(${v.x + (d.modele.x + d.dx) * v.z}px,${v.y + (d.modele.y + d.dy) * v.z}px) scale(${v.z})`;
  };
  const pinceau = t => {
    ctx.globalCompositeOperation = t.gomme ? 'destination-out' : 'source-over';
    ctx.strokeStyle = ctx.fillStyle = t.gomme ? '#000' : t.couleur;
    ctx.lineCap = ctx.lineJoin = 'round';
  };
  const epaisseur = (t, p) => t.gomme ? t.taille : t.taille * (.3 + 1.3 * p);
  /** Trace les segments à partir du point n, lissés en passant par les milieux. */
  const tracer = (t, n) => {
    const P = t.points;
    if (n < 1) { const [x, y, p] = P[0]; ctx.beginPath(); ctx.arc(x, y, epaisseur(t, p) / 2, 0, 7); ctx.fill(); n = 1; }
    for (let i = n; i < P.length; i++) {
      const a = P[Math.max(0, i - 2)], b = P[i - 1], c = P[i];
      ctx.lineWidth = epaisseur(t, (b[2] + c[2]) / 2);
      ctx.beginPath();
      ctx.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      ctx.quadraticCurveTo(b[0], b[1], (b[0] + c[0]) / 2, (b[1] + c[1]) / 2);
      ctx.stroke();
    }
  };
  /** Le lissage s'arrête au dernier milieu : on rejoint le vrai bout du trait. */
  const finir = t => { const P = t.points, n = P.length; if (n < 2) return; ctx.lineWidth = epaisseur(t, P[n - 1][2]); ctx.beginPath(); ctx.moveTo((P[n - 2][0] + P[n - 1][0]) / 2, (P[n - 2][1] + P[n - 1][1]) / 2); ctx.lineTo(P[n - 1][0], P[n - 1][1]); ctx.stroke(); };
  const vue = () => ctx.setTransform(dpr * v.z, 0, 0, dpr * v.z, dpr * v.x, dpr * v.y);
  const rendre = () => {
    cv.style.transform = '';
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, cv.width, cv.height);
    vue();
    for (const t of d.traits.slice(d.traits.findLastIndex(t => t.vide) + 1)) { pinceau(t); tracer(t, 0); finir(t); }
    placer();
  };
  const etat = () => {
    f.querySelectorAll('[data-o]').forEach(b => b.setAttribute('aria-pressed', b.dataset.o === outil));
    f.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.t === (outil === 'gomme' ? tailleGomme : taille)));
    f.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', outil === 'crayon' && +b.dataset.c === couleur));
    $('[data-a=annuler]').disabled = !d.traits.length;
    $('[data-a=retablir]').disabled = !d.refaits.length;
    $('[data-a=bouger]').setAttribute('aria-pressed', bouger);
    $('.f-pas b').textContent = jours + 'j';
    $('#f-opacite').value = d.opacite;
    exercice?.etat(f);
  };
  const recadrer = () => {
    if (!d.cadre) return;
    v.z = Math.min(L / d.cadre.l, H / d.cadre.h);
    v.x = (L - d.cadre.l * v.z) / 2; v.y = (H - d.cadre.h * v.z) / 2;
    rendre();
  };
  const dimensionner = () => {
    L = zone.clientWidth; H = zone.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2);
    for (const c of [cm, cv]) { c.width = L * dpr; c.height = H * dpr; }
    if (exercice && !d.traits.length) d.cadre = null;   // rien de dessiné : on s'adapte à la nouvelle forme
    if (!d.cadre && !image) d.cadre = { l: L, h: H };
    if (!d.cadre && img.naturalWidth) {
      // Le modèle d'un côté, du papier libre de l'autre : à droite en paysage, dessous en portrait.
      const g = 74, m = 18, paysage = L > H, bl = paysage ? L * .5 - g : L - g - m, bh = paysage ? H - 2 * m : H * .46 - m;
      const k = Math.min(bl / img.naturalWidth, bh / img.naturalHeight), l = img.naturalWidth * k, h = img.naturalHeight * k;
      d.cadre = { l: L, h: H };
      d.modele = { x: g + (bl - l) / 2, y: m + (bh - h) / 2, l, h };
    }
    recadrer();
  };

  // ── Stylet, souris et doigts ──
  const doigts = new Map();
  let trait = null, stylet = null, glisse = null, geste = null, frotte = null, tape = null, dernierStylet = -1e9;
  const pos = e => { const r = zone.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const point = e => { const [x, y] = pos(e); return [(x - v.x) / v.z, (y - v.y) / v.z, e.pointerType === 'pen' ? e.pressure : .5]; };
  const cercle = e => { const [x, y] = pos(e), t = trait.taille * v.z; rond.hidden = false; rond.style.width = rond.style.height = t + 'px'; rond.style.transform = `translate(${x - t / 2}px,${y - t / 2}px)`; };
  const finGeste = () => { if (geste?.bouge) rendre(); geste = null; };
  const annuler = () => { if (d.traits.length) { d.refaits.push(d.traits.pop()); rendre(); etat(); } };
  const vider = () => {
    if (!d.traits.length || d.traits.at(-1).vide) return;
    d.traits.push({ vide: true }); d.refaits = []; rendre(); etat();
    aide.textContent = 'Feuille vidée. Une tape à deux doigts pour revenir en arrière.';
    aide.hidden = false;
    clearTimeout(vider.t); vider.t = setTimeout(() => { aide.hidden = true; }, 3000);
  };
  /** Trois doigts qui frottent de gauche à droite : deux changements de sens vident la feuille. */
  const frotter = () => {
    const x = [...doigts.values()].reduce((s, p) => s + p[0], 0) / doigts.size, ecart = x - frotte.x;
    if (ecart * frotte.sens > 0) { frotte.x = x; return; }
    if (Math.abs(ecart) < 20) return;
    if (frotte.sens) frotte.retours++;
    frotte.sens = Math.sign(ecart); frotte.x = x;
    if (frotte.retours === 2) { frotte = null; vider(); }
  };
  const retablir = () => { if (d.refaits.length) { d.traits.push(d.refaits.pop()); rendre(); etat(); } };

  zone.addEventListener('pointerdown', e => {
    if (e.target.closest('.f-outils, .f-pied')) return;
    e.preventDefault(); aide.hidden = true; panneau(null);
    if (e.pointerType === 'touch') {
      // Paume : tout contact pendant ou juste après le stylet est ignoré.
      if (stylet !== null || performance.now() - dernierStylet < 400) return;
      if (!doigts.size) tape = { debut: performance.now(), n: 0, depart: new Map() };
      doigts.set(e.pointerId, pos(e));
      if (tape) { tape.n = Math.max(tape.n, doigts.size); tape.depart.set(e.pointerId, pos(e)); }
      if (doigts.size === 2) geste = { depart: [...doigts].map(([k, p]) => [k, p]), v0: { ...v }, bouge: false };
      if (doigts.size > 2 && geste) { const { bouge, v0 } = geste; geste = null; if (bouge) { Object.assign(v, v0); rendre(); } }
      frotte = doigts.size === 3 ? { x: [...doigts.values()].reduce((s, p) => s + p[0], 0) / 3, sens: 0, retours: 0 } : null;
      return;
    }
    if (stylet !== null || e.button > 0) return;
    if (geste?.bouge) finGeste();
    doigts.clear(); geste = frotte = tape = null; stylet = e.pointerId;
    try { zone.setPointerCapture(e.pointerId); } catch {}
    if (bouger) { glisse = { p: pos(e), dx: d.dx, dy: d.dy }; return; }
    const g = outil === 'gomme';
    trait = { gomme: g, couleur: COULEURS[couleur][0], taille: g ? TAILLES[tailleGomme][0] * 5 : TAILLES[taille][0], points: [point(e)] };
    vue(); pinceau(trait); tracer(trait, 0);
    if (g) cercle(e);
  });
  zone.addEventListener('pointermove', e => {
    if (e.pointerId === stylet) {
      if (glisse) { const p = pos(e); d.dx = glisse.dx + (p[0] - glisse.p[0]) / v.z; d.dy = glisse.dy + (p[1] - glisse.p[1]) / v.z; placer(); return; }
      if (!trait) return;
      const n = trait.points.length, evs = e.getCoalescedEvents?.() || [];
      for (const c of evs.length ? evs : [e]) {
        const q = point(c), a = trait.points.at(-1);
        if (Math.hypot(q[0] - a[0], q[1] - a[1]) * v.z < .7) continue;
        q[2] = a[2] * .6 + q[2] * .4;   // pression adoucie, pour un trait régulier
        trait.points.push(q);
      }
      if (trait.points.length > n) tracer(trait, n);
      if (trait.gomme) cercle(e);
    } else if (doigts.has(e.pointerId)) {
      const p = pos(e), o = tape?.depart.get(e.pointerId);
      doigts.set(e.pointerId, p);
      if (o && Math.hypot(p[0] - o[0], p[1] - o[1]) >= 10) tape = null;
      if (frotte) { frotter(); return; }
      if (!geste || doigts.size !== 2) return;
      const [[k1, a], [k2, b]] = geste.depart, A = doigts.get(k1), B = doigts.get(k2);
      if (!A || !B) return;
      if (!geste.bouge && Math.max(Math.hypot(A[0] - a[0], A[1] - a[1]), Math.hypot(B[0] - b[0], B[1] - b[1])) < 8) return;
      geste.bouge = true;
      const v0 = geste.v0, d0 = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
      v.z = Math.max(.25, Math.min(8, v0.z * Math.hypot(A[0] - B[0], A[1] - B[1]) / d0));
      const k = v.z / v0.z;
      v.x = (A[0] + B[0]) / 2 - ((a[0] + b[0]) / 2 - v0.x) * k;
      v.y = (A[1] + B[1]) / 2 - ((a[1] + b[1]) / 2 - v0.y) * k;
      // Pendant le geste on déplace l'image du dessin ; il est retracé net à la fin.
      cv.style.transform = `translate(${v.x - v0.x * k}px,${v.y - v0.y * k}px) scale(${k})`;
      placer();
    }
  });
  const lever = e => {
    if (e.pointerId === stylet) {
      if (e.pointerType === 'pen') dernierStylet = performance.now();
      stylet = null; glisse = null; rond.hidden = true;
      if (trait) { finir(trait); d.traits.push(trait); d.refaits = []; trait = null; etat(); }
    } else if (doigts.delete(e.pointerId)) {
      frotte = null; finGeste();
      if (e.type !== 'pointerup') tape = null;
      if (doigts.size || !tape) return;
      // Tous les doigts sont levés : c'est le plus grand nombre posé ensemble qui compte.
      const { n, debut } = tape;
      tape = null;
      if (performance.now() - debut > 350) return;
      if (n === 2) annuler(); else if (n === 3) retablir();
    }
  };
  zone.addEventListener('pointerup', lever);
  zone.addEventListener('pointercancel', lever);
  // Safari : sans cela, la loupe, la sélection et le défilement se déclenchent sous le stylet.
  for (const n of ['touchstart', 'touchmove']) zone.addEventListener(n, e => { if (!e.target.closest('.f-outils, .f-pied')) e.preventDefault(); }, { passive: false });
  f.addEventListener('contextmenu', e => e.preventDefault());
  f.addEventListener('gesturestart', e => e.preventDefault());

  // ── Boutons ──
  function panneau(nom) {
    f.querySelectorAll('[data-p]').forEach(p => { p.hidden = p.dataset.p !== nom; $(`[data-a=${p.dataset.p}]`).setAttribute('aria-expanded', !p.hidden); });
  }
  const basculer = nom => panneau($(`[data-p=${nom}]`).hidden ? nom : null);
  const quitter = () => { exercice?.fermer(); ro.disconnect(); removeEventListener('keydown', clavier, true); f.remove(); };
  const repondre = async (action, j) => { quitter(); if (await noter(action, j) !== false) { oublier(id); exercice?.oublier(); } };
  const actions = {
    fermer: quitter, annuler, retablir,
    texte: () => basculer('texte'), modele: () => basculer('modele'), change: () => basculer('change'),
    bouger: () => { bouger = !bouger; panneau(null); }, replacer: () => { d.dx = d.dy = 0; bouger = false; placer(); }, recadrer,
    vider,
    moins: () => { jours = Math.max(1, jours - 1); }, plus: () => { jours = Math.min(max, jours + 1); },
    failed: () => repondre('failed', 1), maintain: () => repondre('maintain', intervalle), ok: () => repondre('change', jours),
  };
  f.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const { a, o, t, c, j } = b.dataset;
    if (o) { outil = o; bouger = false; }
    if (t) { outil === 'gomme' ? tailleGomme = +t : taille = +t; }
    if (c) { couleur = +c; outil = 'crayon'; bouger = false; }
    if (j) jours = +j;
    if (a) actions[a]();
    if (b.dataset.x) { panneau(null); exercice.agir(b.dataset.x); }
    if (f.isConnected) etat();
  });
  $('#f-opacite').addEventListener('input', e => { d.opacite = +e.target.value; placer(); });
  const clavier = e => {
    if (e.key === 'Escape') { e.stopPropagation(); actions.fermer(); }
    else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? retablir() : annuler(); }
    e.stopPropagation();   // les raccourcis 1/2/3 de Practice ne notent pas la carte pendant le dessin
  };
  addEventListener('keydown', clavier, true);
  const ro = new ResizeObserver(dimensionner);
  img.addEventListener('load', dimensionner);
  if (image) img.src = image; else img.hidden = true;
  ro.observe(zone);
  if (d.traits.length) aide.hidden = true;
  exercice?.ouvrir({
    placer, etat, dessin: () => d,
    /** Change le dessin en cours ; sans argument, une feuille neuve. */
    remplacer: neuf => { d = neuf || { traits: [], refaits: [], cadre: null, modele: null, dx: 0, dy: 0, opacite: 100 }; brouillons.set(cle, d); aide.hidden = true; if (L) dimensionner(); },
    dire: texte => { aide.textContent = texte; aide.hidden = false; clearTimeout(vider.t); vider.t = setTimeout(() => { aide.hidden = true; }, 4000); },
  });
  etat();
}
/** Vrai si une feuille est ouverte ou si un dessin non noté serait perdu au rechargement. */
const enCours = () => !!document.querySelector('.feuille') || [...brouillons.values()].some(d => d.traits.length);
window.Dessin = { ouvrir, estTablette, icone, enCours };
}
