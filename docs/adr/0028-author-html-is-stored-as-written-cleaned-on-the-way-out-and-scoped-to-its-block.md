# Author HTML is stored as written, cleaned on the way out, and scoped to its Block

The Preset ships an html Block. Its markup is the rawest Author data there is,
and ADR-0012 says Author data is checked before it becomes markup. The
rendered email is shown in more places than inboxes: a "view in browser" page,
a preview in the Consumer's app, and the Canvas, which is same-origin and
unsandboxed. A `<script>` or an `onerror=` would run in all of them. A Document
can also arrive from an import or an API without passing through an editor.

**A prop of the `"html"` Schema kind is stored exactly as the Author wrote it.**
Cleaning it on write would delete parts of the Author's own source while they
type, which ADR-0006 forbids in the editor. It would not make the Document safe
either, since render has to clean whatever arrives.

**One function cleans it on the way out, on both paths.** The Canvas and render
call the same cleaner, so the Author sees what is sent. It is hand-rolled in
core and shares `readTag` with the inline-markup parser. Render runs on a server
with no DOM, and the cleaner only walks tags one at a time, so it needs no full
HTML parser and no new dependency.

- **Tags and attributes come from an allowlist.** Anything not on it is dropped,
  so a tag nobody thought of is safe by default. The list is generous for email:
  tables, `div`, `span`, `p`, `img`, `a`, `font`, `center`, headings, lists, and
  attributes like `style`, `width`, `align` and `bgcolor`. `script`, `iframe`,
  `object`, `embed`, `form`, `base`, `meta`, `link` and every `on*` attribute
  are never on it. Comments are kept, including `<!--[if mso]>`: a browser
  treats a comment as inert.
- **A whole document keeps only its body.** If the markup has a `<body>`, only
  what is inside it survives. `html`, `head` and `body` tags are dropped
  wherever they appear. The root owns those, and keeping only their contents
  would show the `<title>` as text.
- **URLs keep a scheme from an allowlist, or none.** `http`, `https`, `mailto`
  and `tel` are kept, and so is anything with no scheme, which is what lets
  merge tags and relative paths through. `data:image/` is kept only in `src`.
  Every other scheme drops the attribute. The check runs after entities are
  decoded and whitespace and case are ignored.
- **Structure is not rebalanced.** A stray `</td>` or an unclosed `<table>` goes
  out as written. The Author's markup is theirs, and a Validator says when it
  looks unbalanced.
- **Dropping is quiet.** Render never refuses over cleaned markup. A dropped
  `<script>` changes nothing a reader sees, since mail clients strip it too, and
  ADR-0006 refuses only when the email would have a hole in it.

**A `<style>` block is allowed, and every rule in it is scoped to the Block.**
The Block's wrapper cell carries the class `lekh-h-<blockId>`, and each selector
is prefixed with it, inside `@media` as well. `html`, `body` and `:root`
selectors become the wrapper class itself. `@font-face` passes through. Every
other at-rule is dropped, and so is `expression(…)`. `url()` follows the URL
rule above, and `style` attributes get the same CSS checks. After the prefix,
every selector starts with "inside this Block", so nothing after it (`~`, `+`,
`:is()`) can reach a Block it does not own.

**The Canvas renders the cleaned markup inline.** The cleaner is the safety
boundary. The frame is not one, as `canvas/frame.tsx` already says, and this
does not change that. Inline keeps the Block in its real cell, at its real
width, switching with the Stage.

## Considered options

- **Emit as written and trust the Author.** Safe in most inboxes, and unsafe
  everywhere else the email is shown, the Canvas included.
- **Refuse to render when something is dropped.** It would stop a whole send
  over a stray `onclick` nobody sees.
- **Parse and rebalance, so broken markup cannot spill out.** Rejected: the
  Author's structure goes out as they wrote it. The Validator warns instead.
- **A sanitiser library.** DOMPurify needs a DOM on the server. Others pull a
  full parser into every send pipeline for one Block.
- **Drop `<style>`.** Snippets that need a media query would lose their mobile
  layout, and that is a main reason to reach for an html Block.
- **Allow `<style>` unscoped.** One `td { padding: 0 }` would restyle every Block
  in the email.
- **A nested sandboxed frame in the Canvas.** A second layer, but it cuts the
  markup off from its cell, the Stage width and the Blocks round it, and needs
  its own sizing.

## Consequences

The cleaner is keyed to the `"html"` kind, not to one Block, so a Consumer's own
Block that declares the kind is cleaned too. It is exported next to
`sanitiseInlineMarkup`.

A Validator gives warnings, never errors, for an `"html"` prop: markup will be
removed, the markup looks unbalanced, or only the body of a whole document is
kept.

The Canvas inserts markup with `innerHTML`, which cannot escape its cell. So an
unbalanced snippet looks fine in the Canvas and can break the sent email. The
unbalanced warning is what covers that gap.

A hand-rolled sanitiser is where XSS bugs live. The cleaner ships with a test
suite of known payloads, and growing the allowlist is a reviewed change.

A scoped rule carries one extra class of specificity. Gmail rewrites class names
consistently and supports descendant selectors, so scoped rules still match
there.
