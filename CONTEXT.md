# Email Editor Engine

A library for building drag-and-drop email editors. It owns the email's data
model, the editing mechanics, and the path from that model to sendable markup.
It deliberately owns none of the visible interface — the surrounding
application supplies every pixel.

## Language

### Voice in public docs

The vocabulary below — and every _Avoid_ list in it — governs code, type names,
tests, ADRs and this file. It does not govern the public documentation: the
site under `apps/docs/`, the README, and anything else a reader outside this
repo sees.

Public docs address the reader as **you**, and the person building an email as
**your users** or **the person using your editor**. `Consumer` and `Author` do
not appear there. The two are told apart by the possessive rather than by the
noun, so nothing is ambiguous.

The nouns that name things — Document, Block, Block Definition, Schema, Op,
Canvas, Inspector, Diagnostic — are kept in public docs exactly as defined
here, because they match the API a reader has to learn.

`docs/STYLE.md` holds the rest of the rules for public prose.

### Actors

**Consumer**:
The developer integrating this library into their application.
_Avoid_: user, client, host app, implementer
_In public docs_: "you".

**Author**:
The person building an email inside the editor.
_Avoid_: user, end user, customer, editor, designer
_In public docs_: "your users", or "the person using your editor".

**Agent**:
A model working on a Document through the tools this library describes, wired
up by the Consumer, who also chooses the model. It reads the Document and makes
Suggestions. It never changes the Document itself: an Author accepts for it, or
the Consumer's own code does where no Author is present. It may set a prop only
when it can be told the prop's shape: every kind this library knows, and any
other whose Schema entry describes it. A Schema entry may also close a prop to
it.
_Avoid_: AI, assistant, bot, copilot, model
_In public docs_: "your agent".

### The document

**Document**:
The serialisable tree that is the canonical form of an email. Everything else —
markup, plain text, the Canvas — is derived from it.
_Avoid_: template, design, model, tree, JSON

**Block**:
A single node in a Document. Layout containers, text, images and anything a
Consumer adds are all Blocks; there is no separate category for custom ones.
_Avoid_: widget, element, component, module, content, item

**Block Definition**:
The registered description of one kind of Block — its editable props, how it
renders, what it may contain, and how older versions of it are brought forward.
_Avoid_: block type, plugin, component definition, config

**Schema**:
The part of a Block Definition declaring which props an Author may edit.
_Avoid_: fields, props definition, settings, form

**Preset**:
A set of Block Definitions distributed together as a starting point.
_Avoid_: plugin, pack, theme, kit

**Required Block**:
A Block Definition that every Document must contain at least one of, such as an
unsubscribe link. One under a Display Condition, its own or that of anything
round it, does not count: the one that counts reaches every recipient.
_Avoid_: mandatory block, locked block, system block

**Structural Block**:
A Block that exists as part of another Block's structure rather than as
something an Author places. Its parent creates it, and the Author reaches it
only through the Block that owns it — never from the palette, and never by
dragging it. A column inside a row is one.
_Avoid_: internal block, hidden block, sub-block, child block

**Width**:
A Block's share of the container it sits in, as a percentage. Never one Block's
to set alone: the children of one container always come to a hundred, so the
editor moves a sibling whenever one moves, and none of them goes below the floor
its Schema declared. A column in a row has one.
_Avoid_: size, span, ratio, flex, proportion

**Division**:
How one container is divided between its children — every child's Width, the
floor and ceiling each currently has, and the prop they divide by. The whole of
it travels together, because a rebalance read against one shape and applied to
another is a container that no longer adds up. Both the editor and the Consumer
ask for it, so a strip an Author drags and the write that lands are the same
arithmetic rather than two copies of it.
_Avoid_: layout, split, distribution, sizing

**None**:
The value a colour prop carries when there is no colour — the string `none`,
stored in the Document exactly as an Author is shown it. Not a CSS colour, and
that is the whole point: an Author is choosing between a colour and nothing,
rather than writing a stylesheet. It is a value an Inspector writes and no
Definition ever reads: a Surface is resolved on the way to CSS, so what reaches
a style is a colour or nothing at all. `transparent` means the same thing
wherever a Document already says it, and is read as such.
_Avoid_: transparent, empty, unset, null

