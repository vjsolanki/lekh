# Tests

How tests in `packages/lekh` import, and where they live.

## The import rule

A test reaches lekh the way a Consumer does: through an entry point. Then moving code inside lekh breaks only the tests about that code.

- A **behaviour test** (`*.test.ts(x)`, `*.browser.test.tsx`) may import only:
  - the entry points: `src/index.ts`, `canvas.tsx`, `blocks.tsx`, `tiptap.tsx`
  - the harness in `src/testing/`
  - packages from npm and `node:` modules
- A **unit test** (`*.unit.test.ts(x)`) sits next to one pure internal module and may import that module too. `core/layout/width.unit.test.ts` may import `./width`, and nothing else internal.

oxlint enforces this as `lekh/test-imports`, on imports, `import()` and `vi.mock`-style calls. It holds the harness to the same rule. The rule lives in `lint/lekh.ts` and is set up in `.oxlintrc.json`. It runs in the pre-commit hook and in CI. If it fires, don't add an exception. Test through the entry point instead, or, for a table of cases against one pure module, write a `.unit.test` next to it.

## Where a test lives

A test sits next to the code it covers. `core/` is grouped after the glossary: `document`, `editor`, `layout`, `render`, `markup` and `validate`. So the Width tests are in `core/layout/`, the Op stream tests in `core/editor/`, and the Canvas's browser tests in `canvas/`. A test about one entry point as a whole stays next to it at the `src` root: `public-api.test.ts`, `tiptap.browser.test.tsx`. Tests for a topic inside an entry sit with that topic: `validators/validators.test.ts`, `agent/agent.test.ts`, `preset/compliance.test.tsx`.

## The harness

`src/testing/` holds the shared setup. Use it rather than writing a local copy.

- `tree.ts`: `block` and `documentOf` write a starting Document as a literal tree, and `onMobile` stores a Mobile Override against a Block. Ids default to the type and a counter (`text-2`). It builds broken Documents too.
- `editor.ts`: `editorFor` makes an Editor over a Document, with the test Blocks by default.
- `blocks.tsx`: the small test Block Definitions.
- `markup.ts`: render and read HTML by selector and CSS property, and `outlookMarkup` for Outlook's conditional sections.
- `preset.ts`: the shipped Preset's Definitions, its markup read back, and the small Documents its tests start from.
- `attacks.ts`: known attack strings as rows: links that could run script, links that must pass, and unsafe CSS. Run against the markup-safety module and both public sanitisers.
- `browser.tsx`: mount a Canvas, wait for render, real pointer paths, the centre of a Block.

The harness imports only entry points itself, so it could ship as a public testing entry point later.

## The Preset's tests

The Preset's tests sit next to its Blocks, one file per Block in `src/preset/`: `nav.test.tsx` covers `nav.tsx`. A test about a shared part goes in the file named after it: `leaf.test.tsx` for the leaf shell, `band.test.tsx` for Section and Columns, `schema.test.tsx` for padding and typography. Tests about the Preset as a whole are in `create.test.tsx`. They import only entry points and the harness, like every other test.

## Golden HTML

`src/preset/goldens.test.tsx` pins what the Preset sends. Each shipped Block has `.html` files in `src/preset/__goldens__/<type>/`, one per main state, rendered through `renderDocument` and `toHtml` from `lekh` with the doctype. Open one in a browser to see the email.

A changed byte fails the test. When the change is meant, run `pnpm --filter lekh goldens` and commit the new files on their own, saying why in the message. It rebuilds the whole folder, so a removed state's file goes too. Prettier leaves the folder alone, so the files stay the exact bytes.

## Fuzz

`src/core/editor/fuzz.test.ts` runs random sequences of Editor actions through `lekh`, and checks the ADR rules after every step: Widths total 100, a replica fed the Op stream matches, undo and redo round-trip, a valid Document renders, a Pending Change is shown and not stored, the selection is real, no Pending Change is open after a local action that changed something, each Command's `can` agrees with whether running it changes anything, and the Actions a step announces name every Block that changed. The Commands other than undo and redo are run on a copy, so the run carries on unchanged. It runs on the test Blocks and on the shipped Preset, so a failure says which one broke. A peer, a fake image resolver and Suggestions join in:

- A peer editor makes random edits too. Its Ops are fed into ours as external Ops, sometimes while a Pending Change is open. The replica hears them as well. Undo across a peer's edit is still to be decided (#121), so the peer never undoes, and our undo, redo and the undo check stop once a peer's Op is in.
- A fake image resolver holds every Image Request. Steps answer or fail the oldest open one, often after the Blocks around it have moved. So a run is async.
- Suggestions are random actions too. Their Edits (set-prop, insert, remove, move) are built from the Document as it stands. A step suggests, extends or finishes a streaming one, accepts or rejects. An `overlap` step has the peer or us change a Block one touches, so some go stale on purpose. After every step: no Suggestion is in the Document or the Op stream, accept adds exactly one undo step (checked until a peer's Op is in, as above), reject changes nothing, a stale one is never applied or drawn, and one goes stale once a Block it touches changes. The undo check waits while one is open, since undo would leave it stale for good.
- Each push runs 100 sequences with a fresh seed. Set `LEKH_FUZZ_RUNS` for more.
- A failure prints the seed, the path, and the shrunk steps with what each resolved to. Set `LEKH_FUZZ_SEED` and `LEKH_FUZZ_PATH` to replay it.
- `.github/workflows/fuzz-nightly.yml` runs 5000 each night and files an issue when one fails.

**Every fuzz failure becomes a named example test.** Copy the shrunk steps into the `what random actions found` block of `src/core/editor/fuzz.test.ts`, name the test after the rule it broke, then fix the bug. If the fix is a decision for a human, file it as its own issue and keep the fuzz test from finding it again, with a comment that names the issue.
