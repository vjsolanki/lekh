# A Mail Client Note comes from the Definition

Authors are surprised when a mail client ignores a setting, such as Outlook for
Windows showing square corners on a rounded button. The obvious source for
warning them is a table of CSS support, like caniemail's, keyed by the CSS
property a prop emits.

**A Schema entry declares its own Mail Client Notes, each with the client, the
condition on the value, and the note. The Control Descriptor carries the notes
that apply to the current value. They are not Diagnostics.**

```ts
radius: {
  kind: "number",
  label: "Corner radius",
  clients: [{ client: "outlook-windows", when: (v) => v > 0, note: "Shows square corners" }],
},
```

## Why not a table keyed by CSS

The CSS a prop emits does not say what a client shows. A Definition may draw a
VML shape for Outlook and get rounded corners anyway. A CSS table would then
warn an Author about something that is not true. Only the Definition knows what
its markup does in each client, so the note lives beside the markup.

The preset's notes are written by hand from caniemail and similar sources, and
dated, because client support changes.

## Why not Diagnostics

A Diagnostic says something is wrong with the Document, and Severity is
`error` or `warning`. "Outlook does this" is not a mistake the Author made. It
is how a client behaves with a valid value. Mixing the two would teach Authors
to ignore the checks list.

## Rejected

- **A CSS-keyed table in lekh.** Wrong for any Definition with a workaround.
- **An `info` Severity.** Puts facts about clients in the same list as
  mistakes.
- **Example-only.** Every Consumer rebuilds it, and it is still wrong for their
  own Blocks.
