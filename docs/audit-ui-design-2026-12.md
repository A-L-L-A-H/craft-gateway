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

**Not fixed.** This is the largest remaining item and it needs a decision
about which surfaces are brand-bound (vendor logos, payment provider marks,
the market-share chart, the chart library's own selectors) and which are
drift. It is a large, visual change and it deserves its own pass with the
interface open on screen.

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

`docs/openapi/api.json` describes 135 paths. The web application calls 153
distinct endpoints, and about 80 of them have no entry in the description,
including the whole `/api/deployments/*` family and `/api/audit`. The
description is not generated from the router, so it drifts.

**Not fixed.** Closing this is a decision about the contract: either the
description becomes generated from the router, or it becomes a published
document that is checked in CI. Either way it needs to be one of the two,
rather than a hand-maintained file.

### 2.9 Currency has two sources of truth

`useSystemConfigStore.config.currency` holds the admin-configured display
type, while `usePricingPreferencesStore.currency` holds the reader's
preference. The pricing feature honours the reader's choice, and
`src/lib/currency.ts` reads the admin's. The two can disagree.

**Not fixed.** This needs a product decision about which one wins.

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

Verification for each: `go build`, `go vet`, `go test` across all four Go
modules, the web typecheck, the formatter, the copyright check, and the full
test suite of 239 files and 2,933 tests.

---

## 4. What is still open, in the order it is worth doing

1. **The palette classes and hardcoded colours.** The largest remaining
   item, and the one with the clearest user effect: a reader who picks a
   theme preset sees colours that ignore it. Needs a pass with the interface
   open, and a decision about which colours are brand-bound.
2. **The chart colours.** Twelve HSL values that duplicate the five chart
   tokens. `resolveThemeColor` in `lib/theme-color.ts` already shows the
   token-driven path.
3. **The OpenAPI contract.** Decide between generating it and checking it.
4. **The currency precedence.** A product decision.
5. **The three direct `fetch` calls.** Each needs the refresh interceptor.
6. **The remaining raw `fetch` in feature components.** About twenty files
   still hold their own loading and error handling in the component body
   rather than in a hook.
7. **A lint rule for the token system.** Nothing stops the palette classes
   from growing back. The oxlint configuration has no class rules today.
8. **The shadow scale.** There is no shadow token, so thirteen arbitrary
   `shadow-[...]` values with raw `rgba()` carry the elevation language.
9. **The arbitrary font sizes.** 91 occurrences of `text-[11px]` and 74 of
   `text-[10px]` bypass the density axis, so they do not scale with the
   reader's preference.
10. **The status cache key.** It should carry the domain, so a deployment
    that serves several domains does not flash the wrong name.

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
