// The documents of a project that get a tab of their own (ADR, Design system), read from the default branch.
// One table says which tab shows what. A path ending in `.md` is one file; any other path is a folder.
export const DOC_TABS = [
  { id: 'adr', name: 'ADR', path: 'docs/adr/' },
  { id: 'design', name: 'Design system', path: 'docs/design/' },
];

/** Bigger than this, a document is only a title and a link. */
const MAX_BYTES = 200_000;

const BLOB = 'oid byteSize isBinary isTruncated text';
const objectOf = (path) => `object(expression:${JSON.stringify(`HEAD:${path.replace(/\/$/, '')}`)}){... on Blob{${BLOB}} ... on Tree{entries{name path type object{... on Blob{${BLOB}}}}}}`;

/** One GraphQL question for every tab in the table. */
export const docsQuery = (tabs = DOC_TABS) =>
  `query($owner:String!,$name:String!){repository(owner:$owner,name:$name){defaultBranchRef{name} ${tabs.map((t) => `${t.id}:${objectOf(t.path)}`).join(' ')}}}`;

/** The first `# ` heading, otherwise the file's name. */
export const titleOf = (text, name) => text?.match(/^# +(.+?) *#*\s*$/m)?.[1].trim() || name;
/** The `Status:` line, without the `*` or `_` around it. */
export const statusOf = (text) => text?.match(/^[ \t]*[*_]*Status[*_]*[ \t]*:[*_]*[ \t]*(.+)$/im)?.[1].replace(/[*_]/g, '').trim() || null;

const isDoc = (name) => /\.md$/i.test(name) && name.toLowerCase() !== 'readme.md';

function documentOf({ repo, branch, path, name, blob }) {
  const text = blob.text != null && !blob.isBinary && !blob.isTruncated && blob.byteSize <= MAX_BYTES ? blob.text : null;
  return { name, path, version: blob.oid, title: titleOf(text, name), status: statusOf(text), text, url: `https://github.com/${repo}/blob/${encodeURIComponent(branch)}/${path.split('/').map(encodeURIComponent).join('/')}` };
}

/** The tabs that have at least one document: [{ id, name, docs }]. A folder or file that is not there gives nothing. */
export function readDocs(data, repo, tabs = DOC_TABS) {
  const branch = data?.defaultBranchRef?.name ?? 'HEAD';
  return tabs
    .map((tab) => {
      const found = data?.[tab.id];
      const files = !found ? [] : found.entries ? found.entries.filter((e) => e.type === 'blob' && e.object && isDoc(e.name)).map((e) => ({ path: e.path, name: e.name, blob: e.object })) : found.oid ? [{ path: tab.path, name: tab.path.split('/').pop(), blob: found }] : [];
      const docs = files.map((f) => documentOf({ repo, branch, ...f })).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
      return { id: tab.id, name: tab.name, docs };
    })
    .filter((t) => t.docs.length);
}
