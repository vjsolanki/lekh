# The Text Engine takes text from outside

Rewording one line is the most common small thing an Author asks an Agent for.
But a Block's text lives outside the Op log (ADR-0009), and Editable Text seeds
from the prop once. Text set through `setProp` or a Pending Change never
reaches the Canvas. PR #118 remounted the surface instead, which threw away
that Block's text undo history.

**An Edit may set a rich-text prop, as HTML in the tags its Schema allows. On
accept, the editor hands the text to the Text Engine through a new method, and
the engine records it in its own history. The Suggestion's History entry holds
a `text-edit` marker for it, so one undo takes back the text with everything
else the Suggestion did, and the Author's earlier typing is still there to
undo after it.**

This is the third addition to the engine interface ADR-0005 fixed, after
`getText` (ADR-0009) and `canRedo` (ADR-0014), and for the same kind of reason:
the store must be able to do something the engine already can, and has no way
to ask.

## Considered

- **No text in Suggestions.** An Agent could only remove and re-insert the
  Block. That guts the most common ask, gives the Block a new id, and orphans
  any thread the Consumer had on it.
- **Write the prop and remount the surface.** What the prototype does. The
  text appears, and the Author silently loses undo for everything they typed
  in that Block before.

An inserted Block needs none of this: a new surface seeds from its props.
