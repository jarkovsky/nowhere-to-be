// The project's source files, for the scripts that work something out from them (world.mjs, modelpack.mjs).
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';

/** Every file under `folder` whose name ends in `ending`, in a settled order. */
export async function sources(folder, ending = '.js') {
  const entries = await readdir(folder, { withFileTypes: true });
  const found = await Promise.all(
    entries.map(entry => {
      const path = join(folder, entry.name);
      return entry.isDirectory() ? sources(path, ending) : entry.name.endsWith(ending) ? [path] : [];
    }),
  );
  return found.flat().sort();
}