**Surface**:
Something a colour is painted on, or is not — a Block's background, a
container's band, a button's fill. A Schema kind rather than a convention, so
the rule that no colour emits no declaration lives on the two paths from a prop
to CSS instead of in every Definition that reads one. The only kind a Block may
declare more than once: a Section has a band across the window and a column of
content inside it, and neither is the other. What makes a prop one is where its
value lands, not where it starts — a button's fill begins black and can still be
emptied. Only ever a colour: what an Author types into is Editable Text.
Every colour of words is read against one: the Surface its Schema entry names
on the same Block, or else the nearest one beneath it that is not None.
_Avoid_: background, fill, colour prop
_Avoid_: transparent, empty, unset, null, no-colour

**Asset**:
A resolved image — a durable location plus the dimensions needed to render it
reliably in mail clients.
_Avoid_: image, file, media, upload

**Primary Asset**:
The one Asset a Block is — the image Block's picture, not a section's
background. A dropped or pasted file becomes the Block that has one, and
placing that Block asks for its image first. A Block has at most one; any other
Asset it holds is optional and changes through its own Image Request.
_Avoid_: main image, required asset

**Listed Asset**:
An Asset the Consumer already resolved and offers on an Asset prop, such as a
social icon. Setting the prop to one needs no Image Request; any other new
picture on that prop still does (ADR-0030).
_Avoid_: preset image, built-in icon, stock asset

**Image Request**:
The library's ask for an Asset: why it was raised, any files involved, and
where the image will land. The Consumer answers it, and nothing enters the
Document until they do.
_Avoid_: upload, image picker, file request, pending upload

**Mobile Override**:
A prop value that applies only on the mobile Stage, stored separately from and
falling back to the desktop value.
_Avoid_: breakpoint value, responsive prop, mobile style

**Overridable**:
A prop an Author may give a Mobile Override, because its Schema entry says how
the value becomes CSS on a phone. A stored Override on a prop that is not
Overridable is inert: it resolves to nothing and is never emitted.
_Avoid_: opted-in, responsive prop, mobile-enabled

**Email Default**:
A root prop that a Block's prop follows while the Block stores no value of its
own, such as the email's text colour. The Block's own value always wins, and
clearing it makes the Block follow the email again. Only the root gives Email
Defaults, and only to props whose Schema entry names one.
_Avoid_: inherited style, cascade, theme, global style

**Preheader**:
The short text a mail client shows beside the subject line, carried at the top
of the body and hidden from the opened email. Document data on the root, and
rendered like any other.
_Avoid_: preview text, snippet, preheader text

An email's name — what it is called in the Consumer's own list of emails — and
its subject line are not Document data. Whatever sends the email owns them
(ADR-0038).

**Brand Colour**:
A named colour the Consumer offers beside every colour and Surface, to an Author
and an Agent alike. A menu, not a gate: the Document stores the colour itself,
never the name, so any other colour still works and a brand that changes its
list leaves stored emails as they were.
_Avoid_: token, theme colour, palette, swatch

**Merge Tag**:
A blank in an email that whatever sends it fills in for each recipient, such as
a first name. Stored in the Document as the sender's own text, exactly as the
sender reads it, inside the prop it sits in. This library never fills one in.
The Consumer gives the list of them, each with the label an Author reads, and
may load it when the editor opens. A menu, not a gate, as a Brand Colour is:
the list is never stored, and a tag that is not on it is sent as written.
Inside text an Author meets one as a single unit showing its label, or the tag
itself when the list does not have it. It may carry the words to use when the
sender has nothing to fill in.
_Avoid_: variable, placeholder, token, personalisation field, dynamic field

**Display Condition**:
What makes a Block reach only some recipients, such as VIP customers. Stored on
the Block as the sender's own text: what goes before the Block in the markup and
what goes after it, with the words an Author reads for it. Whatever sends the
email decides who gets the Block; this library never does. The Consumer says
how an Author builds or picks one, and any condition handed over is stored as
given. Any Block an Author places may carry one; the root and a Structural
Block may not. Not the choice of which Stage a Block shows on, which a mail
client carries out.
_Avoid_: visibility rule, dynamic content, segment, audience, show/hide logic

