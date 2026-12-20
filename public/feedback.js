// The tab Feedback: the reports from the project's app in columns, and one report open.
import { esc, markdown } from './markdown.js';

const tags = (x) => [x.kind, x.level, x.env].filter(Boolean).map((t) => `<span class="tag">${esc(t)}</span>`).join('');

/** `f`: { columns, rejected, items }. `ticketColumns`: board column titles by id. `ui`: href(route), ic(name). */
export function feedbackHtml(d, r, f, item, ticketColumns, ui) {
  if (!f) return `<div class="docs"><p class="empty">This project has no reports.</p></div>`;
  const open = item && f.items.find((x) => String(x.number) === item);
  if (open) return openHtml(d, r, open, ticketColumns, ui);
  const card = (x) => `<li><a class="card" href="${esc(ui.href({ project: r.project, view: 'feedback', item: String(x.number) }))}">
    <span class="name">${esc(x.name)}</span>
    <span class="tags">${tags(x)}${x.ticket ? `<span class="tag">Ticket: ${esc(ticketColumns[x.ticket.column] ?? x.ticket.column)}</span>` : ''}</span></a></li>`;
  const of = (id) => f.items.filter((x) => x.column === id);
  const cols = f.columns.map((c) => `<section class="fb-col" aria-label="${esc(c.title)}"><h2>${esc(c.title)} <span class="count">${of(c.id).length}</span></h2><p class="hint">${esc(c.hint)}</p><ul class="cards">${of(c.id).map(card).join('')}</ul></section>`);
  const no = of(f.rejected.id);
  return `<div class="feedback"><div class="fb-cols">${cols.join('')}</div>
    <details class="fb-rejected"><summary>${esc(f.rejected.title)} <span class="count">${no.length}</span></summary>${no.length ? `<ul class="cards">${no.map(card).join('')}</ul>` : '<p class="muted">Nothing was rejected.</p>'}</details></div>`;
}

function openHtml(d, r, x, ticketColumns, ui) {
  return `<div class="docs"><a class="m-back" href="${esc(ui.href({ project: r.project, view: 'feedback' }))}">${ui.ic('back')}Back to Feedback</a>
    <h1>${esc(x.name)}</h1>
    <p class="docs-meta"><span class="tags">${tags(x)}</span> <a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Open issue #${x.number} on GitHub</a></p>
    <div class="md page">${markdown(x.body, d.repo)}</div></div>`;
}
