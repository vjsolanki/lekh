# A Schema entry may follow a root prop

An email has one ink colour and one link colour far more often than it has a
different one per paragraph. Until now lekh could not say so. Each text Block
carried its own colour, so changing the body colour meant editing every Block.
Links carried no colour at all, so every mail client picked its own blue and the
Author had no say.

**The root gets `textColor` and `linkColor`. A Schema entry may name a root prop
it follows.**

```ts
color: { kind: "color", label: "Colour", follows: "textColor", defaultValue: "#333333" }
```

When the Block stores no value for that prop, it takes the root's. When the root
has none, or has one that is not a usable colour, it takes `defaultValue`. A
value the Author sets on the Block always wins. Clearing it (`setProp` with
`undefined`) puts the Block back to following the email.

## Where it resolves

In `resolveProps`, which every reader goes through. Render, the Inspector and
validation all see the same colour. The Control Descriptor says when a value
came from the root, and carries a reset that clears the Block's own.

Resolving it in `render` alone was rejected. `resolveProps` fills a Schema
default before `render` runs, so `render` cannot tell "the Author chose this"
from "nobody did". The Inspector would show a blank or wrong colour well, and
every Definition would hand-write the same fallback. ADR-0019 cleaned up exactly
that kind of rule, which lived in eleven call sites and was wrong in two.

A stored marker such as `"email"` was rejected. A new Block stores nothing the
Author has not set, so absent already means "follow". A marker would be a
second spelling of the same state.

## This extends ADR-0017, narrowly

ADR-0017 let a Block see the root and said a cascade would be a different
decision. This is that decision, kept as small as the reason for it:

- **Root only.** A Block cannot follow its parent or any other ancestor, for the
  reason ADR-0017 gives: the root is the one ancestor a move cannot change.
- **One level.** The root's own value comes from the root's own props and
  defaults. Nothing chains.
- **Declared in the Schema.** A Block follows only the props its Definition
  names. Nothing is inherited by being in the tree.

## Who follows what, in the shipped Preset

- Text and heading `color` follow `textColor`.
- Every link in rich text writes `linkColor` inline on its `<a>`. A link does
  not reliably take its colour from the text around it in mail clients, so it
  is written on the element.
- Button, divider and the compliance Blocks keep their own colours. A button's
  text sits on its own fill. A divider is a rule, not ink. Footer text is quieter
  than the body on purpose.
- _Amended by the nav decision (#66):_ the nav Block's `color` follows
  `linkColor`. A nav is nothing but links, and it often sits on its own band,
  so it needs a colour of its own that starts at the email's.
- _Amended by the column colour decision (#138):_ section and row
  `contentBackgroundColor` follow the root's `contentBackgroundColor`. A surface
  follows like any colour. A root `none` is not a usable colour, so it is
  passed over and the band keeps its own `none`. A band that stores `none`
  stays clear under a coloured root. The root draws no column itself, so a leaf
  placed straight on the root still sits on the page colour.

Neither colour is a Mobile Override (ADR-0007). There is no per-Block link
colour for links inside rich text.

## Consequences

Text Blocks already store colour today when an Author set one. Those keep it.
Text with no stored colour defaulted to `#333333`, which is the root's default,
so it does not move. Headings defaulted to `#111111`. A heading migration
stores `#111111` on every heading with no colour, so stored emails keep their
headings.

Links in stored emails change from each client's own blue to the root's
`#0b57d0`. That is accepted. No stored value can mean "whatever the client
picks", and making `none` mean that on an ink colour would blur ADR-0019.

A Document written elsewhere will usually store a colour on every Block. It
renders as written, and does not follow a later change to the root until an
Author resets the Block.
