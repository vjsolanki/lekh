## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues (`vjsolanki/lekh`), managed via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical triage roles, using their default label strings. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Tests

Tests import only entry points and the harness in `src/testing/`. A `*.unit.test.ts(x)` file may also import the module it is named after. oxlint enforces it as `lekh/test-imports`. See `docs/agents/testing.md`.

### Docs style

Anything a reader outside this repo sees — the site under `apps/docs/`, the README — follows `docs/STYLE.md`. Read it before writing public prose. It overrides the _Avoid_ lists in `CONTEXT.md` for actors: public docs say "you" and "your users", never "Consumer" or "Author".
