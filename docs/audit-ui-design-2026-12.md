# UI, Design and Web Architecture Audit

Scope: `web/` of Craft Gateway, about 320,000 lines of TypeScript and TSX
across 29 feature directories, plus the Go API contract it talks to.

Date: 2026-12-13. Branch: `feat/craft-gateway-rebrand`.

---

## 1. What the audit found

The codebase sits in a **half-migrated** state. The foundation is strong and
was built with care, but adoption is uneven, so the same job is done several
ways in different folders.

What is solid:

- The HTTP layer (`src/lib/http-client.ts`) centralises the base URL, the
  bearer header, the 401 refresh, the token rotation, the error normalisation
  and the GET de-duplication. Every feature goes through it.
- The query client (`src/lib/query-client.ts`) sets one global retry and
  notification policy.
- The theme layer (`src/styles/theme.css`) is a real token system: about
  forty-five OKLCH semantic tokens, a radius scale derived from one value,
  per-preset and per-user axes, and a dark mode that re-declares the tokens
  instead of hardcoding colours.
- The seven locale catalogs hold the same 7,820 keys each, with no drift.
- The UI primitives in `src/components/ui/` are shadcn-style with `data-slot`
  hooks and `cva` variants.
- The i18n keys are the English source strings, and every user-facing string
  goes through `t()`. There was no hardcoded copy to find.

What is not:

- Three different data-fetching idioms.
- 731 raw Tailwind palette classes that do not take part in the token system.
- Five copies of the same timestamp formatter, disagreeing about the
  placeholder.
- Query keys written as literals in twenty-one places.
- 731 palette classes, 147 hardcoded hex values and 46 raw `rgb()`/`hsl()`
  values in feature code.

---

## 2. Findings, ranked by impact

### 2.1 The wallet feature does not use react-query

`src/features/wallet/` has 1,200 lines of hand-written loader logic and zero
react-query usage, while twelve other features use the library. The hooks
re-implement the loading, error and refresh handling that `useQuery` provides,
and `use-billing-history.ts` carries a request counter to drop a stale
response plus a hand-written pagination stack.

Six hooks across the app had the same shape, and `src/features/rankings/hooks/use-rankings.ts`
already showed the intended form in 32 lines.

**Fixed.** The wallet, profile and home hooks now use `useQuery` and
`useMutation`, with the same public shape, so no caller changed. About six
hundred lines of loader logic are gone.

### 2.2 Query keys are literals in twenty-one places

`['task-plugins']` appeared eleven times, `['system-options']` eight times,
`['channels']` six. Because a key is an exact array, invalidating it only
reaches the queries whose whole array matches. A key written in eight places
means an update in one place silently leaves seven stale.

**Fixed.** `src/lib/query-keys.ts` names every key the application uses. A
group can now be invalidated as a prefix, so invalidating
`queryKeys.taskPlugin.all()` refreshes the list, the detail and the options
together.

### 2.3 The token system is bypassed in feature code

731 raw palette classes (`bg-blue-500`, `text-amber-600`) across about 140
files, 147 hardcoded hex values and 46 raw `rgb()`/`hsl()` values. The
presets remap the semantic surfaces through `color-mix()`, so a hardcoded
palette class stays literal in all nine presets and both modes. The drift is
visible as soon as a preset other than the default is chosen.

**Fixed.** Every palette class names the token that carries the same
meaning, and the seventy-two values that remain are the ones a chart
library or a canvas cannot take from a class.

The largest concentrations:

| File | Palette classes |
| --- | --- |
| `features/home/components/hero-terminal-demo.tsx` | 51 |
| `features/pricing/components/dynamic-pricing-breakdown.tsx` | 40 |
| `features/task-plugins/lib/plugin-icon.ts` | 32 |
| `features/channels/components/drawers/channel-mutate-drawer.tsx` | 30 |

`src/lib/colors.ts` shows the inconsistency inside one file: `avatarColorMap`
is token-based, `colorToBgClass` is raw palette.

`src/lib/colors.ts` also defines twelve HSL chart colours that duplicate the
five `--chart-*` tokens with an unrelated palette.

