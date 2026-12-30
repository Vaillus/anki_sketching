/**
 * practice/main.js
 * Dashboard de practice : grille de cartes dues + panneau de contexte.
 */

// ── Intervalles ──────────────────────────────────────────────────────────────

// Plafond servi par le backend (src/graph/cards_db.py::MAX_INTERVAL_DAYS) et injecté
// dans practice.html. Le repli n'existe que si la page est servie sans le template.
const MAX_INTERVAL = window.MAX_INTERVAL || 60;
const CHANGE_PRESETS = [1, 3, 7, 14, 30, MAX_INTERVAL];

function clampInterval(v) {
    return Math.max(1, Math.min(MAX_INTERVAL, v));
}

/** Valeur courante de l'éditeur Change, bornée, avec repli si le champ est vide. */
function readChangeValue(scope, fallback) {
    const input = scope.querySelector('.change-value');
    const v = parseInt(input ? input.value : NaN);
    return clampInterval(Number.isNaN(v) ? fallback : v);
}

function highlightPreset(scope, value) {
    scope.querySelectorAll('.preset-pill').forEach(pill => {
        pill.classList.toggle('active', parseInt(pill.dataset.days) === value);
    });
}

/**
 * Point de passage unique pour toute modification de l'éditeur Change
 * (champ, +/-, presets, clavier) : borne, écrit, met à jour l'aperçu et le surlignage.
 */
function setChangeValue(scope, value) {
    const v = clampInterval(value);
    const input = scope.querySelector('.change-value');
    const preview = scope.querySelector('.change-preview');
    if (input) input.value = v;
    if (preview) preview.textContent = `${v}j`;
    highlightPreset(scope, v);
    return v;
}

function openChangeEditor(scope) {
    const changeBtn = scope.querySelector('.ease-change');
    const editor = scope.querySelector('.ease-change-editor');
    const input = scope.querySelector('.change-value');
    if (!changeBtn || !editor) return;
    changeBtn.style.display = 'none';
    editor.style.display = 'flex';
    if (input) {
        input.focus();
        input.select();   // taper remplace la valeur au lieu de la compléter
    }
}

function closeChangeEditor(scope) {
    const changeBtn = scope.querySelector('.ease-change');
    const editor = scope.querySelector('.ease-change-editor');
    if (!changeBtn || !editor) return;
    editor.style.display = 'none';
    changeBtn.style.display = '';
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function escapeHtmlPractice(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function buildPracticeTagsHtml(tags) {
    if (!tags || tags.length === 0) return '';
    return '<div class="card-tags">' +
        tags.map(t => `<span class="card-tag">${escapeHtmlPractice(t)}</span>`).join('') +
        '</div>';
}

// ── State ────────────────────────────────────────────────────────────────────

let allDueCards = [];
let selectedCardId = null;
let reviewerCard = null;         // carte actuellement chargée dans le reviewer
let includeTags = new Set();
let excludeTags = new Set();

// ── Lightbox ──────────────────────────────────────────────────────────────────

let lightboxImages = [];
let lightboxIndex = 0;

function ensureLightbox() {
    if (document.getElementById('lightbox-backdrop')) return;
    const backdrop = document.createElement('div');
    backdrop.id = 'lightbox-backdrop';

    const prevBtn = document.createElement('button');
    prevBtn.id = 'lightbox-prev';
    prevBtn.textContent = '‹';
    prevBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        lightboxIndex = (lightboxIndex - 1 + lightboxImages.length) % lightboxImages.length;
        document.getElementById('lightbox-img').src = lightboxImages[lightboxIndex];
    });

    const img = document.createElement('img');
    img.id = 'lightbox-img';
    img.addEventListener('click', (e) => e.stopPropagation());

    const nextBtn = document.createElement('button');
    nextBtn.id = 'lightbox-next';
    nextBtn.textContent = '›';
    nextBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        lightboxIndex = (lightboxIndex + 1) % lightboxImages.length;
        document.getElementById('lightbox-img').src = lightboxImages[lightboxIndex];
    });

    backdrop.appendChild(prevBtn);
    backdrop.appendChild(img);
    backdrop.appendChild(nextBtn);
    document.body.appendChild(backdrop);
    backdrop.addEventListener('click', () => backdrop.classList.remove('visible'));
}

