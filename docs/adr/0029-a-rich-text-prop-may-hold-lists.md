# A rich-text prop may hold lists

ADR-0023 let a rich-text prop hold paragraphs, and flattened every pasted list
into paragraphs with no markers. Body copy in email has lists in it: steps,
features, terms. Making them a Block of their own would split one passage into
three Blocks, so lists go inside the text instead.

**A `rich-text` Schema entry may opt in to lists, but only alongside
paragraphs. The shipped text Block does. The heading does not.**

```ts
content: {
  kind: "rich-text",
  label: "Content",
  constraints: { paragraphs: true, lists: true },
}
```

`defineBlock` throws when `lists` is set without `paragraphs`. A list is a
stretch of the text the same way a paragraph is, so it needs the paragraph
structure under it.

## What opting in changes

- **Stored form.** `<ul>` or `<ol>` sit between `<p>`s at the top level. Each
  `<li>` holds inline text and `<br />`, like a paragraph does. No `<p>` inside
  an `<li>`, and no attributes on any of the three tags.
- **One level.** A list never holds a list. A pasted nested list flattens into
  its parent as more items, in reading order.
- **Two kinds.** Bullet (`<ul>`) and numbered (`<ol>`). No marker styles, no
  start number, no reversed lists.
- **Paste.** `ul`, `ol` and `li` keep their meaning. A stray `<li>` outside a
  list becomes an item of a bullet list. Everything else is as ADR-0023 says.
- **Empty items are dropped**, and a list left with no items is dropped, as
  empty paragraphs are.

A prop that opts in to paragraphs but not lists keeps ADR-0023's rule: lists
flatten to paragraphs. Every Consumer Block written so far behaves as before.

## Spacing is two props

A list counts as one paragraph for `paragraphSpacing`: that gap sits between a
list and what's around it. Items inside get their own, `listItemSpacing` (px,
default 4) on the text Block. A list item is usually one short line, and 16px
between bullets reads as separate paragraphs with dots on them.

## Markup follows what mail clients do, not what browsers do

From published client tests (caniemail, Litmus, goodemailcode):

- **Real `<ul>`/`<ol>`/`<li>`, not tables.** Every listed client supports them.
  A screen reader reads a table bullet as cells. A real list reads as a list.
- **Indent is a physical margin on the list, padding is zero.** Logical
  properties (`margin-inline-start`) fail in Gmail, every Outlook and Yahoo. So
  the indent goes on `margin-left`, or on `margin-right` with `dir="rtl"` on the
  list when the root's direction is right to left (ADR-0027).
- **Bullets carry `mso-special-format:bullet` on each `<li>`.** Without it,
  classic Outlook turns the items into paragraphs once the list has a margin,
  and draws tiny bullets. It resets Outlook's indent to its own default. That is
  accepted.
- **Spacing is `margin-bottom`.** Between items it sits on each `<li>`, zeroed on
  the last. After the list it sits on the list. Never negative margins, which
  most clients drop.
- **Every `<li>` carries the Block's full inline text style**, as every `<p>`
  does, because some clients reset list item fonts.
- **Never `value` or `reversed`.** Both break or fail in classic Outlook.

## Rejected

- **A list Block.** It would cut one passage into three Blocks, and moving the
  passage would mean moving all three.
- **Nesting.** Indents and markers per level vary across clients, and email copy
  rarely needs sub-points.
- **Table bullets.** Same look everywhere, but they lose list meaning for screen
  readers and on copy.
- **Lists coming free with `paragraphs`.** That would change every Consumer
  Block that already opted in.

## Consequences

ADR-0005 stands: a list and its items are boundaries in the engine's string,
not nodes in the Document. ADR-0009 stands: still one rich-text kind, one prop
per Block.

The derived `InlineNode` list gains list and item boundaries. The render path
and the Text Engine both read `lists`, so the Canvas and the email agree.

Some Outlook details are not covered by any published test: `<ol>` indent, and
lists in right-to-left emails. Gmail webmail adds its own list indent on top of
the margin. These are known gaps, not decisions to revisit.
