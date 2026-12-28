# Technical review — data handling for custom per-dish requests and custom allergy/dietary entries

**Status:** READ-ONLY REVIEW of the seams as they exist at `3fdf88e` (post-PR-#2 merge, versionCode-3
build source `da5df7a`). No app-source edits were made. V2-B stays paused; the UX session owns the
follow-up implementation. This document is the requested safe additive model + persona-visibility
matrix + the review checklist this session will apply when the UX follow-up PR is ready (review
only — this session does not merge it, does not start V2-B, and does not trigger EAS).

---

## 1. The four seams, as they exist today (verified by reading the source)

### 1a. Canonical allergen validation — `packages/core/src/safety.ts` + `booking-request.ts`

- `ALLERGEN_LEXICON` (`safety.ts`, ends line ~78): canonical labels (Gluten, Peanuts, Tree Nuts,
  Milk/Dairy, Shellfish, Fish, Egg, Soy, Sesame, Mustard, Coconut, Sulfites) each with alias
  triggers including regional aliases (`til`, `sarson`, `nariyal`, `surmai`, `pomfret`).
  `KNOWN_ALLERGEN_LABELS` = the lexicon labels (`safety.ts:83`).
- `canonicalizeAllergenLabel` (`safety.ts:119`): exact label → alias → qualifier-substring match
  (longest word-boundary trigger wins, e.g. "Tree Nuts (optional garnish)") → **null for unknown**.
  Unknown labels stay unmatched by design.