function openLightbox(images, index = 0) {
    ensureLightbox();
    lightboxImages = Array.isArray(images) ? images : [images];
    lightboxIndex = index;

    document.getElementById('lightbox-img').src = lightboxImages[lightboxIndex];

    const hasMultiple = lightboxImages.length > 1;
    document.getElementById('lightbox-prev').style.display = hasMultiple ? '' : 'none';
    document.getElementById('lightbox-next').style.display = hasMultiple ? '' : 'none';

    document.getElementById('lightbox-backdrop').classList.add('visible');
}

// ── Fetch & render ───────────────────────────────────────────────────────────

async function loadDueCards() {
    const grid = document.getElementById('due-cards-grid');
    const countEl = document.getElementById('practice-count');

    grid.innerHTML = '<div class="practice-state-message">Chargement…</div>';
    countEl.textContent = '';

    try {
        const res = await fetch('/due_cards');
        const data = await res.json();

        if (!data.success) {
            grid.innerHTML = '<div class="practice-state-message">Erreur de chargement</div>';
            return;
        }

        allDueCards = data.cards;
        updateFilteredCount();

        if (data.total === 0) {
            grid.innerHTML = '<div class="practice-state-message">Aucune carte à réviser</div>';
            return;
        }

        renderGrid();
    } catch (err) {
        console.error('practice: failed to load due cards', err);
        grid.innerHTML = '<div class="practice-state-message">Erreur réseau</div>';
    }
}

// ── Tag filter ──────────────────────────────────────────────────────────────

async function loadAllTagsPractice() {
    try {
        const res = await fetch('/all_tags');
        const data = await res.json();
        if (data.success) renderTagFilter(data.tags);
    } catch (err) {
        console.error('practice: failed to load tags', err);
    }
}

function renderTagFilter(tags) {
    const container = document.getElementById('tag-filter');
    container.innerHTML = '';
    if (!tags || tags.length === 0) return;

    tags.forEach(tag => {
        const pill = document.createElement('span');
        pill.className = 'tag-pill';
        pill.textContent = tag;
        pill.addEventListener('click', () => cycleTagState(pill, tag));
        container.appendChild(pill);
    });
}

function cycleTagState(pill, tag) {
    if (includeTags.has(tag)) {
        // include → exclude
        includeTags.delete(tag);
        excludeTags.add(tag);
        pill.className = 'tag-pill exclude';
    } else if (excludeTags.has(tag)) {
        // exclude → neutral
        excludeTags.delete(tag);
        pill.className = 'tag-pill';
    } else {
        // neutral → include
        includeTags.add(tag);
        pill.className = 'tag-pill include';
    }
    renderGrid();
    updateFilteredCount();
}

function getFilteredCards() {
    return allDueCards.filter(card => {
        const cardTags = card.tags || [];
        if (excludeTags.size > 0 && cardTags.some(t => excludeTags.has(t))) return false;
        if (includeTags.size > 0 && !cardTags.some(t => includeTags.has(t))) return false;
        return true;
    });
}

function updateFilteredCount() {
    const countEl = document.getElementById('practice-count');
    const filtered = getFilteredCards();
    const total = allDueCards.length;
    if (filtered.length === total) {
        countEl.textContent = `${total} carte${total > 1 ? 's' : ''}`;
    } else {
        countEl.textContent = `${filtered.length}/${total} carte${total > 1 ? 's' : ''}`;
    }
}

function renderGrid() {
    const grid = document.getElementById('due-cards-grid');
    grid.innerHTML = '';

    const cards = getFilteredCards();

    if (allDueCards.length > 0 && cards.length === 0) {
        grid.innerHTML = '<div class="practice-state-message">Aucune carte pour ces filtres</div>';
        return;
    }

    cards.forEach(card => {
        const el = buildCardEl(card);
        el.addEventListener('click', () => selectCard(card.card_id));
        grid.appendChild(el);
    });

    // Re-apply selection highlight if a card was previously selected
    if (selectedCardId) {
        const el = grid.querySelector(`[data-card-id="${selectedCardId}"]`);
        if (el) el.classList.add('selected');
    }
}

