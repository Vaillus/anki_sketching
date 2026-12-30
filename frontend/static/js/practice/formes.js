/**
 * practice/formes.js — voir specs/exercises.md
 * Neuf exercices de formes générés. Chacun a un ou plusieurs niveaux (seulement là où la
 * difficulté change vraiment) et sait
 * tirer une planche (une liste de figures) puis dessiner une figure, avec ou sans sa réponse.
 * Un trapèze = un carré tourné dans l'espace et vu en perspective : [s, t, p, D].
 * s : inclinaison du carré, t : direction de cette inclinaison à l'écran, p : rotation du carré dans son plan
 * (en degrés), D : distance de l'œil, en demi-côtés. L'ellipse est le cercle inscrit, projeté.
 */
{
const RAD = Math.PI / 180, au = (a, b) => a + Math.random() * (b - a), signe = () => Math.random() < .5 ? -1 : 1;
const melange = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** Carré debout tourné de y, vu de e plus haut ou plus bas, converti en [s, t, p]. */
const mur = (y, e) => {
  const [cy, sy, ce, se] = [Math.cos(y * RAD), Math.sin(y * RAD), Math.cos(e * RAD), Math.sin(e * RAD)];
  const u = [cy, -sy * se], n = [-sy, -cy * se, cy * ce], s = Math.acos(n[2]), t = Math.atan2(n[1], n[0]);
  const uz = sy * ce, up = (u[0] * Math.cos(t) + u[1] * Math.sin(t)) * Math.cos(s) - uz * Math.sin(s), uq = -u[0] * Math.sin(t) + u[1] * Math.cos(t);
  return [s / RAD, t / RAD, Math.atan2(uq, up) / RAD];
};
/** Du plus facile au plus difficile. Chaque niveau fait six trapèzes ; i sert à varier d'un trapèze à l'autre. */
const auSol = i => [au(38, 62), i % 3 ? 90 : 270, 8 + au(i, i + 1) * 74 / 6, au(4.5, 6)], auMur = i => [...mur((i % 2 ? 1 : -1) * au(28, 60), (i % 4 < 2 ? 1 : -1) * au(10, 25)), au(4, 5.5)], libreT = i => [au(30, 60), au(i, i + 1) * 60, au(0, 90), au(4, 5.5)], ecrase = i => [au(60, 73), au(i, i + 1) * 60, au(0, 90), au(3.4, 4.5)];
const TRAPEZES = [
  { nom: 'Droits', un: i => [au(28, 60), 90 * (i % 4), 0, au(3.8, 5)] },
  { nom: 'Dans tous les sens', un: i => [auSol, auMur, libreT, ecrase, auMur, libreT][i](i) },
];
const six = f => melange([0, 1, 2, 3, 4, 5].map(f));

/** Points à l'écran, le trapèze tenant dans un cercle de centre (x, y) et de rayon R. */
function calculer([s, t, p, D], { x, y, R }) {
  const [cs, ss, ct, st, cp, sp] = [s, t, p].flatMap(a => [Math.cos(a * RAD), Math.sin(a * RAD)]);
  const P = [cs * ct, cs * st, -ss], Q = [-st, ct, 0];
  const f = (a, b) => { const i = a * cp - b * sp, j = a * sp + b * cp, k = D / (D + i * P[2]); return [(i * P[0] + j * Q[0]) * k, (i * P[1] + j * Q[1]) * k]; };
  const c = [f(-1, -1), f(1, -1), f(1, 1), f(-1, 1)], milieu = n => (Math.min(...c.map(q => q[n])) + Math.max(...c.map(q => q[n]))) / 2;
  const mx = milieu(0), my = milieu(1), k = R / Math.max(...c.map(q => Math.hypot(q[0] - mx, q[1] - my)));
  const place = q => [x + (q[0] - mx) * k, y + (q[1] - my) * k];
  const coins = c.map(place), ellipse = Array.from({ length: 360 }, (_, i) => place(f(Math.cos(i * RAD), Math.sin(i * RAD))));
  // Le centre d'une ellipse est celui de sa boîte englobante ; ses axes vont au point le plus loin et au plus proche.
  const cx = (Math.min(...ellipse.map(q => q[0])) + Math.max(...ellipse.map(q => q[0]))) / 2, cy = (Math.min(...ellipse.map(q => q[1])) + Math.max(...ellipse.map(q => q[1]))) / 2;
  const d = ellipse.map(q => Math.hypot(q[0] - cx, q[1] - cy)), axe = r => { const q = ellipse[d.indexOf(r)]; return [q, [2 * cx - q[0], 2 * cy - q[1]]]; };
  return { coins, ellipse, axes: [axe(Math.max(...d)), axe(Math.min(...d))] };
}
const chemin = (g, pts, ferme) => { g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); if (ferme) g.closePath(); g.stroke(); };
const NOIR = '#1b1b1f', GRIS = '#8d88a3', ORANGE = '#f0641e';
const trait = (g, couleur, ep, pts, ferme) => { g.strokeStyle = couleur; g.lineWidth = ep; chemin(g, pts, ferme); };
const point = (g, [x, y], r = 3.5) => { g.fillStyle = NOIR; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
/** Points d'une ellipse de demi-axes a et b, a étant tourné de t degrés. */
const ovale = (x, y, a, b, t) => { const c = Math.cos(t * RAD), s = Math.sin(t * RAD); return Array.from({ length: 180 }, (_, i) => { const u = a * Math.cos(2 * i * RAD), v = b * Math.sin(2 * i * RAD); return [x + u * c - v * s, y + u * s + v * c]; }); };
const segment = (x, y, l, t) => { const c = l * Math.cos(t * RAD), s = l * Math.sin(t * RAD); return [[x - c, y - s], [x + c, y + s]]; };

// ── Rectangles : [rapport hauteur / largeur, angle] ──
const couche = i => i % 2 ? 90 : 0;
const RECTANGLES = [{ un: i => i < 4 ? [[au(.8, 1), au(.55, .8), au(.55, .8), au(.25, .5)][i], couche(i + (Math.random() < .5))] : [au(.3, .8), signe() * au(15, 75)] }];
const rectangle = ([q, t], { x, y, R }) => {
  const a = R / Math.hypot(1, q), b = a * q, c = Math.cos(t * RAD), s = Math.sin(t * RAD);
  return { coins: [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]), ellipse: ovale(x, y, a, b, t), axes: [segment(x, y, a, t), segment(x, y, b, t + 90)] };
};
const inscrite = (g, { coins, ellipse, axes }, montre, voirAxes) => {
  trait(g, NOIR, 2, coins, true);
  if (!montre) return;
  trait(g, ORANGE, 3, ellipse, true);
  if (voirAxes) for (const a of axes) trait(g, ORANGE, 1.5, a);
};

