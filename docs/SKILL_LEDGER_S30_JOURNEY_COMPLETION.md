# S30 round 7 — skill applicability ledger: journey completion (ops dispatch + field-team continuation)

**Round goal (owner directive):** complete the coherent local demo journey — host plans a synthetic
event (S30 event-builder, committed at `5bbf5dc`), dietary/allergy info visible and acknowledged,
estimate recalculated and clearly non-binding, request/timeline explicitly simulated, and role
switching carries the SAME local event through vendor, field-team, and supervisor actions.

**Journey audit before any edit (source-verified, not assumed):**
- Host → builder → REQUESTED: **works** (`event-builder.ts` + smoke 40/40 at `5bbf5dc`).
- Vendor ack + accept → VENDOR_ACCEPTED: **works** (existing buttons; smoke-verified).
- Field-team + supervisor continuation: **BROKEN for builder-created bookings.** Core
  `transitionBookingStatus('OPERATIONS_ASSIGNED')` requires `booking:assign_operations`, which core
  `authz.ts` grants **only to admin** ("only operations/admin may assign field teams" — deliberate
  separation of duties). No UI in the mobile app performs this transition: the seeded fixtures ship
  pre-assigned (`fixtures.ts` sets `assignedSupervisorId`/`assignedFieldWorkerIds`), so Rohan
  Kulkarni and Karthik Rao never see a builder-created booking. After vendor accept the event is a
  silent dead end.
- `docs/skills/README.md` read in full this round; all seven playbooks re-read in full (see below).
  A repo-wide grep found **no `D-028`** in any record — the directive's "D-028" is treated as the
  journey description itself, which is what was audited above.

## Per-skill applicability this round (all 15 sources in README order)

| # | Source | Applicable? | How it applies this round |
|---|--------|-------------|---------------------------|
| 1 | UI UX Pro Max | Indirect | Research input only; no new visual system — this slice reuses existing card/button/chip idioms from `App.tsx` styles. |
| 2 | Addy Osmani agent-skills | Yes | Lifecycle gates: audit → ledger → smallest slice → tests → evidence; incremental, no scaffolds. |
| 3 | Impeccable | Yes | Journey consolidation over new features; critique the actual dead end ("accepted → silence") before adding anything. |
| 4 | Anthropic frontend-design | Indirect | Tokens untouched; real copy only (no invented dispatch claims). |
| 5 | MengTo beautiful-shadows | No | No elevation changes this round. |
| 6 | Superfuture design-review | Yes | Evidence-first review of the continued journey at phone width; no telemetry (source-page ping explicitly not run, as ever). |
| 7 | shadcn/ui | No | Native RN surfaces only; shadcn stays out (existing rule, unchanged). |
| 8 | Impeccable adapt | Yes | The continuation is exercised via role switching — the actual user task; touch targets and labels preserved from existing components. |
| 9 | wshobson interaction-design | Yes | "Feedback must match server-confirmed truth": a REQUESTED booking is not accepted; an accepted booking is not dispatched — every new line of copy states the real stage; the dispatch control is labelled simulated. |
| 10 | plugin87 UX/UI Agent Skills | Indirect | "Measure rather than trust self-description": journey completion proven by executable smoke + tests, not prose. |
| 11 | AI Hero skills | Yes | Handoff updated in `PROGRESS.md`; exact next actions recorded. |
| 12 | heydamir/unslop | Indirect | No new ornament; the one meaningful moment is the journey itself completing. Anti-slop list respected (no all-caps eyebrows, no badge rows, no fixture IDs in copy). |
| 13 | Cloudflare security-audit-skill | Yes | Trust boundary preserved: **no weakening of core authz** (`booking:assign_operations` stays admin-only); the demo dispatch records a synthetic actor labelled as such in the audit note; no network, no real principals. Residual gap recorded. |
| 14 | BuildWithOmar (uploaded PDF) | Yes | Persistent brain: ledger + PROGRESS updated; local-first; visual/browser verification via live preview + smoke. |
| 15 | AmanBirdi (uploaded PDF) | Yes | MVP validated before bloat: one control completes the journey instead of a new persona/tab/screen; journeys consolidated; small navigation preserved. |

## Decision record (why a simulated dispatch control, and what was rejected)

- **Rejected — admin persona in the mobile switcher:** `identities.test.ts` pins "admin identities
  must stay out of the mobile app" and `IDENTITY_GROUPS` must exclude admin (web console is the ops
  surface). Overriding a pinned, deliberate repo decision is not an ordinary implementation choice.
- **Rejected — supervisor self-dispatch (core authz change):** `booking:assign_operations` is
  admin-only on purpose (separation of duties; the closeout sign-off supervisor must not be the
  dispatcher). Changing core authz would alter SERVER semantics for a demo convenience — a
  safety-relevant authorization decision the owner has not made.
- **Rejected — silent auto-assign on vendor accept:** the audit trail would record an action nobody
  performed. Fictional behavior behind the user's back violates the security playbook and the
  interaction playbook ("feedback must match confirmed truth").
- **Chosen — host-triggered simulated dispatch, honestly labelled:** the host is the demo narrator;
  the control runs the REAL core `assignOperationsTeam` (authz unchanged: the recorded actor is the
  fixture internal-ops principal, and the audit note states it is a demo simulation, local preview
  only). The plan (crew names, vehicle, equipment) is displayed BEFORE the tap. No new persona, no
  new tab, no new screen, no network, no core change. Matches the standing constraint: "use
  synthetic local data and simulated actions only."

## Acceptance checks for this round

1. `simulateOpsDispatch` refuses anything not in `VENDOR_ACCEPTED`; succeeds exactly once (status
   moves to `OPERATIONS_ASSIGNED`); uses the real core transition + authz (fixture ops-lead actor).
2. The dispatch plan (supervisor, crew, vehicle, equipment from guest count) is pure and shown
   before dispatch; crew names come from `DEMO_PRINCIPALS` display names — no fixture IDs in copy.
3. Full-chain model test: builder-created booking → vendor ack → accept → dispatch → pickup →
   arrival → field brief read → serving → equipment return → supervisor closeout → `CLOSED` with
   every timeline stage done.
4. Smoke (real bundle): the same chain clickable end-to-end, ending with the host's timeline
   reading "Event completed".
5. Mobile suite + typecheck green; no core/admin/server file touched; no push (auto-EAS gate
   stands).
6. Copy everywhere states the simulation; no guarantee of real dispatch, fulfillment, or allergen
   safety.

## Known gaps / not tested this round

- Native Android/iOS behavior (no emulator in sandbox) — live preview + jsdom smoke only; owner
  device screenshots still welcome after the eventual single EAS build.
- `apps/admin` web console dispatch UI unchanged (out of scope; the console remains the real-ops
  surface, stated in copy).
- The host's Overview tab card shows the newest booking's stage, but the dispatch control lives on
  the My Events card (consistent with other lifecycle actions living on cards).