function buildCardEl(card) {
    const el = document.createElement('div');
    el.className = 'practice-card';
    el.dataset.cardId = card.card_id;

    const typeClass = (card.type_label || 'new').toLowerCase();
    const firstText = Object.values(card.texts || {})[0] || '';

    const badgesHtml = `
        <div class="practice-card-badges">
            <span class="card-type ${typeClass}">${card.type_label}</span>
            <span class="practice-card-due">${card.due_display}</span>
        </div>
    `;

    const titleHtml = `<div class="practice-card-title${firstText ? '' : ' practice-card-empty'}">${firstText || '(sans texte)'}</div>`;

    const tagsHtml = buildPracticeTagsHtml(card.tags);

    const images = card.images || [];
    const navPrev = images.length > 1 ? `<button class="img-nav img-nav-prev">‹</button>` : '';
    const navNext = images.length > 1 ? `<button class="img-nav img-nav-next">›</button>` : '';
    const imageHtml = images.length > 0
        ? `<div class="practice-card-image" data-img-index="0">${navPrev}<img src="${images[0]}" alt="" loading="lazy">${navNext}</div>`
        : '';

    el.innerHTML = badgesHtml + imageHtml + titleHtml + tagsHtml;

    if (images.length > 1) {
        const imgContainer = el.querySelector('.practice-card-image');
        const img = imgContainer.querySelector('img');
        imgContainer.querySelector('.img-nav-prev').addEventListener('click', (e) => {
            e.stopPropagation();
            const idx = parseInt(imgContainer.dataset.imgIndex);
            const newIdx = (idx - 1 + images.length) % images.length;
            imgContainer.dataset.imgIndex = newIdx;
            img.src = images[newIdx];
        });
        imgContainer.querySelector('.img-nav-next').addEventListener('click', (e) => {
            e.stopPropagation();
            const idx = parseInt(imgContainer.dataset.imgIndex);
            const newIdx = (idx + 1) % images.length;
            imgContainer.dataset.imgIndex = newIdx;
            img.src = images[newIdx];
        });
    }

    return el;
}

// ── Selection ─────────────────────────────────────────────────────────────────

function selectCard(cardId) {
    // Deselect previous in grid
    if (selectedCardId) {
        const prev = document.querySelector(`#due-cards-grid [data-card-id="${selectedCardId}"]`);
        if (prev) prev.classList.remove('selected');
    }

    selectedCardId = cardId;

    const el = document.querySelector(`#due-cards-grid [data-card-id="${cardId}"]`);
    if (el) el.classList.add('selected');

    loadContext(cardId);
    setView('card');
}

function setView(view) {
    document.body.dataset.view = view;
}

async function loadContext(cardId) {
    const right = document.getElementById('practice-right');
    right.innerHTML = '<div class="context-loading">Chargement…</div>';

    try {
        const res = await fetch(`/practice/card/${cardId}/context`);
        const data = await res.json();

        if (!data.success) {
            right.innerHTML = '<div class="context-empty">Erreur de chargement</div>';
            return;
        }

        renderContextPanel(data.card, data.parents, data.children);
    } catch (err) {
        console.error('practice: context fetch failed', err);
        right.innerHTML = '<div class="context-empty">Erreur réseau</div>';
    }
}

function renderContextPanel(card, parents, children) {
    const right = document.getElementById('practice-right');
    right.innerHTML = '';

    // Remove old SVG overlay if any
    const oldSvg = right.querySelector('.connector-svg');
    if (oldSvg) oldSvg.remove();

    // Parents bar
    right.appendChild(buildContextBar(parents, 'Parents', 'parents'));

    // Current card row (card + ease buttons)
    const fullCard = allDueCards.find(c => c.card_id === card.card_id) || card;
    right.appendChild(buildCurrentCardRow(fullCard));

    // Children bar
    right.appendChild(buildContextBar(children, 'Enfants', 'children'));

    // Draw SVG connectors after DOM settles
    requestAnimationFrame(() => drawConnectors(right));
}

