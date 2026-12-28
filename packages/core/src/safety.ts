import type { SafetyFlag, SafetyFlagCode, SafetyFlagSeverity, VendorMenuItem } from './types.js';

/**
 * Deterministic dietary-safety rule engine.
 *
 * Design constraints (see `docs/skills/security-and-privacy.md`):
 * - No medical claims and never an "allergen-free" assertion.
 * - Explainable, testable, offline rules — no network/AI classification of safety data.
 * - Structured allergen declarations are required; free text is supporting detail only.
 * - Ambiguity and conflicts are surfaced to the client and to the vendor/field team, not hidden.
 */

export interface AllergenLexiconEntry {
  /** Canonical label persisted on the booking. */
  label: string;
  /** Lower-case trigger words matched on word boundaries inside free text. */
  triggers: readonly string[];
}

export const ALLERGEN_LEXICON: readonly AllergenLexiconEntry[] = [
  { label: 'Peanuts', triggers: ['peanut', 'peanuts', 'groundnut', 'groundnuts', 'moongphali'] },
  {
    label: 'Tree Nuts',
    triggers: [
      'tree nut',
      'tree nuts',
      'almond',
      'almonds',
      'cashew',
      'cashews',
      'kaju',
      'pista',
      'pistachio',
      'pistachios',
      'walnut',
      'walnuts',
      'hazelnut',
      'badam'
    ]
  },
  {
    label: 'Dairy',
    triggers: [
      'dairy',
      'milk',
      'ghee',
      'butter',
      'paneer',
      'cream',
      'cheese',
      'curd',
      'yogurt',
      'yoghurt',
      'khoya',
      'malai'
    ]
  },
  {
    label: 'Gluten',
    triggers: [
      'gluten',
      'wheat',
      'maida',
      'atta',
      'bread',
      'semolina',
      'rava',
      'sooji',
      'parotta',
      'naan'
    ]
  },
  { label: 'Shellfish', triggers: ['shellfish', 'prawn', 'prawns', 'shrimp', 'crab', 'lobster'] },
  { label: 'Fish', triggers: ['fish', 'anchovy', 'surmai', 'pomfret'] },
  { label: 'Egg', triggers: ['egg', 'eggs', 'omelette', 'omelet', 'mayonnaise'] },
  { label: 'Soy', triggers: ['soy', 'soya', 'tofu'] },
  { label: 'Sesame', triggers: ['sesame', 'til', 'tahini'] },
  { label: 'Mustard', triggers: ['mustard', 'sarson'] },
  { label: 'Coconut', triggers: ['coconut', 'nariyal', 'copra'] },
  { label: 'Sulfites', triggers: ['sulfite', 'sulfites', 'sulphite', 'sulphites'] }
];

export const KNOWN_ALLERGEN_LABELS: readonly string[] = ALLERGEN_LEXICON.map((e) => e.label);

/**
 * Phrases that *deny* the presence of an allergen ("no peanuts", "nut-free kitchen").
 * Denials are still recorded as an ambiguity flag because a written denial is not a guarantee.
 */
const NEGATION_TOKENS: readonly string[] = [
  'no',
  'not',
  'without',
  'free',
  'none',
  'avoid',
  'skip',
  'minus',
  'removed',
  'exclude'
];

const DIETARY_PREFERENCE_PATTERNS: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  { label: 'Pure Vegetarian', pattern: /\b(pure\s*veg|pure\s*vegetarian|strictly\s*veg)/i },
  { label: 'Vegan', pattern: /\bvegan\b/i },
  { label: 'Jain', pattern: /\bjain\b/i }
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function wordBoundaryPattern(word: string): RegExp {
  return new RegExp(`(^|[^a-z])${escapeRegExp(word)}([^a-z]|$)`, 'i');
}

