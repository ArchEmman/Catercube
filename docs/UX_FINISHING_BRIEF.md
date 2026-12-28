# V1 UI finishing pass — code-session implementation brief

**Prepared:** 2026-12-04 (UTC)

**Status:** researched handoff / proposed direction; not an implementation approval, design sign-off, or build authorization.

**Owner direction:** the warm cream / near-black / burnt-orange preview is materially better than the earlier purple direction. Refine that existing visual language as one coherent pass; do not revert the palette, reskin every surface orange, or introduce a generic template. Preserve V1's synthetic/local/non-binding boundaries, V1 scope gate, and core authorization.

## 1. Evidence and source-of-truth boundaries

The eight latest owner screenshots are archived in `.ux-reference-vault/reference-pack.aesgcm` (129 image files total, authenticated encrypted ZIP). Their original filenames are listed in the archive manifest and README. The images are design evidence, not production assets or proof of real-world vendors, verification, prices, or service. The owner has authorized this reference handoff; the repository is public, so the ciphertext/path is not access control.

Screenshot-to-issue mapping:

| Capture | Observed state / requested correction |
|---|---|
| `Screenshot_20261227-224340.jpg` | Tracking card: 80-guest / synthetic venue summary has no leading semantic icons; four-stage row uses square/circle marks. Preserve the legible timeline and safety brief; enrich the summary and stage state, not the safety content. |
| `Screenshot_20261227-224459.jpg` | Discovery has two existing synthetic fixtures and a clear no-real-verification/rating/booking disclosure. Keep both only if they are the existing fixtures; improve their visual hierarchy and metadata without inventing trust signals. |
| `Screenshot_20261227-233146.jpg` | Estimate already supports exact guest entry and ±1/±10 actions, with itemized rates, tax estimate, total, and non-binding copy. Keep these behaviors and exact-count entry. Improve the receipt composition and make the guest-control grouping more tactile without making it look like a payable invoice/ticket. |
| `Screenshot_20261227-233212.jpg` | Three-item bottom nav is understandable but the icons/active treatment are basic. Improve within the existing destinations and role-specific navigation. |
| `Screenshot_20261227-233334.jpg` | Dark hero's orange sunrise/stacked-lines mark is small and weakly related to catering. Replace/reposition it with a stronger catering mark; do not redraw/change the supplied CaterCube logo. |
| `Screenshot_20261227-233356.jpg` | Plan/Safety/Send/Track stage strip uses generic blocks/circle. Add one meaningful icon per stage, a connector, and readable non-color state. |
| `Screenshot_20261227-234226.jpg` | Current planner section card has a rounded leading burnt-orange stripe and numbered disc that read childish. Replace with a more deliberate active-step treatment. |
| `Screenshot_20261227-234240.jpg` | Eight-step progress is a row of plain dots. Replace with an illustrative, descriptive progress component that retains compactness and clarifies where the user is. |

Do not derive dp measurements from screenshot pixels; device scale, viewport and OS/browser chrome are not established by these captures.

## 2. Research performed and design implications

This is a focused pattern/accessibility review, not a claim that all design questions are settled or that the app has been prototyped.

