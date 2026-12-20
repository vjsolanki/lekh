# The library owns Document state, and every edit is a serialisable Op

The library holds the Document in an internal store rather than exposing a
controlled `value`/`onChange` pair — a fully controlled tree would hand the
Consumer a new Document object on every keystroke and re-render their whole
application while an Author types.

Every change to that store is a typed, serialisable Op. Undo is the inverse Op.

## Why an Op log rather than direct mutation

Undo works either way, so that is not the reason. Recording each edit _as data_
is what makes patch-sized autosave, multi-tab sync, an audit trail, and
Consumer-supplied collaboration possible at all. The store's mutation path is
the widest internal seam in the library — every drag, resize, Inspector change,
paste and migration goes through it — so retrofitting an Op log once dozens of
call sites exist would mean rewriting all of them. It is cheap now and expensive
later, which is the whole reason to decide it up front.

## Consequences

The library ships **no** collaboration and takes no CRDT dependency. It only
declines to foreclose one: Ops carry an origin so a Consumer can filter their
own echoes, remotely applied Ops never enter the local undo stack (an Author
must never undo a colleague's edit), and selection is reconciled when a remote
Op removes the selected Block. Conflict resolution is last-write-wins in arrival
order, and that is the documented contract rather than an emergent accident.

Text _content_ lives inside the Text Engine, not the Document (ADR-0005), so a
Consumer building collaboration has two synchronisation problems, and the second
one is the engine's.

## Amended: undo takes back only what is still ours (#121)

This ADR kept a peer's Ops out of our undo stack. It did not say what our undo
does to a peer's edit. Replaying the inverse blind wrote over it: a redo could
bring back a Block the peer had removed, and a row could end at 110.

So each undo and redo step is checked against the Document as it is now
(`core/replay.ts`). An Op a peer has since changed is left out. A set needs the
prop to still hold the value we left. A removal needs the Block still there,
and a move needs it where we put it. A step that would take a container past
its `minChildren` or `maxChildren` is refused, as a delete would be. A step
with nothing left is dropped, the way a dead text marker is. Redo gets back
what the undo actually did, not what was recorded.

Widths travel together (ADR-0016). The recorded ones are replayed when nothing
in the step was left out and every row it touched still comes to a hundred.
Otherwise they are dropped and worked out again, for each insertion, removal
and move that was kept. Not always, because the rules do not quite invert: a
column added at the front and removed again hands its share to a different
neighbour.

Arrival order is still the contract for Ops applied from outside. This only
changes what our own undo writes.
