# Generated exercises

> A card whose content is generated on the spot, at a level the user picks, instead of a fixed image.

## Concept

A card with a non-null `exercise` ([cards.md](./cards.md#schema-cardsdbcards)) opens that exercise in
the [drawing sheet](./drawing.md). Everything else about the card is ordinary: place in the tree,
blocking, interval, `Failed` / `Maintain` / `Change`.

**Level and interval are independent.** The interval says when the card comes back; the level says
how hard its examples are. Answering never changes the level, and changing the level never
reschedules the card. The level only moves when the user presses `−` or `+`.

| Column | Meaning |
|---|---|
| `exercise` | exercise key, `NULL` for ordinary cards |
| `level` | current level, `NULL` until first changed (read as 1) |

`POST /card_level` — body `{card_id, level}` — stores the level (integer, 1 to 20; 404 if the card
is unknown, 400 if it is not an exercise). It does not touch scheduling or blocking.

There is no UI to create an exercise card: the columns are set directly in `cards.db`.

## In `/practice`

The current card shows a **Faire l'exercice** button in place of **Dessiner**, on every device.
On a tablet, a stylus tap on the image does the same. The image is only an illustration.

The sheet differs from an ordinary card's:

- **Top bar**: `−` *Niveau n sur N* `+` replaces the card text and the `Modèle` panel. Undo, redo
  and the three answers are unchanged.
- **Bottom bar**: back to the previous example, show or hide the answer, replay the movement (once
  the answer is shown), hidden edges, new example.
- Two-finger pan and zoom, strokes, tools and gestures are those of the drawing sheet.

A new example is generated on opening, on `Nouvelle suite`, and on a level change. Closing the sheet
without answering keeps the current example and its drawing. Answering discards them.

## `suite-de-boites`

Three boxes turn by the same angle at each step. Boxes 1 and 2 are shown, the user draws the third
in its circle. The answer appears in orange **under** the strokes.

An orientation is `[c, r]`: turn around the vertical axis and height of view, in steps of 9°, as in
the columns and rows of the "rotation boite" grid. The starting orientation is a random real
number, not a cell of the grid. The gap between two boxes is always 18°.

| Level | Name | Movement | Constraint |
|---|---|---|---|
| 1 | Tourner | horizontal | seen from 9° to 27° above, same side faces visible |
| 2 | Basculer | vertical | three-quarter view |
| 3 | Tourner, vue de haut | horizontal | seen from 45° to 63° above |
| 4 | Diagonale | both | same side faces visible |
| 5 | Une face change | horizontal or both | one side face disappears, another appears |

Each new example is the one, out of 12 generated, that differs most from the last 8.

## Module map

| Path | Role |
|---|---|
| `frontend/static/js/practice/suite-de-boites.js` | levels, generation, box rendering, sheet controls |
| `frontend/static/js/practice/dessin.js` | the sheet; takes an `exercice` in place of an image |
| `src/anki_sketching/api/routes.py` | `POST /card_level` |
