// The reports from a project's app, read from the issues with the label `feedback`. Pure functions only.
// The status lives on the issue itself: `status:` labels, and whether it is closed and why.

export const FEEDBACK_COLUMNS = [
  { id: 'new', title: 'New', hint: 'Nobody has looked yet' },
  { id: 'accepted', title: 'Accepted', hint: 'Worth building' },
  { id: 'progress', title: 'In progress', hint: 'A ticket is on it' },
  { id: 'done', title: 'Done', hint: 'Built and closed' },
];
export const REJECTED = { id: 'rejected', title: 'Rejected', hint: 'Closed as not planned' };

export const isFeedback = (issue) => (issue.labels ?? []).includes('feedback');
export const isTicket = (issue) => (issue.labels ?? []).includes('status:ticket');
/** A report that is not a ticket yet has no card on Board. */
export const isLoneFeedback = (issue) => isFeedback(issue) && !isTicket(issue);

/** The column of one report: new, accepted, progress, done or rejected. */
export function feedbackColumn(issue) {
  const labels = issue.labels ?? [];
  if (labels.includes('status:rejected')) return 'rejected';
  if (issue.state === 'CLOSED') return issue.stateReason === 'NOT_PLANNED' ? 'rejected' : 'done';
  if (labels.includes('status:ticket')) return 'progress';
  if (labels.includes('status:accepted')) return 'accepted';
  return 'new';
}

/** "kind:bug" -> "bug". Without such a label: null. */
const labelValue = (labels, prefix) => labels.find((l) => l.startsWith(`${prefix}:`))?.slice(prefix.length + 1).trim() || null;

/** "FB-4 · Button is cut off" -> "Button is cut off". */
const nameOf = (title) => title.replaceAll('`', '').replace(/^FB-\d+\s*[·:–-]\s*/i, '').trim();

/**
 * What the Feedback tab shows, or null. A repository that is not private (or not known to be) gives
 * nothing, even with reports: what people write in an app does not belong on a public page.
 * `cards` are the board's cards, so a report that became a ticket shows where that ticket is.
 */
export function buildFeedback({ issues, isPrivate, cards = [] }) {
  if (isPrivate !== true) return null;
  const items = issues.filter(isFeedback).map((i) => {
    const card = cards.find((c) => c.number === i.number);
    return {
      number: i.number,
      name: nameOf(i.title),
      url: i.url,
      body: i.body ?? '',
      column: feedbackColumn(i),
      kind: labelValue(i.labels, 'kind'),
      level: labelValue(i.labels, 'level'),
      env: labelValue(i.labels, 'env'),
      createdAt: i.createdAt,
      closedAt: i.closedAt ?? null,
      ticket: card ? { column: card.column } : null,
    };
  });
  if (!items.length) return null;
  const time = (x) => Date.parse((x.column === 'done' || x.column === 'rejected' ? x.closedAt : null) ?? x.createdAt) || 0;
  // Done shows the newest first, like Done on Board. The others keep the order they came in.
  // Compare the column first, so the order is consistent: an open report between two done ones can't upset it.
  items.sort((a, b) => (a.column === b.column ? (a.column === 'done' ? time(b) - time(a) : a.number - b.number) : a.column < b.column ? -1 : 1));
  return { columns: FEEDBACK_COLUMNS, rejected: REJECTED, items };
}
