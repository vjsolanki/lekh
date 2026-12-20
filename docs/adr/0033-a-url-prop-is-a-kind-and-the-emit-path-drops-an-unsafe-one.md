---
status: accepted
---

# A URL prop is a Schema kind, and the emit path drops an unsafe one

A prop whose value becomes a link declares `URL_KIND`. `renderProps` checks it
against the one scheme allowlist the sanitisers share, and a value that fails
renders as no link at all. A Block Definition therefore receives a safe URL or
`""`, and putting it straight into an `href` is correct.

Before this, nothing on the render path looked at a link prop. The Preset
declared `kind: "url"` on the button, image, icon and nav link, and passed the
stored value to `<Link href>` untouched. React 19 was the only guard, and it
guards one scheme: it rewrites `javascript:` to a `javascript:throw …` of its
own, which still ships a `javascript:` link to the inbox, and it passes
`vbscript:` and `data:text/html,…` through as written. A Document arrives from
storage, a peer's Ops, or a paste, so its links are input like any other.

This is the same move as ADR-0019, for the same reason: a check every
Definition has to remember is a check some Definition forgets. It is the seventh
exception to ADR-0002's open `kind` string, and sits beside `SURFACE_KIND` and
`HTML_KIND` on the one path from a prop to the email (ADR-0020).

## Considered Options

- **Export `safeUrl` and have each Definition call it.** Rejected: four call
  sites in the Preset alone, and a Consumer's own Block that forgets reopens
  the hole with nothing to report it.

## Consequences

- A Consumer's own Definition declares `kind: URL_KIND` to get the check. A
  link prop declared under another kind is not checked.
- An unsafe link disappears from the markup rather than failing the render.
  Surfacing it to the Author as a Diagnostic is left for later.

_Amended by #129:_ an unsafe link is now also a `url-unsafe` error Diagnostic,
judged by the same `safeUrl`, so an Author or an Agent hears about it. Its
Repair unsets the prop. Being an error, it makes a validated render refuse the
Document (ADR-0006). With validation off, the emit path still drops the link as
above.

_Amended by ADR-0046 (#1):_ a link holding a sender tag is judged with the tags
stepped over, and a quoted word inside a tag is judged as a link of its own.