export function canonicalizeAllergenLabel(raw: string): string | null {
  const needle = raw.trim().toLowerCase();
  if (!needle) return null;
  const direct = KNOWN_ALLERGEN_LABELS.find((label) => label.toLowerCase() === needle);
  if (direct) return direct;
  const byAlias = ALLERGEN_LEXICON.find((entry) => entry.triggers.includes(needle))?.label;
  if (byAlias) return byAlias;

  /**
   * Vendor catalog labels often carry qualifiers, e.g. "Tree Nuts (optional garnish)".
   * Dropping them would let a nut-containing dish slip past a declared Tree Nuts allergy, so the
   * longest word-boundary trigger anywhere in the label wins. Unknown labels stay unmatched (null).
   */
  let best: { label: string; length: number } | null = null;
  for (const entry of ALLERGEN_LEXICON) {
    for (const trigger of entry.triggers) {
      if (wordBoundaryPattern(trigger).test(needle)) {
        if (!best || trigger.length > best.length) {
          best = { label: entry.label, length: trigger.length };
        }
      }
    }
  }
  return best?.label ?? null;
}

export function allergenTriggeredInText(allergenLabel: string, text: string): boolean {
  const entry = ALLERGEN_LEXICON.find((e) => e.label === allergenLabel);
  if (!entry || !text.trim()) return false;
  return entry.triggers.some((trigger) => wordBoundaryPattern(trigger).test(text));
}

function splitClauses(text: string): string[] {
  return text
    .split(/[,.;\n•·]/)
    .map((clause) => clause.trim())
    .filter((clause) => clause.length > 0);
}

/**
 * Returns the allergens mentioned alone (without a negation) in the client's free-text notes,
 * and the allergens explicitly denied in the notes. Clause-scoped so "no peanuts, cashews allowed"
 * does not mark cashews as denied.
 */
export function analyzeFreeTextAllergens(
  freeTextNotes: string,
  allergensToCheck: readonly string[]
): { mentioned: string[]; denied: string[] } {
  const mentioned = new Set<string>();
  const denied = new Set<string>();

  for (const clause of splitClauses(freeTextNotes)) {
    const clauseLower = clause.toLowerCase();
    const hasNegation = NEGATION_TOKENS.some((token) => wordBoundaryPattern(token).test(clauseLower));
    for (const allergen of allergensToCheck) {
      if (!allergenTriggeredInText(allergen, clause)) continue;
      if (hasNegation) denied.add(allergen);
      else mentioned.add(allergen);
    }
  }

  return { mentioned: [...mentioned], denied: [...denied] };
}

export interface DietarySafetyInput {
  vendorPureVegOnly: boolean;
  selectedMenuItems: readonly VendorMenuItem[];
  hasAllergies: boolean;
  declaredAllergens: readonly string[];
  dietaryPreferences: readonly string[];
  freeTextNotes: string;
  /**
   * User-reported allergy entries in the client's own words (additive, optional). The engine
   * does NOT match them against the menu — it raises a required acknowledgement that they are
   * unverified and not automatically checked, and it suppresses the "declare an allergen"
   * pressure for a custom-only allergy (submitting a custom report must not force a known
   * allergen the guest does not have).
   */
  customReportedAllergies?: readonly string[];
  /**
   * Per-dish special-request texts (additive, optional). Mentions of known allergens here run
   * through the same deterministic mention detection as notes and raise a required
   * acknowledgement — a dish request never becomes a canonical allergen, a menu option, or an
   * agreed modification; it just cannot bypass the safety review.
   */
  dishSpecialRequestTexts?: readonly string[];
  /**
   * Allergens this client declared on an earlier booking. Dropping one is allowed (a guest may no
   * longer attend) but must be seen and acknowledged, never silently lost.
   */
  previouslyDeclaredAllergens?: readonly string[];
}

export interface DietarySafetyEvaluation {
  flags: SafetyFlag[];
  /** True when the client must explicitly acknowledge at least one flag before submission. */
  requiresClientAcknowledgement: boolean;
  /** Flag ids that must appear in the acknowledgement record. */
  acknowledgementFlagIds: string[];
}

function makeFlag(
  code: SafetyFlagCode,
  severity: SafetyFlagSeverity,
  requiresClientAcknowledgement: boolean,
  message: string,
  discriminator?: string
): SafetyFlag {
  return {
    id: discriminator ? `${code}:${discriminator}` : code,
    code,
    severity,
    requiresClientAcknowledgement,
    message
  };
}

