# Schaid Brand Color Specification

**Document:** `brand-color-spec.md`  
**Product:** Schaid  
**Category:** School ERP & Academic Management Platform  
**Version:** 1.0  
**Status:** Initial Brand Specification

---

## 1. Purpose

This document defines the official color system for Schaid.

The objective is to establish a consistent visual identity that communicates:

- **Trust:** Institutional credibility and reliability.
- **Authority:** Professional academic and administrative presence.
- **Innovation:** Modern technology and forward-thinking education.
- **Clarity:** Clean, accessible and understandable interfaces.
- **Scalability:** A reusable color system across all application modules.

All Schaid interfaces must follow this specification.

No individual page or module should introduce unrelated colors or redefine existing brand tokens without design-system approval.

## 2. Brand Color Philosophy

Schaid uses an institutional navy, electric blue and cool neutral color system.

The visual identity should be professional, minimal, modern and functional.

### Primary brand colors

| Color | Hex | Purpose |
|---|---|---|
| Institutional Navy | `#0B1B3A` | Trust, authority and institutional identity |
| Electric Blue | `#0866F5` | Innovation, interaction and primary actions |
| Academic Blue | `#174A91` | Secondary brand emphasis |
| Soft Blue | `#EAF2FF` | Highlights and selected states |

### Design principles

1. Neutral colors should dominate the interface.
2. Navy establishes institutional identity.
3. Electric blue identifies interactive elements.
4. Soft blue supports visual hierarchy.
5. Status colors must communicate meaning, not decoration.
6. Gradients should not be used as a default styling technique.
7. Colors must maintain sufficient contrast and readability.

## 3. Brand Color Palette

### 3.1 Primary Brand Scale

| Token | Hex | Intended Usage |
|---|---|---|
| `brand-950` | `#07142E` | Deep backgrounds and strongest navy |
| `brand-900` | `#0B1B3A` | Primary institutional color |
| `brand-800` | `#102B55` | Dark surfaces and hover states |
| `brand-700` | `#174A91` | Secondary brand emphasis |
| `brand-600` | `#0866F5` | Primary interactive color |
| `brand-500` | `#2678F8` | Secondary interactive emphasis |
| `brand-400` | `#5B9BFF` | Light interactive elements |
| `brand-300` | `#91BCFF` | Focus rings and decorative accents |
| `brand-200` | `#C5DBFF` | Subtle borders and highlights |
| `brand-100` | `#EAF2FF` | Selected and highlighted surfaces |
| `brand-50` | `#F5F8FF` | Very light brand-tinted backgrounds |

### 3.2 Neutral Color Scale

Neutral colors provide the foundation for layouts, text, borders, cards and application surfaces.

| Token | Hex | Intended Usage |
|---|---|---|
| `neutral-950` | `#101828` | Primary text |
| `neutral-900` | `#182230` | Headings |
| `neutral-800` | `#27364A` | Secondary headings |
| `neutral-700` | `#475467` | Body text |
| `neutral-600` | `#667085` | Supporting text |
| `neutral-500` | `#98A2B3` | Muted text |
| `neutral-400` | `#D0D5DD` | Input borders |
| `neutral-300` | `#E4E7EC` | Standard borders |
| `neutral-200` | `#EAECF0` | Subtle dividers |
| `neutral-100` | `#F2F4F7` | Secondary backgrounds |
| `neutral-50` | `#F9FAFB` | Main application background |
| `white` | `#FFFFFF` | Cards and primary surfaces |

## 4. Semantic Color Tokens

Components must use semantic tokens instead of directly referencing palette values.

Semantic tokens describe the purpose of a color and make future theme changes easier.

### 4.1 Primary Actions

| Token | Value | Usage |
|---|---|---|
| `color-primary` | `#0866F5` | Primary buttons and links |
| `color-primary-hover` | `#0756D8` | Hover state |
| `color-primary-active` | `#0647B7` | Pressed state |
| `color-primary-subtle` | `#EAF2FF` | Selected backgrounds |
| `color-primary-foreground` | `#FFFFFF` | Text on primary buttons |

### 4.2 Backgrounds and Surfaces

