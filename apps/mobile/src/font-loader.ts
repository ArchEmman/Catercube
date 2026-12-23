/**
 * Brand font loading for the two review treatments (OFL fonts bundled via npm — no runtime
 * CDN, no telemetry).
 *
 * Web (Arena preview and expo web): grouped @font-face rules so inherited text resolves the
 * right weight (400–800) instead of synthesising bold from a single face; the per-face family
 * names used by `tokens.type.*` are registered too. Native: expo-font registers each face
 * family exactly as named in the tokens — the full native body-text pass happens only after
 * the owner approves a direction.
 *
 * Harness notes: `.rendercheck/build-live.mjs` stubs `expo-font` and loads `.ttf` as file
 * assets; the node SSR harness never runs effects, so the dynamic native require is inert there.
 */
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { activeTreatmentId, type TreatmentId } from './tokens';

interface FontFace {
  readonly family: string;
  readonly weight: 400 | 500 | 600 | 700 | 800;
  readonly file: unknown;
}

function facesFor(treatment: TreatmentId): readonly FontFace[] {
  if (treatment === 'B') {
    return [
      { family: 'Archivo_600SemiBold', weight: 600, file: require('@expo-google-fonts/archivo/600SemiBold/Archivo_600SemiBold.ttf') },
      { family: 'Archivo_700Bold', weight: 700, file: require('@expo-google-fonts/archivo/700Bold/Archivo_700Bold.ttf') },
      { family: 'IBMPlexSans_400Regular', weight: 400, file: require('@expo-google-fonts/ibm-plex-sans/400Regular/IBMPlexSans_400Regular.ttf') },
      { family: 'IBMPlexSans_500Medium', weight: 500, file: require('@expo-google-fonts/ibm-plex-sans/500Medium/IBMPlexSans_500Medium.ttf') },
      { family: 'IBMPlexSans_600SemiBold', weight: 600, file: require('@expo-google-fonts/ibm-plex-sans/600SemiBold/IBMPlexSans_600SemiBold.ttf') },
      { family: 'IBMPlexSans_700Bold', weight: 700, file: require('@expo-google-fonts/ibm-plex-sans/700Bold/IBMPlexSans_700Bold.ttf') }
    ];
  }
  return [
    { family: 'Fraunces_600SemiBold', weight: 600, file: require('@expo-google-fonts/fraunces/600SemiBold/Fraunces_600SemiBold.ttf') },
    { family: 'Fraunces_700Bold', weight: 700, file: require('@expo-google-fonts/fraunces/700Bold/Fraunces_700Bold.ttf') },
    { family: 'Inter_400Regular', weight: 400, file: require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf') },
    { family: 'Inter_500Medium', weight: 500, file: require('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf') },
    { family: 'Inter_600SemiBold', weight: 600, file: require('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf') },
    { family: 'Inter_700Bold', weight: 700, file: require('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf') },
    { family: 'Inter_800ExtraBold', weight: 800 as unknown as 700, file: require('@expo-google-fonts/inter/800ExtraBold/Inter_800ExtraBold.ttf') }
  ];
}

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
 * Load the active treatment's faces. One effect, platform-branched inside — hook order is
 * identical on every platform.
 */
export function useBrandFonts(): void {
  useEffect(() => {
    const faces = facesFor(activeTreatmentId);
    if (Platform.OS === 'web') {
      const g = globalThis as {
        document?: {
          getElementById(id: string): unknown;
          createElement(tag: string): { id: string; textContent: string | null };
          head: { appendChild(node: unknown): void };
        };
      };
      const doc = g.document;
      if (!doc) return; // SSR: no document, nothing to inject
      const marker = 'catercube-fonts';
      if (doc.getElementById(marker)) return;
      const urls = faces.map((f) => assetUrl(f.file)).filter((u): u is string => u !== null);
      if (urls.length === 0) return; // assets unresolved in this harness — system font fallback
      const rules = faces
        .map((f, i) => faceCss(f.family, f.weight, urls[i]!))
        .join('');
      const bodyGroup = activeTreatmentId === 'B' ? 'CaterCubeBodyB' : 'CaterCubeBodyA';
      const displayGroup = activeTreatmentId === 'B' ? 'CaterCubeDisplayB' : 'CaterCubeDisplayA';
      const bodyFaces = faces.filter((f) => f.family.startsWith('Inter_') || f.family.startsWith('IBMPlexSans_'));
      const displayFaces = faces.filter((f) => f.family.startsWith('Fraunces_') || f.family.startsWith('Archivo_'));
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
      return;
    }
    // Native: register the per-face family names the tokens reference.
    const expoFont = require('expo-font') as { loadAsync(map: Record<string, unknown>): Promise<void> };
    const map: Record<string, unknown> = {};
    for (const face of faces) map[face.family] = face.file;
    void expoFont.loadAsync(map).catch(() => {
      // Font loading must never block the app; system font remains the fallback.
    });
  }, []);
}