// ── Petits axes : [angle de l'axe, demi grand axe, ouverture, position du point imposé ou null] ──
const axe = (t, impose) => [t, au(.5, .72), au(.2, .75), impose ? signe() * au(25, 65) + (Math.random() < .5 ? 180 : 0) : null];
const AXES = [
  { nom: 'Ellipse libre', un: i => axe(au(i, i + 1) * 30) },
  { nom: 'Passer par un point', un: i => axe(au(i, i + 1) * 30, true) },
];
const dessinerAxe = (g, [t, a, q, p, ouvert], { x, y, R }, montre, voirAxes) => {
  const A = a * R, B = A * q, bouts = segment(x, y, B, t);
  g.setLineDash([7, 6]); trait(g, GRIS, 1.5, segment(x, y, R, t)); g.setLineDash([]);
  if (ouvert || p !== null) { trait(g, NOIR, 3, bouts); bouts.forEach(b => point(g, b)); } else point(g, [x, y]);
  if (p !== null) { const u = A * Math.cos(p * RAD), v = B * Math.sin(p * RAD), c = Math.cos((t + 90) * RAD), s = Math.sin((t + 90) * RAD); point(g, [x + u * c - v * s, y + u * s + v * c], 5); }
  if (!montre) return;
  trait(g, ORANGE, 3, ovale(x, y, A, B, t + 90), true);
  if (voirAxes) trait(g, ORANGE, 1.5, segment(x, y, A, t + 90));
};

// ── Tour : [demi-largeur en haut, au milieu, en bas, ouverture de l'exemple]. Hauteurs de -1 (haut) à 1. ──
const ETAGES = 11;
const PROFILS = [   // sablier, tonneau, cône
  () => [au(.5, .68), au(.22, .34), au(.5, .68)], () => [au(.26, .4), au(.52, .68), au(.26, .4)],
  () => { const a = au(.22, .32), b = au(.55, .7); return Math.random() < .5 ? [a, (a + b) / 2 - .06, b] : [b, (a + b) / 2 - .06, a]; },
];
const ouvertureTour = () => au(.16, .38);
const dessinerTour = (g, [haut, milieu, bas, q], { x, y, R }, montre) => {
  const S = R / 1.25, lieu = (u, v) => [x + S * u, y + S * v];
  const largeur = v => milieu + (bas - haut) / 2 * v + ((haut + bas) / 2 - milieu) * v * v;   // parabole passant par les trois largeurs
  const bord = m => Array.from({ length: 61 }, (_, i) => { const v = -1.12 + 2.24 * i / 60; return lieu(m * largeur(v), v); });
  trait(g, NOIR, 1.5, [lieu(0, -1.12), lieu(0, 1.12)]);
  trait(g, NOIR, 3, bord(-1)); trait(g, NOIR, 3, bord(1));
  if (!montre) return;
  for (let i = 0; i < ETAGES; i++) {
    const v = -.92 + 1.84 * i / (ETAGES - 1);
    // Demi grand axe tel que l'ellipse touche les deux bords sans les couper.
    let a = largeur(v);
    for (let n = 0; n < 12; n++) { let m = 9; for (let t = -80; t <= 80; t += 4) m = Math.min(m, largeur(v + q * a * Math.sin(t * RAD)) / Math.cos(t * RAD)); a = (a + m) / 2; }
    trait(g, ORANGE, 2.5, ovale(...lieu(0, v), a * S, q * a * S, 0), true);
  }
};

