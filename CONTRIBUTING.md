# Working on Craft Gateway

The repository runs on one promotion line. Nothing waits for a reviewer, and
nothing merges without its checks passing.

```
feature/*  ──▶  dev  ──▶  main  ──▶  tag + image + release
```

| Branch | What it is | Who writes to it |
|---|---|---|
| `main` | What is released. | The `dev → main` promotion, and the release tag. |
| `dev` | The working line. Everything lands here first. | The `feature → dev` promotion. |
| `feat/*`, `fix/*`, … | One piece of work at a time. | Anyone, including an agent. |

## What happens when you push

Push a branch under one of the usual prefixes — `feat/`, `fix/`, `chore/`,
`docs/`, `refactor/`, `style/`, `test/`, `perf/`, `build/`, `ci/`:

1. CI runs on the branch.
2. A pull request is opened against `dev` (or reused if one is already open).
3. The workflow waits for the checks on that pull request.
4. When they pass, the pull request is squashed and merged.
5. The branch is deleted.

Push to `dev`:

1. A pull request is opened against `main` (or reused if one is already open).
2. The same wait, the same merge, the same squash.
3. `dev` is reset to `main`, so the next cycle starts clean.

A merge into `main` is a release: the version is derived from the merge, the
tag is pushed, the images are built from it, and the changelog is written from
the commit messages.

## What will not happen

- **A merge that conflicts.** The workflow reports it and stops. Resolve it
  locally and push again.
- **A merge with a failing check.** The gate is the check, not a person.
- **A branch left behind.** It is deleted once `dev` has it.

## Writing a commit message

The changelog is generated from the commit subjects, so the subject *is* the
line that ends up in the release notes.

```
type(scope): summary
```

| Type | Appears under |
|---|---|
| `feat` | Added |
| `fix` | Fixed |
| `perf` | Performance |
| `refactor` | Changed |
| `style` | Styling |
| `docs` | Documentation |
| `test` | Tests |
| `build` | Build |
| `ci` | Continuous integration |
| `chore` | Housekeeping |

A subject that does not follow the pattern is still recorded, under "Other
changes" — it is never dropped.

Write the summary in the imperative and say what changed, not how:

```
fix(web): read the routing trace as a sequence of attempts
```

not

```
fix(web): updated decision-record.tsx to fix the issue where attempts were not
displayed properly in the log view
```

A scope is optional and shows in parentheses. A `!` marks a breaking change:

```
feat(api)!: drop the legacy relay route
```

## Local checks

The same checks CI runs:

```bash
cd web
bun install --frozen-lockfile
bun run typecheck    # or: bun check -b
bun run lint
bun run test
bun run build

cd ..
go build ./...
go test ./...
```

`bun run format` writes the protected headers back; `bun run format:check`
verifies them without writing.

## Working on the design

The interface is built on a token system in `web/src/styles/theme.css`, and
the colour presets live in `theme-presets.css`. Two rules matter:

- **Use the tokens, not raw palette classes.** `bg-slate-800` will drift from
  the theme; `bg-muted` will not. The audit in
  `docs/audit-ui-design-2026-12.md` records how far this had drifted.
- **One accent.** A palette carries a single accent colour. If two elements
  need different colours, that is a signal that one of them should not be
  there.

## What is not allowed

- A forced push to `main` or `dev` from a machine. The branch rules allow it
  for the promotion workflow; a person should not need it.
- A merge that skips the checks. If a check is wrong, fix the check.
- Deleting `main` or `dev`.
