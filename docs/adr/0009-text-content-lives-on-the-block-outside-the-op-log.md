# A Block's text lives on the Block, outside the Op log

The Text Engine owns rich text (ADR-0005), but a Document that carries none of
it cannot be saved. So the engine's serialised text is stored as an ordinary
Block prop, and the store writes it there **without** an Op.

This is a deliberate exception to ADR-0004, where every change to the Document
is a typed, serialisable Op. It is confined to one thing — the value of a
Block's rich-text prop — and everything else still goes through an Op.

Recording each keystroke as an Op was rejected. Undo already works: the
`text-edit` marker orders the change in history and delegates back to the
engine, and a second Op for the same change would mean two undo entries for one
action. Ops exist to make patch-sized autosave and Consumer-supplied
collaboration possible, and ADR-0004 already concedes the second: text content
is the engine's synchronisation problem, not the library's. What is left is
autosave, which is served by the marker — a Consumer who sees a `text-edit` Op
re-reads the Document and finds the text already on the Block.

## Consequences

Three things follow, all of them narrow.

- **The engine interface gains `getText`.** ADR-0005 fixed the interface at
  `undo`/`redo`/`canUndo` plus an edit notification, and this is one more: the
  store has to be able to ask what the text now says, both when the engine
  reports an edit and after a delegated undo has changed it. The alternative —
  the notification carrying the text — puts the same knowledge in the engine's
  gift and makes undo the odd case out.

- **The library recognises one Schema `kind`.** A `rich-text` prop is where a
  Block's text goes. ADR-0002 keeps `kind` an open string the library passes
  through untouched, and this is the single exception: the store must know
  which prop to write, and asking a Definition to declare it twice would be a
  second way to get it wrong. A Block has at most one, because the engine
  interface is scoped to a Block and a second prop would have nowhere to keep
  its history.

- **An Op stream alone no longer rebuilds a Document.** Replaying every Op from
  empty reproduces the structure but not the words. This was already true of
  ADR-0005 and is now explicit: the Document is the record of the text, and the
  Op log is the record of the edits to everything else.
