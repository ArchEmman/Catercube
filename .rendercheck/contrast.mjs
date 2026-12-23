/** WCAG 2.2 contrast for every text/background pair the sign-in screens actually use. */
function lum(hex) {
  const c = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
  const f = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
const ratio = (a, b) => {
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};
const T = {
  canvas: '#f8f2e3', surface: '#fffdf7', subtle: '#f0e7d2', brand: '#17432e',
  brandSoft: '#e6eee7', textPrimary: '#18291f', textSecondary: '#4d5a51',
  textOnBrand: '#f6f1e1', border: '#e3d9c2', borderStrong: '#18291f',
  safe: '#14532d', safeBg: '#e3f0e4', warn: '#8a5200', warnBg: '#fbeecb',
  danger: '#9b2c1f', dangerBg: '#fbe8e3', accent: '#8a5200', accentFill: '#e8a33d'
};
const pairs = [
  ['body text on card', T.textSecondary, T.surface, 13, 'normal'],
  ['heading on card', T.textPrimary, T.surface, 17, 'normal'],
  ['hint text on card', T.textSecondary, T.surface, 12, 'normal'],
  ['error text on error bg', T.danger, T.dangerBg, 13, 'normal'],
  ['warn banner text', T.warn, T.warnBg, 13, 'normal'],
  ['primary button label', T.textOnBrand, T.brand, 15, 'normal'],
  ['primary button label (pressed)', T.textOnBrand, '#0f2f20', 15, 'normal'],
  ['turmeric accent on card', T.accent, T.surface, 13, 'normal'],
  ['ink label on turmeric fill', T.textPrimary, T.accentFill, 13, 'normal'],
  ['preview chip on green tint', T.safe, T.brandSoft, 12, 'normal'],
  ['disabled button label', T.textPrimary, T.border, 15, 'normal'],
  ['field label on card', T.textPrimary, T.surface, 13, 'normal'],
  ['input text on subtle field', T.textPrimary, T.subtle, 16, 'normal'],
  ['prefix on subtle field', T.textSecondary, T.subtle, 15, 'normal'],
  ['secondary button label', T.textPrimary, T.surface, 14, 'normal'],
  ['nested notice body', T.textSecondary, T.subtle, 13, 'normal'],
  ['unavailable detail', T.textSecondary, T.surface, 11, 'normal'],
  ['banner neutral text', T.textPrimary, T.subtle, 13, 'normal'],
  ['session reference caption', T.textSecondary, T.surface, 12, 'normal'],
  // S29 first-journey surfaces
  ['preview chip label', T.textSecondary, T.subtle, 12, 'normal'],
  ['event status chip', T.safe, T.safeBg, 12, 'normal'],
  ['first-run headline', T.textPrimary, T.surface, 18, 'normal'],
  ['first-run body', T.textSecondary, T.surface, 13, 'normal'],
  ['overview section title', T.textPrimary, T.surface, 14, 'normal'],
  ['overview quote total', T.textPrimary, T.surface, 16, 'normal'],
  ['overview meta line', T.textSecondary, T.surface, 13, 'normal'],
  ['tab label (inactive)', T.textPrimary, T.surface, 13, 'normal'],
  ['tab label (active)', T.textOnBrand, T.brand, 13, 'normal']
];
const rows = pairs.map(([name, fg, bg, size, weight]) => {
  const r = ratio(fg, bg);
  // WCAG 2.2 AA: 4.5:1 normal text, 3:1 for large text (>=18.66px bold or >=24px).
  const large = size >= 24 || (size >= 18.66 && weight === 'bold');
  const need = large ? 3 : 4.5;
  return { name, fg, bg, ratio: Number(r.toFixed(2)), need, pass: r >= need };
});
const fails = rows.filter((r) => !r.pass);
console.log(JSON.stringify({ checked: rows.length, fails, rows }, null, 1));
