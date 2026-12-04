import { cpSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import { projectRoot, runtimeEntries } from './project.mjs';

let staging;
try {
  staging = mkdtempSync(join(projectRoot, '.dist-'));
  for (const entry of runtimeEntries) {
    cpSync(join(projectRoot, entry), join(staging, entry), {
      recursive: true, filter: source => !basename(source).startsWith('.'),
    });
  }
  rmSync(join(projectRoot, 'dist'), { recursive: true, force: true });
  renameSync(staging, join(projectRoot, 'dist'));
  console.log('Built static site in dist/.');
} catch (error) {
  if (staging) rmSync(staging, { recursive: true, force: true });
  console.error(error.message);
  process.exitCode = 1;
}
