# A Block may see the root, and nothing else above it

A container that paints to the edge of the window while its content stays in a
readable column is two elements: a band as wide as whatever the email is read
in, and a column of the email's width centred inside it. It is the shape every
edge-to-edge background colour in commercial email is built from, and it is what
makes a container pressable at all when its children cover it — the region
beside the content belongs to the container and to nothing else.

The band is the Block's own business. The column's width is not: it is the
email's, shared by every container so that content lines up down the page. A
Block Definition renders one Block and, until now, could see nothing above it —
so the number it had to centre against was the one thing it could not reach.

**A Block's render context carries the root Block's resolved props.** One level,
the top one, resolved once before the recursion and handed to every Block.
Nothing else above a Block is visible to it.

## Why not the parent, or the whole chain

A Block that reads its parent's props is a Block that cannot be moved. Drag it
into a different container and it renders differently, or not at all — and the
Author who dragged it has no way to know which of its props came from where.
The same objection scales: an ancestor chain is a licence to couple a Block to
any arrangement that happens to be above it, and every such coupling is a
constraint on the tree that nothing in the tree records.

The root is the exception that stays sound, because it is the one ancestor every
Block has and always has. Reading it cannot break under a move: there is nowhere
in a Document a Block can be dragged that has a different root.

## Why not close over the Preset's configuration

`createReactEmailPreset({ contentWidth })` already takes the number, so a Section
built by that factory could capture it and never ask anybody. Nearly free, and
rejected because `contentWidth` is also an editable prop on the root — the
control an Author uses to make their email 720 wide. A captured default would
leave that control moving the root and nothing else, which is worse than not
offering it: a Consumer would have to delete the control to keep the editor
honest, and the reference behaviour we are matching lets an Author change it.

## Why not a class in the root's stylesheet

The root already emits one stylesheet into the head, so it could emit
`.content { max-width: 600px; margin: 0 auto }` and let every container wear it.
No new API at all.

It bets against the client this repo does not bet against (ADR-0007). Outlook on
Windows ignores `max-width` on a table, so the column would be full width there
and the technique would need an mso ghost table beside it — a second markup path
for the layout every email in the Preset uses. The band shape is worth an
interface change; it is not worth conditional comments in every container.

## What is deliberately not decided here

**The shape of the value.** `rootProps` is
`Readonly<Record<string, unknown>>`, not a type. The root is a Consumer's Block
like any other and the library does not know what it declares. A Block reading
this is coupled to the root it expects — which is a Preset's business, since a
Preset ships both, and the Preset's containers fall back to their configured
width rather than throwing when the prop is absent or the wrong type.

**A general inheritance mechanism.** No `parentProps`, no context a Definition
can push into, no cascade. If a second thing ever needs to come down the tree,
that is a different decision with a different set of objections, and this one
should not be quietly extended into it.

_Amended by ADR-0031:_ a structural Block may read a value the Block that owns
it provides. It can't be moved, so the objection above doesn't reach it.

## Consequences

`renderTree` is handed the root. It was already true in both callers — the
render path and the Canvas — and it was already half-assumed, because the mobile
stylesheet is collected from the same node. There are two things depending on it
now, so the parameter says `root` rather than `block`: rendering a subtree
through it would give every Block that subtree's props under the name of the
email's.

The Preset's root stops wrapping its children in one container. That container
was why a Section could never be wider than its own content, and why a Section's
background stopped where the words stopped. Each container centres its own
column now.

An email with nothing in it emits no width at all. The number appears wherever
there is content to hold, which is the honest place for it, and it is why a test
that asserted the configured width against an empty Document now renders a
Section.

The Canvas frame stops being the email. It is the window the email is read in,
so it has to be wider than `contentWidth` or there is no band to see — which
makes the desktop Stage a viewport rather than a measurement of the email. The
email's own width lives where it always did, on the root, and is edited in the
Inspector.
