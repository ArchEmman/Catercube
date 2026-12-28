/**
 * Build the LIVE interactive preview bundle (out/live.js) for the Arena preview on :8080.
 *
 * The real App.tsx is bundled for the browser with react-native-web — no mocks of app code.
 * Aliases/stubs are infrastructure-only:
 *  - react-native → react-native-web (official web implementation of the RN primitives);
 *  - expo-status-bar → a no-op (a status bar is meaningless in a browser page);
 *  - .png/.jpg assets → `{ uri: dataURL }` modules, matching what Metro returns to `Image`.
 * The sandbox environment is pinned by defines: __DEV__ true, demo identities allowed, and no
 * provider URL/key/flag — so the app resolves to `demo_only` and every call stays local.
 */
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const envDefines = {
  'process.env.NODE_ENV': '"development"',
  'process.env.EXPO_PUBLIC_SUPABASE_URL': 'undefined',
  'process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY': 'undefined',
  'process.env.EXPO_PUBLIC_SUPABASE_AUTH_ENABLED': 'undefined',
  'process.env.EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED': 'undefined',
  'process.env.EXPO_PUBLIC_DEPLOYMENT': 'undefined',
  __DEV__: 'true',
  // Skips the welcome entrance animation in the browser preview only (see first-journey-screens).
  __CATERCUBE_LIVE_PREVIEW__: 'true'
};

await build({
  entryPoints: [fileURLToPath(new URL('./live-main.tsx', import.meta.url))],
  bundle: true,
  outfile: fileURLToPath(new URL('./out/live.js', import.meta.url)),
  format: 'iife',
  platform: 'browser',
  target: 'es2020',
  jsx: 'automatic',
  define: envDefines,
  alias: {
    'react-native': 'react-native-web'
  },
  // Font files become sibling asset URLs in out/ (the font-loader injects @font-face from them).
  loader: { '.ttf': 'file' },
  plugins: [
    {
      name: 'expo-status-bar-stub',
      setup(build) {
        build.onResolve({ filter: /^expo-status-bar$/ }, () => ({
          path: 'expo-status-bar',
          namespace: 'stub'
        }));
        build.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
          contents: `export const StatusBar = () => null;`,
          loader: 'js'
        }));
      }
    },
    {
      // expo-secure-store is only reached through a dynamic import inside the real-session path
      // (SecureSessionManager). The sandbox gate in this build resolves to demo_only with provider
      // null and shell null, so the import site is never executed; stubbing it here keeps the
      // browser bundle free of expo-modules-core (which pulls native TurboModule declarations).
      name: 'expo-native-module-stubs',
      setup(build) {
        build.onResolve({ filter: /^expo-secure-store$|^expo-modules-core$/ }, () => ({
          path: 'expo-stub',
          namespace: 'stub'
        }));
        build.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
          contents: `export default {}; export const getItemAsync = () => Promise.reject(new Error('unavailable in live preview')); export const setItemAsync = () => Promise.reject(new Error('unavailable in live preview')); export const deleteItemAsync = () => Promise.reject(new Error('unavailable in live preview')); export const WHEN_UNLOCKED = 0;`,
          loader: 'js'
        }));
      }
    },
    {
      // expo-font is only required inside the native branch of font-loader's effect; the web
      // branch injects grouped @font-face CSS instead. Stub keeps expo-modules-core out of the
      // browser bundle (same rationale as the expo-secure-store stub above).
      name: 'expo-font-stub',
      setup(build) {
        build.onResolve({ filter: /^expo-font$/ }, () => ({
          path: 'expo-font',
          namespace: 'stub'
        }));
        build.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
          contents: `export const loadAsync = () => Promise.resolve(); export const useFonts = () => [true, null]; export const isLoaded = () => true; export default {};`,
          loader: 'js'
        }));
      }
    },
    {
      name: 'image-asset-modules',
      setup(build) {
        build.onLoad({ filter: /\.(png|jpg|jpeg)$/ }, (args) => {
          const data = readFileSync(args.path).toString('base64');
          const mime = args.path.toLowerCase().endsWith('.png') ? 'png' : 'jpeg';
          return {
            contents: `module.exports = { uri: "data:image/${mime};base64,${data}" };`,
            loader: 'js'
          };
        });
      }
    }
  ]
});

