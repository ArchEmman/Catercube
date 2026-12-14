# Skill applicability ledger — V2 start + first slice V2-A (menu customization selection)

**Round:** reconcile `123b057` (= the V1 record, clean tree, no branch switch) → read the approved
MVP roadmap (product brief §9 re-extracted verbatim from the owner PDF) + `docs/VERSION_PLAN.md` →
define the **cumulative 50% V2 gate** with an explicit capability ledger and acceptance criteria
(written BEFORE implementation) → implement one coherent slice (V2-A) → test/smoke/evidence →
records. **No V2 EAS build; owner authorization awaited.** Playbooks were read in full earlier
this session (rounds 7, 8; re-affirmed rounds 9–10); this ledger maps them to the V2-A decisions.

| # | Source | Applicable? | Application |
|---|--------|-------------|-------------|
| 1 | UI UX Pro Max | Indirect | Existing chip/card idioms reused; no new visual system. |
| 2 | Addy Osmani agent-skills | Yes | Reconcile-from-evidence first (`123b057` verified); acceptance criteria before code; slice-scoped. |
| 3 | Impeccable | Yes | The slice completes an existing journey step (dishes → how they're cooked) rather than adding a surface. |
| 4 | Anthropic frontend-design | Indirect | Real domain copy ("Host choices", "Options for X"); tokens untouched. |
| 5 | MengTo beautiful-shadows | No | No elevation changes. |
| 6 | Superfuture design-review | Yes | Rendered evidence page + 320 px raster of the mid-choice builder and the caterer's customized order; no telemetry. |
| 7 | shadcn/ui | No | Native RN surfaces only. |
| 8 | Impeccable adapt | Yes | Chips reuse the 44 px touch-target floor; labels/selected states come from the shared Chip component; 320 px layout verified. |
| 9 | wshobson interaction-design | Yes | The caterer card shows the host's actual choices (feedback = recorded truth); engine rejections surface verbatim next to the dish. |
| 10 | plugin87 UX/UI Agent Skills | Indirect | Measured by tests + smoke (81/81), not prose. |
| 11 | AI Hero skills | Yes | VERSION_PLAN gate + PROGRESS/SESSION_HANDOFF updated for handoff. |
| 12 | heydamir/unslop | Indirect | No ornament; the customization block appears only when it matters (dish selected + options declared). |
| 13 | Cloudflare security-audit-skill | Yes | No authz change: the core engine remains the sole validator (`menuSelections[].customizations` must be on-menu — proven by the engine-rejection test); least-privilege projection reused for the caterer card. |
| 14 | BuildWithOmar (PDF) | Yes | Brain sync (VERSION_PLAN, PROGRESS, SESSION_HANDOFF, ledger); visual verification. |
| 15 | AmanBirdi (PDF) | Yes | One journey consolidated; no scope creep — V2-B…E deferred to their own slices; no build requested. |

## Scope decision (corrected — no invented weights)
The V2 gate maps deliverables to the **six verbatim MVP lines** (§9 of the owner brief):
menu customization (V2-A), booking decision paths (V2-B), sandbox payment view (V2-D), stage
evidence checklists (V2-C), and the start of ratings (V2-E); masked calling stays off (D-008) and
no invoice is issued (D-006). Nothing outside the six lines; brief's product-v2/v3 categories
excluded; payments stay sandbox-simulation. **An earlier draft of this note attached invented
numeric weights ("V1 ≈ 46 ≈ 25%", "+N per deliverable") — removed per the owner's correction:**
the 25%/50% figures are the **owner's milestone labels (D-029)**, not derived numbers, and the V2
gate completes with owner confirmation of that framing. V2-A is the first slice.