// ── Courbes : une courbe = la liste de ses points de passage, dans un cercle de rayon 1 ──
/** Courbe lisse (spline cubique naturelle) passant par tous les points. */
const lisse = pts => {
  const T = [0]; for (let i = 1; i < pts.length; i++) T.push(T[i - 1] + Math.sqrt(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])) + 1e-6);
  const n = pts.length - 1, h = T.slice(1).map((t, i) => t - T[i]);
  const courbure = [0, 1].map(k => {
    const M = Array(n + 1).fill(0), c = [0], d = [0];
    for (let i = 1; i < n; i++) {
      const m = 2 * (h[i - 1] + h[i]) - h[i - 1] * c[i - 1];
      c[i] = h[i] / m; d[i] = (6 * ((pts[i + 1][k] - pts[i][k]) / h[i] - (pts[i][k] - pts[i - 1][k]) / h[i - 1]) - h[i - 1] * d[i - 1]) / m;
    }
    for (let i = n - 1; i > 0; i--) M[i] = d[i] - c[i] * M[i + 1];
    return M;
  });
  const out = [];
  for (let i = 0; i < n; i++) for (let j = i ? 1 : 0; j <= 24; j++) {
    const a = 1 - j / 24, b = j / 24;
    out.push([0, 1].map(k => a * pts[i][k] + b * pts[i + 1][k] + ((a ** 3 - a) * courbure[k][i] + (b ** 3 - b) * courbure[k][i + 1]) * h[i] ** 2 / 6));
  }
  return out;
};
/** n points le long de f(0..1), tournés au hasard et ramenés dans le cercle. */
const semer = (f, n, tourne = au(0, 360)) => {
  const c = Math.cos(tourne * RAD), s = Math.sin(tourne * RAD), m = signe();
  const p = Array.from({ length: n }, (_, i) => f((i + (i && i < n - 1 ? au(-.18, .18) : 0)) / (n - 1))).map(([x, y]) => [x * c - m * y * s, x * s + m * y * c]);
  const L = lisse(p), mi = k => (Math.min(...L.map(q => q[k])) + Math.max(...L.map(q => q[k]))) / 2, mx = mi(0), my = mi(1), k = .95 / Math.max(...L.map(q => Math.hypot(q[0] - mx, q[1] - my)));
  return p.map(q => [(q[0] - mx) * k, (q[1] - my) * k]);
};
const spirale = (tours, b) => t => { const a = tours * 360 * t * RAD, q = Math.exp(b * a); return [q * Math.cos(a), q * Math.sin(a)]; };
const COURBES = [   // un arc, une courbe qui accélère, un S, des vagues, une spirale
  () => semer(spirale(au(.2, .4), 0), 4),
  () => semer(spirale(au(.42, .55), au(.3, .5)), 5),
  () => { const a = au(.3, .5), p = au(-.4, .4); return semer(t => [2 * t, a * Math.sin(t * 2 * Math.PI) + p * t], 6); },
  () => { const a = au(.22, .34), g = au(-.12, .12), w = au(1.5, 2); return semer(t => [2 * t, (a + g * t) * Math.sin(t * w * 2 * Math.PI)], 9, au(-30, 30)); },
  () => semer(spirale(au(1.1, 1.4), au(.17, .23)), 10),
];
const dessinerCourbe = (g, pts, { x, y, R }, montre) => {
  const ici = q => [x + q[0] * R, y + q[1] * R];
  if (montre) trait(g, ORANGE, 3, lisse(pts).map(ici));
  pts.forEach(q => point(g, ici(q), 4));
};

// ── Miroir : [angle de l'axe, points de la moitié donnée], en (distance à l'axe, position le long de l'axe) ──
const moitie = n => { for (;;) {
  const pts = Array.from({ length: n }, (_, i) => [au(.12, .58), -.78 + 1.56 * i / (n - 1)]);
  const sauts = pts.slice(1).map((q, i) => q[0] - pts[i][0]), L = lisse(pts);
  if (sauts.every(a => Math.abs(a) > .1) && (sauts.every((a, i) => !i || a * sauts[i - 1] < 0)) && L.every(q => q[0] > .08 && q[0] < .62)) return pts;
} };
const MIROIRS = [
  { nom: 'Axe droit', un: i => [0, moitie(3 + (i + (Math.random() < .5)) % 2)] },
  { nom: 'Axe penché', un: () => [signe() * au(15, 75), moitie(Math.random() < .6 ? 4 : 5)] },
];
const dessinerMiroir = (g, [t, pts, cote], { x, y, R }, montre, voirAxes) => {
  const c = Math.cos(t * RAD), s = Math.sin(t * RAD), lieu = m => ([u, v]) => [x + R * (m * u * c - v * s), y + R * (m * u * s + v * c)], L = lisse(pts);
  g.setLineDash([7, 6]); trait(g, GRIS, 1.5, [lieu(1)([0, -.95]), lieu(1)([0, .95])]); g.setLineDash([]);
  trait(g, NOIR, 2.5, L.map(lieu(cote)));
  if (!montre) return;
  trait(g, ORANGE, 3, L.map(lieu(-cote)));
  if (voirAxes) for (const q of pts) trait(g, ORANGE, 1.2, [lieu(cote)(q), lieu(-cote)(q)]);
};

