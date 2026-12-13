# Design system and product-specific frontend craft

**Use before and throughout interface work.** Adapted from frontend-design, UI UX Pro Max, Impeccable, beautiful-shadows, and uploaded BuildWithOmar guidance.

## Start with a visual thesis, not components
1. Read the approved product spec, user journey, brand assets, target device, and accessibility requirements.
2. Inspect `assets/brand/catercube-logo.png` and `catercube-icon.png`. Preserve geometry/clear space; use provided originals and prepare derived size formats only as needed.
3. Draft a compact design plan before screens: named color tokens, type family/scale, spacing/radius/elevation/motion, information hierarchy, layout, icon/image direction, and one specific memorable visual idea. State what choices make it specific to CaterCube rather than generic booking UI. Do not treat the attached logo palette as exhaustive brand tokens.
4. Compare the proposal against subject matter and known AI defaults; revise formulaic choices. Lock an initial token source of truth (web CSS variables/native token module) before feature UI, with semantic roles and accessible variants. Record owner sign-off if brand direction is a meaningful open decision.

## Craft rules
- Use real, domain-authentic terms: event, guests, menu, caterer, dietary needs, serving team, event stage. Avoid fake marketing claims, fake vendors or filler copy.
- Typography carries product character. Pick legible fonts and deliberate type scale; avoid default font/gradient headline clichés. Preserve readable line lengths, contrast, and font scaling.
- Structure communicates intent. Use hierarchy and grouping that supports the booking journey; no decorative badges, random numbered labels, generic eyebrow labels, or repeated cards without reason.
- Choose one or two memorable content moments (for example, a trustworthy food/menu or event-service visual) and keep the utility chrome calm. Do not hide key actions in visual ornament.
- Use semantic, composable UI primitives and design tokens, consistent spacing, and clear focus/pressed/disabled states. Avoid one arbitrary radius, shadow, or palette pasted onto every layer.
- Shadows are subtle structural elevation, not decoration: a quiet compact/elevated/strong hierarchy, neutral tone, one strength per component state, with borders where needed. Do not stack competing shadow utilities or tinted glows.
- Product polish is visual and functional: no controls that look actionable but do nothing; provide realistic data only as obvious synthetic fixtures.

## Minimum deliverable
A living design direction/tokens note, relevant code token file, screen/flow implementation, and rendered review evidence where available. The design system must reflect owner-approved palette/type rather than hardcoding a sample recommendation into every view.