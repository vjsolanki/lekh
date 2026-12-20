# A prop reaches the email only through `render`; there is no appearance channel

A Schema entry gives a prop a control, a stored value and a default. It does not
give it any effect on the email. Only a Definition's `render` turns a prop into
markup, and that stays true for the Preset's own Blocks: no shipped Block reads a
curated set of style props and applies them on its own.

So the obligation to wire a prop up sits with whoever writes `render`.

- **The Preset.** A prop added to a shipped Block lands in the same change as
  the `render` line that uses it. A render test sets a non-default value and
  asserts the CSS appears in the HTML. If the entry declares `mobile`, the test
  also asserts `mobile.className` is on an element.
- **A Consumer extending a shipped Block.** Adding a Schema entry to a spread
  Definition is not enough. The Consumer wraps or replaces `render`. The
  reference page for the Preset says so and shows how.

Every shipped Definition puts `mobile.className` on the element its props style:
the `img` for an image, the anchor for a button, the rule or band cell for a
divider, the row for columns. A Consumer who adds `mobile` to an existing prop
then needs no `render` of their own.

_Amended by the padding decision (#49, #67)._ Every Block but the root now pads
on four sides, and padding has to sit on a `<td>`. So every shipped Definition
puts `mobile.className` on the cell its padding is on, or a padding override
would add to the inline value instead of replacing it. A Consumer who adds
`mobile` to a prop styled on that cell still needs no `render`. A prop styled on
an element inside it, such as an image's `width`, now does.

## Considered options

An appearance channel — every shipped leaf applies a fixed list of style props,
and the Mobile Override class, to its outermost element — was rejected. The list
would become public API that every future Block has to honour. It turns stored
data into CSS on a path ADR-0012 says has to be checked rather than trusted. And
the outermost element is often the wrong one: a radius on a button's wrapper
does not round the button.

Detecting an inert prop was rejected because it cannot be done. Whether `render`
reads a prop is only knowable by running it against varied values. The same
holds for a dev-time check that the Mobile Override class appears in the
output, and for wrapping a Definition's output so the class cannot be forgotten:
the first runs `render` at construction, the second makes the library pick an
element inside markup ADR-0001 keeps it ignorant of.

## Consequences

The Preset's surface grows by shipping props, not by letting Consumers bolt
them on. Each prop the Preset ships is one fewer reason to extend a Block, so a
Consumer who does extend one is doing something deliberate and is told up front
that `render` is theirs.

Nothing at runtime stops a Consumer's Schema entry from being inert. The guard
is the Preset's render tests for shipped Blocks and the reference page for
everyone else.
