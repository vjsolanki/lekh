# A Suggestion is a batch, accepted whole

An Agent proposes changes the Author has not made. PR #118 drew them with a
Pending Change and had to fight it: a Pending Change commits when the
selection moves, only one may be open, and it holds props on one Block
(ADR-0032).

**A Suggestion is its own thing. Shown on the Canvas, not in the Document. It
waits through selection and other edits, several may be open, and one may add,
remove, move and set across many Blocks. The Author accepts it whole, as one
History entry, or rejects it, leaving nothing to undo.**

ADR-0014 says there is no public batch. A Suggestion is a narrow one: it is
checked when made, shown before it exists, and taken or dropped in one piece.
It is not a transaction a Consumer opens and fills with arbitrary calls.

## Why not widen the Pending Change

The two differ on who makes it, how long it lives and what it may hold. One
concept for both would need "unless it came from an Agent" on every rule. They
can share the drawing of "Document plus something not stored".

## Rules

- **One door.** Every change from an Agent is a Suggestion, headless ones
  included. Where no Author is present, the Consumer's code accepts. The model
  gets the same checks and the same answers in every surface.
- **Stale on overlap.** Once anyone sets a prop a Suggestion sets, or removes
  or moves a Block it touches, it is stale: still shown, refused on accept. An
  edit elsewhere, even on the same Block, leaves it open. The Author never
  loses a hand edit to an older idea, and never loses a good idea to an
  unrelated edit. Accepting one Suggestion can make another stale. Still
  shown means still listed for the Consumer to draw; its values leave the
  drawn Document, where they would hide the edit that made it stale. It never
  opens again, even when that edit is undone.
- **Whole only.** No accepting part of one. Parts can depend on each other — a
  column inserted, then text in it — and a Suggestion is one History entry. An
  Agent that wants to be taken apart makes several.
- **Can't apply is refused; applies with a problem is shown.** An Edit naming
  a missing Block, a type its parent won't take, an unknown prop, or a move at
  a minimum refuses the whole Suggestion, with a reason per Edit, and the
  Author sees nothing. One that applies but leaves Diagnostics is shown with
  them, and the Author may accept it as they could make it by hand (ADR-0006).
  An unsafe URL becomes a Diagnostic so the Agent hears about it instead of a
  silent drop (ADR-0033).
- **Accepted, it is the Author's.** Its Ops carry the editor's own origin, as
  an applied Repair's do. Stamping them `"agent"` would break every Consumer
  who forwards to peers only the Ops with their own origin. Who suggested it
  is told once, on the accept event, for an audit log.
- **Shown, not stored.** Not in the Document, not in the Op stream. A
  Consumer saves one with `toJSON` and restores it with `suggest`; because
  Edits name identities, a restored one still fits or comes back stale.
  Whether a teammate sees it is the Consumer's call, over their own channel.
- **It may still be arriving.** A first draft streams in as one Suggestion
  that grows on the Canvas, and cannot be accepted until it is finished.
