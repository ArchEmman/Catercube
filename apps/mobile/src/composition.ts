/**
 * Which spatial composition the event header uses (Session 39).
 *
 * Two genuinely different compositions are prototyped against the same data:
 *   'plate'  a full-bleed ink band, no imagery — the Session-38 composition.
 *   'field'  an illustrative banquet backdrop under a solid scrim, with a translucent sheet
 *            lapping over its lower edge — depth from a real tonal field, not a gradient.
 *
 * The choice is a build/render flag (CATERCUBE_COMPOSITION) so both can be rendered from the same
 * components and reviewed side by side, and so the owner's decision is a one-line change.
 */
export type Composition = 'frieze' | 'plate' | 'field';

const requested =
  typeof process !== 'undefined' && process.env ? process.env.CATERCUBE_COMPOSITION : undefined;

export const compositionName: Composition =
  requested === 'field' || requested === 'plate' ? requested : 'frieze';

/**
 * The opaque fallback is a first-class path, not an error state: reduced transparency, a device
 * that cannot answer the preference, or an asset that did not ship all land on the same solid
 * header. `CATERCUBE_NO_BACKDROP=1` lets the evidence renders prove that path.
 */
export const backdropAvailable: boolean =
  !(typeof process !== 'undefined' && process.env && process.env.CATERCUBE_NO_BACKDROP === '1');