- **Progress semantics:** IBM Carbon's [ProgressIndicator implementation](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/ProgressIndicator/ProgressIndicator.tsx) distinguishes complete/current/incomplete/invalid states, pairs state with icons and labels, and includes assistive status text. Borrow the semantic model, not Carbon styling or its React component. CaterCube's stages are informational in this flow unless source behavior proves they are navigable; do not make decorative milestones appear interactive.
- **Icon consistency:** Carbon's [icon package README](https://github.com/carbon-design-system/carbon/blob/main/packages/icons/README.md) illustrates use of a coordinated icon family. Use the icon family already installed in the actual app after inspection; do not add a new icon dependency just for this pass. The Carbon package is research only, not an install recommendation (its README describes telemetry for package use).
- **Text and decoration:** WCAG's [1.4.3 Contrast (Minimum)](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/contrast-minimum.html) sets 4.5:1 for normal text and 3:1 for large text (with stated exceptions); [1.1.1 Non-text Content](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/non-text-content.html) says purely decorative imagery should be ignorable to assistive technology. Calculate actual foreground/background pairs after compositing opacity; do not assume a low-alpha orange motif is harmless behind text.
- **Color calculation:** Material Color Utilities' [contrast implementation](https://github.com/material-foundation/material-color-utilities/blob/main/typescript/contrast/contrast.ts) provides contrast-ratio/tone calculations. Use the project's existing tokens/tooling or an equivalent calculator; screenshot appearance alone is not a contrast result.
- **Summary/receipt organization:** GOV.UK Frontend's [summary-list component source](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/summary-list/README.md) points to the semantic summary-list pattern for related label/value information. Apply that content principle to estimate line items—clear names and aligned amounts, grouping, and a clearly differentiated total—not GOV.UK visuals or web-only components.
- **Project constraints:** the local design, responsive/accessibility, interaction, visual-review, product workflow, security/privacy, and Unvibe adaptations remain binding. The house rules include 44dp minimum touch areas, no color-only status, no generic card/badge wallpaper, no gradients, clear simulation disclosures, scalable text, reduced motion, and a cohesive installed icon family.

**Research gap:** the online references above do not prescribe a CaterCube ticket control, food-themed background, icon set, or exact receipt proportions. Treat those as design hypotheses to prototype against the real mobile screens, inspect together, and adjust. No source-specific implementation API was researched because the app source/runtime is not present in this checkout.

## 3. Unified design hypothesis

Use burnt orange as a **selective action/progress accent**, near-black for a few purposeful high-hierarchy surfaces, and the existing warm neutral only as a supporting surface—not a page-wide orange/beige wash. Reuse existing color/type/spacing/elevation tokens where possible. Make shared visual components serve every relevant client/tracker/planner occurrence; avoid screenshot-only overrides.

The memorable motifs should be limited to: (a) a carefully composed, low-density catering receipt and (b) a quiet catering line-art detail that appears only where it helps orient the experience. Stage, planner and navigation chrome should stay calm and operational. Preserve the supplied logo file and geometry unchanged.

## 4. Screen-level implementation direction

### A. Tracking event summary and stage row
1. In the dark event-summary block, make guest count and venue distinct readable rows. Place a semantic person/group icon before the guest count and a location-pin/venue icon before the venue. Use the same existing icon family, consistent optical size, stroke and baseline; align labels and values as a grid, not loose text. Keep the count as the strongest data point and venue secondary. Icons are decorative when adjacent text fully names the content; mark them hidden from screen readers in that case.
2. Keep the dark surface, but tune its padding, radius, contrast and spacing to relate to adjacent light surfaces. Avoid adding a separate high-contrast card inside it or using orange as large text.
3. For Plan / Safety / Send / Track, use one distinct, recognizable line icon per label (e.g. event/calendar, shield/checklist, request/send, tracking/route). Connect the milestones with a thin line behind/through the icon centers. Completed state: burnt-orange icon/connector plus a visible check or `Done` label. Current state: visibly outlined/filled focal marker plus `Now` or `Current`. Upcoming state: muted but still readable, with `Upcoming`/status text or accessible equivalent. Do not infer stage completion from color alone; bind status to actual state and do not change lifecycle semantics. Keep each label readable and preserve the existing chronological order.
4. The lower operations timeline can retain its vertical sequence; ensure icon/state styling is consistent with the horizontal stage summary without implying a false live location.

### B. Caterer discovery and synthetic credibility
1. Inspect the actual fixture source and data before changing listing count/content. The screenshot has two synthetic fixtures; render both only if those exact fixtures are present in the current code.
2. Improve card hierarchy: vendor/fixture name first, cuisine/menu fit and capacity/lead time as concise aligned facts where existing data supports them, and one clearly worded disclosure such as **“Synthetic demo fixture · no real verification, rating, booking or fulfillment.”** Keep a visible status for any simulated approval, worded so it cannot read as real vetting (for example, `Simulated approval state` under an explicit `Demo fixture` label).
3. Never add fabricated ratings, reviews, hygiene/licenses, verification badges, booking counts, availability, photos, customer proof, or service results. Do not invent new fixture data to make the list seem populated. No unsupported food thumbnail requirement; an icon or typographic card is safer and more coherent with current evidence.
4. Ensure screen-reader order and selected state follow the real local flow. Keep the synthetic warning visible at decision points, not only hidden in a distant disclaimer.

