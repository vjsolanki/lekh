# Subscription is a selector, so every getter returns a stable snapshot

A Consumer reads the editor by selecting from it — a selector over
`useSyncExternalStore`, which the Canvas already uses. Every getter on `Editor`
therefore returns a **referentially stable** snapshot, and that stability is
part of the interface rather than an accident of the implementation: a getter
that builds a fresh object on every call re-renders every component that selects
from it, whatever hook sits in front.

## Considered options

Vendoring `use-context-selector` was rejected. It exists to give React Context
a selector, because a changing context _value_ re-renders every consumer of it —
and roughly two hundred and fifty lines go on avoiding exactly that: a
symbol-keyed box holding the value in a ref so the context value never changes,
`scheduler.unstable_runWithPriority`, a `useContextUpdate` escape hatch for
concurrent tearing, and a bridge for propagating across React roots.

None of that applies here. The context value is the `Editor` itself, created
once and never reassigned, because ADR-0004 keeps the Document in an internal
store rather than in a controlled value the Consumer re-renders. The store is
already external and already has `subscribe`. The library would be carrying a
fork to rebuild a subscription it owns, and `useSyncExternalStore` is in the
React the package already peers.

## Consequences

**A getter that returns a fresh object is a defect.** `getDiagnostics` is the
model: computed lazily, cached, and invalidated where the Document changes.
`getControls`, `getAddableChildren`, and `getEditableChildren` were the
outstanding case — each mapped the Schema into a fresh array of Descriptors
carrying fresh closures on every call, and they are what an Inspector reads.
They now hold one snapshot between changes, dropped in `announce` rather than
in `settle`: they answer to the selection and the Stage as well as to the
Document, and `announce` is the one place all three arrive.

**The gain is uneven, and part of that is permanent.** Booleans and the Stage
win outright: an Author typing does not re-render an undo button until
`canUndo` actually flips. A Document-shaped selection does not, because
ADR-0009 puts a Block's text on the Block, so the root is a new object on every
keystroke by design — anything selecting the Document re-renders with it, and
no subscription primitive changes that.

**Diagnostics are the one place an equality check earns its keep.** They are
invalidated on every change and recomputed on the next read, so identity alone
cannot settle them. That is a comparator on one selector, not a reason to
reconsider the primitive.
