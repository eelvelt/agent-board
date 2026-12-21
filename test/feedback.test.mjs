import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildFeedback, feedbackColumn } from '../src/feedback.mjs';
import { feedbackHtml } from '../public/feedback.js';
import { demoProject, issue } from './demo.mjs';

const fb = (n, labels = [], over = {}) => issue(n, `Report ${n}`, { labels: ['feedback', ...labels], ...over });
const CLOSED = { state: 'CLOSED', stateReason: 'COMPLETED', closedAt: new Date(Date.now() - 1e6).toISOString() };

test('a report lands in the column its labels and state say', () => {
  assert.equal(feedbackColumn(fb(1)), 'new');
  assert.equal(feedbackColumn(fb(1, ['status:accepted'])), 'accepted');
  assert.equal(feedbackColumn(fb(1, ['status:ticket'])), 'progress');
  assert.equal(feedbackColumn(fb(1, [], CLOSED)), 'done');
  assert.equal(feedbackColumn(fb(1, [], { ...CLOSED, stateReason: 'NOT_PLANNED' })), 'rejected');
  assert.equal(feedbackColumn(fb(1, ['status:rejected'])), 'rejected');
  assert.equal(feedbackColumn(fb(1, ['status:ticket'], CLOSED)), 'done');
});

test('a public repository has no Feedback tab, not even with reports', () => {
  const issues = [fb(1), fb(2, ['status:accepted'])];
  assert.equal(buildFeedback({ issues, isPrivate: false }), null);
  assert.equal(buildFeedback({ issues, isPrivate: undefined }), null);
  assert.ok(buildFeedback({ issues, isPrivate: true }));
});

test('a private repository without reports has no Feedback tab', () => {
  assert.equal(buildFeedback({ issues: [issue(1, 'A-1 · Thing')], isPrivate: true }), null);
});

test('labels become kind, level and env; Done shows the newest first', () => {
  const old = new Date(Date.now() - 5e6).toISOString();
  const f = buildFeedback({
    isPrivate: true,
    issues: [fb(1, ['kind:bug', 'level:high', 'env:web']), fb(2, [], { ...CLOSED, closedAt: old }), fb(3, [], CLOSED)],
  });
  const one = f.items.find((x) => x.number === 1);
  assert.deepEqual([one.kind, one.level, one.env], ['bug', 'high', 'web']);
  assert.deepEqual(f.items.filter((x) => x.column === 'done').map((x) => x.number), [3, 2]);
});

test('a report that is a ticket shows the column of that ticket on Board', () => {
  const f = buildFeedback({ isPrivate: true, issues: [fb(4, ['status:ticket'], { title: 'FB-4 · Dark mode' })], cards: [{ number: 4, column: 'building' }] });
  assert.equal(f.items[0].name, 'Dark mode');
  assert.deepEqual(f.items[0].ticket, { column: 'building' });
});

test('the demo has a report in every column and one rejected', () => {
  const d = demoProject().github();
  assert.equal(d.isPrivate, true);
  const f = buildFeedback({ issues: d.issues, isPrivate: d.isPrivate });
  for (const c of ['new', 'accepted', 'progress', 'done', 'rejected']) assert.ok(f.items.some((x) => x.column === c), c);
});

test('the page shows the four columns, the folded Rejected list, and a report in full', () => {
  const d = demoProject().github();
  const f = buildFeedback({ issues: d.issues, isPrivate: true });
  const ui = { href: (r) => `#/${r.project}/${r.view}/${r.item ?? ''}`, ic: () => '' };
  const html = feedbackHtml({ repo: 'example/demo' }, { project: 'demo', view: 'feedback' }, f, null, {}, ui);
  for (const t of ['New', 'Accepted', 'In progress', 'Done']) assert.ok(html.includes(`aria-label="${t}"`), t);
  assert.match(html, /<details class="fb-rejected">/);
  const open = feedbackHtml({ repo: 'example/demo' }, { project: 'demo', view: 'feedback' }, f, '9', {}, ui);
  assert.match(open, /half hidden on a small phone/);
  assert.match(open, /issues\/9/);
});

test('Done is newest first, also with an open report between two finished ones', () => {
  const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
  const f = buildFeedback({ isPrivate: true, issues: [fb(1, [], { ...CLOSED, closedAt: ago(50) }), fb(2), fb(3, [], { ...CLOSED, closedAt: ago(1) })] });
  assert.deepEqual(f.items.filter((x) => x.column === 'done').map((x) => x.number), [3, 1]);
});
