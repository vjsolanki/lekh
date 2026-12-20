# Visibility is one choice, and mobile-only is a wrapper the library builds

ADR-0007 made hiding a Block on a phone a boolean prop and one fixed class. The
class is element-local: `lekh-hidden` takes the element it is on off a small
screen and says nothing about the markup around it.

Showing a Block only on a phone is the reverse, and it does not fit that shape.
It has to be hidden by default and shown inside the media query. Three things
follow from how mail clients behave:

- The hiding has to be inline (`display:none;max-height:0;overflow:hidden`), and
  the reveal is a class in the 480px query that sets `display` back with
  `!important`. The reveal needs the right `display` value for the element it is
  on, so it is simplest on a wrapper whose value is always `block`.
- Outlook desktop has no media queries, and its `display:none` does not reach
  nested tables. Only an `<!--[if !mso]><!-->` comment round the content keeps
  it out for any nesting. `mso-hide:all` would have to sit on every nested table,
  including the ones react-email's components render.
- Where the `<style>` is stripped, the reveal never fires and the content stays
  hidden. Those phone readers get the desktop email.

**A Preset Block's visibility is one prop, `showOn`: `"all"` (the default),
`"desktop"` or `"mobile"`.** It replaces `hideOnMobile`. Two booleans would let an
Author hide a Block everywhere, which means nothing. One choice cannot.

**Mobile-only content goes through `mobile.only(element)`, a helper on
`MobileRenderContext`.** A Definition asks for it the way it asks for
`mobile.use("hide")`. The library builds the wrapper:

- On the render path, a `<div class="lekh-mobile-only">` with the inline hiding,
  whose content is the element rendered to a string inside the `!mso` comment,
  set with `dangerouslySetInnerHTML`.
- On the Canvas, the same div with the element as live children. No comment and
  no string, so the Canvas can still measure, select and edit what is inside.
- In the stylesheet, one fixed rule in the 480px query that shows the div.

The comment has to be inside the React element, not added after stringifying,
because `renderDocument` stops at an element and the stringifier is the
Consumer's.

`"desktop"` needs no new machinery. It is the old `hideOnMobile: true` and still
uses `lekh-hidden`.

## Considered options

- **`hideOnDesktop` next to `hideOnMobile`.** No migration, but both switches on
  is a Block that shows nowhere. A Validator warning would only paper over it.
- **No Outlook hiding.** Outlook desktop would show every mobile-only Block to
  every desktop reader, which is the content the Author meant to keep off
  desktop.
- **A post-render replace in `render`.** `render` is a convenience, not the
  exit. A Consumer using another stringifier would silently lose the Outlook
  hiding.
- **A Validator warning on mobile-only Blocks**, because some phone readers never
  see them. It would fire on every correct use, and whether a desktop copy says
  the same thing is not decidable. The docs and the control's help text say it
  instead: mobile-only content must never be the only copy of something.

## Consequences

The column gets `showOn` with only `"all"` and `"desktop"`. It is a `<td>`, which a
div cannot wrap, and a column missing on desktop leaves the row short of a
hundred per cent (ADR-0016).

The compliance Blocks get no `showOn`, for the same reason they had no
`hideOnMobile`.

On the render path, a mobile-only Block's markup is an opaque string inside its
wrapper. Nothing reads the element after render, so nothing is lost. Its mobile
rules are still collected, because a Definition's `render` runs before the
wrapper stringifies what it returned.

On the desktop Stage, a mobile-only Block shrinks to nothing, as a hidden-on-mobile
Block does on the mobile Stage.
