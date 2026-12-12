/**
 * Node module hooks so the real `.tsx` screens can be server-rendered outside Metro:
 *  - maps `react-native` -> `react-native-web`, and stubs `expo-status-bar`;
 *  - transpiles `.ts`/`.tsx` with esbuild's JSX transform (the same one the bundler uses).
 */
import { transformSync } from 'esbuild';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export async function resolve(specifier, context, next) {
  if (specifier === 'react-native') {
    return next(new URL('./rn-inline-shim.mjs', import.meta.url).href, context);
  }
  if (specifier === 'expo-status-bar') {
    return {
      url: 'data:text/javascript,export const StatusBar=()=>null;export default {StatusBar};',
      shortCircuit: true
    };
  }
  // Metro allows extensionless relative imports (`./src/identities`); Node ESM does not. Try the
  // TS candidates the app tree actually uses before giving up.
  if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier) && context.parentURL) {
    const base = new URL(specifier, context.parentURL);
    for (const candidate of [`${base.href}.ts`, `${base.href}.tsx`, `${base.href}/index.ts`]) {
      if (existsSync(fileURLToPath(candidate))) return next(candidate, context);
    }
  }
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (url.endsWith('.tsx') || url.endsWith('.ts')) {
    let source = readFileSync(new URL(url), 'utf8');
    // App.tsx carries one Metro `require('./assets/brand/catercube-icon.png')`. esbuild's transform
    // would rewrite `require` into a throwing shim, so route it through a render-script-provided
    // hook instead (`globalThis.__rnRequire`, set by the render script before importing App).
    source = source.replace(/require\(/g, 'globalThis.__rnRequire(');
    const { code } = transformSync(source, {
      loader: url.endsWith('.tsx') ? 'tsx' : 'ts',
      format: 'esm',
      jsx: 'automatic',
      target: 'node22',
      // Keep imports untouched so the resolve hook above can alias them.
      sourcemap: false
    });
    return { format: 'module', source: code, shortCircuit: true };
  }
  return next(url, context);
}
