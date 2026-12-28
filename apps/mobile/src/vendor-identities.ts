/**
 * Vendor identity emblems — the "polished, clearly synthetic demo identity" the owner
 * specified for vendor presentation (2026-12).
 *
 * No approved real vendor photography exists for the pilot fixtures, and none is
 * invented: these are illustrated emblem tiles (flat two-tone marks, no text, no photos,
 * no people) generated for the two fixture vendors. The fixture display names keep their
 * "(Synthetic Fixture)" suffix — the emblem is identity presentation, never proof,
 * verification, or a claim about a real kitchen.
 *
 * Unknown vendor ids return null: callers fall back to a neutral letter tile rather
 * than showing the wrong identity.
 */
import type { ImageSourcePropType } from 'react-native';

const RULES: ReadonlyArray<{
  match: RegExp;
  source: ImageSourcePropType;
  label: string;
}> = [
  {
    match: /dakshin|demo_vendor_spice/i,
    source: require('../assets/vendor/dakshin-hearth.png'),
    label: 'Dakshin Hearth Kitchens demo emblem'
  },
  {
    match: /konkan|demo_vendor_coastal/i,
    source: require('../assets/vendor/konkan-leaf.png'),
    label: 'Konkan Leaf & Heritage Caterers demo emblem'
  }
];

export function vendorEmblemFor(idOrName: string): { source: ImageSourcePropType; label: string } | null {
  const rule = RULES.find((r) => r.match.test(idOrName));
  return rule ? { source: rule.source, label: rule.label } : null;
}
