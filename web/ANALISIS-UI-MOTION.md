# Analisis craft-gateway — apa itu & skill mana yang cocok

Tanggal: 2026-12-13 · Lokasi: `craft-gateway/web`

---

## 1. Apa itu craft-gateway

**Craft Gateway = AI gateway self-hosted** (fork dari QuantumNous/new-api). Satu tagline:

> "An AI gateway for models, applications, and agents"

Fungsinya: connect upstream model services (OpenAI, Anthropic, Gemini, Azure, Bedrock, Vertex,
DeepSeek, Qwen, …) → expose API konsisten ke client → manage routing, access, usage, cost.

### Arsitektur

```
Go backend (main.go, router/, controller/, relay/, service/, middleware/, model/, dto/)
  + PostgreSQL + Redis
  + Docker / docker-compose.dev.yml
  + Electron shell (electron/main.js, preload.js, create-tray-icon.js)

web/  ← React 19 + Rsbuild + TanStack Router + shadcn/ui + Tailwind v4
```

### Modul Go

`router` `controller` `relay` `relaykit` `service` `middleware` `model` `dto` `common`
`constant` `logger` `oauth` `pkg` `pluginkit` `plugins` `i18n` `assets` `bin` `docs` `e2e`

### 28 fitur web

`about` `auth` `channels` `chat` `dashboard` `errors` `home` `keys` `legal` `model-pricing`
`models` `performance-metrics` `playground` `pricing` `profile` `rankings` `redemption-codes`
`request-processing` `security` `setup` `subscriptions` `system-info` `system-settings`
`system-update` `task-plugins` `usage-logs` `users` `wallet`

### Routes

**Public:** `/` (home/landing) `/about` `/pricing` `/pricing/$modelId` `/rankings` `/privacy-policy`
`/user-agreement` `/oauth` `/setup`
**Authenticated (`_authenticated`):** `/dashboard` `/channels` `/keys` `/models` `/users` `/wallet`
`/usage-logs` `/request-processing` `/subscriptions` `/redemption-codes` `/task-plugins`
`/playground` `/chat` `/security` `/system-info` `/system-settings` `/system-update` `/errors`
`/profile` `/performance-metrics`

**Artinya:** 70%+ aplikasinya = **operational console** (tabel, form, log, chart, billing).
Public-facing cuma `/`, `/about`, `/pricing`.

---

## 2. Design system yang SUDAH ada (bukan starting from zero)

### Token

`src/styles/theme.css` — shadcn-style CSS variables, **OKLCH** (`oklch(0.5315 0.0694 156.19)`),
bukan hex. Plus `theme-presets.css` dengan **10 preset**:

| Preset           | Karakter                                         |
| ---------------- | ------------------------------------------------ |
| `anthropic`      | cream + serif Lora + terracotta (preset default) |
| `default`        | netral                                           |
| `forest-whisper` | hijau lembut                                     |
| `lake-view`      | biru                                             |
| `lavender-dream` | ungu                                             |
| `ocean-breeze`   | biru muda (radius 0.3rem)                        |
| `rose-garden`    | merah muda (radius 1rem)                         |
| `simple-large`   | simple                                           |
| `sunset-glow`    | oranye                                           |
| `underground`    | hijau neon + radius 0.5rem                       |

Radius & density **terpisah**: `data-theme-radius` (`sharp`/`soft`/`round`/square) dan
`data-theme-scale` (density). Font: `public-sans` (body) + `lora` (serif, axis `serif`).

### Motion yang sudah ada

`src/styles/index.css` — keyframes: `landing-fade-up` `landing-fade-in` `landing-scale-in`
`landing-fade-left` `landing-fade-right` `terminal-demo-blink` `terminal-demo-spin`
`terminal-demo-pulse` `auto-group-flow-border-travel` `scroll-up` `stream-fade-in` `appear`
`appear-zoom` `slideUp` `slideDown` `skeleton-shimmer` `tableRowEnter`

**Reduced-motion ditangani di 8 titik** (`@media (prefers-reduced-motion: reduce)`).

### Library

| Dep                | Versi             | Status                                                                                                                                                   |
| ------------------ | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `motion`           | ^13.1.1           | ✅ dipakai di 5+ komponen (`page-transition.tsx`, `theme-quick-switcher.tsx`, `mobile-drawer.tsx`, `password-strength.tsx`, `auto-group-order-item.tsx`) |
| `lottie-web`       | (di node_modules) | ⚠️ **terpasang tapi TIDAK dipakai** — tidak ada import di `src/`                                                                                         |
| `gsap`             | —                 | ❌ tidak ada                                                                                                                                             |
| `three` / `pixi`   | —                 | ❌ tidak ada                                                                                                                                             |
| `@visactor/vchart` | ^2.1.7            | chart (data viz)                                                                                                                                         |
| `lobehub/icons`    | ~5.22.0           | ikon brand model                                                                                                                                         |
| `@hugeicons/react` | ^1.1.10           | ikon UI                                                                                                                                                  |