// ── Reflet : [tour de la caméra, hauteur du regard, forme], la forme en (x, y, z), le miroir debout en x = 0 ──
const rect = (x1, x2, z1, z2) => [[x1, 0, z1], [x2, 0, z1], [x2, 0, z2], [x1, 0, z2]];
const camera = f => [signe() * au(20, 48), au(28, 45), f];
const cadreZ = () => { const l = au(.7, 1.2), m = au(-.25, .25); return [m - l, m + l]; };
const colle = () => camera(rect(0, au(1, 1.9), ...cadreZ())), distant = () => { const a = au(.35, .9); return camera(rect(a, a + au(1, 1.7), ...cadreZ())); }, tourne = () => { const a = signe() * au(20, 45) * RAD, c = Math.cos(a), s = Math.sin(a), q = rect(-au(.55, .85), au(.55, .85), -.6, .6).map(([x, , z]) => [x * c - z * s, 0, x * s + z * c]), m = Math.min(...q.map(p => p[0])) - au(.25, .6); return camera(q.map(p => [p[0] - m, 0, p[2]])); }, enL = () => { const a = au(.3, .6), b = a + au(1.3, 1.8), [z1, z2] = cadreZ(), m = a + (b - a) * au(.35, .6), n = z1 + (z2 - z1) * au(.35, .6); let q = [[a, 0, z1], [b, 0, z1], [b, 0, n], [m, 0, n], [m, 0, z2], [a, 0, z2]]; if (Math.random() < .5) q = q.map(p => [a + b - p[0], 0, p[2]]); return camera(q); }, debout = () => { const a = au(.3, .8), b = a + au(1, 1.6), z = au(-.8, .8), h = au(.8, 1.3), h2 = h * au(.45, 1); return camera([[a, 0, z], [b, 0, z], [b, h2, z], [a, h, z]]); };
const REFLETS = [
  { nom: 'Rectangle au sol', un: i => (i ? distant : colle)() },
  { nom: 'De travers ou en L', un: i => (i ? enL : tourne)() },
  { nom: 'Debout', un: debout },
];
const dessinerReflet = (g, [lacet, haut, forme], { x, y, R }, montre, voirAxes) => {
  const [cy, sy, ce, se] = [Math.cos(lacet * RAD), Math.sin(lacet * RAD), Math.cos(haut * RAD), Math.sin(haut * RAD)], D = 7;
  const f = ([X, Y, Z]) => { const a = X * cy + Z * sy, b = Z * cy - X * sy, k = D / (D + b * ce - Y * se); return [a * k, -(b * se + Y * ce) * k]; };
  const glace = [[0, 0, -1.4], [0, 1.3, -1.4], [0, 1.3, 1.4], [0, 0, 1.4]].map(f), donnee = forme.map(([a, b, c]) => f([-a, b, c])), reflet = forme.map(f), tout = [...glace, ...donnee, ...reflet];
  const mi = k => (Math.min(...tout.map(q => q[k])) + Math.max(...tout.map(q => q[k]))) / 2, mx = mi(0), my = mi(1), S = R / Math.max(...tout.map(q => Math.hypot(q[0] - mx, q[1] - my)));
  const ici = q => [x + (q[0] - mx) * S, y + (q[1] - my) * S];
  g.setLineDash([7, 6]); trait(g, GRIS, 1.5, glace.map(ici), true); g.setLineDash([]);
  trait(g, GRIS, 2, [ici(glace[0]), ici(glace[3])]);
  trait(g, NOIR, 2.5, donnee.map(ici), true);
  if (!montre) return;
  trait(g, ORANGE, 3, reflet.map(ici), true);
  if (voirAxes) donnee.forEach((q, i) => trait(g, ORANGE, 1.2, [ici(q), ici(reflet[i])]));
};

// ── Échauffement : la planche ne donne que les lignes, les ronds et les ellipses sont à dessiner ──
/** Formes [u, v, s] entre les bords haut(u) et bas(u), qui touchent les deux. s : demi grand axe, q : ouverture,
 *  t : angle du grand axe avec la verticale, k : 1 = côte à côte, moins = qui se chevauchent. */
