# Drawing

> Draw with a stylus on a card, and next to it, without leaving `/practice`.

## Purpose

Exercises are practised on an iPad. Without this, a session means switching between the practice
page and Procreate. The drawing sheet puts both in one place: the card's image lies on a large
white sheet, and the user draws over it or beside it.

## Activation

`Dessin.estTablette()` decides, in the browser:

```js
navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) >= 700
```

Safari on iPad identifies itself as a Mac, so the User-Agent is not usable. Phones fail the size
test, computers without a touchscreen fail the touch test. Elsewhere, `/practice` is unchanged.

Two ways to open the sheet from the current card:

| Gesture | Effect |
|---|---|
| **Dessiner** button, under the image | opens the sheet |
| stylus tap on the image | opens the sheet |
| finger tap on the image | lightbox, as before |

With several images, the sheet shows the one currently displayed in the carousel. A card without
an image opens a blank sheet. A generated exercise replaces the image — see [exercises.md](./exercises.md).

## The sheet

Full-screen overlay. The model takes the left half in landscape, the top half in portrait; the
rest is free paper.

- **Top bar**: `← Cartes`, card text (tap to read it in full), undo, redo, `Modèle`,
  `Failed` / `Maintain` / `Change`. The answers go through the same `submitAnswer()` as the ease
  column, so scheduling rules are those of [review.md](./review.md#scheduling-model).
- **Tools**: pencil, eraser, four sizes, three colours, clear the sheet. The eraser only removes
  strokes, never the model. Clearing can be undone.
- **Modèle panel**: opacity, move the model (to lay it over the drawing and compare), put it back,
  refit the sheet.

### Input

| Input | Effect |
|---|---|
| stylus or mouse | draws; pressure drives the width |
| one finger | nothing |
| two fingers | pan and zoom |
| two-finger tap | undo |
| three-finger tap | redo |
| three-finger scrub (side to side) | clears the sheet, undoable |

A tap is judged once all fingers are up, by the most fingers that were down together, with none
of them having moved, within 350 ms. A scrub is two changes of direction, each after at least 20 px, so a three-finger swipe alone
does nothing. A short message confirms the clearing and recalls how to undo it.

Touches that start while the stylus is down, or within 400 ms after, are ignored (palm).

### Strokes

Strokes are kept as vectors in sheet coordinates and redrawn after a zoom, a rotation or an undo.

## Lifetime of a drawing

- `← Cartes` keeps the drawing: reopening the card shows it again.
- Once the answer is **saved**, the drawing is discarded. If saving fails, it is kept.
- Drawings live in the page's memory only. Reloading the page loses them. Nothing is sent to the
  server.

## Module map

| Path | Role |
|---|---|
| `frontend/static/js/practice/dessin.js` | the sheet (`window.Dessin`) |
| `frontend/static/css/dessin.css` | its styles |
| `frontend/static/js/practice/main.js` | `ouvrirFeuille()`, button, stylus tap |

## Out of scope (v1)

- Saving or exporting drawings
- Phone and desktop
- Textured brushes

## Open questions

- Keep drawings after the answer, to see progress over time?
- Reproduce the feel of two of Procreate's default brushes?
