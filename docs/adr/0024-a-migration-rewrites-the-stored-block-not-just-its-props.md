# A migration rewrites the stored Block, not just its props

A Block keeps an Author's values in two places: `props`, and `mobile` for its
Mobile Overrides. Both are keyed by prop name. A migration used to see only
`props`. So renaming an Overridable prop left its override behind under the old
name. Nothing is Overridable by that name any more, so `overrideOf` ignores it,
and the Author's phone value is gone with no warning.

The first rename that needs this is padding. Section and row split `paddingY`
and `paddingX` into `paddingTop`, `paddingRight`, `paddingBottom` and
`paddingLeft`. The column splits `padding` into the same four. All of them are
Overridable.

**A `Migration` takes the stored Block's `props` and `mobile` and returns both.**

```ts
type Migration = (stored: {
  props: Readonly<Record<string, unknown>>;
  mobile: Readonly<Record<string, unknown>> | undefined;
}) => {
  props: Record<string, unknown>;
  mobile?: Record<string, unknown>;
};
```

A migration that leaves `mobile` out of what it returns leaves no overrides on
the Block. It does not keep the old ones. A migration that never touches
overrides passes `mobile` through.

## Considered options

- **A second `mobileMigrations` map next to `migrations`.** Not breaking, but a
  rename then has to be written twice under the same version number, and the
  half that is forgotten fails silently. That is the bug this fixes.
- **Accept the loss.** Migrations are what make loading a Document
  non-destructive. One that drops Author data on purpose breaks that promise.

## Consequences

This is a breaking change to `Migration`. It is made now because the package is
private at `0.0.0` and no Consumer has written a migration against it yet.

A migration still runs only on Blocks whose type is registered, one version at a
time, and a Block already at its Definition's version keeps its object identity.
Children are still migrated by `migrateDocument`, not by the migration itself.