const remplir = (haut, bas, u0, u1, q, t = 0, k = 1, mini = 4) => {
  const c = Math.cos(t * RAD), s = Math.sin(t * RAD), O = [];
  for (let i = 0; i < 60; i++) { const a = Math.cos(6 * i * RAD), b = q * Math.sin(6 * i * RAD); O.push([a * s + b * c, -a * c + b * s]); }
  const large = Math.max(...O.map(o => o[0])), norme = (x, y) => Math.hypot(x * s - y * c, (x * c + y * s) / q);
  const tient = (u, r) => { let a = -1e9, b = 1e9; for (const [x, y] of O) { a = Math.max(a, haut(u + x * r) - y * r); b = Math.min(b, bas(u + x * r) - y * r); } return a <= b ? (a + b) / 2 : null; };
  const poser = u => { let a = 0, b = 400; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; tient(u, m) === null ? b = m : a = m; } return [u, tient(u, a), a]; };
  const out = [];
  for (let u = u0; u < u1; u += .5) {
    const f = poser(u), d = out.at(-1);
    if (f[1] === null || f[2] < mini || u - f[2] * large < u0) continue;
    if (u + f[2] * large > u1) { if (bas(u) - haut(u) < 1) continue; break; }
    if (!d || norme(u - d[0], f[1] - d[1]) >= (f[2] + d[2]) * k) out.push(f);
  }
  return out;
};
const ECHAUFFEMENT = [
  // Trois bandes : [ouverture, penché, hauteurs des deux premières, courbe : milieu, creux, ondulations, décalage]
  { titre: 'Ronds', tirer: () => ['bandes', 1, 0, ...bandes()] },
  { titre: 'Ellipses', tirer: () => ['bandes', au(.42, .6), au(12, 28), ...bandes()] },
  { titre: 'Ellipses qui grandissent', tirer: () => ['eventail', signe(), au(22, 32), au(52, 64), au(.4, .6)] },
  { titre: 'Petits ronds autour du grand', tirer: () => ['couronne', Math.round(au(13, 20))] },
  { titre: "Ellipses dans l'ellipse", tirer: () => ['dedans', au(.55, .78), au(-22, 22), au(.24, .36)] },
];
const bandes = () => [au(.24, .31), au(.24, .31), au(.46, .54), signe() * au(.26, .34), au(.8, 1.3), au(-.12, .12)];
const VOLETS = {
  bandes(g, [q, t, h1, h2, m, creux, w, dec], { w: W, h: H, lieu }, montre, placer) {
    const y1 = 8, y4 = H - 8, y2 = y1 + h1 * (y4 - y1), y3 = y2 + h2 * (y4 - y1), onde = u => y3 + (y4 - y3) * (m + creux * Math.cos((u / W * w + dec) * 2 * Math.PI));
    trait(g, NOIR, 2, [lieu(0, 0), lieu(0, H)]);
    for (const y of [y1, y2, y3, y4]) trait(g, NOIR, 2, [lieu(0, y), lieu(W, y)]);
    trait(g, NOIR, 2, Array.from({ length: 81 }, (_, i) => lieu(W * i / 80, onde(W * i / 80))));
    if (!montre) return;
    for (const [a, b, k] of [[() => y1, () => y2, 1], [() => y2, () => y3, .55], [() => y3, onde, 1], [onde, () => y4, 1]])
      for (const [u, v, s] of placer(a, b, 2, W, q, t, k)) trait(g, ORANGE, 2, ovale(...lieu(u, v), s, s * q, t - 90), true);
  },
  eventail(g, [sens, a1, a2, q], { w: W, h: H, lieu }, montre, placer) {
    const L = Math.min(W, H), x0 = (W - sens * L) / 2, A = [0, a1, a2, 90], dir = (a, r, v = 0) => { const c = Math.cos(a * RAD), s = Math.sin(a * RAD); return lieu(x0 + sens * (r * c - v * s), r * s + v * c); };
    for (const a of A) trait(g, NOIR, 2, [dir(a, 0), dir(a, L)]);
    if (!montre) return;
    A.slice(1).forEach((b, i) => {
      const m = (A[i] + b) / 2, p = Math.tan((b - A[i]) / 2 * RAD);
      for (const [u, v, s] of placer(u => -p * u, u => p * u, 6, L * .97, q)) trait(g, ORANGE, 2, ovale(...dir(m, u, v), s, s * q, sens > 0 ? m + 90 : 90 - m), true);
    });
  },
  couronne(g, [n], { w: W, h: H, lieu }, montre, placer) {
    const s = Math.sin(Math.PI / n), R = Math.min(W, H) / 2 * .98 * (1 - s) / (1 + s), r = R * s / (1 - s), C = [W / 2, H / 2];
    trait(g, NOIR, 2, ovale(...lieu(...C), R, R, 0), true);
    if (!montre) return;
    trait(g, ORANGE, 2, ovale(...lieu(...C), r, r, 0), true);
    for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; trait(g, ORANGE, 2, ovale(...lieu(C[0] + (R + r) * Math.sin(a), C[1] - (R + r) * Math.cos(a)), r, r, 0), true); }
  },
  dedans(g, [q, t, o], { w: W, h: H, lieu }, montre, placer) {
    const c = Math.cos(t * RAD), s = Math.sin(t * RAD), A = Math.min(W / 2 / 1.12, H / 2 / Math.hypot(s, q * c), H / 2 / Math.max(.01, 1.12 * Math.abs(s))) * .98, B = A * q;
    const ici = (u, v) => lieu(W / 2 + u * c - v * s, H / 2 + u * s + v * c), bord = u => Math.abs(u) < A ? B * Math.sqrt(1 - u * u / A / A) : -1e3;
    trait(g, NOIR, 2, ovale(...ici(0, 0), A, B, t), true); trait(g, NOIR, 1.5, [ici(-1.12 * A, 0), ici(1.12 * A, 0)]);
    if (montre) for (const [u, v, r] of placer(u => -bord(u), bord, -A, A, o, 0, .72, B * .3)) trait(g, ORANGE, 2, ovale(...ici(u, v), r, r * o, t + 90), true);
  },
};
/** Deux volets en haut et trois en bas ; en portrait, l'un sous l'autre puis trois plus petits. */
const disposerEchauffement = ({ l, h }) => {
  const g = 84, W = l - g - 24, bas = 70, H = h - bas - 8, e = 34;
  const cases = W > H ? [[0, 0, .5, .54], [.5, 0, .5, .54], [0, .54, .34, .46], [.34, .54, .3, .46], [.64, .54, .36, .46]]
    : [[0, 0, 1, .29], [0, .29, 1, .29], [0, .58, .5, .42], [.5, .58, .5, .21], [.5, .79, .5, .21]];
  return cases.map(([a, b, w, k]) => ({ x: g + a * W, y: 8 + b * H, w: w * W - e, h: k * H - 40 }));
};
const calculees = new WeakMap();   // les formes de l'exemple ne sont calculées qu'une fois par planche et par taille
const dessinerVolet = (g, figure, { x, y, w, h }, montre) => {
  const [sorte, i, ...f] = figure;
  let m = calculees.get(figure), n = 0;
  if (m?.w !== w || m.h !== h) calculees.set(figure, m = { w, h, formes: [] });
  const placer = (...a) => m.formes[n++] ||= remplir(...a);
  g.fillStyle = '#6d6880'; g.font = '15px -apple-system,"Segoe UI",Helvetica,Arial,sans-serif'; g.textBaseline = 'top';
  g.fillText(ECHAUFFEMENT[i].titre, x, y);
  VOLETS[sorte](g, f, { w, h, lieu: (u, v) => [x + u, y + 26 + v] }, montre, placer);
};

