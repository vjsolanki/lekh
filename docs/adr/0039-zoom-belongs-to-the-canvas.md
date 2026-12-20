# Zoom belongs to the Canvas

On a 1440px laptop with a panel open, the 960px desktop email does not fit and
scrolls sideways. The example editor wants to draw it smaller. A CSS `scale()`
from the Consumer looked like enough, but it is not: pointer positions coming
in are divided by the frame's scale (`canvas.tsx`), while rectangles going out
to Slots are not (`toCanvasSpace`). Chrome would be the wrong size, or in the
wrong place, depending on which element the Consumer scaled.

**The Canvas takes a `zoom` prop. lekh scales the iframe, and hands every Slot
its rectangles already at the drawn size. The email inside is always laid out
at the Stage's true width.**

```tsx
<Canvas zoom={0.82} />
```

lekh does not decide what "fit" means. The Consumer measures their own room and
passes a number.

## Why not let the Consumer's CSS do it

`Rect` promises that Chrome is `position: absolute` plus four numbers, with no
arithmetic. With a transform on some ancestor, that promise depends on where the
transform sits, and every placement is one more way for a Consumer to get it
wrong. With one `zoom` prop, there is one place the scale is known and applied.

## Rejected

- **Read the transform off the frame's rectangle.** It works for any ancestor,
  but makes "where may the transform go" a rule every Consumer has to learn.
- **Shrink the desktop Stage on small screens.** Then the Canvas no longer
  shows the email at the width it is sent, which is the Canvas's whole job
  (ADR-0003).
