Read the complete Research Management PRD.md and inspect the existing Schaid codebase.

**Do not start implementing new features yet.**

Your first task is to conduct a comprehensive audit of the existing Research Management module.

Specifically:

1. Inspect all existing pages, components, routes, services, API endpoints and database models.
2. Identify every visible button, dropdown, tab, form, link, menu and other interactive element.
3. Test whether each control performs its intended action.
4. Identify buttons that have no handlers, incorrect handlers, missing backend connections or incomplete implementations.
5. Identify existing features that can be reused.
6. Identify duplicated functionality and architectural problems.
7. Check whether existing research data is correctly persisted.
8. Check authorization and institution-level data isolation.

Produce the four audit documents specified in the PRD.

For each broken button, document its location, expected behaviour, actual behaviour, root cause and recommended fix.

Then provide a prioritized implementation plan.

Do not replace working functionality, introduce duplicate models or modify unrelated modules.

Wait for the audit and implementation plan to be reviewed before proceeding with feature implementation.