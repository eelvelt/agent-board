// What agents leave for the next one: data/<project>/handoffs/<ticket, plan or lead>.md
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';

export async function readHandoffs(root, id) {
  const dir = join(root, 'data', id, 'handoffs');
  return (await readdir(dir).catch(() => [])).filter((n) => n.endsWith('.md')).map((n) => ({ slug: n.slice(0, -3).toLowerCase(), path: join(dir, n).replaceAll('\\', '/') }));
}