### Komponen home yang sudah ada

`hero.tsx` (245 baris) · `hero-terminal-demo.tsx` (548 baris) · `scrolling-icons.tsx` ·
`connection-line.tsx` · `gateway-card.tsx` · `icon-card.tsx` · `stat-item.tsx` ·
`sections/{hero,features,stats,cta}.tsx`

---

## 3. Analisis: skill mana yang cocok, dan yang TIDAK

### 🟢 COCOK — skill yang benar-benar relevan

| Skill                                                    | Kenapa cocok                                                                                                                                                                                                                                                                                               | Di mana dipakai           |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| **`design-taste-frontend`**                              | 9 house rules persis untuk app ini: satu section per screen, equal edges, hover micro-anim (card lift 2px, photo zoom 1.02–1.03), **satu "dealt moment" per halaman**, gate.mjs real-browser. **Rule 8-nya decisive**: shader/3D scene **hanya** di halaman bertema teknis — dan craft-gateway **teknis**. | `/`, `/about`, `/pricing` |
| **`top-design`**                                         | Rubric typography 25% / composition 25% / motion 20%, target Awwwards. Berguna kalau mau `/` jadi landing yang serius, bukan cuma default.                                                                                                                                                                 | `/`                       |
| **`gsap-scrolltrigger`** + `gsap-timeline` + `gsap-core` | Scroll storytelling untuk `/`. Tapi: **GSAP belum terpasang** — perlu `bun add gsap`. Alternatif: `motion` (sudah ada) + `gsap-web` (iart).                                                                                                                                                                | `/`                       |
| **`micro-interaction`**                                  | Hover/press/toggle/toast/drawer — **langsung relevan**, sudah ada `motion` di stack.                                                                                                                                                                                                                       | semua                     |
| **`60fps-animation`**                                    | "animate width/height/top/left smoothly" → transform. Table row, chart, drawer.                                                                                                                                                                                                                            | dashboard, logs           |
| **`accessible-animation`**                               | `prefers-reduced-motion` patterns untuk GSAP/Motion/Lenis. App sudah punya 8 reduced-motion block — skill ini menyelaraskan.                                                                                                                                                                               | global                    |
| **`svg-animation`**                                      | stroke-dashoffset draw-on, path morph — cocok untuk logo gateway + connection-line.                                                                                                                                                                                                                        | `/`                       |
| **`ui-craft` + `tokens`/`typeset`/`colorize`/`polish`**  | Pipeline pass untuk rapikan hierarki, type scale, accent budget.                                                                                                                                                                                                                                           | semua                     |
| **`refactoring-ui`**                                     | Grayscale-first, constrained scale — untuk dashboard yang dense.                                                                                                                                                                                                                                           | dashboard                 |
| **`avoid-ai-design`**                                    | Punya `scripts/detect.mjs` — scanner untuk mendeteksi tell AI di source.                                                                                                                                                                                                                                   | audit                     |
| **`unslop`**                                             | "one bright element" — app ini punya banyak card; skill ini memaksa Hierarchy.                                                                                                                                                                                                                             | `/`                       |
| **`antislop-ui`**                                        | glassmorphism berlebihan, radius seragam, glow everywhere, background grid — **app ini pakai `backdrop-blur-xs` + `rounded-full` + `rounded-lg` berulang** → banyak yang kena.                                                                                                                             | `/`                       |

### 🟡 SEBAGIAN — worth it tapi bukan prioritas

| Skill                                               | Kenapa                                                                                                                                                                                                    |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `threejs-webgl`                                     | Craft-gateway = "gateway" — visual metaphor-nya **paket data mengalir antar node**. Satu scene WebGL di hero bisa sangat kuat (rule 8 taste-skill mengizinkan: ini teknis). Tapi `three` belum terpasang. |
| `lightweight-3d-effects`                            | Zdog/Vanta/Tilt — pseudo-3D dekoratif, lebih murah dari WebGL penuh.                                                                                                                                      |
| `lottie-animations`                                 | `lottie-web` sudah terpasang tapi belum dipakai. Cocok untuk empty-state/loading/illustrative, BUKAN untuk hero utama.                                                                                    |
| `motion-graphics` / `remotion`                      | Untuk video marketing, bukan di dalam app.                                                                                                                                                                |
| `illustration-ink-sketch` / `illustration-one-line` | Ilustrasi SVG untuk marketing site terpisah.                                                                                                                                                              |

