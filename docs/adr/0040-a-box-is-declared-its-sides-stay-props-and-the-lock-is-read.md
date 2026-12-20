# A Box is declared, its sides stay props, and the lock is read

Padding was four `number` entries. An Inspector could only guess that they
belonged together, by the name `padding*`. The guess fails on a button, which
has outer padding and the room around its label, and on any Consumer Block
named something else. Canvas grips had the same problem: dragging a button's
edge has to move one particular prop, and only the Definition knows which.

**A Schema entry may say it is one side of a Box: `box: "padding"` and
`side: "top"` (or several sides). Each side stays its own prop. Whether a Box
is locked, with every side moving together, is read from the values: it is
locked exactly when all its sides read the same on the Stage in view.**

```ts
paddingTop:    { kind: "number", label: "Top", box: "padding", side: "top" },
innerPaddingY: { kind: "number", label: "Inner", box: "inner", side: ["top", "bottom"] },
```

## Why the sides stay separate props

One `padding` object would be a clean single value. But a Mobile Override is
per prop, and the preset relies on overriding one side alone. An object would
also need a migration of every stored Block. Separate props keep both, and a
Box is only a grouping the Schema declares.

## Why the lock is not stored

A stored lock can disagree with the values. An Agent, a migration or a peer can
set the sides unequal while the flag says "locked", and that state has to mean
something. Read from the values, there is nothing to store, migrate or sync,
and an Agent that sets four equal sides has locked the Box with no extra step.

Locking a Box whose sides differ is a write. Every side takes the value of the
side the Author touched last, or the top if none, as one undo step. On the
mobile Stage, a locked Box takes its Mobile Overrides, and gives them up, all
sides at once.

## Rejected

- **A `padding` Schema kind holding all four sides.** Loses per-side Mobile
  Overrides.
- **Matching by name in the Inspector.** Wrong for the button, silent for
  Consumer Blocks.
- **A stored lock flag, in the Document or in UI state.** "Locked but unequal"
  becomes a state with no good meaning.
