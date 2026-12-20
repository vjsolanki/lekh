# The font is Document data; the Consumer's list is a menu, not a gate

Until now the font was Preset config. `createReactEmailPreset({ fontFamily })`
wrote one stack onto the body and onto every text-bearing Block, and the Document
said nothing about it. Two emails from one editor could not differ in font, and a
stored Document did not say what it looked like.

**The root Block gets a `fontFamily` prop, and it stores the font stack itself.**
The Author picks it from a list the Consumer gives. The Consumer keeps the
`fontFamily` option as the default and may add more choices:

```ts
createReactEmailPreset({
  fontFamily: "Inter, Arial, sans-serif",
  fonts: [{ label: "Serif", stack: "Georgia, serif" }],
});
```

The default is always on the list. A Document whose root has no `fontFamily`
renders with the default, so every email stored before this renders as it did.

## The list is a menu, not a gate

A stored stack that is not on the list still renders as stored. The editor shows
it as a Custom choice the Author can switch away from but cannot type in. Render
checks only that the string is a safe font stack (letters, digits, spaces,
commas, quotes, hyphens). One that is not falls back to the default and is
flagged, which is ADR-0006 as it stands: the editor forgives, the render path
is strict about what reaches markup.

Treating the list as a gate was rejected. A Document written elsewhere, by a
mapping or an older list, would silently change font on its first render, and
the Author who proofed it would never know.

## Why the stack, not a name

Storing a short name (`"brand"`) and resolving it through the list at render
would let a brand change its stack once and have every stored email follow. It
was rejected because the Document would then mean nothing without the exact list
it was written against, and any Document coming from outside would need a lookup
table before it could render at all. A stored stack is self-describing. The
cost is accepted: changing a stack in the Preset does not rewrite old emails.

## Why not Preset-only

ADR-0017 rejected the same move for `contentWidth`: a value the Preset closes
over leaves the root's control moving nothing. And an Author whose product sends
a newsletter in one face and receipts in another has no way to say so.

## Why not free text

Most fonts are not installed on most readers' machines, and a web font is
best-effort at best. A free-text field invites an email that breaks with nobody
noticing. The Consumer's list is where someone who knows the brand decides what
is safe to offer.

## Web fonts stay with the Consumer

A list entry may carry a web font; the Document never holds a font URL. At render
the root emits `@font-face` only for the entry whose stack is in use. A URL in a
stylesheet is an injection point and a third-party fetch on every open, which is
the Consumer's call, not each email's. An unlisted stack loads nothing and falls
through to the next name in its own stack.

## Consequences

Blocks read the font from the root's props (ADR-0017), through one helper that
does the safety check and the fallback. That includes the compliance Blocks,
whose own `fontFamily` option becomes a fallback for a root that carries none.
Text still writes the stack onto each element, because the body's font does not
reach into tables in every client.

The font is not a Mobile Override (ADR-0007), and there is still one font per
email.

_Amended by #137:_ a web font is a list of faces, `webFont: { faces }`, one per
weight and style, named after the stack's first font. The root writes its own
`@font-face` rules rather than react.email's `Font`, which loads one weight and
adds a `*` rule over every stack a Block writes. The rules go inside
`@media screen`, which classic Outlook skips, so Outlook falls through the
stack rather than to Times New Roman. A bad URL throws when the Preset is
built, as a bad stack does, rather than being dropped at render: it is the
Consumer's config, not Document input, so ADR-0033 does not apply. A Google
Fonts style link is not supported: lekh writes every byte of font CSS itself.