### C. Estimate as a designed receipt; tactile guest-count control
1. Keep the existing non-binding title/disclosure, exact guest-count entry, ±1 and ±10 controls, configured sample rates, itemized lines, explicit tax-estimate wording, total, and owner/advisor terms caveat. Do not add payment, checkout, receipt number, due date, GST/legal claims, or a false commercial-offer state.
2. Prototype a **fine burnt-orange line-art/perforation treatment only around the receipt's top perimeter**. It may include one or two small catering-related motifs, but must not look like a border fence, coupon graphic, or orange wallpaper. Keep the title, disclosure, amounts and total on calm, high-contrast surfaces.
3. Give the guest-count control a tactile ticket-like grouping with burnt-orange outline/edge, purposeful notch/perforation detail and a strong centered count. Do not use orange solid fill behind small labels. Keep the tactile perimeter visually attached to the control, not around the entire quote. Maintain independent accessible labels for decrement, exact entry, increment, and ±10 actions; all hit targets at least 44dp, visible focus/pressed/disabled states, safe min/max behavior, and no fixed-10-only interaction.
4. Preserve clear label/amount alignment and currency formatting. Use grouping/whitespace and a stronger total row rather than repeated heavy dividers. The first pattern pass is provisional: render the **whole estimate**, including long-line wrap at narrow width, larger text, all controls, item rows, total and caveat. Reject any version where pattern or ticket overwhelms the amount hierarchy, narrows hit areas, or causes extra scrolling/clipping.
5. Validate each text/interactive pair after the pattern is composited. WCAG AA target: 4.5:1 normal text; 3:1 large text and meaningful boundaries/focus where applicable. Do not rely on the decorative orange edge to denote control state.

### D. Navigation icon family and active/inactive treatment
1. Inspect all role-specific bottom navigation instances and the actual installed icon package. Keep the present number of destinations and labels; do not expand navigation to solve visual polish.
2. Use consistent-size, consistent-stroke, semantically apt icons; align icons to labels and tab centers. Improve the selected state with a restrained burnt-orange cue (e.g. slim indicator plus icon/label weight) and calm neutral inactive icons/text. State must remain evident with labels/semantics, not color alone. Do not use a filled orange rectangle behind the selected tab.
3. Each destination remains a minimum 44dp touch target; accessibility tree reports tab/button role, name and selected state; focus, pressed and disabled states are visible. Test bottom safe-area, larger text, narrow widths and no label collision.

### E. Catering mark in the dark hero
Replace the small sunrise-like decorative symbol with one stronger catering-specific mark from the already installed icon family (a cloche/serving dome, covered dish or plate/serving vessel are candidates). Reposition and size optically in the hero—prototype around a 40–56dp noninteractive mark, not a tiny top-left flourish—and balance it with date, guest count and event title without displacing those facts. Verify line weight, accent contrast and alignment at narrow and large-text sizes. Hide it from assistive technology if redundant with nearby text. Never modify or approximate the provided CaterCube cube/C logo mark.

### F. Planner active-step card and descriptive step progress
1. Remove the rounded leading burnt-orange stripe and the childlike numbered-disc treatment. Replace with a quiet active surface, a restrained burnt-orange corner/top-edge cue or small contextual illustration, and an explicit active-step label. If a step number remains, present it as useful sequence text (e.g. `Step 1`) rather than a decorative badge. Do not reuse the estimate ticket motif here.
2. Replace eight unlabelled dots with a compact ordered progress graphic tied to the actual step model: a connected progress rail with clear completed/current/upcoming states and meaningful markers, plus visible text such as **“Step 1 of 8 · The kitchen”** and the existing short explanation. Keep the existing `0 of 8 done` truth. Use actual step labels/data from source; do not invent new lifecycle steps.
3. On narrow screens, prioritize current-step name and count. If all eight labels cannot fit, show the active label and a small number of neighboring labels/markers while keeping all step names exposed to assistive technology; do not shrink type to fit. Avoid interaction affordances for steps that cannot actually be revisited.
4. State must be understandable in grayscale and with assistive technology; no color-only, icon-only or dot-only status. Ensure dynamic progress announcements are useful, not noisy.