/* Provenance, not decoration: the served page must name the commit its bytes came from and the
   hash of those bytes, so "which build am I looking at" is answerable without trusting anyone. */
const git = (args) => {
  try {
    return execFileSync('git', args, { cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
};
const COMMIT = git(['rev-parse', 'HEAD']);
const COMMIT_SHORT = COMMIT.slice(0, 7);
const DIRTY = git(['status', '--porcelain']) ? 'dirty' : 'clean';
const BUILD_STAMP = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 14);
const liveHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>CaterCube pilot · LIVE interactive preview · ${COMMIT_SHORT} · ${BUILD_STAMP}</title>
<meta name="build" content="${COMMIT_SHORT} ${DIRTY} ${BUILD_STAMP} tokens-v8">
<meta name="commit" content="${COMMIT}">
<style>
  html,body{margin:0;padding:0;height:100%;background:#0a1014;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
  /* 100% first, then 100dvh where supported: on a phone browser the dynamic viewport keeps the
     last row reachable when the toolbars collapse. */
  #phone{height:100%;height:100dvh;max-width:430px;margin:0 auto;background:#edf2f4;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;position:relative;display:flex;flex-direction:column;flex:1}
  /* The app root is flex:1 (correct on a phone, where the OS gives it the screen). A browser has
     to be told the height explicitly, or the RN-web ScrollView grows with its content and nothing
     can scroll: the mount point is absolutely filled, and every flex child may shrink. */
  #root{position:relative;height:100%;flex:1;min-height:0}
  #root > div{height:100%;min-height:0;display:flex;flex-direction:column}
  #root > div > div{flex:1;min-height:0}
  /* Phones: drop the desktop frame and let the document itself scroll. Even if a native-browser
     quirk defeats the inner RN-web scroll container, every row stays reachable. */
  @media (max-width:499px){
    html,body{height:auto}
    #phone{height:auto;min-height:100dvh;overflow:visible;max-width:none;border-radius:0;box-shadow:none}
    #root{height:auto;min-height:0}
    #root > div{height:auto;min-height:0}
    #root > div > div{height:auto;min-height:0;flex:1 0 auto}
  }
  @media (min-width:500px){
    body{padding:16px 0}
    #phone{height:calc(100% - 32px);height:calc(100dvh - 32px);border-radius:24px;box-shadow:0 24px 70px rgba(0,0,0,.55)}
  }
  /* Build tag: proves which bundle is running. Fades to a faint mark, ignores pointers. */
  #buildtag{position:fixed;right:10px;bottom:10px;z-index:60;pointer-events:none;
    font:500 10px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.02em;
    color:#e9f4f6;background:rgba(8,16,20,.78);padding:5px 7px;border-radius:7px;
    animation:tagfade 700ms ease 6s forwards}
  @keyframes tagfade{to{opacity:.12}}
  @media (prefers-reduced-motion:reduce){#buildtag{animation:none;opacity:.5}}
</style></head><body>
<div id="phone"><div id="root" style="height:100%"></div></div>
<div id="buildtag">${COMMIT_SHORT}${DIRTY === 'dirty' ? '+dirty' : ''} · ${BUILD_STAMP}</div>
<script>window.global = window;</script>
<script src="live.js?v=${BUILD_STAMP}"></script>
</body></html>`;
writeFileSync(fileURLToPath(new URL('./out/live.html', import.meta.url)), liveHtml);

const bundleBytes = readFileSync(fileURLToPath(new URL('./out/live.js', import.meta.url)));
const BUNDLE_SHA = createHash('sha256').update(bundleBytes).digest('hex');
const manifest = {
  commit: COMMIT,
  commitShort: COMMIT_SHORT,
  workingTree: DIRTY,
  stamp: BUILD_STAMP,
  tokens: 'v8',
  bundle: { file: 'live.js', bytes: bundleBytes.length, sha256: BUNDLE_SHA },
  builtAt: new Date().toISOString()
};
writeFileSync(fileURLToPath(new URL('./out/build.json', import.meta.url)), JSON.stringify(manifest, null, 2));
console.log(`live preview bundle + page written to .rendercheck/out/`);
console.log(`  commit ${COMMIT_SHORT} (${DIRTY}) · build ${BUILD_STAMP} · live.js sha256 ${BUNDLE_SHA.slice(0, 16)}…`);