function buildContextBar(cards, label, role) {
    const section = document.createElement('div');
    section.className = `context-bar context-bar--${role}`;

    if (cards.length === 0) {
        section.innerHTML = `<span class="context-bar-empty">Aucun ${label.toLowerCase()}</span>`;
        return section;
    }

    const header = document.createElement('div');
    header.className = 'context-bar-label';
    header.textContent = `${label} (${cards.length})`;
    section.appendChild(header);

    const scroll = document.createElement('div');
    scroll.className = 'context-bar-scroll';

    cards.forEach(c => {
        const mini = buildMiniCard(c);
        mini.addEventListener('click', () => {
            const isDue = allDueCards.some(d => d.card_id === c.card_id);
            if (isDue) {
                selectCard(c.card_id);
                // Scroll to card in grid
                const gridEl = document.querySelector(`#due-cards-grid [data-card-id="${c.card_id}"]`);
                if (gridEl) gridEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            } else {
                // Just highlight in context bar (no grid change)
                section.querySelectorAll('.context-mini.highlight').forEach(el => el.classList.remove('highlight'));
                mini.classList.toggle('highlight');
            }
        });
        scroll.appendChild(mini);
    });

    section.appendChild(scroll);
    return section;
}

function buildMiniCard(card) {
    const el = document.createElement('div');
    el.className = 'context-mini';
    el.dataset.cardId = card.card_id;

    const isDue = allDueCards.some(d => d.card_id === card.card_id);
    if (isDue) el.classList.add('is-due');

    const typeClass = (card.type_label || 'new').toLowerCase();
    const firstText = Object.values(card.texts || {})[0] || '';

    const imageHtml = (card.images && card.images.length > 0)
        ? `<div class="context-mini-image"><img src="${card.images[0]}" alt="" loading="lazy"></div>`
        : '';

    el.innerHTML = `
        <div class="context-mini-badge"><span class="card-type ${typeClass}">${card.type_label}</span></div>
        ${imageHtml}
        <div class="context-mini-title">${firstText || '(sans texte)'}</div>
        ${buildPracticeTagsHtml(card.tags)}
    `;
    return el;
}

// ── Current card row (card + ease buttons) ───────────────────────────────────

