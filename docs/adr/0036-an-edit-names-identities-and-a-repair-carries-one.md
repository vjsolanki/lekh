# An Edit names identities, and a Repair carries one

An Op holds indices, a `previousValue`, and the whole Block it removes. A model
cannot fill those in reliably, and a Suggestion that waits would hold indices
that go wrong as soon as the Document moves.

**A Suggestion is a list of Edits. An Edit names Blocks by id and places by
sibling — `after`, `before`, `parent` — never by index. Only an editor carries
one out, turning it into Ops against the Document as it reads then. A Repair
carries an Edit too.**

```ts
type Edit =
  | { kind: "set-prop"; blockId; prop; value; stage? }
  | { kind: "insert"; type; id?; after?; before?; parent?; props? }
  | { kind: "remove"; blockId }
  | { kind: "move"; blockId; after?; before?; parent? };
```

An insert may name its new Block with `id`, so a later Edit in the same
Suggestion can name it too: a column inserted, then text put in it. Without
one the editor picks it.

This is the rule ADR-0013 set for a Placement and ADR-0015 for a Repair:
anything that outlives the moment names identities, so it either still means
what it said or refuses. A Suggestion outlives the moment by design. It also
makes the stale check (ADR-0035) a question of whether the ids and props an
Edit names still say the same thing.

One shape rather than two because a Repair's `set-prop` and a Suggestion's
were already the same thing, and two copies would drift. It also means an
Agent shown a Diagnostic can suggest its Repair as it stands.

`restore-required-block` stays a Repair kind of its own. It carries policy —
append, select, reveal — and ADR-0015 named it for its intent so that policy
could not be left out. A Repair is an Edit, one of the library's intent kinds,
or a Consumer's own.

The Op log does not change. Accepting a Suggestion writes ordinary Ops, so a
Consumer saving patches from the stream sees nothing new.