**Box**:
A Block's spacing on up to four sides, named by its Schema — a button's outer
padding is one, the room around its label another. Each side is its own prop,
so each takes its own Mobile Override, yet an Author edits a Box as one thing:
in one control, or by dragging its edge on the Canvas. It is locked — every
side moving together — exactly when all its sides read the same on the Stage
in view; nothing stores the lock. A locked Box takes its Mobile Overrides, and
gives them up, all sides at once.
_Avoid_: padding group, spacing, inset, margin

**Origin**:
Where the value a prop shows comes from, on one Stage: its Mobile Override,
the Block's own value, an Email Default, or the Schema's default — exactly one,
checked in that order. What an Author can learn about every control, along
with the other Stage's value and Origin, so editing one form factor never
silently moves the other. Known for every control, not necessarily drawn for
every one: a value at its default has nothing to say.
_Avoid_: source, inheritance, cascade, provenance

### Editing

**Canvas**:
The surface that renders a Document for editing, in an isolated document so it
matches what a mail client will show. It may be drawn smaller or larger than
life, but the email inside is always laid out at the Stage's true width, and
Chrome is handed positions already at the size it is drawn.
_Avoid_: preview, editor area, workspace, stage

**Stage**:
Which form factor the Author is currently editing — desktop or mobile.
_Avoid_: breakpoint, viewport, device mode, view

**Chrome**:
The affordances drawn over the Canvas that are not part of the email —
selection outlines, drop indicators, block toolbars, pending-image placeholders,
the mark over a Block with nothing to show.
_Avoid_: overlay, decorations, UI, controls

**Inspector**:
The surface where an Author edits the selected Block's props. The library
describes its contents; the Consumer renders it.
_Avoid_: sidebar, properties panel, settings panel, form

**Control Descriptor**:
The description of one editable prop handed to the Consumer — its kind, current
value, and how to change it. Carries no markup.
_Avoid_: field, input, control config, widget

**Editing**:
The Block whose text the Author has entered, of which there is at most one. It
is always the selected Block, and only ever a Block with a rich-text prop. An
Author asks for it with a second click, or Enter, because a Block being edited cannot be
dragged — a drag and a text selection are one gesture, so a Block offers one or
the other. Selecting anything else ends it.
_Avoid_: edit mode, focus, active block, caret

**Op**:
A single serialisable change to a Document. The only way a Document is ever
modified.
_Avoid_: action, patch, mutation, event, change

