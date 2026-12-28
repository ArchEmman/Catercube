/**
 * Brand font loading — two families, OFL 1.1, bundled as local assets (no network font, no
 * telemetry, no runtime CDN):
 *
 *   display / titles / section titles → Newsreader (Production Type, OFL 1.1)
 *   body / captions / controls / numerals → IBM Plex Sans (IBM, OFL 1.1)
 *
 * The TTFs live in `assets/fonts` and are required as local assets, so the exact same bytes ship
 * to Expo native and to the web review bundle. Web (Arena preview and expo web): per-face
 * @font-face rules plus two grouped families (CaterCubeDisplay / CaterCubeBody) so inherited text
 * resolves a real face instead of synthesising bold. Native: expo-font registers each face under
 * the family names `tokens.type.*` uses.
 *
 * Harness note: `.rendercheck/build-live.mjs` stubs `expo-font` and turns `.ttf` requires into
 * data URLs; the node SSR harness never runs effects, so the native branch stays inert there.
 */
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

interface FontFace {
  readonly family: string;
  readonly weight: 400 | 500 | 600 | 700;
  readonly file: unknown;
}

const FACES: readonly FontFace[] = [
  { family: 'Newsreader_400Regular', weight: 400, file: require('../assets/fonts/Newsreader_400Regular.ttf') },
  { family: 'Newsreader_600SemiBold', weight: 600, file: require('../assets/fonts/Newsreader_600SemiBold.ttf') },
  { family: 'IBMPlexSans_400Regular', weight: 400, file: require('../assets/fonts/IBMPlexSans_400Regular.ttf') },
  { family: 'IBMPlexSans_600SemiBold', weight: 600, file: require('../assets/fonts/IBMPlexSans_600SemiBold.ttf') }
];

/** Metro/esbuild hand back a URL string or an asset descriptor; anything else is skipped. */
function assetUrl(file: unknown): string | null {
  if (typeof file === 'string' && file.length > 0) return file;
  if (file && typeof file === 'object' && 'uri' in file) {
    const uri = (file as { uri?: unknown }).uri;
    if (typeof uri === 'string' && uri.length > 0) return uri;
  }
  return null;
}

function faceCss(family: string, weight: number, url: string): string {
  return `@font-face{font-family:'${family}';src:url('${url}') format('truetype');font-weight:${weight};font-style:normal;font-display:swap}`;
}

function groupedCss(group: string, faces: readonly FontFace[], urls: readonly string[]): string {
  return faces
    .map((face, i) =>
      `@font-face{font-family:'${group}';src:url('${urls[i]}') format('truetype');` +
      `font-weight:${face.weight};font-style:normal;font-display:swap}`
    )
    .join('');
}

/**
 * Load the brand faces. One effect, platform-branched inside — hook order is identical
 * on every platform.
 */
export function useBrandFonts(): boolean {
  // Web injects its @font-face rules synchronously in the effect and the browser reflows text
  // itself; only native needs the render gate while expo-font registers the faces.
  const [ready, setReady] = useState<boolean>(Platform.OS === 'web');
  useEffect(() => {
    const faces = FACES;
    if (Platform.OS === 'web') {
      const g = globalThis as {
        document?: {
          getElementById(id: string): unknown;
          createElement(tag: string): { id: string; textContent: string | null };
          head: { appendChild(node: unknown): void };
        };
      };
      const doc = g.document;
      if (!doc) {
        setReady(true); // SSR: the node harness paints with fallback metrics
        return;
      }
      const marker = 'catercube-fonts';
      if (doc.getElementById(marker)) {
        setReady(true);
        return;
      }
      const urls = faces.map((f) => assetUrl(f.file)).filter((u): u is string => u !== null);
      if (urls.length === 0) {
        setReady(true); // assets unresolved in this harness — system font fallback
        return;
      }
      const rules = faces
        .map((f, i) => faceCss(f.family, f.weight, urls[i]!))
        .join('');
      const bodyGroup = 'CaterCubeBody';
      const displayGroup = 'CaterCubeDisplay';
      const bodyFaces = faces.filter((f) => f.family.startsWith('IBMPlexSans_'));
      const displayFaces = faces.filter((f) => f.family.startsWith('Newsreader_'));
      const bodyUrls = bodyFaces.map((f) => assetUrl(f.file)).filter((u): u is string => u !== null);
      const displayUrls = displayFaces.map((f) => assetUrl(f.file)).filter((u): u is string => u !== null);
      const style = doc.createElement('style');
      style.id = marker;
      style.textContent =
        rules +
        groupedCss(bodyGroup, bodyFaces, bodyUrls) +
        groupedCss(displayGroup, displayFaces, displayUrls) +
        `body,#root,button,input,textarea{font-family:'${bodyGroup}',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}`;
      doc.head.appendChild(style);
      setReady(true);
      return;
    }
    // Native: register the per-face family names the tokens reference.
    const expoFont = require('expo-font') as { loadAsync(map: Record<string, unknown>): Promise<void> };
    const map: Record<string, unknown> = {};
    for (const face of faces) map[face.family] = face.file;
    void expoFont
      .loadAsync(map)
      .catch(() => {
        // Font loading must never block the app; system font remains the fallback.
      })
      .finally(() => setReady(true));
  }, []);
  // Render gate: text is only laid out once the real faces are registered, so the first frame is
  // never measured with the system font (which would reflow every screen when the faces land).
  return ready;
}