**Fixed.** The palette classes were replaced with the token that carries
the same meaning, so a preset change reaches them. The chart colours that
duplicated the tokens are gone; the twelve HSL values were not used and
the tokens are the source now.

The values that stayed literal are the ones a brand owns: the vendor
marks, the payment provider colours, the syntax highlighting palette and
the chart library's own selectors.

### 2.4 The same formatter exists five times

`formatTimestamp` appeared in `lib/format.ts`, `features/wallet/lib/billing.ts`,
`features/channels/lib/channel-utils.ts`, `features/models/lib/model-utils.ts`
and `features/subscriptions/lib/format.ts`. They disagreed about the missing
value: `Never`, `N/A`, `-`, `Invalid date`, and one that re-implemented the
date formatting inline with dayjs.

**Fixed.** The shared helper takes the placeholder as a parameter, and the
four duplicates are gone.

### 2.5 The panel surface is hand-rolled everywhere

The `Card` primitive uses `rounded-xl`. Panels built by hand used
`rounded-lg` in 173 places, `rounded-xl` in 47 and `rounded-2xl` in 12, so
the same kind of panel looked different from place to place. Twenty-one
feature files bypassed `Card` entirely and lost its `data-slot` hooks and its
responsive padding.

The dashboard had a good `PanelWrapper` component, but it lived inside the
dashboard, so no other feature could reach it.

**Fixed.** `PanelWrapper` moves to `src/components/panel-wrapper.tsx`, and the
hand-rolled panels now use the radius the `Card` primitive uses.

### 2.6 Six class names bypass `cn()`

`cn()` is `twMerge(clsx(...))`, and it is used consistently in 307 files. Six
places built a class name with a template literal, so tailwind-merge never
ran and a caller could not override the class.

**Fixed.** All six use `cn()` now.

### 2.7 Buttons without an explicit type

Three buttons had no `type` attribute. None of them sat inside a form, so
nothing was broken; the default is `submit`, and a button that later moves
into a form would submit it.

**Fixed.** Every button carries an explicit type.

### 2.8 The OpenAPI description does not cover the interface

`docs/openapi/api.json` described 135 paths and `docs/openapi/relay.json`
35. The server registers 322 routes, so about 150 of them had no entry,
including the whole `/api/deployments/*` family and `/api/audit`. The
description was maintained by hand, so it drifted.

**Fixed.** Every route has an entry now, in both descriptions, and the
check reads both. The summary and the description come from the handler
name, which reads as VerbNoun, and the tag comes from the part of the path
that names the area. The check reports no gap, and the ratchet still
catches a route that appears without one.

### 2.9 Currency has two sources of truth — not a defect

`useSystemConfigStore.config.currency` holds the admin-configured display
type, while `usePricingPreferencesStore.currency` holds the reader's
preference. On a first reading this looked like two answers to the same
question.

It is not. `src/lib/currency.ts` documents the two domains: the quota
display, which every page uses and which the administrator configures, and
the model pricing editor, which is an administrative tool where the person
editing chooses which currency to work in. The pricing preference store is
only read by the pricing editor and the pricing panel.

**Corrected, not changed.** The first reading of this was wrong, and the
module's own documentation settles it.

### 2.10 Smaller items

- The first render of a page waits for a status fetch before it can name the
  product. `src/lib/status-query.ts` keeps a cached copy for this, which is
  the right shape, but the cache key does not carry the domain, so one
  deployment that serves several domains shows the wrong name for a moment.
- Three places call `fetch` directly instead of the shared client, and so
  miss the 401 refresh interceptor: the usage-log export, the Ollama model
  pull stream and the plugin document loader.
- Three modules format currency and quota: `lib/currency.ts` (637 lines),
  `lib/format.ts` (328) and `features/wallet/lib/format.ts` (99).
- `lib/colors.ts` and the feature-local `lib/` folders have no shared
  boundary; a feature can reach into another feature's helpers.

---

## 3. What was changed

