---
name: GenAI Core
colors:
  surface: '#051424'
  surface-dim: '#051424'
  surface-bright: '#2c3a4c'
  surface-container-lowest: '#010f1f'
  surface-container-low: '#0d1c2d'
  surface-container: '#122131'
  surface-container-high: '#1c2b3c'
  surface-container-highest: '#273647'
  on-surface: '#d4e4fa'
  on-surface-variant: '#c7c4d8'
  inverse-surface: '#d4e4fa'
  inverse-on-surface: '#233143'
  outline: '#918fa1'
  outline-variant: '#464555'
  surface-tint: '#c3c0ff'
  primary: '#c3c0ff'
  on-primary: '#1d00a5'
  primary-container: '#4f46e5'
  on-primary-container: '#dad7ff'
  inverse-primary: '#4d44e3'
  secondary: '#bec6e0'
  on-secondary: '#283044'
  secondary-container: '#3f465c'
  on-secondary-container: '#adb4ce'
  tertiary: '#ffb695'
  on-tertiary: '#571f00'
  tertiary-container: '#a44100'
  on-tertiary-container: '#ffd2be'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#e2dfff'
  primary-fixed-dim: '#c3c0ff'
  on-primary-fixed: '#0f0069'
  on-primary-fixed-variant: '#3323cc'
  secondary-fixed: '#dae2fd'
  secondary-fixed-dim: '#bec6e0'
  on-secondary-fixed: '#131b2e'
  on-secondary-fixed-variant: '#3f465c'
  tertiary-fixed: '#ffdbcc'
  tertiary-fixed-dim: '#ffb695'
  on-tertiary-fixed: '#351000'
  on-tertiary-fixed-variant: '#7b2f00'
  background: '#051424'
  on-background: '#d4e4fa'
  surface-variant: '#273647'
typography:
  display:
    fontFamily: Geist
    fontSize: 48px
    fontWeight: '600'
    lineHeight: '1.1'
    letterSpacing: -0.04em
  headline-lg:
    fontFamily: Geist
    fontSize: 32px
    fontWeight: '600'
    lineHeight: '1.2'
    letterSpacing: -0.03em
  headline-lg-mobile:
    fontFamily: Geist
    fontSize: 24px
    fontWeight: '600'
    lineHeight: '1.2'
  headline-md:
    fontFamily: Geist
    fontSize: 20px
    fontWeight: '500'
    lineHeight: '1.4'
  body-lg:
    fontFamily: Geist
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.6'
  body-sm:
    fontFamily: Geist
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.5'
  label-md:
    fontFamily: Geist
    fontSize: 12px
    fontWeight: '500'
    lineHeight: '1'
    letterSpacing: 0.02em
  code:
    fontFamily: jetbrainsMono
    fontSize: 13px
    fontWeight: '400'
    lineHeight: '1.6'
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 4px
  xs: 0.25rem
  sm: 0.5rem
  md: 1rem
  lg: 1.5rem
  xl: 2rem
  container-max: 1280px
  gutter: 24px
---

## Brand & Style

The design system is engineered for a high-performance generative AI platform. It balances the cutting-edge nature of artificial intelligence with the reliability of enterprise-grade software. The brand personality is **technical, precise, and understated**, allowing the AI-generated content to remain the focal point.

The aesthetic follows a **High-Contrast Minimalism** approach, drawing heavy influence from modern developer-centric tools. It prioritizes clarity through generous negative space, rigorous typography, and a "function over flourish" philosophy. Interfaces should feel lightweight but sturdy, utilizing crisp borders and subtle monochromatic depth rather than heavy decorative elements.

## Colors

The palette is anchored by a high-contrast foundation. While the primary action color is a vibrant **Deep Indigo**, the vast majority of the interface relies on a strict grayscale scale to maintain a professional, focused atmosphere.

- **Primary:** Used sparingly for critical actions, active states, and focus indicators.
- **Surface & Background:** In dark mode, "Rich Obsidian" provides the base, with "Slate" used for secondary containers to create perceived depth. In light mode, pure white is used for the primary canvas with "Subtle Gray" for sidebars and utility areas.
- **Status Colors:** These are utility-first. Use high-chroma versions for small indicators (dots/icons) and low-opacity washes for badge backgrounds to ensure they don't distract from the primary content.

## Typography

This design system utilizes **Geist** for its systematic, technical legibility. The typographic hierarchy is built on a tight scale to maximize information density without sacrificing readability.

- **Headlines:** Use tighter letter-spacing and heavier weights to create a strong visual anchor. 
- **Body Text:** Optimized for long-form reading of AI outputs and documentation.
- **Monospace:** JetBrains Mono is integrated for code snippets, prompt variables, and technical metadata.
- **Accessibility:** For mobile views, large headlines scale down significantly to prevent awkward word breaks in narrow viewports.

## Layout & Spacing

The layout is governed by a **12-column fluid grid** for desktop and a **single-column stack** for mobile. We use an 8px-based spatial system, but allow for 4px increments (half-steps) for fine-grained UI elements like icons and labels.

- **Desktop:** 12 columns, 24px gutters, and flexible margins (minimum 40px).
- **Tablet:** 8 columns, 16px gutters, 24px margins.
- **Mobile:** 4 columns, 16px gutters, 16px margins.
- **Density:** Sidebars and utility panels should use "Compact" spacing (sm/md), while main content areas use "Default" spacing (lg/xl) to provide breathing room for complex data.

## Elevation & Depth

This design system eschews traditional shadows in favor of **Tonal Layering and Border Definition**. Depth is communicated through:

1.  **Border Contrast:** Elements are separated by 1px solid borders (`border-light` or `border-dark`). In dark mode, borders are slightly lighter than the background; in light mode, they are slightly darker.
2.  **Surface Tiers:** Background is Level 0. Cards and Modals are Level 1 (a step lighter/darker depending on theme). Hover states are Level 2.
3.  **Subtle Glows:** For the primary indigo button and active AI states, a soft, low-opacity outer glow using the primary color may be used to simulate a "digital energy."

## Shapes

The shape language is **structured and geometric**. 
- Standard components (buttons, inputs) utilize a **0.5rem (8px)** radius to feel modern and approachable but still professional.
- Larger containers like cards or main dashboard sections use **1rem (16px)** to create a clear container hierarchy.
- Interactive elements like search bars or tags may occasionally use "Pill" shapes to differentiate them from functional inputs.

## Components

### Buttons
- **Primary:** Solid Indigo background with white text. High-contrast.
- **Secondary:** Transparent background with a 1px border. 
- **Ghost:** No background or border until hover. Used for low-priority utility actions.

### Status Badges
Badges are small, semi-rounded (4px) elements. They should use a subtle background (10% opacity of the status color) and a high-contrast foreground text/icon color. 
- *Processing:* Blue with a rotating "loader" icon.
- *Completed:* Green with a checkmark.
- *Failed:* Red with an alert icon.
- *Pending:* Amber with a clock icon.

### Input Fields
Inputs should be minimalist: a 1px border with a background that matches the surface color. On focus, the border transitions to the Primary Indigo, accompanied by a subtle 2px outer ring with 20% opacity.

### Cards
Cards are defined by their borders rather than shadows. In dark mode, use a "Slate" border. Use a consistent padding of `spacing.lg` for card content to maintain a premium feel.

### Lists
Lists in this design system should be "clean." Use subtle horizontal dividers and ensure a minimum touch/click target height of 40px. Hover states should use a slight background color shift.