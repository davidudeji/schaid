---
name: ui-ux-pro-max
description: Design, build, review, and improve UI/UX for web, mobile, and desktop interfaces using searchable design-system recommendations, accessibility guidance, and stack-specific patterns.
---

# UI UX Pro Max

Use this skill for interface design and implementation, design systems, responsive layout, accessibility, interaction, typography, color, charts, and UI reviews.

## Workflow

1. Read [the installed UI UX Pro Max prompt](../../prompts/ui-ux-pro-max.prompt.md) for the full workflow, query contract, quick references, and platform guidance.
2. For recommendations, use the bundled local search data and script at `../../prompts/ui-ux-pro-max/`. On Windows, run `python .github/prompts/ui-ux-pro-max/scripts/search.py "<product type> <industry> <keywords>" --design-system -p "<project name>"` from the workspace root.
3. Apply relevant results to the existing product and its established constraints. Treat generated recommendations as guidance, not a reason to replace an approved brand or invent product behavior.
4. Verify responsive behavior, keyboard access, visible focus, contrast, reduced motion, and long-text reflow for the changed interface.

## Prerequisites

The bundled search scripts require Python 3 and use only the standard library. If Python is unavailable, do not install it; ask the user to install Python 3 or continue using the installed prompt's quick references without CLI searches.