**Action**:
One thing done to an editor, announced once however many Ops it took — a
drop, an undo, a Command, a click that selects, a peer's change arriving. Says
how it came about (a pointer on the Canvas, a Command, History, a peer, or the
Consumer's own call) and which Blocks it touched, so a Consumer can choose what
to animate. Undoing text is one too, though it applies no Op. Hovering a
Block is not: it changes nothing.
_Avoid_: event, change, transaction, update

**Edit**:
One change to a Document named by identity — which Block, which prop, after
which sibling — never by position. It means the same thing later or is
refused, so it can wait: a Suggestion is a list of them, and a Repair carries
one. Only an editor carries one out, turning it into Ops against the Document
as it reads then. Not Editing, which is the Author typing into a Block.
_Avoid_: change, step, instruction, patch, op

**Pending Change**:
A change the Author is still making — a colour mid-drag, a number mid-scrub —
shown on the Canvas but not yet in the Document. It becomes an Op when
committed, or vanishes when cancelled, leaving nothing to undo.
_Avoid_: preview (as a noun), draft, ephemeral change, partial update

**Suggestion**:
A change proposed to the Author rather than made by them — by an agent, most
often. Shown on the Canvas but not in the Document, like a Pending Change, and
unlike one it waits: it survives the Author selecting and editing elsewhere,
several may be open at once, and one may touch many Blocks, adding and
removing as well as setting props. One may still be arriving, growing on the
Canvas while an Agent writes it, and cannot be accepted until it is finished.
An Author may stop one that is still arriving: it is finished as it stands,
and decided on like any other.
The Author accepts it whole, as one History
entry, or rejects it, leaving nothing to undo. Once accepted it is the
Author's own action, as an applied Repair is. Once anyone changes a prop it
sets, or removes or moves a Block it touches, it is stale: still listed, no
longer drawn over the Document, no longer accepted. An edit elsewhere, even on the same Block, leaves it open.
Which one an Author is deciding on is read from the selection — the newest
open, finished Suggestion touching the selected Block — never held as a second
"current" thing beside it.
_Avoid_: proposal, pending change, diff, patch, draft

**Command**:
A named editing action an Author can invoke — undo, delete, duplicate and the
rest — bound to a keystroke and exposed as a method. Not an Op: a Command
decides which Ops to apply, and one that is refused applies none. Whether one
would be refused is known before it runs, so an Author is never offered an
action that does nothing. Pure editor
manipulation, so the set lives in the core and the Canvas only binds it to keys.
_Avoid_: shortcut, keybinding, handler, action

**Drop Target**:
The insertion point a drag currently resolves to — a parent Block and a position
within it — after nesting rules have been applied. Its index counts the Document
as it reads now, whether or not a Block is being moved. A drag has every valid
one known from the moment it starts, so an Author can see where they may drop
before aiming; the pointer only chooses among them.
_Avoid_: drop zone, drop position, slot, placeholder

**Drag Session**:
The one drag in flight, from pick-up to landing or abandoning: what it carries
(a Block, a palette entry or a file), its Drop Target and any refusal. Lives for
one gesture and is never saved. Every drop lands through one apply step, which
keyboard nudges use too.
_Avoid_: drag state, drag feedback, operation

**Placement**:
Where a Block will land and what will occupy it — a position plus the Block that
takes it, or the Block whose image is changing. Decided from what the Author did
rather than from coordinates, and outlives the gesture that produced it: an
Asset arriving late is placed against the Document as it reads then.
_Avoid_: destination, insertion point, slot

**Text Engine**:
The pluggable implementation responsible for rich text inside a Block, including
its own selection and formatting.
_Avoid_: text editor, rich text library, editor

**Editable Text**:
The Text Engine's half on the Canvas: the component an Author types into,
mounted where a Block draws its rich text. The other half, history, lives in the
core and knows nothing about React.
_Avoid_: text surface (Surface is a colour), contenteditable, text input

**Paragraph**:
One stretch of a Block's text, set apart from the next by the Block's paragraph
spacing rather than a blank line. Only a rich-text prop that opts in holds more
than one; every other Block's text is a single Paragraph. A line break stays
inside a Paragraph.
_Avoid_: block (that is a Block), line, text block

**List**:
A bulleted or numbered run of items inside a Block's text, one level deep.
Spaced from what's around it as a Paragraph is. Only a rich-text prop that opts
in to lists holds one, and only alongside Paragraphs.
_Avoid_: list Block, bullet points

**History**:
The one chronological record of what an Author did, and the only thing undo and
redo read. Holds actions rather than Ops: a Command that applied several is
taken back in one. An entry for a text edit is a marker the Text Engine
carries out, and one the engine has forgotten is stepped over rather than
offered. Undo and redo take back only what is still the Author's: a part a
peer has since changed is left as the peer left it, and an entry with nothing
left is stepped over the same way.
_Avoid_: undo stack, timeline, journal, log

### Validation

**Diagnostic**:
A finding about a Document — a missing Required Block, an unknown Block, an
empty unsubscribe label. Carries a severity that decides whether it merely
surfaces or blocks rendering, and a Repair where there is one. Points as
closely as it can: the Block, the prop on it, and the Stage when only the
Mobile Override is at fault, so an Author meets it at the control that caused
it.
_Avoid_: issue, error, warning, problem, violation

**Mail Client Note**:
What a mail client will do with a prop's current value that an Author would
not expect — square corners in Outlook for Windows. Declared by the Schema
entry, because only the Definition knows what its markup does in each client.
Not a Diagnostic: it says how a client behaves, not that anything is wrong.
_Avoid_: client note (a Consumer is never a client), compatibility warning,
support info

**Repair**:
The change that would clear a Diagnostic, described as data rather than
performed. Only an editor carries one out; validation describes them wherever
it runs, including on the render path, which carries out none.
_Avoid_: fix, intent, command, action, quick fix

**Validator**:
A function that inspects a Document and produces Diagnostics.
_Avoid_: rule, check, linter, guard
