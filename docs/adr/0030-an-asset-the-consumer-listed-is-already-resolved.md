# An Asset the Consumer listed is already resolved

ADR-0010 says an Asset resolves before it enters the Document, and ADR-0026
says every Asset changes through an Image Request. The request is how lekh
gets a durable URL and real dimensions for a file it has never seen.

The icon row needs icons the Author doesn't upload. Most icon rows are social
links, and an Author shouldn't have to find and upload the same five logos for
every email. lekh hosts nothing, and ships no logo files: they are trademarks,
with brand rules about colour and shape, and their licences are a Consumer's
call, not the library's. So the icons come from the Consumer.

**A Schema entry may list Assets the Consumer has already resolved. Setting the
prop to one of them is a plain `setProp`, with no Image Request.**

```ts
asset: {
  kind: "asset",
  label: "Icon",
  constraints: { options: [{ label: "Instagram", asset: { src, width, height, alt } }] },
}
```

The Preset fills this from a new option, `icons: [{ label, asset, href? }]`. It
is a menu, not a gate, like ADR-0021's fonts: an Author can still upload any
icon through an Image Request.

## Why this keeps ADR-0010's promise

The request exists so nothing unresolved enters the Document: no blob URL, no
missing size. A listed Asset is already a durable URL with dimensions, supplied
by the Consumer when they set up the editor, so there is nothing left to
resolve. The library checks each listed Asset once, when the Preset is built,
and throws on a bad one (no `src`, a non-positive size).

The library only takes the shortcut for a value that equals a listed option.
Any other Asset value still needs a request. So the Consumer's own code can't
put an unresolved Asset in through `setProp` by accident.

## Seeding

A container may give the children it seeds their starting props. The icon row
uses this to start with the first three listed icons, so a new row looks like
a row of icons and not three empty squares. With fewer than three listed, the
rest are seeded empty. With none listed, all three are empty, as before.

## Rejected

- **Shipping logo files in the package.** lekh would own trademark and licence
  questions for every network, and a set that drifts out of date as brands
  change their logos.
- **Hotlinking a hosted set.** lekh hosts nothing. An email sent today would
  break the day the host goes away.
- **Leaving it to the Consumer's Image Request handler.** It works for picking,
  but it can't seed a new row, and every Consumer would build the same picker.

## Consequences

ADR-0026 stands for every Asset that isn't a listed option. A listed option is
copied into the Document like any other Asset, so the Document still stands on
its own if the Consumer later changes the list.
