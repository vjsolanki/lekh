# A rich-text prop may hold paragraphs

Until now a Block's text was one line of formatted words. The Block _was_ the
paragraph: Return inserted a line break, and a pasted `<p>` or `<li>` collapsed
into one. That fits a heading. It does not fit body copy. An Author with three
paragraphs had to make three text Blocks, or fake the gap with an empty line
they could not size. A paste from a document lost the gaps it came with.

**A `rich-text` Schema entry may opt in to paragraphs. The shipped text Block
does. The heading does not.**

```ts
content: { kind: "rich-text", label: "Content", constraints: { paragraphs: true } }
```

## What opting in changes

- **Stored form.** `<p>…</p><p>…</p>`, with `<br />` inside a paragraph where
  the Author broke a line. A value with no `<p>` reads as one paragraph, so
  every stored value stays valid and nothing migrates.
- **Typing.** Return starts a paragraph. Shift+Return breaks the line.
- **Paste.** Every block tag the parser already knows (`p`, `div`, `li`,
  `h1`–`h6`, `blockquote`, …) becomes a paragraph boundary. Lists flatten to
  paragraphs and lose their markers.
  _Amended by ADR-0029:_ a prop that also opts in to lists keeps them.
- **Empty paragraphs are dropped.** The space between paragraphs is a prop, not
  a blank paragraph. Keeping `<p></p>` would bring back the gap no one can size.

A prop that does not opt in behaves exactly as before. That includes every
Consumer Block written so far.

## Spacing is a prop, rendered through `render`

The text Block gains `paragraphSpacing` (px, default 16). `RichText` takes a
`paragraphStyle` from the Definition's `render` and writes it on every `<p>`,
with the last one's bottom margin zeroed. Space outside the Block belongs to
the Block's padding, so it is not counted twice. The prop reaches the email only
through `render` (ADR-0020).

Each `<p>` carries the Block's full inline style, because some mail clients set
their own `<p>` font and margin. A wrapper cell holds the background, so the
colour fills the gaps, the padding, and `mobile.className`. The hide class goes
on the wrapper's table, the outermost element, as it does for every leaf.

_Amended by the padding decision (#49)._ The mobile class was on every `<p>`.
It moved to the cell once the Block gained padding: the Block has one mobile
class, and a padding override on each `<p>` would pad every paragraph. So the
cell carries the font size and alignment too. Each `<p>` sets
`font-size: 1em` inline, which still beats a client's own `<p>` rule and follows
the cell, overrides included. It leaves `text-align` off and inherits it.

## Rejected

- **A second kind, such as `rich-text-block`.** ADR-0009 lets the library
  recognise one kind. A second would break that for something an option says
  just as well.
- **Deciding by Block type.** The library never names a Preset Block. A Consumer
  needs the same switch for their own.
- **Leaving it to blank lines.** A `<br><br>` gap cannot be sized, and differs
  from client to client.

## Consequences

ADR-0009 stands: still one rich-text prop per Block, still outside the Op log.
ADR-0005 stands: a paragraph is a boundary in the engine's string, not a node in
the Document.

The derived `InlineNode` list gains a paragraph boundary. The render path and
the Text Engine both read the option, so the editing surface and the email agree
on where paragraphs fall.

_Amended by #71._ `paragraphSpacing` is not a Mobile Override. A phone needs the
same gap between paragraphs as a desktop does.
