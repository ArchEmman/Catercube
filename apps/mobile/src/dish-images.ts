/**
 * Dish photography for the food-led menu surfaces (host overview, planner dish step,
 * caterer kitchen). The images are bundled locally (no runtime CDN, no network): generated
 * editorial photographs used as ILLUSTRATIVE art for the synthetic fixture dishes — they
 * are not vendor-supplied, not proof of any dish, and carry no claim beyond "here is what
 * this kind of dish looks like". Matched against the fixed fixture dish names; unknown
 * dishes return null and the caller falls back to text-only rows.
 */
export type DishImageSource = { readonly uri: string } | number;

const RULES: ReadonlyArray<readonly [RegExp, DishImageSource]> = [
  [/paneer tikka/i, require('../assets/menu/paneer-tikka.jpg')],
  [/avial/i, require('../assets/menu/avial-appam.jpg')],
  [/black dal|saffron pulao/i, require('../assets/menu/dal-pulao.jpg')],
  [/payasam/i, require('../assets/menu/coconut-payasam.jpg')]
];

export function dishImageFor(name: string): DishImageSource | null {
  for (const [pattern, source] of RULES) {
    if (pattern.test(name)) return source;
  }
  return null;
}
