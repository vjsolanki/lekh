# Assets resolve before anything enters the Document

An image reaches an email by several routes — an image Block dropped from the
palette, a JPEG dragged in from the desktop, a screenshot pasted, an existing
image changed. All of them go through **one** hook. The library says why it is
asking and hands over whatever files were involved; the Consumer produces an
Asset, or signals that the Author cancelled.

The library never assumes files imply an upload. Plenty of products already
have a digital asset manager where the image exists on a CDN and nothing is
uploaded at all, and plenty want the same gallery dialog for every route. A
second `uploadFile` hook would have baked in an assumption that is wrong for
both.

**Nothing enters the Document until an Asset resolves.** A Block with a local
object URL in it, sitting in the Document while an upload is in flight, is a
Document that can be saved — and an Author who saves at that moment writes a
reference into their database that means nothing an hour later. The outstanding
resolution is therefore Chrome: a Slot with the anticipated position, the
reason, optional progress and a cancel action, and a second Slot with a retry
when it fails. This preserves the invariant from ADR-0004 that the Document is
always persistable.

Cancellation and failure produce no Op, and so no undo entry — pressing undo
after dismissing a dialog must not appear to do nothing.

## The Asset is one prop value

An Asset carries a location, intrinsic width and height, and optional
alternative text, and it is stored in **one** prop rather than spread across
neighbouring ones. Spreading it would mean the library needed a mapping from
each part of an Asset to a prop name, and would let a width drift away from the
`src` it describes.

The prop is found through `asset`, which is the second Schema `kind` the
library itself recognises. ADR-0002 makes `kind` an open string and ADR-0009
already carved out `rich-text` for the same reason: something outside the
Consumer's Inspector has to know which prop a value belongs in, and asking a
Definition to declare it twice would be a second way to get it wrong. There are
now two such kinds and there should not be a third — each one is a place where
the library stops being ignorant of what a prop means.

> There is now a third. ADR-0016 adds `width` and argues against this sentence
> rather than around it: the rules for a width span siblings, and a Definition
> renders one Block and cannot see the container around it.

Dimensions are required rather than optional because several mail clients
render an image at its intrinsic size when the markup does not carry an
explicit width and height.

## Consequences

Sidebar image selection needs no library involvement at all: the `asset` kind
is an ordinary Control Descriptor, and a Consumer's control resolves a value
and sets it. Only Canvas-originated routes use the hook, so the plumbing —
native file drops and clipboard pastes — lands on the Canvas rather than in the
core.

A Consumer who supplies no `resolveImage` still gets the old behaviour: an
image Block dropped from the palette is inserted empty, for their own control
to fill in. The hook is how an editor becomes better, not how it becomes usable.
Such an editor also declines to claim a native file drop or an image paste at
all, rather than claiming it and quietly dropping the Author's file on the
floor — refusing an event is honest, swallowing it is not.

Which Block a dropped file becomes is discovered rather than configured — the
first composed Definition with an `asset` prop. An editor offering two
image-like Blocks gets the first for drops and pastes; naming one explicitly is
an additive change if that ever bites.

A resolution outlives the gesture that started it, and an Author keeps editing
while it runs, so an insertion's position is re-read from the Block it was
aimed at when the Asset finally arrives. The recorded index is a number that
goes stale; the Block is an identity that does not. Where that Block has gone
too the recorded index stands, and where the whole container has gone the
request is abandoned.

The request carries an `AbortSignal`, and the library aborts it when the Author
cancels and when the place the image was going leaves the Document — an undo
that removes the Block a replacement was headed for stops the work rather than
leaving it running against nothing.