// ── Cube à compléter : [lacet, hauteur, roulis, D], angles en degrés, D = distance de l'œil en demi-côtés ──
const longueur = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Projette le cube. Le sommet proche est (1, 1, 1) ; un sommet est un masque de bits, 7 = le proche, 0 = le caché. */
const projeter = ([lacet, haut, roulis, D]) => {
  const [ca, sa, ce, se, cr, sr] = [lacet, haut, roulis].flatMap(a => [Math.cos(a * RAD), Math.sin(a * RAD)]);
  return Array.from({ length: 8 }, (_, i) => {
    const [X, Y, Z] = [1, 2, 4].map(b => i & b ? 1 : -1);
    const x1 = ca * X - sa * Z, z1 = sa * X + ca * Z, y2 = ce * Y - se * z1, z2 = se * Y + ce * z1;
    const k = D / (D - z2);
    return [(cr * x1 - sr * y2) * k, -(sr * x1 + cr * y2) * k];
  });
};
/** Les trois arêtes données, puis les six à trouver, rangées par direction : [départ, arrivée], l'arrivée étant plus loin. */
const DONNEES = [1, 2, 4].map(b => [7, 7 ^ b]);
const A_TROUVER = [1, 2, 4].flatMap(b => [1, 2, 4].filter(c => c !== b).map(c => [7 ^ c, 7 ^ c ^ b]));

/** Un tirage est gardé si les trois faces se voient bien : ni arête minuscule, ni angle trop fermé ou presque plat. */
const lisible = f => {
  const P = projeter(f), l = DONNEES.map(([a, b]) => longueur(P[a], P[b])), t = DONNEES.map(([a, b]) => Math.atan2(P[b][1] - P[a][1], P[b][0] - P[a][0]) / RAD).sort((a, b) => a - b);
  const angles = [t[1] - t[0], t[2] - t[1], 360 - t[2] + t[0]];
  return Math.min(...l) > .42 * Math.max(...l) && Math.min(...angles) > 95 && Math.max(...angles) < 158;
};
const chercher = un => { for (;;) { const f = un(); if (lisible(f)) return f; } };
/** Cubes posés, vus d'un peu haut à très haut, tournés plutôt à gauche ou plutôt à droite ; puis cubes penchés. */
const pose = (a, b) => () => [au(a, b), au(14, 52), 0, au(6.5, 9.5)];
const penche = (a, b) => () => [au(15, 75), au(14, 60), au(a, b), au(6.5, 9.5)];
const tirerCubes = () => melange([pose(18, 45), pose(45, 72), penche(20, 160), penche(200, 340)].map(chercher));

const dessinerCube = (g, f, { x, y, R }, montre, reperes) => {
  const B = projeter(f), V = B.slice(1);   // le sommet caché ne compte pas dans le cadrage
  const m = n => (Math.min(...V.map(q => q[n])) + Math.max(...V.map(q => q[n]))) / 2, mx = m(0), my = m(1);
  const k = R * .8 / Math.max(...V.map(q => Math.hypot(q[0] - mx, q[1] - my))), P = B.map(q => [x + (q[0] - mx) * k, y + (q[1] - my) * k]);
  if (montre && reperes) {   // chaque arête prolongée vers son point de fuite
    g.setLineDash([3, 7]);
    for (const [a, b] of [...DONNEES, ...A_TROUVER]) { const [p, q] = [P[a], P[b]], s = R * .62 / longueur(p, q); trait(g, ORANGE, 1.5, [q, [q[0] + (q[0] - p[0]) * s, q[1] + (q[1] - p[1]) * s]]); }
    g.setLineDash([]);
  }
  if (montre) for (const [a, b] of A_TROUVER) trait(g, ORANGE, 3, [P[a], P[b]]);
  for (const [a, b] of DONNEES) trait(g, NOIR, 2.5, [P[a], P[b]]);
  point(g, P[7], 5);
};

