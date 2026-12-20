# The Suggestion in front is read from the selection

Several Suggestions can be open at once, and one can touch many Blocks
(ADR-0035). The example editor accepts with ⌘↵ and rejects with ⌘⌫, shows the
front Suggestion as a card in the Inspector, and shows its values as diff rows.
All three need to agree on which Suggestion they mean.

**The Suggestion an Author is deciding on is read from the selection: the
newest open, finished Suggestion that touches the selected Block. lekh never
holds it as a second "current" thing beside the selection.**

```ts
editor.getSuggestionsAt(blockId); // open and finished first, newest first
descriptor.suggested; // { value, suggestionId } from the first of those
```

With nothing selected, or no Suggestion touching the selection, there is no
front Suggestion, and ⌘↵ does nothing. Clicking a Suggestion's mark on the
Canvas selects its Block, which brings it to the front. A Suggestion that sets
a Mobile Override shows on the mobile Stage's row only. Stale ones are never in
front.

Esc does not reject. Esc steps out: it stops Editing, then selects the parent.
Rejecting is a decision and gets its own key.

## Rejected

- **A Focused Suggestion in editor state.** It handles a selection and a
  Suggestion that differ. But the Author then tracks two "current" things, and
  every Consumer has to keep them in step.
- **Leaving it to each Consumer.** Every Consumer would pick differently, and
  the card, the rows and the keys could disagree within one editor.
- **`suggested` listing every open Suggestion's value.** A row would show
  several proposed values while ⌘↵ still accepts one.
