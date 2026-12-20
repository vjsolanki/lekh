# Renderer-agnostic core; react.email ships behind a Preset

The core imports nothing from react.email. A Block Definition carries its own
render function, so the only code that touches `@react-email/components` is a
Preset — each one published behind its own entry point, with the dependency
declared as an _optional_ peer. Consumers who bring their own Block Definitions
— targeting MJML, or a locked-down house component set — never pull it in.

The rule is about which side of the entry-point line an import sits on, not
about a count. Two Presets ship today: the built-in one behind `lekh/preset`
and the compliance Blocks behind `lekh/compliance`, which is separate for a
reason of its own — a transactional editor must not carry an unsubscribe link.
A third would change nothing here.

## Considered options

A hard peer dependency on the root entry was the obvious choice and was
rejected, but **not for bundle-size reasons**. Both packages set
`sideEffects: false` and ship ESM, so a root-entry import would tree-shake fine
in any modern bundler, and a peer dependency is installed into `node_modules`
either way. The two reasons that survived scrutiny:

- **Blast radius.** `@react-email/components` is 1.x but its internals are not
  (`@react-email/button@0.2.1`, `@react-email/text@0.1.6`). A breaking change in
  a pre-1.0 sub-package would break the library's main entry for everyone;
  behind a Preset it only reaches Presets' users.
- **Reversibility.** Re-exporting the Preset from the root later is additive.
  Removing it from the root is a breaking change. This is the direction that
  can be undone.

## Consequences

Getting started is two installs rather than one, and every tutorial has to
explain the Preset import. That cost is accepted deliberately.