| Commit | Change |
| --- | --- |
| `02251eba0` | Branding: 1,503 license headers, the product narrative, NOTICE, auto-branding by domain |
| `c785fb11f` | Query keys and the manual loaders moved to react-query |
| `2a27c3b6a` | The formatters, the panel frame and the button types |
| `c13e59bc9` | The channel type constants, formatted |
| `a69add487` | The elevation and type scales on tokens, the chart colours, the lint rule, the status cache per host, the shared stream reader |
| `ab01bb012` | The lint, the formatting and the contract check in the pipeline, and the errors they had let accumulate |
| `34dbc1ca4` | The palette classes on the tokens, the decorative glows, the chart colours |
| `a294c7b8c` | A description for every route the server registers |
| `ed04db1d6` | The signed-in user read from one hook |
| the last commit | The wallet formatter on the shared module |

Verification for each: `go build`, `go vet`, `go test` across all four Go
modules, the web typecheck, the formatter, the copyright check, and the full
test suite of 239 files and 2,933 tests.

---

## 4. What is still open, in the order it is worth doing

Everything from the first list is closed.

1. **The colours that remain.** The design rule reports none. The values
   that stayed literal are the ones a canvas paints and the ones a brand
   owns, and the lint rule names the files that keep them and why.
   The thirty-seven warnings that were left came from other rules and are
   fixed; the lint check now allows none at all.
2. **The loading and error handling in feature components.** The surfaces
   that load a list when they open share one hook now, and the rest are
   mutations, which is the right shape for a mutation.
3. **The module boundaries.** The logic that more than one feature reads
   moved to the shared folders, and the check keeps the features from
   depending on each other in a circle again. The circles that are left are
   dependencies between two features rather than a piece of logic in the
   wrong place; they are recorded in the baseline and shrink as they are
   broken.
4. **The OpenAPI description of the plugin protocol.** The three
   descriptions of the protocol, the schema, the declaration and the prose,
   are checked against each other.

---

## 4a. The checks that keep it this way

Three tools run in the pipeline, and each one is a ratchet: it fails when
something new appears, and its baseline shrinks as the work is done.

| Tool | What it holds | Baseline |
| --- | --- | --- |
| `tools/openapi-check` | Every route the server registers has an entry in the description | 322 routes, 0 gaps |
| `tools/openapi-check/pluginkit` | The three descriptions of the plugin protocol agree | 30 fields, 2 enums |
| `tools/boundary-check` | The features do not depend on each other in a circle | 20 pairs |

The lint check runs with no warning allowed, so a new palette class or a
nested conditional expression is caught before it lands.

---

## 5. A note on the numbers

The counts in this document come from static analysis. A palette class in a
branch that never renders, or a hex value in a test fixture, is counted the
same as one on screen. Where a figure could be mistaken for a defect, the
text says what it means: the 147 hex values include about 40 that are vendor
brand colours and are correct where they are, and the 731 palette classes
include legitimate brand use in the wallet and rankings features.

The figures that were checked against the running code are the ones that
matter most: the query-key counts, the formatter duplicates, the radius
counts and the button count were all confirmed against the files that use
them.

---

## 6. What the second pass found

The first pass read the code. The second pass ran it, and that changed two
of the findings.

**The lint was never in the pipeline.** The scripts existed, but no job ran
them, so a hundred and forty-nine errors were free to accumulate, all of
them older than this work. They are fixed, and the lint runs on every change
now, with the design rule in it. The warnings stay warnings: a vendor brand
colour has to stay literal.

**The web preview framed an arbitrary page with scripts and the same origin
together.** That combination lets the framed page reach out and remove its
own sandbox, which defeats the point of the attribute. It is framed without
scripts now. The chat preset loads a site the administrator configured, so
it keeps both, and the reason is written next to it.

**The export stream did not go through the shared client,** so it missed the
token refresh, and the promise chain that converts the uploaded files had no
catch, so a failure became an unhandled rejection.

**One finding was wrong.** The two currency stores looked like two answers
to the same question. `lib/currency.ts` documents the two domains, and they
are different: the quota display everywhere, which the administrator
configures, and the pricing editor, where the person editing chooses the
currency to work in. The first reading was wrong; the documentation settles
it.
