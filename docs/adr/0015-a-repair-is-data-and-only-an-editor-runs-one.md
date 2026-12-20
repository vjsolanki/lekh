# A Repair is data, and only an editor carries one out

A Diagnostic's one-click fix was a closure that had closed over the `Editor`.
That put an editing routine — insert, select, reveal — inside `core/validate.ts`,
which the render path calls, so rendering an email to markup transitively
depended on the whole Document store. It also put a 32-member interface on
`ValidationContext`, handed to every Consumer-written Validator on a path where
the same file documented it as always undefined.

A Diagnostic now carries a **Repair**: a serialisable description of the change
that would clear it. `Editor.applyRepair` is the only thing that carries one
out.

## Why not a closure, when a Control Descriptor's setter is one

This is the question a reader will actually arrive with, because the Control
Descriptor is the Diagnostic's twin. Both are "the library describes, the
Consumer renders." ADR-0002 settled that a Control Descriptor carries "its kind,
current value, **and how to change it**" — a closure — and nothing about that
has gone wrong.

The difference is where each one can exist. A Control Descriptor is only ever
produced by `Editor.getControls()`, so there is always an editor to close over.
A Diagnostic is produced on both sides of the editor/send line: the render path
validates the same Document with the same Validators and has no editor at all.
A closure is therefore the wrong shape for exactly one of the two, and it was
the one that had to reach across the boundary to get built.

The old signature admitted this and lived with it — `fix` was present or absent
depending on _where the Diagnostic was made_, and a paragraph on the type
explained why. As data, that paragraph has no subject: describing a repair needs
nothing, and only carrying one out needs an editor. So a render-path Diagnostic
now carries its Repair too, and a Consumer catching `DocumentValidationError`
from a server render can say what would put it right, or hand it back to an
editor session — which is possible only because it is data.

This follows ADR-0013 rather than departing from it. `decidePlacement` already
returns what should happen as a value and lets the store apply it through the
same public methods every other edit uses. A Repair is that, for the other
direction.

## The kind is open

`Repair.kind` is an open string, for the reason ADR-0002 gives a Control
Descriptor one: a Consumer's bespoke repair should not need an escape hatch. The
alternative — a closed union the library exhausts — would split "what is wrong"
from "how to put it right" across two files joined by a string code, which is
the duplication this change exists to remove.

The Consumer's switch dispatches **first**, with `applyRepair` as its default
branch. A kind the library adds later therefore cannot quietly take over one a
Consumer is already using, and `applyRepair` needs no third answer between
"done" and "refused" — it returns `boolean`, like `setProp`, `moveBlock` and
`select`.

## Consequences

**Openness costs the union its construction-time checking.** An index signature
is what makes a kind open, and it means anything carrying a `kind` satisfies
`Repair` — including a malformed one wearing a known kind. So `knownRepair`
checks shape at runtime, and the library annotates its own literals with the
member they are rather than with `Repair`. The runtime check would be owed
anyway: a Repair is serialisable data and may arrive from untyped code, from a
stored Diagnostic, or from a different version. It is the price of the data
decision, not of the open kind.

**A Repair names identities, never indices.** It outlives the reading of the
Document that produced it, so it has to still mean what it said or refuse —
the rule ADR-0013 already needed for a placement that outlives its gesture.
`restore-required-block` accordingly refuses when the Document already has one,
where the old closure would have appended a second unsubscribe link for an
Author who had just fixed it by hand.

**`set-prop` is a Repair kind, and a named intent.** It is general, but no more
general than `Editor.setProp` already is, and it carries no policy of its own.
Composites like `restore-required-block` stay named for the intent because their
steps _do_ carry policy — appending, then selecting, then revealing, because a
compliance repair must never happen off-screen (ADR-0006). A list of primitive
steps would make that something a repair's author could forget, and could not
name a Block that does not exist yet.

**ADR-0014's edge is unchanged.** "There is no public way to batch" still holds:
a library Repair runs inside one action as the old closure did, and a Consumer's
own still composes the public interface and announces per call.

**One prop-setting Repair ships with it.** `EMPTY_UNSUBSCRIBE_LABEL` was the
only error-severity finding an Author could reach by their own edit and then
have no way out of. A kind with no caller would have been speculative
generality; this is its caller.