const EXERCICES = [
  { id: 'echauffement', nom: 'Échauffement', titre: 'Master échauffement', aide: 'Complète les lignes avec des ronds et des ellipses qui touchent les bords.', nombre: 5, NIVEAUX: [{}],
    sansReperes: true, libre: () => true, tirer: () => ECHAUFFEMENT.map((v, i) => { const [sorte, ...f] = v.tirer(); return [sorte, i, ...f]; }), disposer: disposerEchauffement, dessiner: dessinerVolet },
  { id: 'rectangles', nom: 'Rectangles', titre: 'Ellipses dans des rectangles', aide: "Dessine l'ellipse qui touche le milieu des quatre côtés.", nombre: 6, NIVEAUX: RECTANGLES,
    tirer: n => six(RECTANGLES[n - 1].un), dessiner: (g, f, p, m, a) => inscrite(g, rectangle(f, p), m, a) },
  { id: 'trapezes', nom: 'Trapèzes', titre: 'Ellipses dans des trapèzes', aide: 'Chaque trapèze est un carré vu en perspective. Dessine le cercle qui tient dedans.', nombre: 6, NIVEAUX: TRAPEZES,
    tirer: n => six(TRAPEZES[n - 1].un), dessiner: (g, f, p, m, a) => inscrite(g, calculer(f, p), m, a) },
  { id: 'petits-axes', nom: 'Petits axes', titre: 'Demi petits axes', aide: "Dessine une ellipse autour de chaque axe : son grand axe doit être bien perpendiculaire.", nombre: 6, NIVEAUX: AXES,
    libre: n => n === 1, varier: f => { f[1] = au(.5, .72); f[2] = au(.2, .75); },
    tirer: n => six(AXES[n - 1].un), dessiner: dessinerAxe },
  { id: 'tour', nom: 'Tour', titre: "Tour d'ellipses", aide: "Empile des ellipses de haut en bas : centrées sur l'axe, et qui touchent les deux bords.", nombre: 2, NIVEAUX: [{}],
    sansReperes: true, libre: () => true, varier: f => { f[3] = ouvertureTour(); }, tirer: () => melange([...PROFILS]).slice(0, 2).map(f => [...f(), ouvertureTour()]), dessiner: dessinerTour },
];
EXERCICES.push(
  { id: 'cube-coin', nom: 'Compléter le cube', titre: 'Compléter le cube', aide: 'Le point est le coin le plus proche de toi. Dessine les six arêtes qui manquent.', nombre: 4, NIVEAUX: [{}],
    tirer: tirerCubes, dessiner: dessinerCube },
  { id: 'points', nom: 'Points', titre: 'Courbe reliant des points', aide: 'Fais passer une courbe fluide par tous les points.', nombre: 4, NIVEAUX: [{}],
    libre: () => true, sansReperes: true, tirer: () => melange([...COURBES]).slice(0, 4).map(f => f()), dessiner: dessinerCourbe },
  { id: 'miroir', nom: 'Miroir', titre: 'Courbe miroir', aide: "Dessine l'autre moitié, de l'autre côté de l'axe.", nombre: 2, NIVEAUX: MIROIRS,
    tirer: n => melange([0, 1]).map(i => [...MIROIRS[n - 1].un(i), signe()]), dessiner: dessinerMiroir },
  { id: 'reflet', nom: 'Symmetry', titre: 'Symmetry', aide: 'Le cadre en pointillés est un miroir debout. Dessine le reflet de la forme noire.', nombre: 2, NIVEAUX: REFLETS,
    tirer: n => melange([0, 1]).map(i => REFLETS[n - 1].un(i)), dessiner: dessinerReflet },
);

// ── L'exercice dans la feuille de dessin ──
const planches = new Map();   // carte → planche en cours et précédentes, tant qu'elle n'est pas notée

/** Une à six figures, sur plus de colonnes en paysage qu'en portrait. */
const places = (nombre, { l, h }) => {
  const g = 70, w = l - g - 10, bas = 70, n = { 1: [1, 1], 2: [2, 1], 4: [2, 2], 6: [3, 2] }[nombre][w > h - bas ? 0 : 1], m = Math.ceil(nombre / n);
  const R = Math.min(w / n, (h - bas) / m) / 2 * .9;
  return Array.from({ length: nombre }, (_, i) => ({ x: g + w * (i % n + .5) / n, y: (h - bas) * (Math.floor(i / n) + .5) / m + 4, R }));
};

