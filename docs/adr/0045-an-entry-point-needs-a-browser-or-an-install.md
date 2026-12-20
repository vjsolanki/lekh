# An entry point needs a browser or an install

lekh had eight entry points: the editor, the Canvas, the render path, the
built-in Preset, the compliance Preset, the Validators, the Tiptap Text Engine
and the Agent tools. Listed side by side, nothing said which a Consumer needs to
start, or why any of them was apart from the others.

**A separate entry point has to need something the base does not: a browser,
or an install. Everything pure lives on `lekh`. That leaves four:**

| Entry         | Why it is separate                                     |
| ------------- | ------------------------------------------------------ |
| `lekh`        | The base: editor, render path, Validators, Agent tools |
| `lekh/canvas` | Needs a browser, and carries a client-only directive   |
| `lekh/blocks` | Needs `@react-email/components`                        |
| `lekh/tiptap` | Needs Tiptap, and a browser                            |

## Why the other four folded in

- **The render path.** `lekh/render` existed so a send pipeline never loads the
  editor. The package has no side effects and nothing runs at import, so a
  bundler already keeps the editor out: `renderDocument` and `toHtml` imported
  from `lekh` alone measure 8.7 kB, and `pnpm size` reports that number on every
  pull request so a break in tree-shaking shows. `lekh` carries no client-only
  directive, so a Server Component still renders from it. With no bundler at
  all, Node loads the whole module. It is pure, so it runs; it is only more
  code than the job needed, which a server does not feel.
- **The Validators and the Agent tools.** Pure, with no dependency of their
  own. They were apart so a Consumer only ships the ones they use, which
  tree-shaking already gives.
- **The compliance Preset.** It needs react.email, as the built-in Preset
  does. It was apart so a transactional email never carries an unsubscribe
  link, which not composing it in already gives. It is still its own factory.

Folding `lekh/render` in also retires `surface.ts`, the list two entry points
re-exported so they could not drift. One entry point cannot drift from itself.

## Why `lekh/blocks`, not `lekh/react-email`

The name says what a Consumer gets, not how it is built. `lekh/react-email`
reads as if it exported react.email. The install it needs is in the install
command and on the Reference page.

## Why the Canvas cannot fold in

`"use client"` marks a whole module. On `lekh`, it would make `renderDocument`
client-only and break rendering in a Server Component. Off it, the Canvas's
hooks break in Next.js. The Canvas also brings `@dnd-kit` and `react-dom`,
which a server bundle should never meet.

The Blocks and the Text Engine cannot fold in for a plainer reason: their peer
dependencies are optional. A module that imports one not installed fails to
load, and on `lekh` that would fail every Consumer who skipped it.

This narrows ADR-0001's line rather than moving it: the core still imports
nothing from react.email.

## Consequences

- The Reference pages stay by topic. Render, Validators and Agent tools keep a
  page each, all importing from `lekh`. The public API test checks each export
  appears on one of its entry point's pages.
- Size budgets are per entry point, so `lekh`'s budget now covers what three
  used to.
