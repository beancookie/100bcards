import { existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve, sep } from 'node:path';

export const projectRoot = fileURLToPath(new URL('../', import.meta.url));
export const runtimeEntries = ['index.html', 'src', 'assets'];

export function runtimePath(root, pathname) {
  const name = decodeURIComponent(pathname).replace(/^\/+/, '');
  if (name.split('/').some(part => part.startsWith('.'))) return null;
  const path = resolve(root, name || 'index.html');
  if (!path.startsWith(resolve(root) + sep)) return null;
  const relative = path.slice(resolve(root).length + 1);
  if (!runtimeEntries.some(entry => relative === entry || relative.startsWith(entry + sep))) return null;
  if (!existsSync(path)) return null;
  return statSync(path).isDirectory() ? join(path, 'index.html') : path;
}