### G. Page-level catering outline motif (hypothesis; do not blanket-apply)
1. Treat the requested line-art wallpaper as an experiment, not a default. Start with a **single screen** that has broad empty margins; compare the same actual screen with no motif and with a small sparse set of outlined catering icons (plate, cloche, serving utensil). Outlined only, no filled colors, no gradient, no movement.
2. Keep motifs in the outer margins/empty pockets, masked/cropped away from headings, amounts, forms, controls, safety copy and dense lists. Initial trial opacity around 0.03–0.06 is a *starting range only*, not a lock; review at actual display brightness and every relevant background. If legibility or hierarchy loses, reduce opacity/coverage or omit entirely. Do not apply behind the estimate's fine linework, the tracking safety brief, or vendor disclosure text.
3. Use a sparse non-repeating placement with responsive cropping; avoid evenly tiled wallpaper, visible icon clusters behind cards, or extending a pattern under bottom navigation. Pattern is decorative and hidden from assistive technology.
4. Respect reduced-transparency settings where the app/platform actually exposes them: disable or further mute the motif under a verified reduced-transparency preference. Where no supported API exists, keep it static and so subtle it remains safe, and offer a no-motif rendering for dense/critical screens. Verify light/dark and text scaling; do not claim reduced-transparency support without testing.
5. Only promote the motif beyond the prototype screen if side-by-side rendered review shows it improves CaterCube identity without reducing text contrast, increasing visual noise, obscuring touch affordances, or competing with the logo.

## 5. Shared implementation and safety requirements

- First reconcile the code-session worktree, SHA, installed icon library, existing token source, fixture data, navigation roles, and actual shared components. Keep changes in existing architecture; avoid one-off screenshot patches, duplicated UI, new dependency installs, and global style changes before evidence.
- Reuse/refactor shared summary, stage-progress, navigation, estimate, and planner-progress components wherever the same UI appears. Preserve the owner's V1 journey and local state transitions.
- V1 remains synthetic/local/simulated: no account/backend booking, payment, external message, vendor fulfillment, live dispatch/location, actual vendor approval, real price offer, or allergen-free promise. No admin mobile persona and no authorization weakening. Keep safety brief and acknowledgement boundaries explicit.
- Preserve green and cherry red semantic roles where currently used; do not repurpose semantic colors as decoration. Burnt orange is an accent, not a status replacement or background default.
- Localize content and preserve scalable type. No tiny uppercase eyebrows, gradients, random thick outlines, generic card grids, emoji icons, unsupported claims, or overly repeated divider scaffolding.

## 6. Required prototype/review sequence and acceptance evidence

1. **Baseline/reconnaissance:** identify current source SHA, exact files/components, app role/navigation, existing fixture records and state mapping. Capture baseline of each affected screen/state before edits. Keep the eight owner screenshots available through the encrypted reference handoff.
2. **Shared visual decisions:** inspect the actual brand assets and current tokens; use the already installed icon family. Draft a small mapping of icon names, semantic meanings and states before wiring it across the screens.
3. **Prototype risky composition first:** create two local receipt treatments and no-pattern / sparse-pattern comparisons as separate screen renders (not collages in the app). Inspect the complete quote and at least one dense screen before applying either treatment app-wide. Choose by rendered evidence, not verbal preference. Keep any rejected exploration out of production code.
4. **Implement in coherent shared-component slices:** hero summary + stage indicator; discovery fixture cards; estimate; navigation; planner active-step/progress; optional single-screen motif. Preserve functional behavior after each slice.
5. **Exact UI checks:** render at 320, 360 and 390dp widths where supported; representative Android/iOS viewport; system text scaling/large text; safe areas; dark/light surfaces actually used; loading/empty/error states relevant to these components; keyboard focus/selection where applicable. Check line wraps, overflow, hit targets (>=44dp), touch/pressed/disabled/focus states, screen-reader names/order/current/selected states, reduced motion and reduced transparency behavior available on target platform.
6. **Objective accessibility:** calculate foreground/background and component/focus contrast for actual rendered pairs; AA minimums above. Decorative motifs/icons are absent from accessibility tree; meaningful icons/controls have names. Verify state in grayscale or with color-independent shape/text. Do not mark accessibility passed based only on code review or a screenshot.
7. **Functional/regression checks:** run focused component/snapshot and interaction tests plus existing typecheck/lint/unit/e2e/smoke suites applicable to modified source. Test exact-count entry and ±1/±10, min/max and recalculation; both existing fixtures and disclosures; stage transition labels; correct progress totals; navigation selection/back behavior; same synthetic event across the V1 journey; safety acknowledgements unchanged. Record exact commands/results and source SHA.
8. **Owner-facing preview:** update the navigable Arena preview to demonstrate all affected current V1 roles and states, not a static screen gallery. State actual preview/source SHA and limitations. Obtain owner visual approval before any build decision. No build, PR merge or V2 scope change is authorized by this brief.

