# A structural Block may read the Block that owns it

ADR-0017 lets a Block see the root and nothing else above it. It rules out
"a context a Definition can push into", and says a second thing coming down the
tree is a new decision. This is that decision.

The row's `verticalAlign` (#60) is the row's prop: one column can't line up
with its neighbours on its own. But it has to land inline on every column's
`<td>`, so a client that strips the `<style>` keeps it. The row gets its
columns already rendered, so it can't write on their cells.

**A structural Block may read a value its owner provides, through a React
context the owner wraps its children in. Nothing else may.**

In the Preset, the row wraps its columns in `RowAlignment`, and the column's
cell reads it. The cell falls back to `top` with no provider, which is how a
row rendered before this change looked.

## Why this keeps ADR-0017's promise

0017's objection is that a Block reading its parent can't be moved: drag it
somewhere else and it renders differently, and the Author can't tell why. A
structural Block can't be dragged. It is created, configured and deleted
through its owner, and only its owner's type accepts it. There is nowhere to
move it where a different parent would surprise anyone. Reading the row is
reading the thing the Author selected and set.

## Rejected

- **The row writes `valign` on its `<tr>`, and cells inherit it.** No new rule,
  but the value is no longer on each cell. Classic Outlook is surer about
  `valign` on a `<td>` than on a `<tr>`.
- **The row clones each rendered column and adds the style.** No new rule, but
  the row would depend on how core wraps each child, and a cached or decorated
  element is a different shape. Fragile.
- **A general `parentProps` on the render context.** Still rejected, for 0017's
  reasons. A leaf in a column must render the same in a section.

## Consequences

The column renders through a small component, `ColumnCell`, because only a
component can read a context. The Canvas's Block id still lands on the `<td>`.

A Consumer's own structural Block may do the same with its own context. A
non-structural Block still may not.
