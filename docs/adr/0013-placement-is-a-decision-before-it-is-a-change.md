# Placement is a decision before it is a change, and an index means one thing

Where a Block goes was answered in four places — the drag callback that ended a
palette drop, the two native listeners behind file drops and pastes, and the
Consumer's own palette — and each had worked out for itself both the position
and whether an Asset had to be asked for first. The Consumer's copy is the
telling one: the branch was in their code because `requestImage` returned a
boolean meaning "I declined, you do the ordinary thing", so every caller had to
know what the ordinary thing was.

`decidePlacement` takes what the Author did and returns what should happen. It
touches nothing: the store applies the decision through the same `insertBlock`
and `setProp` every other edit uses, which keeps Ops the store's business
(ADR-0004). It sits above `resolveDropTarget` rather than absorbing it — the
Canvas still calls that directly on every pointer move to draw the indicator,
and geometry has no place in a rule about intent (ADR-0008).

The reason it is a decision rather than an effect is that this was the code
with the least test coverage and the most branches in the library. Two
assertions covered the arbitration between "ask first" and "insert now"; 212
lines covered the pure function beside it. Returning a value rather than
performing one closes that gap without a live editor, a stubbed resolver or a
clock.

## An index counts the Document as it reads now

A resolved index used to mean two different things. For a move it was counted
with the dragged Block already lifted out, so it could be handed straight to
`moveBlock`; for an insertion it was counted plainly. Nothing in the type said
which, and the function that re-read a held position when an Asset arrived
assumed the second — correctly, since every caller it had was an insertion, and
only by luck.

Luck is not good enough here, because ADR-0010 requires that a position be
re-read long after the gesture that produced it. A value that cannot be
interpreted without knowing which drag created it cannot survive that wait.
`moveBlock` does the arithmetic instead: it already knows the Block and where
it currently sits, and it is the only thing that needs to.

## Consequences

A position with no Block behind it — a click on a palette entry, a pasted
screenshot — lands after the selection and is brought into view. Both were true
of one route and not the other before, and neither difference was intentional.
Whether to scroll is decided when the request is raised and carried with it,
because by the time an Asset arrives the Author has long stopped watching and
the gesture cannot be consulted.

`place` no longer declines merely because there is no `resolveImage`: an image
Block is inserted empty, which ADR-0010 already documented as the fallback. It
does still decline when files came with it, because inserting an empty Block
and discarding the Author's JPEG is the swallowing that ADR names, and a
refused event leaves the browser free to handle it honestly.

Two methods rather than one. Filling an existing Block's image asks no question
about position, so `replaceImage` takes a Block and nothing else, and `place`
keeps an intent in which every field is meaningful at once. Moving an existing
Block stays on `moveBlock`: it has one implementation, no image branch and no
resolution that outlives it, and routing it through a placement would only add
back a field that means something else.
