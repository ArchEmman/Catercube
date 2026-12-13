# Brand-specific anti-template design review (Unvibe adaptation)

**Source:** owner-uploaded `docs/product/originals/AI-Design-Kit-Unvibe.pdf`, by Koladele Olaitan / @publikphigor. Adapted from the Unvibe website/app design rules and finishing checklist (pp. 3–7, 11–14) for CaterCube's React Native application. The flyer-carousel workflow is not relevant to app UI. This is a project-specific summary, not a verbatim reproduction.

Use with `design-system-and-frontend.md`, `visual-review-and-anti-slop.md`, `responsive-and-accessible-ui.md`, `interaction-and-motion.md`, and `security-and-privacy.md`. The owner's product brief and approved brand decisions outrank generic prescriptions.

## CaterCube quality thesis
A CaterCube screen should make the next catering decision or service task obvious, with the calm precision of an event plan—not resemble a generic SaaS dashboard or an engineering sandbox. Distinction comes from event/menu/service content and the cube mark, not decorative chrome.

## Design checks
- Start from the actual user task and the current app journey. Give each screen one clear job, visible location/navigation, a strong information hierarchy, useful states, and a clear return path.
- Preserve the owner-provided monochrome logo and existing semantic brand tokens unless the owner approves a brand change. Do not blindly impose the source guide's cool-palette rule over the approved CaterCube identity; do remove oversized warm warning surfaces when they are not needed for safety. Use a restrained action accent, not color everywhere.
- Avoid generic AI-template tells where they add no product value: tiny all-caps eyebrow headings, middot/separator badge rows, decorative numbers, gradients/glow, emoji-as-icons, random badges, identical card grids, repeated divider lines, ornamental shadows, and hype/filler copy. Prefer useful grouping, spacing, task labels, real product information, and one purposeful visual anchor.
- Choose and explain a legible typeface suited to mobile operations; avoid defaulting automatically to a common template font. Bundle fonts locally if used; never rely on a network font at runtime. Keep text scalable and comfortable at Android accessibility sizes.
- Calculate contrast rather than eyeballing it: WCAG AA 4.5:1 for normal text, 3:1 for large text and meaningful UI boundaries/focus indicators. Do not use color alone to communicate status.
- Native controls need visible pressed, disabled, loading and focus feedback, at least 44 dp touch targets, safe-area handling, and reduced-motion behavior. Motion must explain state or orientation, stay short and interruptible, and never block input.
- No fake reviews, vendors, customer proof, prices, event commitments, or completion states. Reuse existing fixtures only, and keep them clearly synthetic. A local action must be described as a simulation, not server-confirmed success.
- Keep a concise but unmistakable demo disclosure. The visual redesign may move the role chooser and test IDs away from the everyday product surface, but must not imply real authentication, real booking, payments, or live fulfillment. Do not remove the safety boundary to make screenshots look production-ready.

## Screenshot review: current pilot chooser
Source evidence: owner-provided Android screenshot of the pilot's first screen.

1. **Blocking:** Android status-bar content visibly collides with the brand header; fix safe-area/status-bar insets and verify on a physical device.
2. **Blocking:** a floating control is clipped by the right edge and overlays the screen; keep controls within the safe area and make them reachable.
3. **Important:** the first impression is a list of synthetic identities and fixture IDs, not a CaterCube event task. Make the product journey primary; put test-role switching behind an accessible demo entry/switch-role affordance.
4. **Important:** the large yellow sandbox warning and repeated group labels dominate the information hierarchy. Replace the wall of internal/testing copy with one short first-run disclosure and a persistent, quiet Demo indicator; retain explicit synthetic-data disclosure before use.
5. **Important:** small all-caps role labels and repeated boxed rows/dividers read as scaffolding. Use the app's real task hierarchy and vary layout by content; don't replace these with new generic card grids.
6. **Polish:** review typography, logo sizing, spacing and Android back/scroll behavior at narrow widths and large text sizes.

For each substantial screen, inspect an actual render, report exact element + severity + evidence + concrete fix, and verify the fix. A screenshot-only review cannot establish touch behavior, safe-area correctness, offline behavior, or accessibility; test those separately.