### 🔴 TIDAK COCOK untuk app ini

| Skill                                     | Kenapa tidak                                                                                                                                                                                                                                                                                                       |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **`lemo-opuscar` (anime/cartoon)**        | Skill ini bikin **film** (MP4) 99 gaya — anime 80s, manga, rubber hose, ukiyo-e. Buat **video/film terpisah**, BUKAN UI aplikasi. Menempel anime look ke dashboard AI gateway = salah completely. Tapi **sangat berguna** untuk: (a) bikin video explainer/promo gateway, (b) poster/illustration untuk marketing. |
| `threejs-ghibli-toon-shading`             | Toon shading 3D — butuh scene 3D; app ini butuh tabel & form.                                                                                                                                                                                                                                                      |
| `ui-craft-playful` / `ui-craft-brutalist` | 1 install masing-masing, belum matang.                                                                                                                                                                                                                                                                             |
| `animation-principles` (iart)             | Untuk motion graphics video, bukan micro-interaction web.                                                                                                                                                                                                                                                          |
| `ascii-animation`                         | Terminal demo sudah punya ASCII-ish sendiri.                                                                                                                                                                                                                                                                       |

### ⚖️ Verdict

> **Anime/cartoon ≠ UI app ini.** Yang anime itu **video & ilustrasi** (lemo-opuscar, illustration-*).
> Yang UI app ini = **anti-slop design system + motion yang disciplined + WebGL metaphor gateway**.
>
> Kombinasi yang benar untuk craft-gateway:
>
> 1. **Anti-slop pass** → `avoid-ai-design` scanner + `antislop-ui` + `unslop` + `ui-craft` pipeline
> 2. **Motion** → `micro-interaction` + `60fps-animation` + `accessible-animation` + `svg-animation`
> 3. **Hero** → `design-taste-frontend` (tech kind → shader/3D **boleh**) + `top-design`
> 4. **Video/ilustrasi terpisah** → `lemo-opuscar` + `illustration-*`

---

## 4. Plan implementasi yang aku usulkan

### Phase 1 — Audit dulu (aman, tidak ubah apa yang ada)

```bash
# 1. scanner AI-tell di source
node ~/.agents/skills/avoid-ai-design/scripts/detect.mjs web/src --json > audit.json

# 2. catat temuan
```

Deliverable: daftar tell per file + severity. Tidak ada perubahan kode.

### Phase 2 — Landing `/` : satu dealt moment + hero yang benar

Pakai `design-taste-frontend` flow (deal → palette → layout → build → gate):
--kind `software`, category "AI gateway", primary "Start a free trial"

- Tambah **satu** scene WebGL di hero (gateway metaphor: node → node → node, paket data flowing).
  Ini yang diizinkan rule 8 karena kind = software/technical.
- Geser `landing-animate-fade-up` per-section (yang sekarang generic) → satu orchestrated entrance.
- Pakai `scrolling-icons` yang sudah ada sebagai dealt moment, bukan dekorasi random.

### Phase 3 — Micro-interaction & 60fps

- Card di features/stats: hover lift 2px + shadow shift (rule 5).
- `hover:scale-[1.02]` yang sekarang dipakai → ganti ke lift (lebih subtle, bukan "tilt").
- Table row enter, drawer, toast: audit transform vs layout property.

### Phase 4 — Reduced-motion audit

Pastikan 8 blok existing tetap sinkron dengan skill `accessible-animation` (tiered, bukan all-or-nothing).

### Phase 5 — Video/ilustrasi (opsional, terpisah dari app)

`lemo-opuscar` → film explainer "cara kerja gateway" 45–60 detik. Deliverable MP4, bukan UI.

---

## 5. Yang perlu diputuskan sebelum jalan

1. **GSAP atau `motion`?** `motion` sudah terpasang & dipakai. GSAP perlu `bun add gsap`. Rekomendasi: **pakai `motion` saja** — satu motion engine, tidak duplikasi. (`gsap-scrolltrigger` cuma kalau butuh scroll-pinning yang GSAP-only.)
2. **WebGL di hero — ya atau tidak?** Butuh `bun add three` (~600KB gzip kalau tidak tree-shake). Alternatif: CSS/SVG animation (0 dep). Rekomendasi: **mulai dari SVG** dulu (cheap, cepat, `svg-animation` + `connection-line` yang sudah ada), WebGL kalau hero terasa datar.
3. **Anime di mana?** Kalau niatnya ada **anime/cartoon di web** — jangan di dashboard. Yang masuk akal: **landing `/` hero** dengan ilustrasi anime style (`illustration-*` SVG) ATAU **video explainer** (`lemo-opuscar`). Aku perlu tahu maksudnya.
