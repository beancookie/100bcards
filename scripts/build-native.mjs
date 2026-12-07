/* Build the web assets Capacitor ships inside the Android/iOS shell.
 *
 * The game stays plain ES modules. The only extra step is bundling the
 * Capacitor bridge (which imports @capacitor/* packages) into a single ESM
 * file so the WebView can load it without a module resolver.
 */
import { cpSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import { build } from 'esbuild';
import { projectRoot, runtimeEntries } from './project.mjs';

const outDir = join(projectRoot, 'dist-native');
const staging = mkdtempSync(join(projectRoot, '.dist-native-'));

try {
  for (const entry of runtimeEntries) {
    cpSync(join(projectRoot, entry), join(staging, entry), {
      recursive: true,
      filter: source => !basename(source).startsWith('.'),
    });
  }
  await build({
    entryPoints: [join(projectRoot, 'src/native/bridge.js')],
    outfile: join(staging, 'src/native/bridge.js'),
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: ['es2020'],
    minify: true,
    legalComments: 'none',
    logLevel: 'warning',
  });
  rmSync(outDir, { recursive: true, force: true });
  renameSync(staging, outDir);
  console.log('Built Capacitor web assets in dist-native/.');
} catch (error) {
  rmSync(staging, { recursive: true, force: true });
  console.error(error.message ?? error);
  process.exitCode = 1;
}
