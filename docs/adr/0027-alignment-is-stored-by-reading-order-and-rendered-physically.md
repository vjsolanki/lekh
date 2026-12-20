# Alignment is stored by reading order and rendered physically

An email can now run right to left. The root carries `direction`, `"ltr"` (the
default) or `"rtl"`, and render writes it as the `dir` attribute on `<html>`,
`<body>` and the wrapper cell the language already sits on. `dir` on that cell
cascades into every nested table, so columns flip by themselves and stacked
columns keep their source order. Nothing in a row needs to know.

Alignment does not flip by itself. `text-align: start` and `end` fail in Outlook
desktop and Yahoo, so the email has to say `left` or `right`. Until now the
Document said the same: every alignment prop stored `left`, `center` or
`right`, and most defaulted to `left`. In a right-to-left email every one of
those defaults is wrong, and switching an email's direction would leave every
Block pointing the old way.

**An alignment prop stores `"start"`, `"center"` or `"end"`. Render reads the
root's `direction` (ADR-0017) and writes physical `left` or `right`.** `start`
is `left` in a left-to-right email and `right` in a right-to-left one. This
holds for every `align`-kind prop a shipped Preset declares, and for its Mobile
Override. A migration rewrites stored `left` to `start` and `right` to `end`, in
`props` and in `mobile` (ADR-0024).

Writing the physical side every time also means render never relies on a
client flipping its default alignment under `dir`, which nobody has tested in
Outlook desktop.

The align Control Descriptor carries the root's direction, so a Consumer can
draw the `start` button with a right-aligned icon in a right-to-left email.
The Author sees the side the text will land on. The library still ships no
Inspector DOM (ADR-0002).

## Considered options

- **Keep physical values.** No migration, and a template's `text-align: right`
  maps straight across. But every new Block in a right-to-left email starts on
  the wrong side, and changing an email's direction changes nothing the Author
  can see.
- **Physical values whose default follows the root.** A default can follow a
  root prop (ADR-0022), but only by copying its value, and a direction is not an
  alignment. It would also fix only the default: a stored `left` would stay
  `left` when the direction changed.
- **Emit `text-align: start`.** Shorter markup, and wrong in two clients this
  repo does not give up on (ADR-0007).

## What is deliberately not decided here

**Padding stays physical.** `paddingLeft` and `paddingRight` are the shape of a
box, not reading order, and most padding is the same on both sides. Logical
padding fails in the same clients as logical alignment, so it would be flipped
at render anyway. An uneven padding does not mirror when the direction changes.

**Direction is the email's, not a Block's.** A paragraph in another script
inside a right-to-left email would need its own `dir`. That is rare enough to
wait, and adding it later changes no stored value.

## Consequences

- Someone mapping a right-to-left template writes `text-align: right` as
  `"start"`. The rule depends only on the email's direction.
- `MobileDeclarations` gets only the value today. The alignment declaration now
  needs the direction too, so a declaration has to be able to see the root's
  resolved props.
