# One writer into the History, and an order a caller can read

`run` did six jobs in twenty-nine lines: apply the Op, delegate to the Text
Engine, pull the engine's text onto the Block, reconcile the selection,
invalidate the Diagnostics, drop stranded Image Requests, and tell three sets
of listeners. Three things wrote the undo and redo stacks — `commit`, `undo`,
and `markTextEdit`, which cleared the redo future by hand. The order inside it
mattered in six ways and was stated in one test.

Two contracts come out of it, and the modules are what the contracts needed
rather than a shape decided first.

## The History is one writer, and it asks what it can still do

`core/history.ts` holds both stacks. Nothing else can reach them, so dropping a
redo future is no longer something a fourth call site can do quietly. It knows
Ops and how to invert them — ADR-0004's "undo is the inverse Op" is a statement
about history — and knows nothing of the Document, the store or the engine.

Four defects lived in the part of it nothing could reach. `canUndo` was the
depth of a stack, so a stack holding only `text-edit` markers whose Blocks had
scrolled out of the Canvas lit the undo button; pressing it walked the whole
stack looking for something live and moved every dead entry across on the way,
so one keystroke emptied the undo stack into a redo stack of pure no-ops.
`canRedo` had the same flaw and `redo` had no liveness guard at all. All four
are now stated as tests with no Document, no engine and no editor, which is the
thing the boundary bought.

**The Text Engine gains `canRedo`.** ADR-0005 fixed the interface at
`undo`/`redo`/`canUndo` plus an edit notification and said "nothing more";
ADR-0009 added `getText`, and set the precedent that an addition is worth an
ADR and a reason. This is the second addition, and it is not a convenience.
`canUndo` is the engine's undo depth, which is zero immediately after undoing a
Block's only edit — while the redo is perfectly available. Guarding `redo` with
it would step over every redoable text edit there is. The engine can already
_perform_ a redo it cannot be asked about, so this is an omission rather than
minimalism.

A dead marker is dropped rather than kept, because it can never come back: a
remounted surface seeds a fresh engine with an empty history.

## An action is a thing, and it announces once

"Once per action" was documented in a test that could not fail — it asserted
one announcement for `insertBlock`, the single path that was never at risk.
`place` announced twice, and an Asset landing three times, because the image
cluster re-enters through the public interface and the resolution announces
again on its way out. In between, a subscriber saw a state no action produced:
the new Block in the Document, the old one still selected.

`asOneAction` holds the change channel for the duration of an action and
releases it once. Ops are not held: they go out one at a time and in order
however deeply nested, because a Consumer persisting patches from the stream is
recording edits, not actions.

There is no public way to batch. The library's own composites use it, and a
Consumer's own `fix` on a Diagnostic composes the public interface and
announces per call. That is a real edge and the honest price of not growing the
interface for it.

## Four of the six ordering constraints are interface; two are not

The useful test is not whether an order matters — all six do — but whether a
caller outside the boundary can observe it or get it wrong.

Observable, so stated on `subscribe`, `subscribeToOps` and `subscribeToReveal`
and pinned by a test each:

1. The Document has settled before any listener runs.
2. Every Op subscriber runs before any change subscriber.
3. The action is in the History before either, so `canUndo` inside a change
   listener already accounts for what woke it.
4. Reveal is last, after the change listeners for the same action.

Not observable, so implementation: the reactions run after the Document
settles, and `prune` announces nothing itself because the run that called it is
about to. Both stay true because one function sequences them. Turning them into
ordered calls between four modules would make them breakable and then call the
breakability an interface — the reason there is no Reactions module and no
Announce module. Selection, Diagnostics and Image Requests have no dependency
on each other, only a shared dependency on the Document having moved; their
owners are three different things and two of them already are modules.

## Consequences

**A reveal names a Block that is not on the page yet.** Every reveal the
library raises follows an insertion, and ADR-0001 makes this core
renderer-agnostic — it has no notion of a commit and no frame to wait for. The
store's half is the order above; the Consumer's half is deferring a frame,
which `subscribeToReveal` now says and the example shows. This was shipped
broken in both Consumers in this repo, including the compliance repair that
carries the comment "must never happen off-screen".

**A Mobile Override is refused on the two recognised kinds.** A resolved Asset
reaches the Document through `setProp`, so a Definition that declared `mobile`
on its `asset` prop would have an upload finished on the mobile Stage write an
override that resolves to nothing — success reported, no image. ADR-0010 calls
`asset` and `rich-text` the places "where the library stops being ignorant of
what a prop means"; since it is not ignorant of them, it says so at
`createEditor` rather than coping at each write path. A text edit was never at
risk, because ADR-0009 has the store write the Block directly.

**The Document store is a module, though no contract demanded one.** It holds
one rule that a reader could not previously follow locally: a `text-edit`
writes text, every other Op writes structure. `TextEngine` moves to its own
file, because both halves of the store depend on it and neither should depend
on the other.

## Amended: the order now lives in an action kernel (#103)

This ADR said there would be no Announce module. There is one now,
`core/action.ts`, because the Editor closure grew past what a reader could hold
(#103). It owns the four listener channels, `asOneAction`, and the order an
action runs in: apply, settle, Op listeners, change listeners, pending
listeners, reveal.

What the original worry was about still holds. The kernel takes `settle` as
one function, and the editor writes that function in one place. So the
reactions are still sequenced together, and not by ordered calls between
modules. The order is stated once, in the kernel, and nothing outside it can
reorder it.
