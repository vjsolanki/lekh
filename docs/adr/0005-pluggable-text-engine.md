# Rich text is delegated to a pluggable Text Engine

Inline formatting inside a Block is not modelled in the Document. The core
defines a Text Engine interface and an adapter ships behind its own entry point,
with the underlying editor as an optional peer dependency — the same shape as
the react.email Preset (ADR-0001).

Writing our own inline model was rejected. Selection across runs, IME and
composition, paste sanitisation and typing coalescence are the parts of a rich
text editor that consume projects, and they are already solved.

## Consequences

Undo is the sharp edge. The library owns document history and the engine owns
text history, so a naive split routes ⌘Z by focus — and an Author who types,
then drags a Block, then hits ⌘Z would have a character removed instead of the
drag reverted.

Instead there is **one timeline**: a text edit pushes a marker onto the document
stack, and undoing that marker delegates to the engine for that Block. This
keeps history strictly chronological and keeps `undo()` working from a toolbar
button with nothing focused. The engine interface therefore needs
`undo`/`redo`/`canUndo` per Block plus an edit notification, and nothing more.
