// Diagrams and notes that belong to a brief: data/<project>/briefs/<brief>/<file>.
import { mkdir, readdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// One plain file name, so it can never point at another folder.
const NAME = /^[\p{L}\p{N}_][\p{L}\p{N} _().,&+-]{0,120}\.(bpmn|dmn|mmd|mermaid|puml|plantuml|md|markdown|txt)$/iu;
export const MAX_FILE = 2_000_000;

/** [{ name, updatedAt }], by name. `dir` is the brief's path without ".md". */
export async function listFiles(dir) {
  const names = (await readdir(dir).catch(() => [])).filter((n) => NAME.test(n)).sort((a, b) => a.localeCompare(b));
  return Promise.all(names.map(async (name) => ({ name, updatedAt: (await stat(join(dir, name))).mtime.toISOString() })));
}

export const readDiagram = async (dir, name) => (NAME.test(name) ? readFile(join(dir, name), 'utf8').catch(() => null) : null);

/** Throws when a file can't be added. */
export function checkFile({ name, text }) {
  if (typeof name !== 'string' || !NAME.test(name)) throw new Error('This file can’t be added. Its name must end in .bpmn, .dmn, .mmd, .mermaid, .puml, .plantuml, .md or .txt, without special signs.');
  if (typeof text !== 'string' || !text.trim()) throw new Error(`${name} is empty.`);
  if (text.length > MAX_FILE) throw new Error(`${name} is too large. The limit is 2 MB.`);
  if (/\.(bpmn|dmn)$/i.test(name) && !/<(\w+:)?definitions[\s>]/.test(text)) throw new Error(`${name} is not a ${/bpmn$/i.test(name) ? 'BPMN' : 'DMN'} file.`);
}

export async function addFile(dir, { name, text }) {
  checkFile({ name, text });
  await mkdir(dir, { recursive: true });
  try {
    await writeFile(join(dir, name), text, { flag: 'wx' });
  } catch (e) {
    throw e.code === 'EEXIST' ? new Error(`There is already a file called ${name}. Remove that one first.`) : e;
  }
}

/** Nothing is thrown away: the file moves to the folder "removed" next to it. */
export async function removeFile(dir, name) {
  if (typeof name !== 'string' || !NAME.test(name)) throw new Error('There is no such file.');
  const to = join(dir, 'removed');
  await mkdir(to, { recursive: true });
  await rename(join(dir, name), join(to, `${Date.now()}-${name}`)).catch(() => {
    throw new Error(`${name} is not there any more.`);
  });
}
