# A container's children divide it, and the editor keeps the sum

A row of columns is the first Block whose children have a prop none of them
owns alone. A column's width is a share of the row: setting one to 60% only
means anything if something else gives up 40, and a row adding to 110% is not a
layout an Author asked for — it is arithmetic nobody did.

**The editor does that arithmetic.** Setting a width writes to a sibling in the
same action. Adding a column takes its share out of the row. Deleting one hands
its share back. The invariant — the children of one container come to a
hundred, and none is below a declared floor — holds after every one of those,
or it holds after none of them and an Author is left repairing sums by hand.

## Why not leave the numbers alone and normalise at render

`value / sum × 100%` never produces an invalid row, needs no rule for adding or
deleting, and writes to nothing but the prop the Author touched. It was the
strongest alternative and it was rejected for one reason: a column showing 60
would render at 55% the moment a sibling did not cooperate. The number in the
Inspector would stop being the number on the screen, and every explanation of
why would be about the implementation rather than about the email.

The same objection sank "0 means auto, and auto columns share what is left".
Tidier as data, closest to how a table already behaves — and the Inspector
would show 0 beside a column drawn at a third, because a Control Descriptor
carries the resolved prop and the resolved prop would be 0.

## Why not clamp instead of rebalance

A clamp — "at most 40, because the sibling took 60" — has to be computed from
the siblings, so it costs exactly what rebalancing costs: the library has to
know which prop holds the width. Having paid that, clamping alone buys a worse
editor. It is order-dependent. A row at 60/40 cannot reach 30/70, because the
second column is pinned at 40 until the first comes down, and an Author
flipping a layout meets that on the first try.

Overshoot is impossible under rebalancing rather than merely refused, which is
the stronger form of the same guarantee.

## The third recognised Schema kind

ADR-0002 makes `kind` an open string. ADR-0009 carved out `rich-text` and
ADR-0010 carved out `asset`, and ADR-0010 says plainly: _"There are now two such
kinds and there should not be a third — each one is a place where the library
stops being ignorant of what a prop means."_

This is the third, and that sentence is overturned rather than evaded. The test
it was defending is the right one, and this passes it: the library has to know
which prop is a width because the rules span siblings, and a Block Definition
renders one Block and cannot see the row around it. There is nowhere else the
arithmetic could live. A Consumer declaring the kind twice, or naming the prop
in a second place, would be a second way to get it wrong — the same argument
both earlier kinds turn on.

What the library learns is narrow, and deliberately so:

- **The kind, not the name.** A Definition still calls the prop whatever it
  likes. Nothing in the core contains the string `width` as a prop name.
- **The floor comes from the Schema.** `constraints.min` on the entry, which is
  where a Definition already says everything else about a number. The core
  holds no opinion about how narrow a column may be; the Preset says 10%, which
  is 60px at its default content width.
- **The container is not consulted.** A container divides itself because its
  children declared a width, not because it declared anything. No second flag,
  and a Definition whose children have no width is untouched by all of this.

## The rules, and why each is the shape it is

**Setting one width trades with the neighbour** — the next child along, or the
one before it for the last. Locally rather than proportionally, because moving
a width is moving the boundary between two neighbours, and an Author watching
one edge move expects the other side of that edge to be what gives. The cost is
a ceiling tighter than the obvious one: three children at 33 cannot take the
first past 57 however much room the third is sitting on. That ceiling therefore
travels in the Control Descriptor's `constraints.max`, recomputed per child, so
the affordance and the rule are the same arithmetic and a slider cannot offer a
value the editor would then clamp.

**A new child arrives at the floor,** paid for by the nearest child with room,
scanning back from the end and passing over any already down there. Backwards
rather than proportionally, so the widths at the front of a row — where the
design is — survive being added to. It cannot run out: a ceiling of six
children at a floor of ten needs 60 of the 100.