class ExerciceDeFormes {
  constructor(ex, { id, niveau, changerNiveau }) {
    this.ex = ex; this.id = id; this.changerNiveau = changerNiveau;
    this.niveau = Math.max(1, Math.min(ex.NIVEAUX.length, niveau || 1));
    this.montre = false; this.reperes = true;
    const seul = ex.NIVEAUX.length === 1;
    this.barre = `<div class="f-niveau" role="group" aria-label="${seul ? 'Exercice' : 'Niveau de difficulté'}">
      ${seul ? '' : '<button class="f-btn" data-x="moins" aria-label="Niveau plus facile">−</button>'}
      <div><b></b><small></small></div>
      ${seul ? '' : '<button class="f-btn" data-x="plus" aria-label="Niveau plus difficile">+</button>'}</div>`;
    this.pied = `<div class="f-pied">
      <button class="f-btn" data-x="avant" aria-label="Revenir à la planche précédente">‹</button>
      ${ex.sansReperes ? '' : '<button class="f-btn" data-x="reperes">Repères</button>'}
      ${ex.varier ? '<button class="f-btn" data-x="varier">Un autre exemple</button>' : ''}
      <button class="f-btn f-reponse" data-x="reponse"></button>
      <button class="f-btn" data-x="nouvelle">Nouvelle planche</button></div>`;
    this.aide = ex.aide + (seul ? '' : '<br>− et + changent le niveau.');
  }
  /** Vrai quand plusieurs dessins sont justes : la réponse n'est alors qu'un exemple. */
  get libre() { return !!this.ex.libre?.(this.niveau); }

  ouvrir(feuille) {
    this.feuille = feuille;
    this.memo = planches.get(this.id);
    if (this.memo?.planche.niveau === this.niveau) return;
    this.memo = { passe: [], planche: null }; planches.set(this.id, this.memo);
    this.generer();
  }
  fermer() {}
  oublier() { planches.delete(this.id); }

  generer() { this.memo.planche = { niveau: this.niveau, figures: this.ex.tirer(this.niveau) }; }
  nouvelle(garder = true) {
    const { passe, planche } = this.memo;
    if (garder) { passe.push({ planche, dessin: this.feuille.dessin() }); if (passe.length > 30) passe.shift(); }
    this.montre = false; this.generer(); this.feuille.remplacer();
  }
  async allerA(n) {
    if (n < 1 || n > this.ex.NIVEAUX.length) return;
    const vierge = !this.feuille.dessin().traits.length && !this.montre;
    this.niveau = n; this.nouvelle(!vierge);
    await this.enregistrer();
  }
  async enregistrer() { if (!await this.changerNiveau(this.niveau)) this.feuille.dire("Niveau non enregistré : le serveur n'a pas répondu."); }
  agir(x) {
    if (x === 'moins') this.allerA(this.niveau - 1);
    else if (x === 'plus') this.allerA(this.niveau + 1);
    else if (x === 'nouvelle') this.nouvelle();
    else if (x === 'reperes') { this.reperes = !this.reperes; this.feuille.placer(); }
    else if (x === 'varier') { this.memo.planche.figures.forEach(this.ex.varier); this.feuille.placer(); }
    else if (x === 'reponse') { this.montre = !this.montre; this.feuille.placer(); }
    else if (x === 'avant') {
      const p = this.memo.passe.pop(); if (!p) return;
      this.montre = false; this.memo.planche = p.planche; this.feuille.remplacer(p.dessin);
      if (p.planche.niveau !== this.niveau) { this.niveau = p.planche.niveau; this.enregistrer(); }
    }
  }
  etat(f) {
    const $ = s => f.querySelector(s), N = this.ex.NIVEAUX, seul = N.length === 1;
    $('.f-niveau b').textContent = seul ? this.ex.nom : `Niveau ${this.niveau} sur ${N.length}`;
    $('.f-niveau small').textContent = seul ? '' : N[this.niveau - 1].nom;
    if (!seul) { $('[data-x=moins]').disabled = this.niveau === 1; $('[data-x=plus]').disabled = this.niveau === N.length; }
    $('[data-x=avant]').disabled = !this.memo?.passe.length;
    if ($('[data-x=reperes]')) { $('[data-x=reperes]').disabled = !this.montre; $('[data-x=reperes]').setAttribute('aria-pressed', this.reperes); }
    if ($('[data-x=varier]')) { $('[data-x=varier]').hidden = !this.libre; $('[data-x=varier]').disabled = !this.montre; }
    $('[data-x=reponse]').textContent = this.libre ? (this.montre ? "Cacher l'exemple" : 'Voir un exemple') : this.montre ? 'Cacher la réponse' : 'Voir la réponse';
  }
  dessiner(g, cadre) {
    if (!this.memo?.planche) return;
    g.save(); g.lineJoin = g.lineCap = 'round';
    (this.ex.disposer?.(cadre) || places(this.ex.nombre, cadre)).forEach((p, i) => this.ex.dessiner(g, this.memo.planche.figures[i], p, this.montre, this.reperes));
    g.restore();
  }
}
/** Clé en base → constructeur, pour main.js. */
window.ExercicesDeFormes = Object.fromEntries(EXERCICES.map(ex => [ex.id, function (o) { return new ExerciceDeFormes(ex, o); }]));
}
