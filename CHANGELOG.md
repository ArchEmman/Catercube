# Changelog

All notable changes to the CaterCube deliverables. Package versions are conventional software
versions and stay distinct from the project's milestone percentages (D-029: milestone labels appear
in the release-note headings).

## 0.2.0 — V1 — 25%

The first delivery version of the reset plan (`docs/VERSION_PLAN.md`, D-029): the complete local
synthetic demo journey, delivered as a private showcase APK (`pilot-android` profile, Android,
internal distribution, versionCode 2 — the previous pilot APK, versionCode 1, is Version 0 and
excluded from this sequence).

- **Host (event host persona):** plan a synthetic event step by step — verified pilot caterer,
  dishes with per-plate prices and declared allergens, guest/day steppers inside the vendor range,
  venue, structured allergen lexicon + dietary preferences + notes, live safety review with
  acknowledgements, non-binding estimate (configured-rate notice), pilot terms — then send a
  clearly simulated request (stored on the device only; nobody is contacted). Request timeline
  follows the core lifecycle; the client also sees the existing event/menu/safety/quote overview.
- **Partner caterer persona:** acknowledge the allergy brief (mandatory before acceptance) and
  accept or decline the same local event.
- **Host:** trigger the clearly labelled simulated CaterCube ops dispatch (crew, vehicle, and
  guest-derived equipment plan shown before the tap; real core transition; fixture ops-lead actor;
  simulation stated in the audit note).
- **Field supervisor / crew personas:** pickup, venue arrival, safety-brief read confirmation,
  serving start, equipment return with per-item returned/damaged counts, live discrepancy preview,
  mandatory discrepancy note; supervisor reviews the discrepancy (sent/returned/missing/damaged +
  crew note) and signs off the closeout through the existing supervisor rule.
- **Hard rules preserved:** core authorization untouched (ops-only dispatch, supervisor-only
  closeout); admin identities stay out of the mobile persona switcher; all data synthetic and all
  actions local, simulated, and non-binding; no real accounts, network bookings, payments, external
  messages, fulfillment claims, or allergen-safety guarantees.
- **Delivered artifact:** EAS build `c240dde7-751e-44e5-8db7-7a1450db2578` FINISHED (versionName
  0.2.0, versionCode 2, source `d13be84`, APK sha256
  `41b6e267282d1ac570c9184921821a0c87347139a95e871bdd8d05ab120850a9`, pipeline run `49121895044`
  — gitleaks preflight + gated build both `success`). Full record + install notes:
  `docs/PILOT_RELEASE_PLAN.md` §5 (V1 APK record). Device verification pending.
- **Accessibility (V1 acceptance fixes):** welcome entrance is race-free against the OS/browser
  reduced-motion setting (motion starts only after the preference is known; reduced motion keeps
  the static resting screen — behavioral tests cover enabled/disabled/changed-while-mounted);
  builder chips and reconciliation steppers meet the 44 px touch-target floor; contrast verified
  9/9 token pairs ≥ 4.5:1 (computed); accessible labels/hints on every control.
