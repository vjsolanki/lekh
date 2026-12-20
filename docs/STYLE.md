# Docs style guide

How the public documentation is written: the site under `apps/docs/`, the
README, and any prose a reader outside this repo will see.

The goal is that someone with a deadline can skim a page, copy something that
works, and get on with their day. Everything below serves that.

These rules do not govern code, type names, ADRs or `CONTEXT.md`. Those follow
the vocabulary in `CONTEXT.md` instead.

## Who you are talking to

**1. Say "you" for the developer reading.** Never "the Consumer", never "the
user", never "developers".

> Bad: A Consumer targeting MJML never pulls it in.
> Good: If you target MJML, you never pull it in.

**2. Say "your users" for the person building an email.** Never "the Author".
"The person using your editor" also works when it needs to be unmistakable.

> Bad: An Author who deletes the footer still succeeds.
> Good: If someone deletes the footer, the delete still works.

**3. Never say "we".** It is unclear whether it means the library, the
maintainers, or you and the reader together.

> Bad: We store only what changed.
> Good: The editor stores only what changed.

## Words

**4. Keep the nouns that name real things.** Block, Document, Schema, Block
Definition, Op, Canvas, Inspector, Diagnostic, Stage, Text Engine. These match
the API, so a reader has to learn them anyway. The editor's own screen is the
exception: see rule 8b. Capitalise them as `CONTEXT.md`
does.

**5. Define a capitalised term the first time it appears on a page.** One
sentence, inline. Do not assume the reader arrived from the page that explains
it.

> A Document is the JSON tree that holds an email. Everything else — the
> markup, the Canvas — is built from it.

**6. Never write "simply", "just", "obviously", "of course", or "easy".** If a
thing is easy the reader will notice without being told. If it is not, the word
makes them feel stupid.

**7. Use British spelling.** behaviour, colour, recognise, capitalised,
serialisable. Code is the exception: it says `color`, like CSS and React, in
every identifier and string value, labels included. Prose and comments keep
`colour`.

**8. Prefer the short word.** use over utilise, so over therefore, but over
however, needs over requires.

## The editor's words

These rules cover text on screen in the example editor: labels, hints,
buttons, tooltips and messages. The person reading it is building an email,
not wiring up an editor.

**8a. Use the words they already have.** email, block, section, column,
desktop, mobile or phone, suggestion, draft, image. Write them in lower case,
like any other word.

**8b. Never use the library's own nouns.** Document, root, Author, Consumer,
Text Engine, Op, Edit, Asset, Stage, Schema, Origin. Each one names something
the person has no reason to know about. Say what it means instead.

> Bad: Nothing is selected, so these are the root's settings.
> Good: Email settings. Select a block to edit it instead.

**8c. Panel names may be technical.** HTML and JSON are what those panels
show, and the person opening them knows the words.

**8d. On-screen text says "color".** It matches the prop names in code, as
rule 7 says for labels.

## Sentences

**9. One idea per sentence. Aim under 25 words.** Split a long sentence at the
dash or the semicolon.

**10. Active voice.**

> Bad: The value is stored by the editor as an Op.
> Good: The editor stores the value as an Op.

**11. Say what to do, not what could be done.** Steps are imperative: "Add a
palette", not "You may wish to add a palette".

**12. Keep paragraphs to three sentences or fewer.** A wall of text is skipped,
however good it is.

## Pages

**13. Code before theory.** The first code block on a guide comes before any
explanation of why the design is what it is. A reader who only copies the first
block should still end up with working code.

**14. Title guides by the task.** "Make emails work on phones", not
"Responsive". "Add unsubscribe and a postal address", not "Compliance". The
reader is searching for their problem, not your module names.

**15. Every guide uses the same five headings**, in this order. Drop one if it
is genuinely empty; never reorder them.

```
## What you'll do          one sentence
## The short version       working code, no theory
## Options                 tables with defaults
## In depth                optional; the mechanism, in full
## Common problems         symptom -> fix
## Why it works this way   two lines, then link out
```

**15a. `## In depth` is where a guide is allowed to be long.** The mechanism as
it actually works, the edge cases, the second example that is harder than the
first. It sits after Options so that a reader who came to copy something has
already got it and gone.

Use as many sub-headings inside it as the subject needs. What it is not is a
second Why page: it explains what the editor does, not what its designers were
thinking. That still belongs under rule 16.

Assume a senior engineer who knows React and TypeScript, and does not know
email. Never explain a hook, a peer dependency or a generic. Do explain why
Outlook wants tables, which clients honour a media query, and what a mail
client will do to markup it dislikes. The email domain is the thing worth the
reader's time.

**16. Explain the design on its own pages.** Background belongs under "Why it
works this way", not in the middle of a guide. Link to it; do not inline it.

**17. Never cite an ADR number in public docs.** ADRs are written for
maintainers and record superseded thinking. Link to the explanation page
instead.

**18. Link instead of repeating.** One topic has one home. The README links to
the site rather than restating it.

## Code and tables

**19. Anything a reader would copy and run is a real file.** It lives in
`apps/docs/src/examples/`, is typechecked by CI, and is pulled into a page with
`?raw` and Astro's `<Code>`. A snippet pasted into a page rots silently, and
the reader finds out, not you.

Three things may still be written inline, because none of them is runnable and
each is checked by reading the page next to the source:

- a type signature (`function toHtml(element, options?): string`)
- a single import line
- a fragment of an options object, two or three lines long

If it has more than one statement, or you would expect somebody to paste it,
it belongs in a file.

**20. Reference tables carry the default.** Every option gets four columns:
name, type, default, what it does. Write `—` when an option is required.

**21. Say what throws.** If a function can throw, name the error class and the
condition, right under the signature.

**22. Do not promise what does not exist.** No links to a changelog, a Discord
or a migration guide until there is one.
