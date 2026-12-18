# Spa Gamify Design System

A mobile-first design system built on an 8-point grid with a Major Third type scale and purple primary palette. Designed for colorful, fun task management in a spa environment.

---

## Foundation

### Grid System — 8pt

Every spacing value is a multiple of 8px. Use `0.5` (4px) as a half-step for tight inner padding only.

| Token | Value | Usage |
|-------|-------|-------|
| `0.5` | 4px | Tight inner gaps (icon-to-text) |
| `1` | 8px | Minimum padding, small gaps |
| `1.5` | 12px | Compact card padding, chip padding |
| `2` | 16px | Standard padding, section gaps |
| `3` | 24px | Card body padding, generous gaps |
| `4` | 32px | Section spacing |
| `5` | 40px | Large section spacing |
| `6` | 48px | Page-level spacing |

### Type Scale — Major Third (1.25x), base 16px

| Token | Size | Line Height | Usage |
|-------|------|-------------|-------|
| `xs` | 10px (0.625rem) | 16px | Captions, fine print, badge counts |
| `sm` | 13px (0.8125rem) | 20px | Secondary text, labels, metadata |
| `base` | 16px (1rem) | 24px | Body text, card descriptions |
| `md` | 20px (1.25rem) | 28px | Subheadings, TopBar brand name |
| `lg` | 25px (1.5625rem) | 32px | Section titles, page headings |
| `xl` | 31px (1.9375rem) | 40px | Hero headings (use sparingly) |
| `2xl` | 39px (2.4375rem) | 48px | Splash screens only |

Font: **Inter** (400, 500, 600, 700, 800)

### Border Radius

| Token | Value | Usage |
|-------|-------|-------|
| `sm` | 8px | Tags, small badges |
| `md` / DEFAULT | 12px | Cards, buttons |
| `lg` | 16px | Large cards, modals |
| `xl` | 20px | Empty state containers |
| `full` | 9999px | Pills, avatars, progress bars |

---

## Colors

### Primary — Purple/Violet

| Shade | Hex | Usage |
|-------|-----|-------|
| 50 | `#f5f3ff` | Surface backgrounds, hover states |
| 100 | `#ede9fe` | Badge backgrounds, tag fills |
| 200 | `#ddd6fe` | Progress bar tracks, borders |
| 300 | `#c4b5fd` | Disabled borders |
| 400 | `#a78bfa` | Icons (inactive), decorative |
| 500 | `#8b5cf6` | Active indicators, gradient starts |
| 600 | `#7c3aed` | Primary buttons, active nav, links |
| 700 | `#6d28d9` | Text on light purple, high emphasis |
| 800 | `#5b21b6` | Maximum contrast text on primary-50/100 |
| 900 | `#4c1d95` | Rarely used, darkest accent |

### Accent Palettes

Each is used for task categories, time slots, or special states:

- **Coral/Orange** — `#f97316` family. Status: pending verification. Use `-700` (`#c2410c`) minimum for text on white.
- **Amber** — `#f59e0b` family. Status: in progress, Morning time slot.
- **Sky** — `#0ea5e9` family. Category: cleaning. Open tasks section.
- **Rose** — `#f43f5e` family. Category: service/client. Missed status.
- **Teal** — `#14b8a6` family. Category: setup. Anytime slot.
- **Emerald** — `#22c55e` family. Status: verified/done. Success states.

### Neutrals — Warm Gray

| Shade | Hex | Contrast on White | Usage |
|-------|-----|-------------------|-------|
| 400 | `#a8a29e` | 2.7:1 | Icons only (not text) |
| 500 | `#78716c` | 4.6:1 | Secondary text, metadata |
| 600 | `#57534e` | 7.0:1 | Descriptions, body text |
| 700 | `#44403c` | 9.7:1 | Important secondary text |
| 900 | `#1c1917` | 16.5:1 | Headings, primary text |

---

## WCAG Contrast Requirements

All text must meet **WCAG AA** (4.5:1 for normal text, 3:1 for large/bold text).

### Approved Color Pairings

| Foreground | Background | Ratio | Pass |
|------------|------------|-------|------|
| primary-800 on primary-100 | `#5b21b6` on `#ede9fe` | 7.3:1 | AA |
| primary-700 on primary-50 | `#6d28d9` on `#f5f3ff` | 6.8:1 | AA |
| orange-700 on white | `#c2410c` on `#fff` | 4.6:1 | AA |
| orange-800 on orange-100 | `#9a3412` on `#ffedd5` | 5.9:1 | AA |
| amber-800 on amber-100 | `#92400e` on `#fef3c7` | 5.8:1 | AA |
| emerald-800 on emerald-100 | `#065f46` on `#d1fae5` | 5.4:1 | AA |
| sky-800 on sky-50 | `#075985` on `#f0f9ff` | 7.1:1 | AA |
| gray-500 on white | `#78716c` on `#fff` | 4.6:1 | AA |
| gray-600 on white | `#57534e` on `#fff` | 7.0:1 | AA |

### Forbidden Pairings

| Foreground | Background | Ratio | Issue |
|------------|------------|-------|-------|
| gray-400 on white | `#a8a29e` on `#fff` | 2.7:1 | Fails AA — use gray-500+ |
| orange-500 on white | `#f97316` on `#fff` | 3.0:1 | Fails AA for small text |
| coral-600 on coral-100 | `#ea580c` on `#ffedd5` | 3.4:1 | Borderline — use -700/-800 |

---

## Component Patterns

### Status Icons

Each task status uses a unique icon shape AND color — never the same icon for multiple states:

| Status | Icon Shape | Colors |
|--------|-----------|--------|
| Open | Empty circle | `bg-primary-50 border-primary-200`, icon `text-primary-400` |
| In Progress (claimed+started) | Clock with hands | `bg-amber-50 border-amber-200`, icon `text-amber-600` |
| Needs Review (pending_verification) | Circle with exclamation | `bg-orange-50 border-orange-200`, icon `text-orange-600` |
| Verified/Done | Checkmark | `bg-emerald-50 border-emerald-200`, icon `text-emerald-600` |
| Missed | X mark | `bg-rose-50 border-rose-200`, icon `text-rose-600` |

Icon container: `w-8 h-8 rounded-[10px]` with 2px border.

### Task Card

Structure:
```
[3px gradient strip — category color]
[12px padding all sides]
  [Status Icon 32x32] [Content area] [Points badge + Status pill]
```

- Top strip: `h-[3px]` gradient from `CATEGORY_STYLES[key].stripGradient`
- No left border by default; "My Tasks" section adds `border-l-[3px]`
- Verified cards: `opacity-70`, title has `line-through text-gray-500`
- Card: `bg-white rounded-lg shadow-card`
- Animation: `animate-fade-in`

### Category Color Mapping

Map task category names to accent keys:

| Category contains | Accent key | Strip gradient |
|-------------------|-----------|----------------|
| "clean" | `sky` | sky-400 → blue-500 |
| "inventory", "stock", "operation" | `amber` | amber-400 → orange-500 |
| "service", "client" | `rose` | rose-400 → pink-500 |
| "setup", "prep" | `teal` | teal-400 → emerald-500 |
| "training", "learn" | `purple` | purple-400 → violet-500 |
| default | `primary` | primary-500 → violet-600 |

**Important**: Always use the static `CATEGORY_STYLES` map with pre-defined classes. Never interpolate Tailwind class names dynamically (`text-${color}-700` won't compile).

### Points Badge

```
text-xs font-extrabold text-primary-800 bg-primary-100 px-2 py-0.5 rounded-lg
```

Contrast: 7.3:1 (primary-800 on primary-100).

### Status Pill

```
text-[10px] leading-tight px-2 py-0.5 rounded-md font-bold
```

All pairings use `-800` text on `-100` background for AA compliance.

### Section Headers

```
[8px dot — color] [Bold label — sentence case] [right-aligned count]
```

- My Tasks: dot `bg-primary-500`, label `text-primary-800`
- Open Tasks: dot `bg-sky-500`, label `text-sky-800`
- Team Activity: dot `bg-gray-400`, label `text-gray-600`
- No uppercase. No letter-spacing. `text-sm font-bold`.

### Filter Chips

```
flex-shrink-0 px-3 py-1.5 rounded-full text-sm font-semibold
```

- Active: `bg-gradient-to-r from-primary-500 to-violet-600 text-white`
- Inactive: `bg-white text-gray-600 border border-gray-200`

### Action Buttons

Full-width, `py-2.5 rounded-lg text-sm font-bold`. Use category gradient or:
- Start: category `btnGradient`
- Complete/All Done: `from-emerald-500 to-green-600`
- Verify: `from-primary-500 to-violet-600`
- Disabled state: `opacity-50`
- Press feedback: `active:scale-[0.98]`

---

## Shell Components

### AppShell Background

```
bg-gradient-to-br from-purple-50/60 via-violet-50/40 to-fuchsia-50/20
```

Warm purple tint that unifies all page content.

### TopBar

- Glass effect: `glass` utility (white 85% opacity + blur)
- Logo: SVG icon (purple gradient square with spa motif) + "Spa Gamify" in `font-extrabold text-md`
- Avatar: `w-7 h-7` circle, `bg-gradient-to-br from-primary-400 to-primary-600`
- Points: `text-sm font-bold text-primary-700`
- Admin pill: `bg-primary-100 text-primary-700 rounded-full`

### BottomNav

- SVG stroke icons (22x22), not emojis
- Active: `text-primary-600 font-semibold` + 4px purple dot below
- Inactive: `text-gray-400`
- Background: `bg-white/95 backdrop-blur-md`
- Safe area padding: `pb-safe`

---

## Animations

| Name | Duration | Effect |
|------|----------|--------|
| `fade-in` | 0.3s ease-out | translateY(8px) → 0, opacity 0 → 1 |
| `slide-up` | 0.4s ease-out | translateY(16px) → 0 |
| `scale-in` | 0.2s ease-out | scale(0.95) → 1 |
| `progress-fill` | 0.8s ease-out | width 0% → var(--progress-width) |

Use `.stagger-1` through `.stagger-5` for sequential list entry (50ms increments).

---

## Shadows

| Token | Usage |
|-------|-------|
| `shadow-card` | Default card elevation |
| `shadow-card-hover` | Card hover/active state |
| `shadow-glow` | Purple glow for focused/active primary elements |
| `shadow-sm` | Button resting state |

---

## Do's and Don'ts

**Do:**
- Use static class maps (CATEGORY_STYLES) for category-based colors
- Use `-800` text on `-100` backgrounds for all colored pills/badges
- Use `-500` minimum for gray text (never -400 for readable text)
- Use `-700` minimum for orange/coral text on white
- Include status icon differentiation (unique shape per state)
- Follow 8pt grid for all spacing values
- Use Inter font at all weights

**Don't:**
- Interpolate Tailwind classes dynamically (`text-${color}-700`)
- Use gray-400 for text (only for icons/decorative)
- Use orange-500/coral-500 for text on white backgrounds
- Mix green and purple in the same view
- Use emojis for navigation icons
- Use uppercase + letter-spacing for section headers