/**
 * Evaluates a client's dietary/allergy input against the chosen vendor menu.
 * Pure and deterministic: the same input always yields the same flags, which makes the result
 * auditable and testable. It does not replace a food-safety review or medical advice.
 */
export function evaluateDietarySafety(input: DietarySafetyInput): DietarySafetyEvaluation {
  const flags: SafetyFlag[] = [];
  const declared = input.declaredAllergens;
  const notes = input.freeTextNotes.trim();

  const customReported = (input.customReportedAllergies ?? []).map((entry) => entry.trim()).filter(Boolean);

  // 1. A declared allergy with no structured allergen is unsafe to process automatically —
  // unless the client reported the allergy as user text, which is its own (unverified) channel:
  // a custom-only allergy must not be forced to pick a known allergen the guest does not have.
  if (input.hasAllergies && declared.length === 0 && customReported.length === 0) {
    flags.push(
      makeFlag(
        'ALLERGY_DECLARED_WITHOUT_ALLERGEN',
        'critical',
        false,
        'An allergy was reported but no specific allergen is declared. Select every allergen before submitting.'
      )
    );
  }

  // 1b. A user-reported allergy always carries a REQUIRED acknowledgement: unverified text,
  // never automatically matched against the menu, reviewed manually by the caterer. The
  // acknowledgement is a control, not a safety check — nothing here claims verification.
  if (customReported.length > 0) {
    flags.push(
      makeFlag(
        'USER_REPORTED_ALLERGY_UNVERIFIED',
        'attention',
        true,
        `You reported ${customReported.length} allerg${customReported.length === 1 ? 'y' : 'ies'} in your own words (${customReported.join(
          ', '
        )}). These are user-reported, unverified, and NOT automatically matched against the menu — the caterer reviews each one manually before confirming. No allergen-free guarantee is implied.`,
        'client'
      )
    );
  }

  // 2. Free text that contradicts the structured declaration.
  const unknownMentions = analyzeFreeTextAllergens(notes, KNOWN_ALLERGEN_LABELS);
  const declaredNormalized = new Set(
    declared.map((label) => canonicalizeAllergenLabel(label) ?? label)
  );

  const deniedButDeclared = unknownMentions.denied.filter((a) => declaredNormalized.has(a));
  if (deniedButDeclared.length > 0) {
    flags.push(
      makeFlag(
        'ALLERGY_DENIED_IN_NOTES',
        'critical',
        true,
        `Your notes say there is no ${deniedButDeclared.join(
          ', '
        )}, but it is also declared as an allergy. A text note is not a safety guarantee — confirm which is correct with the caterer before submitting.`,
        deniedButDeclared.join('|')
      )
    );
  }

  const mentionedNotDeclared = unknownMentions.mentioned.filter((a) => !declaredNormalized.has(a));
  const precedenceNotDeclared = mentionedNotDeclared.filter(
    (a) => !unknownMentions.denied.includes(a)
  );
  if (precedenceNotDeclared.length > 0 && !input.hasAllergies) {
    flags.push(
      makeFlag(
        'ALLERGENS_MENTIONED_WITH_NO_ALLERGY_DECLARED',
        'critical',
        true,
        `Your notes mention ${precedenceNotDeclared.join(
          ', '
        )}, but no allergy is declared. Declare the allergen so the caterer and serving team are required to acknowledge it.`,
        precedenceNotDeclared.join('|')
      )
    );
  } else if (precedenceNotDeclared.length > 0 && input.hasAllergies) {
    flags.push(
      makeFlag(
        'ALLERGEN_MENTIONED_IN_NOTES_NOT_DECLARED',
        'attention',
        true,
        `Your notes mention ${precedenceNotDeclared.join(
          ', '
        )} without it being declared as an allergy. If this is a medical allergy, add it to the declared list.`,
        precedenceNotDeclared.join('|')
      )
    );
  }

  // 3. Declared allergen vs. selected dish declarations (the vendor's own allergen data).
  for (const item of input.selectedMenuItems) {
    const collisions = item.declaredAllergens
      .map((label) => canonicalizeAllergenLabel(label))
      .filter((label): label is string => label !== null && declaredNormalized.has(label));
    if (collisions.length > 0) {
      flags.push(
        makeFlag(
          'SELECTED_DISH_DECLARES_CLIENT_ALLERGEN',
          'critical',
          true,
          `${item.name} declares ${collisions.join(
            ', '
          )}. The caterer must confirm whether a safe alternative or separate preparation is possible. CaterCube does not guarantee allergen-free food.`,
          item.id
        )
      );
    }
  }

  // 4. Dietary preference vs. selected dish type.
  const preferenceText = `${input.dietaryPreferences.join(' ')} ${notes}`;
  const vegLike = DIETARY_PREFERENCE_PATTERNS.filter((p) => p.pattern.test(preferenceText)).map(
    (p) => p.label
  );
  if (vegLike.length > 0) {
    const nonVegSelected = input.selectedMenuItems.filter((item) => item.dietaryType === 'non_veg');
    if (nonVegSelected.length > 0) {
      flags.push(
        makeFlag(
          'DIETARY_TYPE_CONFLICT',
          'critical',
          true,
          `You asked for ${vegLike.join(
            ' / '
          )} but selected non-vegetarian dishes: ${nonVegSelected
            .map((item) => item.name)
            .join(', ')}. Remove them or confirm the requirement with the caterer.`,
          nonVegSelected.map((item) => item.id).slice(0, 1).join('|')
        )
      );
    }
  }

  // 5. A previously declared allergy that has disappeared from this request.
  const previouslyDeclared = new Set(
    (input.previouslyDeclaredAllergens ?? []).map((a) => canonicalizeAllergenLabel(a) ?? a)
  );
  const omitted = [...previouslyDeclared]
    .filter((a) => !declaredNormalized.has(a))
    .sort((a, b) => a.localeCompare(b));
  if (omitted.length > 0) {
    flags.push(
      makeFlag(
        'PREVIOUSLY_DECLARED_ALLERGEN_OMITTED',
        'critical',
        true,
        `You declared ${omitted.join(
          ', '
        )} on an earlier booking. This request does not include it. If the guest is no longer attending, acknowledge this; otherwise add the allergen back so the caterer and crew prepare for it.`,
        omitted.join('|')
      )
    );
  }

  // 5b. Per-dish special-request text runs through the same mention detection as notes: an
  // allergen named in a dish request (e.g. "no peanuts") is NOT a declaration and NOT an agreed
  // modification — it raises a required acknowledgement so it can never bypass this review.
  const dishRequestText = (input.dishSpecialRequestTexts ?? []).join(' ');
  if (dishRequestText.trim()) {
    const requestMentions = analyzeFreeTextAllergens(dishRequestText, KNOWN_ALLERGEN_LABELS);
    const mentionedOrDenied = [...new Set([...requestMentions.mentioned, ...requestMentions.denied])];
    const undeclaredInRequest = mentionedOrDenied
      .filter((label) => !declaredNormalized.has(label))
      .sort((a, b) => a.localeCompare(b));
    if (undeclaredInRequest.length > 0) {
      flags.push(
        makeFlag(
          'ALLERGEN_MENTIONED_IN_DISH_REQUEST',
          'attention',
          true,
          `A dish special request mentions ${undeclaredInRequest.join(
            ', '
          )}. A dish request (including a request to omit something) is not a safety declaration — if a guest has this allergy, add it to the declared allergy list so the caterer and serving team must acknowledge it. The request stays a request until the caterer confirms it.`,
          'dish-request'
        )
      );
    }
  }

  // 6. Standing honesty notice whenever allergies are in play.
  if (input.hasAllergies || declaredNormalized.size > 0) {
    flags.push(
      makeFlag(
        'NO_ALLERGEN_SAFETY_GUARANTEE',
        'info',
        false,
        'Partner kitchens are not certified allergen-free facilities. CaterCube requires the caterer to acknowledge this brief and the serving team to read it before serving; this is a control, not a medical guarantee.'
      )
    );
  }

  const acknowledgementFlagIds = flags
    .filter((flag) => flag.requiresClientAcknowledgement)
    .map((flag) => flag.id);

  return {
    flags,
    requiresClientAcknowledgement: acknowledgementFlagIds.length > 0,
    acknowledgementFlagIds
  };
}