**A deleted child hands its width to its neighbour,** which is the arrival run
in reverse, so adding a child and deleting it again leaves the container as it
was.

**A container that does not add up is evened out, not refused** (ADR-0006). A
Document written by hand, one from a Consumer's own JSON, or one whose
Definition changed its floor under stored values — none of those is something
an Author did, and none should leave them with a row they cannot touch.

## Consequences

Every rebalance is one `commit`, alongside the insertion or removal that
prompted it, because History records one entry per commit. Undo takes back a
whole division rather than half of one. This is also why `setProp` does the
work rather than the Control Descriptor's setter: a Consumer calling the method
directly cannot leave a container that does not add up, and `asOneAction` is
internal, so a Consumer-side rebalance could not have been one undo entry
anyway.

A container arrives divided evenly, written out rather than left to the
Schema's default. The default is one number and cannot know how many siblings
it will have.

Widths are whole numbers throughout. Every rule moves an integer between
integers, so a container that arrives on integers stays on them however it is
edited, and an Author is never shown 33.333 in a box they are expected to type
into. An even split gives the odd point to the first child.

The mobile Stage is left out entirely. A width there would be a Mobile
Override, and the Preset's columns stack to the full width of the phone anyway
— rebalancing desktop widths from a Stage that cannot see them would be a
change nobody asked for against a number nobody reads.

`WIDTH_KIND` is not exported. A Consumer cannot yet write their own Block that
divides itself, and that is deliberate for now: the concept has one user, the
package has no users at all, and exporting is the additive change while
un-exporting is not.

## Where the arithmetic lives

This decision says the arithmetic can only live where the siblings are visible.
For a while that meant the editor, spread across eight places in `editor.ts`
with no module of its own — the four fields gathered by one private helper, the
Ops written by a second, the ceiling applied by a third, and four call sites
holding the read-then-write ordering right by hand.

It now has one: `core/division.ts`. `core/width.ts` is unchanged beneath it, the
rules over plain numbers, and nothing above the division imports it. The editor
asks for Ops — `widthOpsForSet`, `opsForInsert`, `opsForRemove` — and gets back Ops
rather than a mutation, so the rule above still holds: a rebalance rides in the
same `commit` as the insertion that prompted it, and one undo takes back both.

**The Consumer asks the same module the same question.** `getDivision()` hands
back a `Division`: one `Share` per child carrying its width, its floor, the
ceiling its siblings currently impose, a `preview` of a gesture in flight, and a
`set`. That closes the gap this decision opened. The ceiling was said to travel
in a Control Descriptor so "the affordance and the rule are the same
arithmetic" — but a Descriptor cannot carry a preview, so a Consumer drawing a
strip that follows a pointer had to reimplement `widthsAfterSet` to know where
to draw it. Two copies of one rule, and the second one had no test.

A Share's `set` is not a second write path. It routes through the one prop-write
rule (`core/prop-write.ts`) exactly as a Control Descriptor's does, so the consequence above is untouched: a width
enters the Document one way, and a Consumer calling any of them cannot leave a
container that does not add up.

`WIDTH_KIND` stays unexported, and now costs a Consumer nothing. A `Division`
names the prop its children divide by, so a panel hiding that row from a list of
controls asks rather than guesses — which is what the one Consumer in this repo
was doing, with its own `const WIDTH = "width"` re-derived by hand.

### The ceiling is applied wherever a Descriptor is made

`getControls` returned the Schema's raw `max: 100` while `setProp` clamped to
the row's real ceiling. Nothing could reach it: a width sits on a Structural
Block, and a structural Block cannot be selected. But that is a fact about which
Definitions happen to exist, not a rule anything states or enforces — and this
decision refused to consult the container or add a second flag, so there is no
place such a rule could be enforced without giving that refusal up.

So the ceiling is applied on every route that produces a Descriptor rather than
only on the route that can currently reach a width. `division.test.ts` pins both
with a selectable dividing child, which is the Definition nothing ships.
