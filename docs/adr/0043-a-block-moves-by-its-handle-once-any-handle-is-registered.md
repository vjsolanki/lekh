# A Block moves by its handle once any handle is registered

`useBlockDrag` lets a Consumer give a Block a grip. Until now the rule was per
Block: while a Block had a handle mounted, a press on its body only selected
it. A Block with no handle still dragged from its body. The example draws a
grip only on the selected Block, so every other Block in the email dragged
from anywhere. A click with a few pixels of slip on an unselected Block could
start a drag. Right after the Canvas resized, that drag could land a long way
from where it started. A design pass saw body text jump above its heading
after one click, with no drag meant.

**Once a Consumer registers any drag handle, every Block moves by its handle
only. A press on a Block's body selects it and never starts a drag. A Consumer
who registers no handle keeps body dragging on every Block, as before.**

Registering a handle is how a Consumer says "moving a Block is its own
gesture". That choice is about the editor, not about one Block, so it applies
to all of them. Moving a Block is then something an Author means to do. A
click that drifts never reorders the email.

## Rejected

- **Keep the per-Block rule.** It mixes two behaviours in one email. The
  Block you are looking at needs its grip, and every Block around it drags
  from its body.
- **Body drag with a larger movement threshold.** Fewer accidental drags, but
  every click is still a drag that has not started yet. A threshold big enough
  to be safe also makes a deliberate drag feel stuck.
