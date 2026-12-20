# A Pending Change is shown, not stored

Dragging a colour picker or a slider fires about a hundred values. Each one
was a full `set`: one Op, one History entry, one announcement. Undo took a
hundred presses to walk back one drag. Research and prior art are in
`docs/research/inspector-change-api.md`.

**While the Author drags, the value is a Pending Change. The Canvas shows it.
The Document does not hold it. On commit it becomes one ordinary change: the
same Ops `setProp` would write, one History entry, one announcement.**

## Why not write every move into the Document

Excalidraw, GrapesJS and tldraw write every move and only hold back the undo
entry. In lekh that would send a hundred Ops per drag. Consumers save patches
from the Op stream (ADR-0004), so every Op would need an "ephemeral" flag, and
every Consumer would have to learn to skip it. Keeping the Pending Change out
of the Document keeps the Op stream an honest list of edits. Cancel is free:
drop it, and there is nothing to undo.

The cost is that the Canvas draws "Document plus Pending Change", which is new
work, and that `getDocument()` does not move during a drag.

## The API

- `control.preview(v)`, `control.commit(v?)`, `control.cancel()` on the
  Control Descriptor.
- `editor.preview(blockId, { prop: value, ... })` for several props on one
  Block, like linked padding. One commit, one undo step.
- `editor.commitPendingChange()`, `editor.cancelPendingChange()`,
  `editor.getPendingChange()`, `editor.subscribeToPendingChange(fn)`.
- `editor.getDocumentWithPendingChange()` for a Consumer's own live preview
  pane. The long name is on purpose: it must not be saved. With nothing
  pending it returns the same object as `getDocument()` (ADR-0011).
- `Share.preview(v)` opens a Pending Change, so columns move on the Canvas
  during a resize. `Share.widthsIf(v)` keeps the pure maths.

## Rules

- **One Pending Change at a time, on one Block.** Several Blocks at once would
  be a batch, and ADR-0014 still says there is no public batch. A Pending
  Change is not a batch: it is one change not yet made.
- **Any other action commits it first, as its own step.** Selecting another
  Block, inserting, deleting, switching Stage, setting another prop. What the
  Author saw is what they get. Undo is an action too: Cmd+Z mid-drag commits
  then undoes, so redo brings it back.
- **`editor.preview` on the same Block replaces the props it holds.** A linked
  control may drop a side mid-drag, so a new set of props is the same drag
  moving, not a new one. `control.preview` on another prop is a new drag and
  commits first: one control drags one prop.
- **`control.value` is the stored value.** Change listeners do not fire during
  a drag. A Consumer who wants a live label keeps local state.
- **Remote Ops.** A remote change to the same prop does not cancel the drag.
  `previousValue` is read at commit, so undo goes back to the remote value, not
  the value before the drag. The drag is shown as the commit will make it, so
  a peer adding a cell to the row under a Width drag moves what the
  neighbours are shown. A remote delete of the Block drops the Pending
  Change. Peers see only the committed value; showing a peer's drag is not
  offered.
- **Escape.** The Consumer calls `cancel()` from its own control. The Canvas
  also cancels on Escape when it has focus, before its usual Escape. lekh does
  not listen for keys outside the Canvas (ADR-0002).
- **Diagnostics read the stored Document**, not the Pending Change.

## The fold, for Consumers who only call `set`

A Consumer who wires `onChange` to `set` still sends a hundred Ops. The History
folds them: a `set` on the same Block, prop and Stage as the top entry, within
`newGroupDelay` (default 500 ms, the same name as the Text Engine's option),
joins that entry. The entry keeps the first `previousValue` and the last
`value`, so undo sends one inverse Op. A run that ends where it began leaves no
entry.

`commit(v)` with nothing pending is exactly `set(v)`, fold included, so ten
arrow-key presses on a slider are one undo step. A commit that ends a real
Pending Change is never folded on either side, so two deliberate drags stay
two steps. Nor are a control's `reset()` and an applied Repair: each is a
button the Author pressed, not a move of a drag, so each is its own step.

The window runs from the last `set` in the run, as the Text Engine's does, so
a steady drag never splits however long it lasts.

## Rejected

- **Time-based folding alone.** No new API, but a hundred Ops per drag
  forever.
- **A public begin/end group.** A Consumer can leave one open, and ADR-0014
  rules out a public batch.
- **A "don't record" tag on writes.** Lets a Consumer change the Document with
  no way back.
- **`control.value` showing the pending value.** Fires change listeners on
  every move, and makes `value` mean two things.