| Token | Value | Usage |
|---|---|---|
| `color-background` | `#F9FAFB` | Main page background |
| `color-surface` | `#FFFFFF` | Cards and panels |
| `color-surface-secondary` | `#F2F4F7` | Secondary surfaces |
| `color-surface-tertiary` | `#EAF2FF` | Brand-tinted surfaces |
| `color-overlay` | `#07142E` | Modal overlay with appropriate transparency |

### 4.3 Text Colors

| Token | Value | Usage |
|---|---|---|
| `color-text` | `#101828` | Primary text |
| `color-text-heading` | `#101828` | Page and section headings |
| `color-text-secondary` | `#475467` | Supporting content |
| `color-text-muted` | `#667085` | Descriptions and metadata |
| `color-text-disabled` | `#98A2B3` | Disabled text |
| `color-text-inverse` | `#FFFFFF` | Text on dark surfaces |

### 4.4 Borders and Interaction

| Token | Value | Usage |
|---|---|---|
| `color-border` | `#E4E7EC` | Standard borders |
| `color-border-subtle` | `#EAECF0` | Subtle dividers |
| `color-border-strong` | `#D0D5DD` | Emphasized borders |
| `color-input-border` | `#D0D5DD` | Input outlines |
| `color-focus-ring` | `#91BCFF` | Keyboard focus |
| `color-disabled` | `#F2F4F7` | Disabled component surfaces |

## 5. Status Colors

Status colors must be consistent throughout the platform.

They should communicate operational states such as successful submissions, pending approvals, failed operations and informational updates.

| Status | Main Color | Background | Foreground |
|---|---|---|---|
| Success | `#16A34A` | `#DCFCE7` | `#166534` |
| Warning | `#D97706` | `#FEF3C7` | `#92400E` |
| Error | `#DC2626` | `#FEE2E2` | `#991B1B` |
| Information | `#2563EB` | `#DBEAFE` | `#1E40AF` |

### Usage examples

**Success**
- Assignment submitted successfully.
- Student enrollment completed.
- Payment or operation confirmed.

**Warning**
- Assignment deadline approaching.
- Pending approval.
- Low attendance threshold.

**Error**
- Failed submission.
- Invalid form information.
- Unauthorized operation.

**Information**
- New announcement.
- Upcoming academic event.
- General system update.

Status must never be communicated using color alone. Include meaningful text or an appropriate icon.

## 6. Color Distribution

Schaid should follow the 60–30–10 visual balance principle.

| Distribution | Color Category | Usage |
|---|---|---|
| 60% | Neutral | Backgrounds, content surfaces and whitespace |
| 30% | Institutional Navy | Navigation, major headings and structural elements |
| 10% | Electric Blue | Primary actions, links and active states |

These percentages are directional design guidance, not strict measurements.

Avoid using electric blue for every heading, icon or decorative element.

## 7. Application-Wide Color Guidelines

### 7.1 Navigation

**Sidebar**
- Background: `brand-900`
- Primary text: `#FFFFFF`
- Secondary text: `#C5DBFF`
- Active background: `brand-800`
- Active indicator: `brand-400`
- Hover background: `brand-800`

**Top Navigation**
- Background: `#FFFFFF`
- Text: `neutral-900`
- Borders: `neutral-300`
- Interactive icons: `neutral-700`

### 7.2 Buttons

**Primary Button**
- Background: `brand-600`
- Text: `#FFFFFF`
- Hover: `#0756D8`
- Active: `#0647B7`

**Secondary Button**
- Background: `brand-100`
- Text: `brand-900`
- Hover: `brand-200`

**Outline Button**
- Background: transparent
- Text: `brand-700`
- Border: `neutral-400`
- Hover: `brand-50`

**Destructive Button**
- Background: `#DC2626`
- Text: `#FFFFFF`

### 7.3 Forms and Inputs

- Input background: `#FFFFFF`
- Input text: `neutral-950`
- Placeholder: `neutral-500`
- Border: `neutral-400`
- Focus border: `brand-600`
- Focus ring: `brand-300`
- Error border: `#DC2626`
- Disabled background: `neutral-100`

### 7.4 Cards and Tables

**Cards**
- Background: `#FFFFFF`
- Border: `neutral-300`
- Heading: `neutral-950`
- Supporting text: `neutral-600`

**Tables**
- Header