function buildCurrentCardRow(card) {
    reviewerCard = card;

    const row = document.createElement('div');
    row.id = 'practice-reviewer';
    row.className = 'current-card-row';

    const allFields = Object.entries(card.texts || {});
    const firstField = allFields.slice(0, 1);
    const remainingFields = allFields.slice(1);

    const renderFields = (fields) => fields.map(([name, text]) =>
        `<div class="reviewer-field"><div class="reviewer-field-name">${name}</div><div class="reviewer-field-value">${text}</div></div>`
    ).join('');

    const typeClass = (card.type_label || 'new').toLowerCase();
    const currentInterval = clampInterval(card.interval || 1);

    // Current card element
    const cardEl = document.createElement('div');
    cardEl.className = 'context-current-card';

    cardEl.innerHTML = `
        <div class="context-mini-badge"><span class="card-type ${typeClass}">${card.type_label}</span></div>
        <div class="current-card-fields">
            <div class="reviewer-section-label">Recto</div>
            ${renderFields(firstField) || '<div class="reviewer-field-value">(sans texte)</div>'}
            ${remainingFields.length > 0 ? `
            <div class="lr-back">
                <div class="reviewer-divider"></div>
                <div class="reviewer-section-label">Verso</div>
                ${renderFields(remainingFields)}
            </div>` : ''}
        </div>
        ${buildPracticeTagsHtml(card.tags)}
    `;

    // Build image carousel and insert after badge
    const images = card.images || [];
    if (images.length > 0) {
        const imageSection = document.createElement('div');
        imageSection.className = 'current-card-images';
        imageSection.dataset.imgIndex = '0';

        const reviewerImg = document.createElement('img');
        reviewerImg.src = images[0];
        reviewerImg.className = 'reviewer-image';
        reviewerImg.alt = '';
        // Sur tablette, toucher l'image au stylet ouvre la feuille ; au doigt, la lightbox.
        let auStylet = false;
        reviewerImg.addEventListener('pointerdown', e => { auStylet = e.pointerType === 'pen'; });
        reviewerImg.addEventListener('click', () => {
            if (auStylet && (card.exercise || Dessin.estTablette())) {
                ouvrirFeuille(card, parseInt(imageSection.dataset.imgIndex));
                return;
            }
            openLightbox(images, parseInt(imageSection.dataset.imgIndex));
        });

        if (images.length > 1) {
            const prevBtn = document.createElement('button');
            prevBtn.className = 'img-nav img-nav-prev';
            prevBtn.textContent = '‹';
            prevBtn.addEventListener('click', () => {
                const idx = parseInt(imageSection.dataset.imgIndex);
                const newIdx = (idx - 1 + images.length) % images.length;
                imageSection.dataset.imgIndex = newIdx;
                reviewerImg.src = images[newIdx];
            });

            const nextBtn = document.createElement('button');
            nextBtn.className = 'img-nav img-nav-next';
            nextBtn.textContent = '›';
            nextBtn.addEventListener('click', () => {
                const idx = parseInt(imageSection.dataset.imgIndex);
                const newIdx = (idx + 1) % images.length;
                imageSection.dataset.imgIndex = newIdx;
                reviewerImg.src = images[newIdx];
            });

            imageSection.appendChild(prevBtn);
            imageSection.appendChild(reviewerImg);
            imageSection.appendChild(nextBtn);
        } else {
            imageSection.appendChild(reviewerImg);
        }

        const badge = cardEl.querySelector('.context-mini-badge');
        badge.after(imageSection);
    }

    if (card.exercise || Dessin.estTablette()) {
        const drawBtn = document.createElement('button');
        drawBtn.type = 'button';
        drawBtn.className = 'dessiner-btn';
        drawBtn.innerHTML = `${Dessin.icone('crayon')}${card.exercise ? "Faire l'exercice" : 'Dessiner'}`;
        drawBtn.addEventListener('click', () => {
            const section = cardEl.querySelector('.current-card-images');
            ouvrirFeuille(card, section ? parseInt(section.dataset.imgIndex) : 0);
        });
        cardEl.querySelector('.current-card-fields').before(drawBtn);
    }

    // Ease column
    const easeCol = document.createElement('div');
    easeCol.className = 'ease-column';

    easeCol.innerHTML = `
        <div class="lr-ease-buttons">
            <button class="ease-btn ease-failed" data-action="failed">
                <span class="ease-label">Failed</span>
                <span class="ease-interval">1j</span>
            </button>
            <button class="ease-btn ease-maintain" data-action="maintain">
                <span class="ease-label">Maintain</span>
                <span class="ease-interval">${currentInterval}j</span>
            </button>
            <div class="ease-change-wrapper">
                <button class="ease-btn ease-change" data-action="change">
                    <span class="ease-label">Change</span>
                    <span class="ease-interval change-preview">${currentInterval}j</span>
                </button>
                <div class="ease-change-editor" style="display:none">
                    <div class="change-stepper">
                        <button class="change-dec" type="button">−</button>
                        <input type="number" class="change-value" min="1"
                               max="${MAX_INTERVAL}" value="${currentInterval}">
                        <button class="change-inc" type="button">+</button>
                    </div>
                    <button class="change-confirm" type="button">OK</button>
                    <div class="change-presets">
                        ${CHANGE_PRESETS.map(d =>
                            `<button class="preset-pill" type="button" data-days="${d}">${d}j</button>`
                        ).join('')}
                    </div>
                </div>
            </div>
        </div>
    `;

    const spacer = document.createElement('div');
    spacer.className = 'ease-column-spacer';

    row.appendChild(spacer);
    row.appendChild(cardEl);
    row.appendChild(easeCol);

    // Boutons Failed / Maintain
    easeCol.querySelector('.ease-failed').addEventListener('click', () => submitAnswer('failed'));
    easeCol.querySelector('.ease-maintain').addEventListener('click', () => submitAnswer('maintain'));

    // Bouton Change — affiche l'éditeur inline
    const changeBtn = easeCol.querySelector('.ease-change');
    const changeValueEl = easeCol.querySelector('.change-value');
    const changePreview = easeCol.querySelector('.change-preview');

    changeBtn.addEventListener('click', () => openChangeEditor(easeCol));

    easeCol.querySelector('.change-dec').addEventListener('click', () => {
        setChangeValue(easeCol, readChangeValue(easeCol, currentInterval) - 1);
    });

    easeCol.querySelector('.change-inc').addEventListener('click', () => {
        setChangeValue(easeCol, readChangeValue(easeCol, currentInterval) + 1);
    });

    // Les presets posent la valeur sans soumettre : on peut cliquer 7j puis ajuster à 9.
    easeCol.querySelectorAll('.preset-pill').forEach(pill => {
        pill.addEventListener('click', () => {
            setChangeValue(easeCol, parseInt(pill.dataset.days));
            changeValueEl.focus();
            changeValueEl.select();
        });
    });

    // Frappe directe : on resynchronise aperçu et surlignage sans réécrire le champ,
    // sinon borner en cours de frappe ferait sauter la valeur (taper 100 → 1, 10, 60).
    changeValueEl.addEventListener('input', () => {
        const v = parseInt(changeValueEl.value);
        if (Number.isNaN(v)) return;   // champ vidé en cours de frappe : on laisse faire
        changePreview.textContent = `${clampInterval(v)}j`;
        highlightPreset(easeCol, clampInterval(v));
    });

    // La normalisation du champ lui-même attend la fin de la saisie (blur / Entrée),
    // pour qu'il n'affiche jamais durablement une valeur que le serveur écrêterait.
    changeValueEl.addEventListener('change', () => {
        setChangeValue(easeCol, readChangeValue(easeCol, currentInterval));
    });

    easeCol.querySelector('.change-confirm').addEventListener('click', () => {
        submitAnswer('change', readChangeValue(easeCol, currentInterval));
    });

    highlightPreset(easeCol, currentInterval);

    return row;
}

