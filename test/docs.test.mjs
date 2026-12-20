import assert from 'node:assert/strict';
import { test } from 'node:test';
import { docsHtml, filterDocs } from '../public/docs.js';
import { DOC_TABS, docsQuery, readDocs, statusOf, titleOf } from '../src/docs.mjs';
import { demoProject } from './demo.mjs';

const blob = (text, over = {}) => ({ oid: 'abc', byteSize: text?.length ?? 0, isBinary: false, isTruncated: false, text, ...over });
const entry = (name, text, over = {}) => ({ name, path: `docs/adr/${name}`, type: 'blob', object: blob(text), ...over });
const answer = (adr, design = null) => ({ defaultBranchRef: { name: 'main' }, adr, design });

test('the title is the first # heading, otherwise the file name', () => {
  assert.equal(titleOf('Intro\n## Not this\n# The title\n', 'a.md'), 'The title');
  assert.equal(titleOf('no heading', 'a.md'), 'a.md');
  assert.equal(titleOf(null, 'a.md'), 'a.md');
});

test('the status is the Status: line, without stars', () => {
  assert.equal(statusOf('# T\n\nStatus: Accepted\n'), 'Accepted');
  assert.equal(statusOf('# T\n\n**Status:** Proposed\n'), 'Proposed');
  assert.equal(statusOf('# T\n\n**Status**: Superseded by 7\n'), 'Superseded by 7');
  assert.equal(statusOf('# T\n\nThe status quo\n'), null);
});

test('a folder gives its .md files by name, without README.md', () => {
  const tabs = readDocs(answer({ entries: [entry('0002-b.md', '# B'), entry('README.md', '# Index'), entry('0001-a.md', '# A\nStatus: Accepted'), entry('notes.txt', 'x'), entry('sub', null, { type: 'tree', object: {} })] }), 'o/r');
  assert.equal(tabs.length, 1);
  assert.deepEqual(tabs[0].docs.map((x) => x.name), ['0001-a.md', '0002-b.md']);
  const [a] = tabs[0].docs;
  assert.deepEqual([a.title, a.status, a.version, a.path], ['A', 'Accepted', 'abc', 'docs/adr/0001-a.md']);
  assert.equal(a.url, 'https://github.com/o/r/blob/main/docs/adr/0001-a.md');
  assert.equal(a.text, '# A\nStatus: Accepted');
});

test('a folder or file that is not there, or is empty, gives no tab', () => {
  assert.deepEqual(readDocs(answer(null, null), 'o/r'), []);
  assert.deepEqual(readDocs(answer({ entries: [] }), 'o/r'), []);
  assert.deepEqual(readDocs(answer({ entries: [entry('README.md', '# x')] }), 'o/r'), []);
  assert.deepEqual(readDocs(null, 'o/r'), []);
});

test('a path to one .md file is one document', () => {
  const tabs = readDocs({ defaultBranchRef: { name: 'main' }, rules: blob('# Rules\nStatus: Draft') }, 'o/r', [{ id: 'rules', name: 'Rules', path: 'docs/rules.md' }]);
  assert.deepEqual(tabs.map((t) => [t.id, t.docs.length, t.docs[0].name, t.docs[0].title]), [['rules', 1, 'rules.md', 'Rules']]);
});

test('a document that is too big or not text keeps its title and link only', () => {
  const [big, bin] = readDocs(answer({ entries: [entry('a.md', 'x', { object: blob('# Big', { byteSize: 5_000_000 }) }), entry('b.md', null, { object: blob(null, { isBinary: true }) })] }), 'o/r')[0].docs;
  assert.deepEqual([big.text, big.title, big.url.endsWith('/a.md')], [null, 'a.md', true]);
  assert.equal(bin.text, null);
});

test('one question holds every tab in the table', () => {
  const q = docsQuery();
  for (const t of DOC_TABS) assert.ok(q.includes(`${t.id}:object(expression:"HEAD:${t.path.replace(/\/$/, '')}")`), t.id);
  assert.equal(q.match(/repository\(/g).length, 1);
});

test('the search holds every word, in title or text', () => {
  const docs = [{ title: 'Buttons', text: 'One main button' }, { title: 'Colour', text: 'Never only colour' }, { title: 'Bare', text: null }];
  assert.deepEqual(filterDocs(docs, 'button').map((x) => x.title), ['Buttons']);
  assert.deepEqual(filterDocs(docs, 'never COLOUR').map((x) => x.title), ['Colour']);
  assert.equal(filterDocs(docs, '  ').length, 3);
  assert.deepEqual(filterDocs(docs, 'bare').map((x) => x.title), ['Bare']);
});

test('the page lists titles and statuses, and opens one document at the address of its file', () => {
  const d = { repo: 'example/demo', ...demoProject().github() };
  const ui = { ic: () => '', href: (r) => `#/${[r.project, r.view, r.item].filter(Boolean).join('/')}` };
  const tab = d.docs[0];
  const list = docsHtml(d, { project: 'demo' }, tab, null, '', ui);
  assert.match(list, /ADR-0001/);
  assert.match(list, /Accepted/);
  assert.match(list, /href="#\/demo\/adr\/0001-use-email-for-sign-in\.md"/);
  assert.doesNotMatch(docsHtml(d, { project: 'demo' }, tab, null, 'deleted', ui), /ADR-0001/);
  const open = docsHtml(d, { project: 'demo' }, tab, '0001-use-email-for-sign-in.md', '', ui);
  assert.match(open, /A customer signs in/);
  assert.match(open, /blob\/main\/docs\/adr\/0001-use-email-for-sign-in\.md/);
  assert.match(open, /Back to ADR/);
});
