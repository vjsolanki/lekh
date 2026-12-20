# A Block Definition's CSS is code; a Mobile Override is data

Two channels reach the one mobile stylesheet, and they are trusted differently
on purpose.

A Schema entry's `mobile` turns an Author's stored value into declarations.
That value is **data** — it arrived in a Document that may have been written by
anyone, so every declaration is checked before it is emitted and a `}` in a prop
value can never close the Block's rule and start one of its own.

`mobile.add` takes CSS a Block Definition wrote. That is **code**: the Definition
already emits arbitrary markup and inline styles from `render`, and the Consumer
chose to register it. Escaping it would guard nothing that whoever wrote the
Definition could not do more directly, so `add` checks only that the rule is not
empty — and deduplicates, so two Blocks asking for the same rule emit it once.

The asymmetry sits in one file, a few lines apart, and reads as an oversight. It
is not.

## Considered options

Closing the hatch — shipping `reverse` as a third entry in `MOBILE_CLASSES` so
every rule the library emits comes from a closed set — was rejected. Its selector
reaches through `>tbody>tr` because those are the cells of react.email's `Row`,
and ADR-0001 keeps the core ignorant of react.email. A Consumer targeting MJML
needs the same escape hatch for whatever their own markup turns out to be.

Sanitising both channels identically was rejected for the opposite reason: it
would cost every Block Definition the ability to write a descendant selector
while buying no safety, since `render` is right there.

## Consequences

`MobileRenderContext.add` is public in both entry points, so this is the contract
a Consumer's Block Definition is written against. Narrowing it later would be a
breaking change — which is why the reasoning is recorded now rather than left to
be rediscovered by whoever next reads the two channels side by side.

ADR-0028 applies the same rule to CSS an Author writes in an html Block: it is
data, so every rule is scoped to that Block before it is emitted.
