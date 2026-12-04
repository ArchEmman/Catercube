# Component and design-system tooling workflow

**Use when selecting or modifying component libraries.** Based on shadcn/ui's project-aware skill. This does not assume CaterCube uses shadcn; apply only if the chosen product surface uses a compatible web React stack. Never apply shadcn web CSS/components to Expo native screens.

1. Inspect the actual repo/framework/package manager, aliases, Tailwind version, existing component primitives and design tokens before proposing code or installs.
2. Prefer existing project components, compose them for a complete use case, and use semantic tokens/variants instead of raw color classes. Keep native vs web component sets distinct.
3. Consult the current upstream component docs/API for exact selected version before using unfamiliar components. Do not guess props or import a component that is not installed.
4. Prefer accessible primitives for dialogs/sheets/forms/selects/tabs/menus/toasts/empty/loading states. Label overlays, provide keyboard focus handling, use semantic forms and associated errors, and provide fallback content for avatars/media.
5. Follow the project's existing composition conventions; keep spacing semantic/consistent; avoid brittle manual z-index overrides and custom markup when a suitable primitive exists.
6. Review every generated/registry-sourced file for import aliases, accessibility, focus behavior, tokens, license, supply-chain implications, and hidden dependencies. Run diff/dry-run before modifying existing components; no unknown registry is trusted by default.
7. Run tests and visual checks after UI library changes. Document origin/version and why the dependency is justified.

Do not automatically run third-party registry commands or install broad UI skill packs. The UI has to serve the product's approved design and platform requirements.