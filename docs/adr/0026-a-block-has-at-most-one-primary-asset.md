# A Block has at most one Primary Asset, and every other Asset is optional

Until now an `ASSET_KIND` prop meant "this Block is an image". The library read
it that way in three places:

- A dropped or pasted file becomes the first registered Definition with an
  Asset prop.
- Placing a Block with an Asset prop raises an Image Request first, and nothing
  enters the Document until it resolves (ADR-0010).
- A `"replace"` Placement names only a Block, and the Asset lands in that
  Block's first Asset prop.

A section and a row now want a background image behind their content. That is
an Asset too: it needs a durable location and dimensions, and it must resolve
before it enters the Document, like any other. But it is optional decoration.
A section is not an image, a dropped photo should not become one, and placing
one should not ask for a picture.

**An Asset entry in a Schema is optional unless it says `primary: true`.** The
Primary Asset is the one Asset a Block _is_. Only it decides what a dropped or
pasted file becomes and whether placing the Block raises an Image Request. A
Definition declares at most one, and the registry throws on two.

**A `"replace"` Placement names the prop as well as the Block.** Every Asset,
primary or not, is changed through an Image Request, so it still resolves
before it enters the Document. Clearing an optional Asset is a plain `setProp`
to `undefined`. It needs no request.
_Amended by ADR-0030:_ setting an Asset to one the Consumer listed is a plain
`setProp` too.

## Considered options

- **A separate `background-image` kind.** `ASSET_KIND` would keep its meaning
  and nothing existing would move. But it is a kind for one use, and the next
  optional image (an icon in an icon row) would need another.
- **Mark the optional ones instead (`optional: true`).** No change to existing
  Definitions. But the default would be the one that hijacks drops and
  placement, so a Consumer who forgot the flag would get the surprising
  behaviour.
- **A plain URL string, outside the Asset machinery.** No dimensions and no
  resolve step. That breaks ADR-0010.

## Consequences

The Preset's image Block marks its `asset` prop `primary: true`. A Consumer's
own image Block must do the same, or files dropped onto the Canvas stop
becoming it.

An optional Asset is still not Overridable. The registry's rule against a Mobile
Override on an `ASSET_KIND` prop applies to every Asset, primary or not.

The Inspector offers an optional Asset as "choose" and "remove". Choosing raises
a `"replace"` request for that prop.

_Amended by the page image decision (#138):_ the root's `backgroundImage` is an
optional Asset too, behind the whole page. It always tiles, where a band's image
always covers. A band's image is a picture in a box. The page's is wallpaper,
and a tile is also the one page-level form classic Outlook draws reliably, as a
`<v:background>` fill. Neither has a repeat or position prop.

_Amended by the `add` reason (#166):_ choosing on an empty optional Asset now
raises an `"add"` request. `"replace"` means a picture is already there.
`replaceImage` picks between the two from the prop's value, whichever the caller
passed.