- `normalizeAllergenInput` (`booking-request.ts:97`): splits input into `accepted` (canonicalized)
  and `rejected`; `createBookingRequest` turns any rejected label into a **field error**
  (`booking-request.ts:265-271`: "Unknown allergen label(s) … Select from the supported allergy
  list.").
- **The structural safety rule:** `hasAllergies: true` with zero structured allergens is rejected —
  "Free-text notes alone are not enough to protect a guest with an allergy"
  (`booking-request.ts:279-282`). The inverse contradiction is also rejected (`:283-286`).
- Free text (`freeTextNotes`, ≤1000 chars, `:274-277`) is scanned by
  `evaluateDietarySafety` → `analyzeFreeTextAllergens` (mentions + negations, `safety.ts:241`) and
  cross-checked against dish declarations and previous declarations. Flag codes (`types.ts:96-103`
  + `ALLERGY_DENIED_IN_NOTES`/`NO_ALLERGEN_SAFETY_GUARANTEE`): declaration-without-allergen
  (critical), denial-in-notes contradicting a declaration (critical, ack-required),
  mention-without-declaration, mention with no allergy declared,
  `SELECTED_DISH_DECLARES_CLIENT_ALLERGEN` (ack-required flag id), `PREVIOUSLY_DECLARED_ALLERGEN_OMITTED`
  (no silent drop), and the standing no-guarantee acknowledgement.
- Dietary preferences are a **closed list** validated in `createBookingRequest`
  (`booking-request.ts:~287`): `['Pure Vegetarian', 'Vegan', 'Jain', 'Halal', 'No Beef', 'No Pork']`;
  anything else is a field error. The free-text scanner also detects
  Pure-Vegetarian/Vegan/Jain patterns (`safety.ts` `DIETARY_PREFERENCE_PATTERNS`).

### 1b. Dish-option allowlist — `resolveSelectedItems` (`booking-request.ts:114-157`)

- Each selection's dish must exist on the selected vendor's menu; `customizations` must be a subset
  of that dish's declared `customizationOptions`, else `fieldErrors['customizations.{itemId}']`
  (`:142-149`). Empty option arrays are never stored (`:150-152`). Off-menu dishes and duplicates
  are rejected. This is the seam V2-A wires the mobile chips into; the core engine is the sole
  validator (round-14 comment correction).

### 1c. Booking persistence

- The mobile demo holds bookings in **in-memory React state** seeded by
  `createInitialDemoBookings()` (`App.tsx:161`) — local, per-launch, no network. The only device
  store wired is `secure-session.ts` (session tokens; ciphertext; never plain) — booking data is
  deliberately NOT persisted to disk ("a larger ciphertext store is not wired here").
  `api-client.ts` implements real bearer routes (`GET /api/v1/bookings`,
  `POST /api/v1/bookings/[id]/actions`) for the future server path; the demo runs locally.
- A `BookingRecord` embeds the `DietarySafetyBrief` (`types.ts:81-93`: `hasAllergies`, `allergens`,
  `dietaryPreferences`, `freeTextNotes`, `isAmbiguousOrConflictFlagged?`, vendor-ack and
  field-team-read timestamps/by), `selectedMenuItemIds`, `selectedCustomizations` (V2-A),
  `equipment`, `checkpoints`, `quoteSnapshot`, and an append-only `auditLog`. All mutations go
  through core transitions that append audit entries with `actorRole`.

### 1d. Role-scoped projections — `projectBookingForPrincipal` (`packages/core/src/authz.ts:124`)

- Returns **null** unless `booking:read` allows (`authz.ts:40-60`): client-own, vendor-own,
  **assigned** field workers, **assigned** supervisor. `admin` has blanket scoped access before the
  switch (`authz.ts:37-39`, "must be audited"). Deny-by-default for everyone else.
- Inside the view: commercials/prices are **omitted entirely** for field/supervisor roles (not
  zeroed, `authz.ts:~139-151`); vendor settlement is vendor-own + admin only; the vendor's venue
  line is masked ("exact client venue hidden from vendor", `authz.ts:~181`).
- `safetyBrief` (the whole brief, including `freeTextNotes`) and `selectedCustomizations` are
  projected to **every** authorized reader — deliberately: food-safety data must reach the people
  who prepare and serve. `booking:view_allergy_brief` resolves to `booking:read` (`authz.ts:62-64`).
- The vendor allergy-brief acknowledgement and the field-team read confirmation are the existing
  gates that make safety data actionable (`booking.ts:52`, `:93`).

---

## 2. Safe additive model (recommended shape for the UX follow-up)

**Principle: extend with optional fields; never weaken, reroute, or duplicate an existing
validation. The core engine stays the sole validator; the UI keeps offering/echoing only what the
core accepts.**

### 2a. Custom per-dish requests (host free-text per selected dish)

1. **Input:** add an optional per-selection `note?: string` to `BookingRequestInput.menuSelections`
   (currently `{ menuItemId; customizations? }`, `booking-request.ts:45`). Optional ⇒ every
   existing caller and test is untouched.
2. **Core validation (additive):** trim; cap length (≤200 chars — shorter than the 1000-char
   safety notes because it is per-dish and high-volume). Store as a separate resolved map
   (e.g. `notes[itemId]`), only for non-empty notes, next to — never inside — the
   `customizations` record.
3. **The note is NOT an option.** It must not be parsed, matched, or promoted into
   `customizationOptions`, and it does not relax `resolveSelectedItems`: an off-menu option in
   `customizations` still fails exactly as today. Options = structured allowlist; notes = free
   text the caterer reads. Keep the two visibly distinct in the UI (the note input must not look
   like another chip).
4. **Safety scanning must reach per-dish notes.** A dish note saying "no peanuts" is safety text;
   it must not hide in a channel that bypasses the scanner. Cheapest additive route: run the same
   `analyzeFreeTextAllergens` over each note (or concatenate notes into the same evaluation input)
   and merge the resulting flags — no new flag codes required; the existing
   mention/negation/ack machinery applies unchanged.
5. **Quote neutrality:** notes never touch `pricing.ts` or `quoteSnapshot` (pin with a test).
6. **Mobile:** render the note input under the existing option chips (the UX session owns
   placement/wording); submit passes `note` through the same core seam; surface
   `fieldErrors['notes.{itemId}']` per dish. No overlapping edits from this session.

### 2b. Custom user-reported allergy / dietary entries (free text not in the lexicon)

1. **Do NOT relax the canonical gate.** `normalizeAllergenInput` must keep rejecting unknown
   labels, and `hasAllergies: true` must keep requiring ≥1 structured allergen. An unrecognized
   report ("dragon fruit allergy") must never become an entry of `allergens[]`, and no client-side
   lexicon additions.
2. **Additive channel:** capture unrecognized allergy reports as a separate, clearly-labeled
   optional field on the brief (e.g. `unrecognizedAllergyReports?: readonly string[]` on
   `DietarySafetyBrief`), set `isAmbiguousOrConflictFlagged: true`, and add ONE new additive
   `SafetyFlagCode` (e.g. `UNRECOGNIZED_ALLERGY_REPORTED`, severity `critical`, ack-required) so
   the existing vendor acknowledgement flow (`acknowledgeVendorAllergyBrief`, which already gates
   vendor acceptance) covers the report explicitly.
   - Lower-invasiveness alternative: keep unrecognized reports inside `freeTextNotes` (already
     scanned for KNOWN mentions) with UI copy saying the report travels as text. Zero core change,
     but the limitation is only prose-visible. **Recommendation: the explicit additive field** — it
     makes the limitation machine-visible and ack-able instead of burying it in prose. Defer the
     final choice to the PR's actual shape; either way the invariant in (1) is non-negotiable.
3. **Custom dietary preferences:** the closed list stays closed; custom dietary entries go to
   free text (existing scanner already detects Pure-Vegetarian/Vegan/Jain patterns) or a mirror of
   (2) if the UX design needs a distinct field. Same ack requirement.
4. **Persistence:** additive optional fields ride the existing `BookingRecord`; in-memory demo
   state needs no new store; `secure-session.ts` stays untouched; the API routes stay
   backward-compatible (old payloads simply omit the fields).

### 2c. Persona visibility matrix (who sees custom requests / custom allergy reports)

| Persona | Custom per-dish notes | Custom allergy/dietary reports | Why |
|---|---|---|---|
| Host / client (author) | Sees (own) | Sees (own) | Author + `booking:read` (own booking) |
| Assigned caterer / vendor | **Sees** (prepares the dish) | **Sees** (food safety; brief ack covers it) | `booking:read` vendor-own; `booking:vendor_acknowledge_allergy` is vendor-only |
| Assigned field crew | **Sees** (serving) | **Sees** (serving safety; field-read confirm exists) | `booking:read` assigned only; safety ≠ commercial (they still never see prices) |
| Assigned supervisor | **Sees** | **Sees** | `booking:read` assigned only |
| Admin | Sees (audited) | Sees (audited) | Blanket scoped access (`authz.ts:37-39`) |
| Non-assigned vendor / crew / supervisor, other clients, anonymous | **Never** | **Never** | `projectBookingForPrincipal` returns null — deny-by-default |

Rules the matrix rests on: visibility follows `booking:read` exactly (no new read capability);
safety data reaches preparers/servers even though commercials do not; the mobile persona switcher
exposes host/vendor/crew/supervisor only (admin stays out, unchanged).

---

## 3. Review checklist for the UX follow-up PR (applied when it is ready — review only)

1. **Invariants intact:** unknown allergen labels still rejected; `hasAllergies` still requires a
   structured allergen; contradiction / previously-declared-dropped / dish-declaration flags still
   fire; option allowlist still engine-enforced (`fieldErrors.customizations.{itemId}`); no core
   file weakens an existing rejection.
2. **Authorization intact:** no new capability granted outside `booking:read`; projection still
   null for unassociated principals; commercials still hidden from field roles; vendor venue
   masking intact; admin stays out of the mobile switcher.
3. **V1 journey preserved:** full mobile suite green (no skips, count grows additively), smoke
   86/86 at its post-remediation labels, dispatch/reconciliation/customization (V2-A) suites
   untouched and green.
4. **Additive-only diff:** optional fields only; no renamed/removed existing fields; the
   disclosure sentence byte-preserved; synthetic/local framing copy on every new control.
5. **New-copy hygiene:** no fixture IDs in copy; demo framing present; safety-limited claims ("we
   sent this to your caterer" — never "we guarantee").
6. **Tests the PR should include:** note length cap + trim; note-is-not-an-option (a note
   containing an option name does not satisfy the allowlist); safety scan over per-dish notes;
   unrecognized report stored outside `allergens[]` + flag + ack flow; projection visibility per
   persona (table above) including negative cases; quote neutrality of notes.
7. **Evidence:** rendered pages + 320 px raster for any new UI; `.rendercheck/out/index.html`
   updated.

## 4. Standing gates this session operates under (owner directive, current round)

- V2-B stays **paused**; no overlapping mobile UI edits while the UX session works.
- The follow-up PR is **reviewed, not merged**, by this session; V2-B does not start; EAS is not
  triggered by this session.
- **A new APK requires the owner's separate approval; before any such build, require a
  versionCode greater than 3 and a recorded, reviewed candidate SHA** (recorded in
  `docs/PILOT_RELEASE_PLAN.md` §7).