### Pass/fail rubric
- **Pass:** one coherent shared visual language; all eight screenshot concerns and the optional motif decision are addressed across relevant occurrences; existing behaviors/safety/authz remain; content reads correctly without relying on color; no fixture/trust fabrication; exact relevant tests and rendered screenshots are available; measured AA contrast and 44dp controls pass; all limitations stated.
- **Fail:** only screenshot-local styling; any false verification/rating/completion/payment/booking claim; lost exact guest entry or simulated disclosures; motif hurts legibility; generic marks remain; pattern/state relies only on color; app preview does not show the affected functional states; missing source SHA or no real render.
- **Not tested (must say so):** any native device behavior, screen reader, reduced-transparency setting, physical touch/layout or OS surface not actually exercised. A browser screenshot is not native-device evidence.

## 7. Skill applicability ledger for this handoff

- **Applied:** product/session workflow (scope, evidence, no routine re-questions); design-system/frontend (coherent tokens, installed primitives, source inspection before coding); responsive/accessibility (contrast, scaling, safe areas, target sizes, screen-reader state); interaction/motion (state truth, reduced motion, no decorative animation); component workflow (inspect actual stack, no forced shadcn or speculative dependency); visual-review/anti-slop (actual renders, rank blockers, reject template patterns); security/privacy (synthetic-fixture honesty, allergy safety, authorization boundaries); brand-specific Unvibe adaptation (supplied assets, restraint, no fake claims).
- **Reviewed; conditionally applicable / not used for this documentation-only handoff:** UI UX Pro Max and Impeccable/Anthropic/beautiful-shadows/Plugin87/unslop ideas are represented in local playbooks and used as design reasoning; no plugin/tool installation or telemetry. shadcn is not assumed—actual app is cross-platform mobile and code session must inspect before use.
- **Not applicable now:** Sentry (no approved issue/project to inspect); Grafana (no approved configured need); ZAP (no authorized isolated live target; no app source here); k6 (no isolated network target and this is UI-only planning); Gitleaks (no code/build artifact generated by this handoff; use the existing approved gate for a later code/artifact change).
- Owner-provided design-kit adaptation is existing project material; no new PDF was uploaded in this turn. Original CaterCube mark remains unchanged.

## 8. Current checkout limits and handoff

This active checkout has no mobile app source/package manifest, so no implementation, build, navigable preview or render was possible here. Actual tool evidence on 2026-12-04: local `arena/e4382f25-catercube` was safely fast-forwarded to the fetched PR commit `1b3b7c2d41c473b027020d2addc66ede108f9d67`, matching the remote PR branch. The refreshed 129-image archive, this brief and related documentation edits are now local uncommitted changes and are not yet present on that remote commit. They will become fetchable by the UX session after the handoff commit is pushed. The implementation/code-bearing session must use its own actual app-source SHA; no session dispatch occurred.

**Next code-bearing action:** inspect current source/branch and reconstruct the owner references, then implement the complete coherent UI pass above, prototype the receipt/background first, capture/render evidence, test, and return a Pass/Fail/Not-tested scorecard. This is a proposed implementation work order, not evidence that it has been sent or executed.
