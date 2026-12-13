# S30 round 8 — skill applicability ledger: equipment discrepancy reconciliation

**Round goal (owner directive):** a local, clearly simulated discrepancy-reconciliation flow for
the same synthetic event — compare expected equipment with returned counts, show missing or
damaged items, let the supervisor review the discrepancy using existing role/state rules. No
charges, no real inventory updates, no fulfillment claims, no weaker authorization.

## Existence check (source-verified BEFORE any edit)

- `packages/core/src/types.ts:136` — `EquipmentChecklist.discrepancyNote?: string` exists but is
  **written and read nowhere** (repo-wide grep: only the type declaration and a payments comment).
- `packages/core/src/booking.ts:251–262` — the EQUIPMENT_RETURNED invariant only requires the three
  returned counts to be **defined**; no range, integer, damaged, or returned≤sent checks. Invalid
  counts (negative, more than sent) would be accepted today — a real invariant gap, not a demo
  nicety.
- `apps/mobile/App.tsx` ("Log Full Equipment Return") — always logs every sent item back; the crew
  cannot record a partial or damaged return at all.
- Field-role Equipment tab (`App.tsx:1110+`) — static status card; `apps/admin` has incidental
  equipment mentions only. **No reconciliation flow exists anywhere.** Feature confirmed missing;
  directive implemented (no substitute feature needed).

## Per-skill applicability (all 15 sources; playbooks re-read in full this round)

| # | Source | Applicable? | How it applies |
|---|--------|-------------|----------------|
| 1 | UI UX Pro Max | Indirect | Reuses existing card/stepper/chip idioms and tokens; no new visual system. |
| 2 | Addy Osmani agent-skills | Yes | Existence check → ledger → smallest vertical slice → tests → evidence. |
| 3 | Impeccable | Yes | Consolidates the existing journey (return → review → closeout) instead of a new surface. |
| 4 | Anthropic frontend-design | Indirect | Real domain copy ("missing", "damaged", counts); tokens untouched. |
| 5 | MengTo beautiful-shadows | No | No elevation changes. |
| 6 | Superfuture design-review | Yes | Rendered evidence page + review of the actual cards at phone width; no telemetry. |
| 7 | shadcn/ui | No | Native RN surfaces; no web component library. |
| 8 | Impeccable adapt | Yes | Steppers ≥ `tokens.touchTargetMin`, labels per control, no hover dependence; large-text via scalable font sizes already tokenized. |
| 9 | wshobson interaction-design | Yes | "Feedback must match confirmed truth": a logged return is a recorded count, not a stock update; disabled log button explains WHY (missing note); errors name the problem + next action. No new motion (static state changes; nothing to reduce). |
| 10 | plugin87 UX/UI Agent Skills | Indirect | Measured by executable tests + smoke, not self-description. |
| 11 | AI Hero skills | Yes | PROGRESS/handoff updated with exact commands. |
| 12 | heydamir/unslop | Indirect | No badge forests or decorative numbers; counts are operational data, not ornament. |
| 13 | Cloudflare security-audit-skill | Yes | Threat class "unsafe state transitions / booking tampering": the EQUIPMENT_RETURNED invariant today accepts returned>sent. Fix = **strengthening** core input validation (returned ∈ [0, sent], damaged ∈ [0, returned]); authz untouched (`booking:update_field_stage` for the log, `booking:supervisor_signoff` for closeout). Residual gap recorded (server route inherits the invariant; no production deploy involved). |
| 14 | BuildWithOmar (uploaded PDF) | Yes | Brain sync (PROGRESS), modular model/screens split, visual verification via preview + smoke. |
| 15 | AmanBirdi (uploaded PDF) | Yes | One journey, no bloat: reconciliation lives on the existing job card, not a new screen/tab. |

## Decision record

- **Core type addition (additive, non-breaking):** `chafingDishesDamaged?`, `platesDamaged?`,
  `servingUtensilsDamaged?: number` on `EquipmentChecklist`. Damaged items are a subset of
  returned (they came back but are broken); missing = sent − returned. Without a structured field
  the supervisor review would have to parse free text — brittle and dishonest.
- **Core invariant hardening:** EQUIPMENT_RETURNED now rejects negative/over-sent/non-integer
  returned counts and damaged counts outside [0, returned]. This is the security playbook's own
  "input schemas and business invariants enforced server-side" control; it does not weaken any
  authorization and the demo keeps using the real engine.
- **Demo-level rule (mobile only):** a discrepancy note is REQUIRED to log a short/damaged return
  (the log button is disabled with an explanation until it is present). Core keeps the note
  optional so the server contract is unchanged beyond the count invariants.
- **Role rules unchanged:** the crew (assigned field worker or supervisor) logs the return;
  the closeout sign-off stays supervisor-only; the supervisor's review is recorded through the
  existing `SUPERVISOR_SIGNOFF` checkpoint/audit note — no new authorization path, no new role.
- **No charges/inventory/fulfillment:** copy states counts are recorded on this device for the
  demo; nothing implies stock updates, fees, or replacement orders.

## Acceptance checks

1. Core: full return passes; negative, over-sent, non-integer returned counts rejected; damaged
   > returned rejected; damaged ≤ returned accepted.
2. Mobile model: reconciliation math for no-discrepancy / missing / damaged / both; note required
   for discrepancies; repeat log refused by the status guard; real `transitionBookingStatus` used.
3. Supervisor review: card shows sent/returned/missing/damaged + note; sign-off note records the
   review; closeout follows existing supervisor rules.
4. Full journey in the real bundle (smoke): serving → short/damaged return logged → supervisor
   review card → sign-off → host timeline fully done.
5. Monorepo suite green (core changed → full suite); typecheck 0.
6. Accessibility: per-control labels (counts, note), stepper targets ≥ min, discrepancy shown as
   text (color-independent), button-unavailable states explained.

## Known gaps / not tested

- Native device layout/safe areas (no emulator): evidence is the react-native-web preview + jsdom
  smoke; owner device screenshots remain the check after the single approved EAS build.
- Server route behavior beyond the shared invariant is untested here (no server changes made).
- The field-role Equipment tab remains a static status card (out of this slice's scope).
