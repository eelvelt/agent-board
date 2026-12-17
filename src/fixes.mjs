// Fix requests on disk: data/<project>/fixes/<pr>.json
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const dirOf = (root, id) => join(root, 'data', id, 'fixes');

export async function readFixes(root, id) {
  const dir = dirOf(root, id);
  const fixes = {};
  for (const name of (await readdir(dir).catch(() => [])).filter((n) => /^\d+\.json$/.test(n))) {
    const fix = await readFile(join(dir, name), 'utf8').then(JSON.parse).catch(() => null);
    if (fix?.pr) fixes[fix.pr] = fix;
  }
  return fixes;
}

export async function writeFix(root, id, fix) {
  const file = join(dirOf(root, id), `${Number(fix.pr)}.json`);
  await mkdir(dirOf(root, id), { recursive: true });
  // Written next to it first, so a reader never sees half a file.
  await writeFile(`${file}.tmp`, JSON.stringify(fix, null, 2));
  await rename(`${file}.tmp`, file);
}

export const removeFix = (root, id, pr) => rm(join(dirOf(root, id), `${Number(pr)}.json`), { force: true });
