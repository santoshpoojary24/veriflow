# VeriFlow — Design Document

> **Version:** 1.0
> **Style:** Glassmorphism · Minimalist · User-Centric
> **Targets:** Mobile + Desktop (responsive-first)

---

## Table of Contents

1. [Design Philosophy](#1-design-philosophy)
2. [Design System](#2-design-system)
3. [Page Layouts](#3-page-layouts)
4. [Component Designs](#4-component-designs)
5. [AI Assistant UX](#5-ai-assistant-ux)
6. [Accessibility & Responsiveness](#6-accessibility--responsiveness)

---

## 1. Design Philosophy

**"Clarity behind glass"** — every element floats on soft frosted glass over a calm gradient. Minimal elements, generous spacing, one clear action per screen.

**Principles:**
- 🎯 One primary action per view
- 🌫️ Depth through glass layering, not shadows alone
- 📱 Thumb-friendly on mobile, mouse-efficient on desktop
- ✨ Motion with purpose (200–300ms, ease-out)
- 🤖 AI always one tap away

---

## 2. Design System

### 2.1 Color Palette (Dark-first)

```
Background gradient : #0A0E1A → #111827   (deep navy)
Glass surface       : rgba(255,255,255,0.06)
Glass border        : rgba(255,255,255,0.12)
Primary accent      : #6366F1 → #8B5CF6   (indigo → violet gradient)
Success             : #34D399
Error               : #F87171
Warning             : #FBBF24
Text primary        : #F1F5F9
Text secondary      : #94A3B8
```

**Light mode variant:** white glass `rgba(255,255,255,0.55)` over pastel gradient.

### 2.2 Glass Morphism Recipe

```css
.glass {
  background: rgba(255, 255, 255, 0.06);
  backdrop-filter: blur(16px) saturate(160%);
  -webkit-backdrop-filter: blur(16px) saturate(160%);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 20px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.25),
              inset 0 1px 0 rgba(255, 255, 255, 0.1);
}

.glass-hover:hover {
  background: rgba(255, 255, 255, 0.1);
  transform: translateY(-2px);
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}
```

### 2.3 Typography

| Element | Font | Size | Weight |
|---|---|---|---|
| Display / H1 | Inter | 48px | 700 |
| H2 | Inter | 32px | 600 |
| H3 | Inter | 24px | 600 |
| Body | Inter | 16px | 400 |
| Small / Label | Inter | 14px | 500 |
| Caption | Inter | 12px | 400 |
| Code / OTP digits | JetBrains Mono | 32px | 600, letter-spacing 0.5em |

### 2.4 Spacing & Shape

- **Grid:** 8px base system
- **Max content width:** 1200px
- **Border radius:** 20px cards · 12px inputs · 999px buttons/pills

---

## 3. Page Layouts

### 3.1 Dashboard (Desktop)

```
┌────────────────────────────────────────────────┐
│ [Logo]  [Workspace ▼]         [🔔] [Avatar]    │ ← Glass topbar
├──────────┬─────────────────────────────────────┤
│ Overview │  ┌──────┐┌──────┐┌──────┐┌──────┐   │
│ API Keys │  │ Sent ││Verif.││ Fail ││ Rate │   │ ← Glass stat cards
│ Playgrnd │  └──────┘└──────┘└──────┘└──────┘   │
│ Logs     │  ┌──────────────────────────────┐   │
│ Webhooks │  │     Usage Chart (glass)      │   │
│ Docs     │  └──────────────────────────────┘   │
│ Settings │  ┌──────────────────────────────┐   │
│          │  │      Recent Activity         │   │
│          │  └──────────────────────────────┘   │
└──────────┴────────────────────────────[✨ AI]──┘ ← floating AI orb
```

### 3.2 Mobile Adaptations

- Sidebar → hamburger slide-in glass drawer
- Stat cards → 2×2 grid → horizontal scroll
- OTP input → full-width split boxes (52px touch targets)
- AI orb → bottom-right; expands to full-screen sheet
- Bottom glass nav bar for 5 core pages

### 3.3 Key Screens

**Login / Signup**
Centered glass card, animated gradient orbs behind, single-column form, "Continue with Google" secondary button.

**Empty Workspace (Onboarding)**
3 glass steps: `① Create workspace → ② Get API key → ③ Send first OTP`. AI assistant proactively offers walkthrough.

**API Keys Page**
Table: prefix (`vk_live_a1b2••••`), label, last-used, revoke. "New Key" modal shows full key **once** with large copy button + warning.

**Playground**
Split view — left: form (recipient, length, expiry); right: live code snippet + response panel (glass, syntax highlighted).

---

## 4. Component Designs

### 4.1 OTP Input Component

- 6 split glass boxes
- Indigo glow ring on focus
- Shake animation on error
- Green sweep fill on success
- Auto-advance, backspace-back, paste-distribute
- `autocomplete="one-time-code"` + `inputmode="numeric"`

### 4.2 Buttons

| Variant | Style |
|---|---|
| Primary | Indigo→violet gradient, white text, glass shine on hover |
| Secondary | Glass surface, subtle border |
| Danger | Glass + red tint (`rgba(248,113,113,0.15)`) |
| Ghost | Transparent, text-only |

### 4.3 Cards / Modals / Toasts

- All use base `.glass` recipe
- Modals: backdrop blur over dimmed page, scale-in (0.95 → 1)
- Toasts: top-right glass pills, auto-dismiss 4s, status-colored left border

---

## 5. AI Assistant UX ✨

| State | Behavior |
|---|---|
| **Idle** | Soft glowing glass orb (bottom-right), subtle pulse |
| **Open** | Glass chat panel — 380px desktop / full-sheet mobile |
| **Quick chips** | "🔑 Set up my API key" · "🧪 Test OTP flow" · "🐛 Debug an error" · "📦 Generate integration code" |
| **Responses** | Code blocks with copy button, step guides, "Take me there" nav buttons |
| **Tone** | Concise, friendly, developer-literate but beginner-safe |

---

## 6. Accessibility & Responsiveness

- Focus rings on all interactive elements (2px indigo outline)
- OTP inputs: full keyboard nav (arrows, backspace)
- Contrast ratio ≥ 4.5:1 (text-shadow fallback on glass)
- Reduced-motion media query support
- **Breakpoints:** `sm 640` · `md 768` · `lg 1024` · `xl 1280`

---

*End of Design Document*