// ── SVG connector lines ──────────────────────────────────────────────────────

function drawConnectors(container) {
    // Remove old SVG
    const old = container.querySelector('.connector-svg');
    if (old) old.remove();

    const currentCard = container.querySelector('.context-current-card');
    if (!currentCard) return;

    const parentMinis = container.querySelectorAll('.context-bar--parents .context-mini');
    const childMinis = container.querySelectorAll('.context-bar--children .context-mini');

    if (parentMinis.length === 0 && childMinis.length === 0) return;

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('connector-svg');

    const containerRect = container.getBoundingClientRect();

    const relPos = (el) => {
        const r = el.getBoundingClientRect();
        return {
            top: r.top - containerRect.top + container.scrollTop,
            bottom: r.bottom - containerRect.top + container.scrollTop,
            centerX: r.left + r.width / 2 - containerRect.left,
        };
    };

    const cardPos = relPos(currentCard);

    const drawArrow = (fromX, fromY, toX, toY) => {
        const dy = toY - fromY;
        const cp = Math.max(Math.abs(dy) * 0.4, 20);
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', `M${fromX},${fromY} C${fromX},${fromY + cp} ${toX},${toY - cp} ${toX},${toY}`);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', 'rgba(90,74,170,0.6)');
        path.setAttribute('stroke-width', '1.5');
        path.setAttribute('marker-end', 'url(#connector-arrow)');
        svg.appendChild(path);
    };

    // Arrow marker
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    const marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
    marker.setAttribute('id', 'connector-arrow');
    marker.setAttribute('viewBox', '0 0 10 10');
    marker.setAttribute('refX', '10');
    marker.setAttribute('refY', '5');
    marker.setAttribute('markerWidth', '6');
    marker.setAttribute('markerHeight', '6');
    marker.setAttribute('orient', 'auto-start-reverse');
    const arrowPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    arrowPath.setAttribute('d', 'M 0 0 L 10 5 L 0 10 z');
    arrowPath.setAttribute('fill', 'rgba(90,74,170,0.6)');
    marker.appendChild(arrowPath);
    defs.appendChild(marker);
    svg.appendChild(defs);

    // Parent → current card
    parentMinis.forEach(mini => {
        const p = relPos(mini);
        drawArrow(p.centerX, p.bottom, cardPos.centerX, cardPos.top);
    });

    // Current card → children
    childMinis.forEach(mini => {
        const p = relPos(mini);
        drawArrow(cardPos.centerX, cardPos.bottom, p.centerX, p.top);
    });

    container.appendChild(svg);
}


/** Ouvre la feuille de dessin (dessin.js) sur l'image affichée de la carte. */
/** Exercices générés : clé en base → constructeur (voir specs/exercises.md). */
const EXERCICES = { 'suite-de-boites': SuiteDeBoites, ...ExercicesDeFormes };

/** Enregistre le niveau ; renvoie false si le serveur ne l'a pas pris. */
async function enregistrerNiveau(card, level) {
    card.level = level;
    try {
        const res = await fetch('/card_level', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ card_id: card.card_id, level }),
        });
        return res.ok;
    } catch (err) {
        console.error('practice: card_level failed', err);
        return false;
    }
}

