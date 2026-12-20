# A surface colour is a Schema kind, and the emit path takes `none` out

A colour prop that lands in `background-color` declares `SURFACE_KIND`. The two
paths that turn such a prop into CSS resolve it through one function, which
emits a colour or nothing at all. A Block Definition therefore receives a colour
or `undefined`, and putting either straight into a style object is correct.

`none` is not a CSS colour. It is the word an Author is shown when they are
choosing between a colour and nothing, and the Document stores it exactly as
shown. Before this, keeping it out of the markup was a helper every Definition
had to remember to call — eleven call sites, of which two were wrong. The
button put the prop straight into its style, so an Author clearing it emitted
`background-color: none`; the divider re-derived the comparison rather than
calling the helper. Nothing in the library could have caught either.

The kind is the fourth exception to ADR-0002's open `kind` string, and the first
whose reason is to take a value away rather than to know where one goes.

## Where enforcement sits

**The emit path, both branches. There is no registry check.**

There are exactly two routes from a surface prop to CSS. `renderProps` resolves
one for the inline style a Definition renders. `overrideDeclarationsOf` resolves
the other for a Mobile Override, which never goes near `render` at all — an
Override of `none` handed to a Schema entry's `mobile` would emit
`background-color: none !important`, and `isSafeDeclaration` has no reason to
stop it, because it guards against a value closing its own rule rather than
against a value being the wrong colour. Both call `surfaceColour`. Neither can
be skipped by a Definition, because neither is a Definition's to call.

A registry check was rejected on a fact rather than a principle:
`assertUsableConfiguration` is invoked from `createEditor` and from nowhere
else. `renderDocument` builds a registry and never checks it. A rule enforced
there would be present while an Author edits and absent from the pipeline that
sends the mail, which is the one place `background-color: none` reaches a
recipient.

## What it costs a Consumer

A Definition of their own declares `kind: SURFACE_KIND` and types the prop
`Surface`. No helper call — which is a strict improvement, because the helper
was never exported from any entry point and a Consumer could not have called it.

An Inspector of their own adds one case. This is the part that fails quietly and
is worth saying plainly: `kind` is the Consumer's switch key (ADR-0002), so
splitting `color` into ink and surface moves five props of the shipped Preset
into a case that did not exist before. An Inspector whose default branch renders
a text field silently degrades a colour well into a text box; one that returns
`null` drops the control altogether. Neither reports anything.

This has already happened once. `WIDTH_KIND` landed without the tutorial
example gaining a `case "width"`, and that example has been dropping its width
control ever since. Nothing in the library can detect it — no check can know
what a Consumer's switch handles — so the mitigation is this paragraph and a
release note, not code.

## Consequences

**The kind is plural.** A Section paints a band across the client's window and a
column of content inside it, and both are surfaces. This is the first recognised
kind that can appear twice on one Block, and it works because nothing looks it
up: there is no `surfacePropOf` and no first-one-declared-wins rule. The other
three each needed to identify _the_ prop — where the Text Engine's text goes,
where a resolved Asset goes, which number the division moves — so each had to be
singular. Here every prop of the kind is resolved and none is singled out.

**Membership follows where the value lands, not where it starts.** The root's
background and the button's fill both default to real colours and both declare
the kind, because an Author may empty either. A surface with a non-`none`
default is normal.

**Enforcement is runtime, the type is advisory.** `render` is called through the
erased `BlockDefinition` the registry holds, where every prop is `unknown`, so
the library cannot make a Definition declare `Surface`. One that declares
`string` still behaves correctly and is only lying to its own reader.

**`resolveProps` is unchanged, and `render` is the only reader whose props
differ.** The Inspector, the Validators and a Definition's own `validate` still
see the stored `none`. They read values rather than emit them, and `parseColour`
already reads `none` as transparent. Moving the substitution into `resolveProps`
would have broken all three to fix a path that is not theirs — `minimumContrast`
in particular resolves `none` to "keep looking behind it", and an `undefined`
there would make it give up inside every unstyled container in the Document
while reporting nothing.

**`NONE` is now exported, and stays.** The kind removes the sentinel from the
render side completely and leaves it on the write side, because a Consumer's
clear affordance has to store something. Storing `undefined` resolves back to
the Schema default, which for the button is black — so clearing its fill would
repaint it.

## Considered options

**Keeping one `color` kind and exporting `surfaceStyles`** was rejected: it
makes the rule callable rather than unavoidable, and both of the existing bugs
are Definitions that did not call it.

**Substituting inside `resolveProps`** was rejected for the `minimumContrast`
regression above. It also renames the sentinel rather than removing it — every
reader who knew `=== NONE` would have to learn `=== undefined`, in files where
`undefined` already means "not set" and "not declared".

**A `clearable` flag on `ControlDescriptor`** was rejected as a second way to
say what `kind` already says, which invites the two to disagree. ADR-0002 makes
`kind` the switch key.
