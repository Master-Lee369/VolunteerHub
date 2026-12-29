---
name: "VolunteerHub Royal Blue & Glass"
description: "Rich deep-navy to royal-blue gradient design system with frosted pill navigation, glass cards, crisp white/pale-blue light cards, and bold condensed Oswald display headlines. Zero pure black."
---

## Overview

VolunteerHub is an Event Volunteer Recruitment and Management platform built for high-energy community action. The visual language pairs a **rich blue gradient**—deep navy (`#07122E`) flowing into royal blue (`#0B2A6F`) with radiant `#1D4ED8` to `#38BDF8` hero and corner glows—with crisp white (`#FFFFFF`) as the second colour. Pure black (`#000000`) is never used anywhere.

Headlines channel bold, condensed, uppercase `Oswald` 700 display typography inspired by Partiful, paired with clean `Inter` body text and generous `20px–28px` rounded corners.

## Colors

- **Backgrounds:** Rich blue gradient from deep navy (`#07122E`) at the top through royal blue (`#0B2A6F`), with soft glowing `#1D4ED8` to `#38BDF8` radial light behind hero sections and bottom corners. Alternating dark sections use `#07122E` and `#0B2A6F`.
- **Two Card Surfaces:**
  1. **Glass Cards (on dark sections):** Translucent white 8% fill (`rgba(255,255,255,0.08)`), 1px white 15% border (`rgba(255,255,255,0.15)`), and soft backdrop blur.
  2. **Light Cards (event cards, forms, tables):** Crisp white (`#FFFFFF`) or pale-blue gradient (`#EAF4FF` to `#BFE0F5`) with deep navy (`#0B1D4D`) text and soft shadow so key content pops against the blue.
- **Navbar:** Floating frosted pill (`#C9D6EA` at 90% opacity with backdrop blur), dark navy (`#07122E`) text, `28px` rounded corners, a dark navy pill CTA (`#0B1D4D` with white text), a white pill action, and a round white search button.
- **Buttons:** Primary = solid white pill (`#FFFFFF`) with `#07122E` text. Secondary = dark navy pill (`#0B1D4D`) with white text, or white outline pill (`border-white/30 text-white`).
- **Accents & Text:** Electric blue (`#3B82F6`) and sky (`#38BDF8`) for links, icons, active tabs, and progress bars. Text is `#FFFFFF` on dark, `#0B1D4D` on light cards, with `#9FB0D6` secondary on dark and `#5B6B8C` secondary on light.
- **Status Pills:** On light cards: Reviewing `#1D4ED8` on `#DBEAFE`, Shortlisted `#6D28D9` on `#EDE9FE`, Accepted `#15803D` on `#DCFCE7`, Rejected `#B91C1C` on `#FEE2E2`. On dark: brighter text on 20% tinted backgrounds.

```yaml
colors:
  surface-deep: "#07122E"
  surface: "#0B2A6F"
  navy-card: "#0B1D4D"
  on-surface: "#FFFFFF"
  on-surface-variant: "#9FB0D6"
  primary: "#3B82F6"
  primary-deep: "#1D4ED8"
  sky-accent: "#38BDF8"
  cta-white: "#FFFFFF"
  on-cta-white: "#07122E"
  nav-pill: "#C9D6EA"
  light-card: "#FFFFFF"
  light-blue-start: "#EAF4FF"
  light-blue-end: "#BFE0F5"
  on-light: "#0B1D4D"
  on-light-variant: "#5B6B8C"
  pill-reviewing-bg: "#DBEAFE"
  pill-reviewing-text: "#1D4ED8"
  pill-shortlisted-bg: "#EDE9FE"
  pill-shortlisted-text: "#6D28D9"
  pill-accepted-bg: "#DCFCE7"
  pill-accepted-text: "#15803D"
  pill-rejected-bg: "#FEE2E2"
  pill-rejected-text: "#B91C1C"
```

## Typography

- **Headlines (`Oswald` 700, uppercase, tight tracking):** Used for all main page titles, hero headlines, and section headers for high-contrast Partiful energy.
- **Body & UI (`Inter`):** Clean, legible 13–16px body text, form labels, table rows, and metadata.
- **Monospace (`DM Mono`):** Tabular timestamps, live clocks, and reference IDs.

## Shapes & Details

- **Generous Radii:** `20px–28px` rounded corners on cards, modals, and floating navbars; full pills (`9999px`) on buttons and badges.
- **Social Details:** Round avatar chips with white borders, white iMessage-style chat bubbles with blue typing indicators, tilted photo cards, and sticker-like badges.
