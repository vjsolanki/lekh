# The Canvas renders the Document into an iframe

The Canvas portals the Document into a same-origin iframe rather than rendering
it inline. This is the only option that keeps the Canvas honest: the Consumer's
application CSS (resets, Tailwind preflight, global element rules) cannot leak
in and silently change what the Author sees, `<Html>`/`<Head>`/`<Font>` are
legal where they would be invalid inside a `<div>`, and media queries resolve
against the iframe's width so switching Stage produces a genuine mobile render
rather than a simulated one.

## Consequences

Two costs are inherited permanently and shape the rest of the architecture:

- **Coordinate translation.** Chrome renders in the parent document, so every
  rect measured inside the iframe must be translated into parent space before a
  Consumer's Slot can position anything.
- **Cross-document input.** Keyboard events inside an iframe never reach the
  parent, so a Consumer binding shortcuts on `window` would find them dead
  whenever focus is in the Canvas. The library must bind in both documents —
  see ADR-0008 for the same problem in drag-and-drop.

Shadow DOM was rejected: `@media` inside a shadow root still resolves against
the real viewport, so it isolates styles without buying the mobile Stage.
