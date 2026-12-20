---
status: accepted
---

# A Merge Tag is stored as the sender's text, and the emit path leaves it alone

An Author writes `Hi {{first_name}}` and the sender fills in the name for each
recipient. Until now lekh did not know a tag was a tag. A simple one reached the
markup by luck. One with a quote, an apostrophe or `>` was escaped on the way
out, so `{{ first_name | default: "friend" }}` arrived broken (#1).

**The Document stores the tag exactly as the sender reads it, inside the prop it
sits in.** There is no marker round it and no name standing in for it. This is
ADR-0021 again: the Document holds the thing itself, so a stored email renders
with no list present, and a Document written elsewhere needs no lookup before it
works.

**The Consumer says what a tag looks like, once.** `syntax` on the editor is a
list of opening and closing delimiters, and defaults to `{{ }}` and `{% %}`. It
sits beside `mergeTags` rather than inside it, because Display Conditions read
it too (ADR-0047).

**The emit path writes the inside of a tag as stored, unless it could start
markup or leave its attribute.** This is the rule ADR-0020 says every new path
from a prop to the email needs. It follows how HTML reads a string rather than a
guess at what looks dangerous:

- In text, a `<` followed by a letter, `/`, `!` or `?` starts markup. A tag
  holding one is not treated as a tag and is escaped as before. A `<` followed
  by anything else, and every `>`, `"` and `'`, goes out as written.
- In an attribute, a tag holding `"` is written inside a `'`-quoted attribute,
  and the other way round. A tag holding both is escaped as before.
- An opener with no closer is not a tag.
- A URL prop is still judged by ADR-0033 first, with the tags stepped over.
  What is outside them is judged as before, and its scheme has to be written
  whole, outside any tag. A quoted word inside a tag is judged too, so a
  fallback of `"javascript:…"` drops the link. This is not a full guard and
  cannot be one: a sender's language can build any string, and a link that is
  only a tag was always let through.

**The putting back is a pass over the final HTML, and `toHtml` runs it.**
`renderDocument` stops at a React element, and whatever turns that into a string
does the escaping, so nothing inside the tree can write a raw quote into an
attribute. `restoreTags` walks the finished string and puts the inside of each
tag back under the rules above. A Consumer with their own stringifier calls it
themselves. ADR-0025 rejected a pass after render for the Outlook comment,
because a Consumer who skipped it would show mobile-only Blocks to every desktop
reader. Skipping this one leaves tags escaped as they were before, which is a
tag that does not work rather than markup that is unsafe.

**The Consumer gives the list of tags, and lekh keeps it while the editor is
open.** `mergeTags.tags` is an array of `{ value, label, description? }`, or a
function called once when the editor mounts. The list gives a tag its label,
feeds the menu, and lets a Validator say a tag is not on it. It is a menu, not a
gate: an unlisted tag is stored and sent as written.

**On the Canvas a tag in text is one unit.** It shows its label, a loading state
while the list is on its way, or the tag itself when the list does not have it.
Typing the opener that listed tags start with opens a menu. lekh does the
matching and holds the active row, because the keyboard stays in the text. The
Consumer draws the unit and the menu through two Slots.

**In an Inspector control the input is the Consumer's, so the insert is too.** A
Control Descriptor says whether its prop takes tags.

**A fallback is one pattern.** `mergeTags.fallback`, such as
`{{ {name} | default: "{text}" }}`, is used both to write a tag with a fallback
and to read one back, so the two cannot disagree. Without it there is no
fallback to set.

**Three warnings, none with a Repair:** a tag not on the list, an opener never
closed, and a tag that had to be escaped. lekh cannot guess the tag that was
meant.

**The Agent searches the list through a tool** and is told to use only what the
tool returned, copied exactly. The list is never written into a prompt.

## Considered options

- **Store a name and resolve it at render.** Switching senders would not touch
  stored emails. Rejected for ADR-0021's reason: the Document would mean nothing
  without the list it was written against, and render would need that list on
  every send.
- **Treat only an exact match from the list as a tag.** No `syntax` option. But
  a tag with a filter or a fallback is on no list, so the escaping bug would
  stay.
- **Write everything between the delimiters as stored.** It fixes the bug by
  removing the check ADR-0012 asks for. Unfilled markup is shown in previews and
  on a "view in browser" page, and a `<script>` inside a tag would run there.
- **lekh holds no list, and the Consumer hands over one tag at a time.** Labels
  for a saved email then need a second call. One load on mount serves the menu
  and the labels both, and a list of some tens of thousands is small enough to
  hold.
- **Store the label beside the tag.** A rename or a translation would never
  reach a stored email, and the label is already in the list.
- **A sample value per tag, or a preview that fills tags in.** A Consumer
  already has an endpoint that fills the markup for one recipient with the
  sender's real engine. A second, weaker copy inside lekh would only be trusted
  when it should not be.
- **The Consumer picks the key that opens the menu.** `@` turns up in ordinary
  writing. Nobody types the sender's opener by accident.

## Consequences

A formatting shortcut typed inside a tag still fires in the Tiptap engine, so
`{{ _a_ }}` is stored with an `<em>` in it. It waits for the tag becoming one
unit on the Canvas, which puts the inside out of a shortcut's reach.

`plainTextOf` drops everything between `<` and `>`, so it has to step over a tag
first or `{% if orders < 2 %}` is eaten.

Only the editor can say a tag is not on the list. Render on a server has no
list, and the finding is a warning, so nothing there depends on it.

A list too large to load whole has no path yet. `tags` can grow a second form
when someone needs it.