function ouvrirFeuille(card, indexImage) {
    const Exercice = EXERCICES[card.exercise];
    const enTexte = document.createElement('div');
    enTexte.innerHTML = Object.values(card.texts || {}).join('\n\n');
    Dessin.ouvrir({
        id: card.card_id,
        indexImage,
        texte: enTexte.textContent.trim() || '(sans texte)',
        image: Exercice ? undefined : (card.images || [])[indexImage],
        exercice: Exercice && new Exercice({ id: card.card_id, niveau: card.level, changerNiveau: n => enregistrerNiveau(card, n) }),
        intervalle: clampInterval(card.interval || 1),
        max: MAX_INTERVAL,
        presets: CHANGE_PRESETS,
        noter: submitAnswer,
    });
}

/** Renvoie false si la note n'a pas pu être enregistrée. */
async function submitAnswer(action, interval) {
    if (!reviewerCard) return false;
    const card = reviewerCard;
    reviewerCard = null;

    const body = { card_id: card.card_id, action };
    if (action === 'change' && interval !== undefined) body.interval = interval;

    let ok = false;
    try {
        const res = await fetch('/review_card', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });
        ok = res.ok;
    } catch (err) {
        console.error('practice: submitAnswer failed', err);
    }

    await loadDueCards();

    // Si la carte est encore due, recharger son contexte ; sinon vider la sélection
    const stillDue = allDueCards.some(c => c.card_id === card.card_id);
    if (stillDue) {
        loadContext(card.card_id);
    } else {
        selectedCardId = null;
        const right = document.getElementById('practice-right');
        right.innerHTML = 'Sélectionne une carte';
        setView('grid');
    }
    return ok;
}

// ── Keyboard ──────────────────────────────────────────────────────────────────

document.addEventListener('keydown', e => {
    const reviewer = document.getElementById('practice-reviewer');
    if (!reviewer) return;

    const changeEditor = reviewer.querySelector('.ease-change-editor');
    const inChangeMode = changeEditor && changeEditor.style.display !== 'none';

    // En mode Change, les chiffres appartiennent au champ de saisie : ce branchement
    // rend inertes les raccourcis 1/2/3 tant que l'éditeur est ouvert.
    if (inChangeMode) {
        const fallback = readChangeValue(reviewer, 1);
        if (e.key === 'Enter') {
            e.preventDefault();
            submitAnswer('change', fallback);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            closeChangeEditor(reviewer);
        } else if (e.key === 'ArrowUp' || e.key === '+') {
            // preventDefault évite le double pas : insertion du caractère + stepper natif.
            e.preventDefault();
            setChangeValue(reviewer, fallback + 1);
        } else if (e.key === 'ArrowDown' || e.key === '-') {
            e.preventDefault();
            setChangeValue(reviewer, fallback - 1);
        }
        return;
    }

    if (e.key === '1') submitAnswer('failed');
    else if (e.key === '2') submitAnswer('maintain');
    else if (e.key === '3') {
        e.preventDefault();   // sinon le « 3 » atterrit dans le champ qu'on vient de focus
        openChangeEditor(reviewer);
    }
});

// ── Mise à jour ───────────────────────────────────────────────────────────────

/**
 * Un onglet laissé ouvert sur l'iPad garde l'ancienne version après un déploiement.
 * Au retour sur la page, on la recharge si elle a changé, sauf si un dessin serait perdu.
 */
async function rechargerSiNouvelleVersion() {
    if (document.visibilityState !== 'visible' || Dessin.enCours()) return;
    try {
        const res = await fetch('/practice/version', { cache: 'no-store' });
        if (!res.ok) return;
        const { version } = await res.json();
        if (version !== window.PRACTICE_VERSION && !Dessin.enCours()) location.reload();
    } catch (err) {
        // Hors ligne : on garde la page telle quelle.
    }
}

document.addEventListener('visibilitychange', rechargerSiNouvelleVersion);
window.addEventListener('pageshow', e => { if (e.persisted) rechargerSiNouvelleVersion(); });

// ── Init ──────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
    loadDueCards();
    loadAllTagsPractice();
    document.getElementById('practice-refresh').addEventListener('click', loadDueCards);
    document.getElementById('practice-back-btn').addEventListener('click', () => setView('grid'));

    // Redraw connectors on resize
    window.addEventListener('resize', () => {
        const right = document.getElementById('practice-right');
        if (right.querySelector('.context-current-card')) {
            drawConnectors(right);
        }
    });
});
