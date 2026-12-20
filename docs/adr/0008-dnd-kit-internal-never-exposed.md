# Drag-and-drop uses dnd-kit internally and never exposes it

Dragging spans two documents — a palette in the parent, a Canvas inside an
iframe (ADR-0003) — which is the hard part of the interaction and the part
generic libraries are usually weakest at. `@dnd-kit/react` added cross-iframe
support in 0.2.0 (December 2025): its pointer sensor binds listeners across all
same-origin documents. It also supplies auto-scroll and a keyboard sensor.

It is a regular dependency, not a peer: no Consumer consumes it directly, and
dragging is not optional in a drag-and-drop editor.

## Consequences

**No dnd-kit types appear in the public API.** Consumers receive opaque drag
handlers from the palette hook and position Chrome through Slots. Combined with
resolving Drop Targets in our own pure function — dnd-kit's collision detection
is deliberately unused — the drag backend stays swappable rather than
load-bearing in the contract. This matters because the cross-iframe capability
only exists in the pre-1.0 line (`@dnd-kit/react@0.5.0`); the stable
`@dnd-kit/core@6.x` does not have it.

Keeping Drop Target resolution pure also moves nearly all drag logic out of the
browser and into plain functions, which is what makes it testable without a real
layout engine.

The native HTML drag-and-drop API was rejected outright: it has no touch
support, which is disqualifying on tablets.

## The Block being carried is drawn outside the frame, so a Consumer can style it

The backend's default is to lift the dragged element itself. Inside a frame
that keeps every stylesheet out by design (ADR-0003) that put the one element
an Author looks at hardest during a drag beyond the reach of any Consumer's
CSS, so the Canvas had to dress it: a background sampled from whatever the
Block was sitting on, a shadow, and a dimmed stand-in. It worked, and it was
the library's only piece of Chrome — an exception nobody could opt out of,
overrulable only from a root Block's own `<style>`.

Mounting the backend's `DragOverlay` in the Consumer's document removes the
reason for it. The overlay becomes the feedback element, so the Block is never
lifted: it stays in the flow untouched, and what follows the pointer is a
component rendered outside the frame — where an ordinary stylesheet, a utility
class or a design system reaches it like any other component. Two Slots now
describe a drag: `dragPreview` under the pointer, `draggingBlock` over the
Block where it still sits.

`dragPreview` is the one Slot with a default, because a drag with nothing under
the pointer reads as broken rather than as merely undecorated. The default is a
dashed outline and the Block's type — deliberately not a facsimile of the
Block, which is impossible out here: the Block's appearance lives in the
email's stylesheet, inside the frame. Fidelity is what this costs; a preview a
Consumer can actually style is what it buys.

A palette drag is left alone. It lifts the Consumer's own entry, in their own
markup, already wearing their own styles, so the overlay is disabled for it —
a preview could only take away.

## One element per Block, for the whole gesture

Because the overlay is the feedback element, the backend clones no stand-in.
This used to be the subtlest thing about a drag: the Block was on screen twice,
and every reader of the DOM had to say which copy it meant — the stand-in for a
rectangle, the Block's own element for anything that had to outlive the
gesture. Binding a draggable to the clone gave a Block that quietly stopped
being draggable after its first move, and then dragged its siblings along with
whichever ancestor still had one.

Now the Block never moves. There is one element per Block, its rectangle is
true throughout, and drop resolution measures the same DOM during a drag that
it measures at rest.

## The Document still waits for the gesture to end

The Canvas applies a drop on the frame after the gesture ends rather than
inside the drop handler. The delay is not the point; the ordering is, and
nothing is drawn differently in between.

This was originally load-bearing. The backend lifted the Block's element out of
the flow, cloned a stand-in into its place, and put the element back where the
stand-in was when the gesture ended — so changing the Document inside the drop
handler lost a race it did not look like it was in. React reordered the email
first and the backend restored the Block afterwards, leaving a Document that
said the Block had moved and an email on screen that said it had not. It went
wrong in one direction only, which is what made it easy to misread as an
indexing bug: React reorders siblings by moving the ones that fell behind, so
carrying a Block _down_ past its neighbour was exactly the case where the
element React moved was the element the backend then put back.

With the overlay there is nothing to restore, so that particular race is gone.
The deferral is kept regardless: it costs a frame nobody can see, and it keeps
the Canvas out of the backend's way at the one moment the backend is unwinding
a gesture. Removing it would need its own evidence, not an inference from this
change.

A test that asserts only the resulting Document cannot see any of this — the
Document was correct in both directions. Drag tests assert the order the Blocks
are actually rendered in as well, because that is the half an Author looks at.
