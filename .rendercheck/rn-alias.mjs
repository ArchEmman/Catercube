/**
 * Node module hooks so the real `.tsx` screens can be server-rendered outside Metro:
 *  - maps `react-native` -> `react-native-web`, and stubs `expo-status-bar`;
 *  - transpiles `.ts`/`.tsx` with esbuild's JSX transform (the same one the bundler uses).
 */
import { transformSync } from 'esbuild';
import { readFileSync } from 'node:fs';

export async function resolve(specifier, context, next) {
  if (specifier === 'react-native') return next('react-native-web', context);
  if (specifier === 'expo-status-bar') {
    return {
      url: 'data:text/javascript,export const StatusBar=()=>null;export default {StatusBar};',
      shortCircuit: true
    };
  }
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (url.endsWith('.tsx') || url.endsWith('.ts')) {
    const source = readFileSync(new URL(url), 'utf8');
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
