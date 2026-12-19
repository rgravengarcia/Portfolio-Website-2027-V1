# Design Rules — Raven Garcia Portfolio (V2)

Direction: Tactile Editorial Print (Risograph / Analog Zine). Secondary pages prioritize scannable facts over visuals; the homepage carries the visual storytelling.

## 1. Palette & Surfaces
- Grounds: warm paper (`--color-paper: #f3ebda`), parchment (`#e9dec6`), kraft (`#dfd0b3`), cream surface (`#faf4e6`). Never use sterile `#ffffff` backgrounds.
- Ink: textured charcoal (`--color-ink: #1f1d1a`), soft ink (`#35312c`), muted ink (`#5a544b`). Never use flat `#000000`.
- Limited-ink accents: vermilion (`#d94426`), cobalt (`#2b4c8c`), forest (`#2b543e`), mustard (`#e0ad34`). Use one primary accent per block.
- Borders & shadows: `1.5px–2px solid var(--color-ink)` with hard print offset shadows (`3px`, `5px`, `8px`) and `2px` radius.

## 2. Typography Hierarchy
- Poster headings (`h1`, `h2`): `Archivo Black`, uppercase, tight line-height (`1.02–1.06`).
- Subheadings (`h3`, `h4`): `Fraunces` bold (`1.12–1.22` line-height).
- Body copy: `Plus Jakarta Sans` (`1.03rem`, line-height `1.65`, max measure `48rem`).
- Metadata, eyebrows, badges, buttons: `IBM Plex Mono`, uppercase, tracked (`0.04–0.09em`).

## 3. Mobile-First & Spacing Rules
- Breakpoints: Mobile `< 640px`, Tablet `640px–1024px`, Desktop `> 1024px`.
- Touch ergonomics: minimum `44px–46px` tap height on all buttons, nav links, and form controls.
- Grids & tables: stack `.grid-2` below `720px`, `.grid-3` below `900px`, and `.doc-layout` sticky TOC below `920px`.
- Media & diagrams: `max-width: 100%`, responsive SVG/text or horizontal scroll wrapper so nothing requires pinch-to-zoom.
- Breathing room: section padding `clamp(3.25rem, 6.5vw, 5.25rem)`; container side padding `clamp(1.15rem, 4vw, 2.5rem)`.

## 4. Motion & Reading Focus
- Focus rule: if the visitor is trying to read, nothing nearby should keep moving.
- Secondary pages (`/about`, `/credentials-kit`, `/how-i-work`, `/becoming-ai-native`, `/contact`): zero decorative animations, zero new hero gimmicks.
- Interactions: crisp, restrained hover shifts on buttons/cards only; visible `3px` vermilion `:focus-visible` outlines; full `prefers-reduced-motion: reduce` compliance.

## 5. Hard Anti-Patterns (Never Ship)
- No em dashes (`—`) or double hyphens (`--`) in copy.
- No SaaS gradients, glassmorphism, neon glows, soft blurred drop shadows, or spinning icons.
- No decorative bullet emojis, no masking-tape overlays, and no fabricated metrics or claims.
- Never alter `src/pages/index.astro` or `src/pages/secret-portal.astro` when updating secondary pages.
