# Visual review and anti-template quality gate

**Use on each substantial screen/flow and before release.** Adapted from Superfuture design-review, heydamir/unslop (CC BY 4.0; adapted with attribution), Impeccable, Anthropic frontend-design, and UX/UI Agent Skills. This file is project-authored distilled guidance, not a verbatim copy of upstream skill text.

## Review actual evidence
Render the running app and inspect code/screenshots at representative sizes when tools allow. A URL's markup/text is not a visual screenshot; resizing is not gesture testing. Record viewport, browser/device, evidence kind and limitations. If visual tools are unavailable, say so and do a code-level review without pretending visual validation occurred.

## Anti-template scan
Look for generic choices regardless of product: purple/blue gradient washes, neon glow, blur used as decoration, gradient text, emoji labels, unnecessary pill/card forests, every section repeated as identical card, all-caps tracked labels, random icons/badges, oversized faux-hero metrics, repeated template copy, indiscriminate rounded corners/shadows, decorative animations, awkward spacing and inconsistent type. These are warning signs, not automatic bans; keep any that serve the product/brand with evidence.

The opposite of slop is not a blank sterile page. Preserve the real product information architecture; put distinction into one or two relevant moments and keep the rest readable, calm, coherent and serviceable. For CaterCube, visual storytelling should relate to events, catering, menu, food safety or supervised service rather than a generic SaaS dashboard look.

## Rank findings and fix
Check in this order:
1. Blocking: broken flows, inaccessible behavior, contrast/keyboard/touch failure, unsafe or misleading payment/safety status, content clipped or unavailable.
2. Important: hierarchy, comprehension, error recovery, mobile/responsive problems, inconsistent brand, unclear actions/copy, weak state coverage.
3. Polish: optical alignment, type/spacing rhythm, subtle surface/elevation refinement, purposeful transitions.

For each finding give exact screen/element and evidence; why it matters; severity; a concrete fix with values or behavior; then verify the fix. Mention what works as well. Prefer a short list of highest-value findings over checklist dumping. Re-run relevant checks after edits.

## Objective checks
Use available automated accessibility tools/contrast computations and browser checks as smoke tests, not complete proofs. Check keyboard focus/sequence, semantic roles, errors, target sizing, motion settings, horizontal overflow, image alternative text, responsive and empty/error states. Record actual result and any untested area. Security, billing and safety correctness require their own tests/review, not visual review alone.

## External reference safety
Do not run the anonymous usage ping described by Superfuture; do not send telemetry or screenshots to skill authors/services. Keep project artifacts local unless user explicitly approves an appropriate destination.