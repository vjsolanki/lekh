# The carried preview sits at the pointer

The `dragPreview` Slot rendered inside dnd-kit's `DragOverlay`, which sizes
its element to the Block being carried and keeps it at the offset the press
started from. The example drew a dashed box the size of the Block, so a tall
Block felt tall in the hand. It also sat on top of the drop indicator for most
of a drag. The thing that says "what am I carrying" hid the thing that says
"where will it go", and only the second needs to be big. Since ADR-0043 the
press is on a grip outside the Block, so the offset is not even near the
pointer.

**The Canvas anchors the `dragPreview` Slot's top-left corner at the pointer
and gives it no size. The Slot moves itself off the pointer with its own CSS.
Its props stay `{ block }`.**

```tsx
function DragPreview({ block }: DragPreviewProps) {
  return <span className="translate-x-4 translate-y-2">…</span>;
}
```

The example draws a small chip, icon and label, 16px right and 8px down. The
`draggingBlock` Slot still shows the Block's real size where it sits.

## Rejected

- **Keep it sized to the Block, capped and see-through.** It covers the line
  less, but still covers it.
- **Hand the Slot `pointer` and the Block's `rect` and let it place itself.**
  Every Consumer would have to follow the pointer, and the pointer of a grip
  drag needs a frame shift undone first (`pointerOf`). That stays inside the
  Canvas.
- **Apply the offset in the library.** How far off the pointer a preview sits
  is a look, and looks belong to the Consumer.

## Consequences

A Consumer who wants the old Block-sized box cannot rebuild it, because the
Slot no longer knows the grab offset. Adding the Block's `rect` to the props
later would allow it without breaking anyone.
