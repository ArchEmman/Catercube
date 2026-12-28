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
  // Session-35 palette: cool neutrals, one brand hue (petrol), status colours only on statuses.
  // Session-37 "deep harbour" (docs/COLOR_STUDY_S37.md).
  canvas: '#edf2f4', paper: '#fbfdfd', surface: '#ffffff', subtle: '#e4ebee', brand: '#0b3a46',
  brandPressed: '#072a34', brandSubtle: '#ddebee', textPrimary: '#0a1418', textSecondary: '#4a555c',
  textOnBrand: '#ffffff', border: '#d5dee2', borderStrong: '#6b7880',
  safe: '#146b3a', safeBg: '#e3efe7', warn: '#8a5300', warnBg: '#fbf0de',
  danger: '#9e2b20', dangerBg: '#fbe9e7', chrome: '#0a1014',
  ink: '#081014', inkRaised: '#102028', inkText: '#f2f7f8', inkMuted: '#9db0b6',
  brandBright: '#5fe3c8', brandBrightInk: '#0a6f5f', focusRing: '#0b5f6b'
};
const pairs = [
  ['body text on card', T.textSecondary, T.surface, 13, 'normal'],
  ['heading on card', T.textPrimary, T.surface, 17, 'normal'],
  ['hint text on card', T.textSecondary, T.surface, 12, 'normal'],
  ['error text on error bg', T.danger, T.dangerBg, 13, 'normal'],
  ['warn banner text', T.warn, T.warnBg, 13, 'normal'],
  ['primary button label', T.textOnBrand, T.brand, 15, 'normal'],
  ['primary button label (pressed)', T.textOnBrand, T.brandPressed, 15, 'normal'],
  ['header title on chrome', T.textOnBrand, T.chrome, 17, 'normal'],
  ['app-bar role title', T.textOnBrand, T.chrome, 17, 'normal'],
  ['app-bar persona caption', T.textOnBrand, T.chrome, 13, 'normal'],
  ['step number on card', T.brand, T.surface, 13, 'normal'],
  ['selected row on brand tint', T.textPrimary, T.brandSubtle, 16, 'normal'],
  ['safety value on canvas block', T.textPrimary, T.canvas, 16, 'normal'],
  ['pending ack on canvas block', T.warn, T.canvas, 13, 'normal'],
  ['confirmed ack on canvas block', T.safe, T.canvas, 13, 'normal'],
  ['active tab label', T.brand, T.surface, 12, 'normal'],
  ['disabled button label', T.textSecondary, T.subtle, 15, 'normal'],
  ['field label on card', T.textPrimary, T.surface, 13, 'normal'],
  ['input text on field', T.textPrimary, T.surface, 16, 'normal'],
  ['secondary button label', T.textPrimary, T.surface, 14, 'normal'],
  ['nested notice body', T.textSecondary, T.subtle, 13, 'normal'],
  ['banner neutral text', T.textPrimary, T.subtle, 13, 'normal'],
  ['session reference caption', T.textSecondary, T.surface, 12, 'normal'],
  ['preview chip label', T.textPrimary, T.subtle, 12, 'normal'],
  ['event status chip (neutral)', T.textPrimary, T.subtle, 12, 'normal'],
  ['success chip label', T.safe, T.safeBg, 12, 'normal'],
  ['first-run headline', T.textPrimary, T.surface, 18, 'normal'],
  ['first-run body', T.textSecondary, T.surface, 13, 'normal'],
  ['overview section title', T.textPrimary, T.surface, 14, 'normal'],
  ['overview quote total', T.textPrimary, T.surface, 16, 'normal'],
  ['overview meta line', T.textSecondary, T.surface, 13, 'normal'],
  ['tab label (inactive)', T.textSecondary, T.surface, 12, 'normal'],
  ['brand link on canvas', T.brand, T.canvas, 13, 'normal'],
  ['control border on surface (UI)', T.borderStrong, T.surface, 15, 'normal', 'ui'],
  // Session-36: ink tiles and the bright brand punctuation that sits on them.
  ['ink tile body text', T.inkText, T.ink, 16, 'normal'],
  ['ink tile muted caption', T.inkMuted, T.ink, 13, 'normal'],
  ['ink tile hero figure', T.inkText, T.ink, 44, 'bold'],
  ['ink tile brand marker/label', T.brandBright, T.ink, 13, 'normal'],
  ['ink tile nested surface', T.inkText, T.inkRaised, 16, 'normal'],
  ['ink tile muted on raised', T.inkMuted, T.inkRaised, 13, 'normal'],
  ['bright brand figure on ink', T.brandBright, T.inkRaised, 28, 'bold'],
  ['bright brand on light surface', T.brandBrightInk, T.surface, 13, 'normal'],
  ['bright brand on canvas', T.brandBrightInk, T.canvas, 13, 'normal'],
  ['focus ring on surface (UI)', T.focusRing, T.surface, 15, 'normal', 'ui'],
  // Session-37 additions: the paper sheet and the signal end on light surfaces.
  ['body text on paper', T.textSecondary, T.paper, 16, 'normal'],
  ['heading on paper', T.textPrimary, T.paper, 22, 'normal'],
  ['selected row text on brand tint', T.textPrimary, T.brandSubtle, 16, 'normal'],
  ['signal label on surface', T.brandBrightInk, T.surface, 13, 'normal'],
  ['signal label on paper', T.brandBrightInk, T.paper, 13, 'normal'],
  ['focus ring on paper (UI)', T.focusRing, T.paper, 15, 'normal', 'ui'],
  ['brand on paper', T.brand, T.paper, 13, 'normal']
];
const rows = pairs.map(([name, fg, bg, size, weight, kind]) => {
  const r = ratio(fg, bg);
  // WCAG 2.2 AA: 4.5:1 normal text, 3:1 for large text (>=18.66px bold or >=24px) and
  // for non-text UI component boundaries (kind === 'ui').
  const large = size >= 24 || (size >= 18.66 && weight === 'bold');
  const need = kind === 'ui' ? 3 : large ? 3 : 4.5;
  return { name, fg, bg, ratio: Number(r.toFixed(2)), need, pass: r >= need };
});
const fails = rows.filter((r) => !r.pass);
console.log(JSON.stringify({ checked: rows.length, fails, rows }, null, 1));
