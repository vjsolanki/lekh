# A Block is dragged or typed into, never both

A drag and a text selection are the same gesture: press, move, release. A Block
holding rich text was offering both at once, and the browser resolved the
collision by accident — dnd-kit's pointer sensor claimed the press five pixels
in, so selecting a word inside a paragraph moved the paragraph, and the only
way to select text reliably was to be careful.

An Author now asks for the words. A double-click puts the caret in a Block, and
for as long as it is there the Canvas registers no draggable against that
Block's element. Escape gives it back, as does selecting anything else.

The state is one id on the editor — **Editing** — beside the selection rather
than inside the Canvas. Three surfaces need it and none of them can derive it:
the Canvas skips the draggable, the Editable Text opens its contenteditable, and
a Consumer's Chrome has to stand down before it offers a drag handle for a
Block that will not move (see the `dragHandle` work in issue #25). A flag held
in the Canvas would have left the third to guess.

Editing implies selection: `edit()` selects the Block, and a `select()` that
moves ends the edit. That invariant is what keeps the rule to one sentence
everywhere else — no surface reconciles two ideas of where the Author is. It is
also why `edit()` refuses a Structural Block, which cannot be selected in its
own right: allowing it would put the caret in a Block while the Inspector
described its parent.

## Consequences

**A single click no longer types.** It selects, which is what makes the Block
draggable from anywhere on it, including over its words. The cost is a click an
Author has to learn; the same click every design tool asks for.

**`EditableTextProps` carries `editable`.** A Consumer bringing their own editor
implements one more thing, and it is the thing that decides whether the press
reaches their caret or the drag backend. The Tiptap adapter answers it with
`setEditable`, then takes focus — the double-click that asked for the caret
landed on an element that was not editable yet, so the browser gave it none.

**The caret lands on the word that was double-clicked.** The browser has
already selected it, and the adapter maps that range into the engine before
focusing. Without this the caret would arrive wherever the engine last left it,
which is the wrong end of a sentence an Author is pointing at.

**Escape is a Command, so it is remappable.** It fires while typing, which only
`undo` and `redo` did before. A Consumer whose application already owns the key
maps it to `null` like any other binding.

**A `text-edit` marker can now only be produced by a Block an Author entered.**
Nothing in the store changed, and ADR-0009 is untouched — but the surface that
writes text is open for a bounded time rather than for the whole session, which
is one fewer way for a stray keystroke to reach a Document.
