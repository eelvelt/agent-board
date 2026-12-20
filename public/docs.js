// The tabs ADR and Design system: a list of documents with a search field, and one document open.
import { esc, markdown } from './markdown.js';

/** The documents whose title or text holds every word of `query`. */
export function filterDocs(docs, query) {
  const words = String(query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  return docs.filter((x) => {
    const hay = `${x.title}\n${x.text ?? ''}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/** `tab`: { id, name, docs }. `ui`: what the page lends: href(route), ic(name). `query`: the search text. `item`: the file that is open. */
export function docsHtml(d, r, tab, item, query, ui) {
  if (!tab) return `<div class="docs"><p class="empty">This project has no documents for this tab.</p></div>`;
  const open = item && tab.docs.find((x) => x.name === item);
  if (open) return openHtml(d, r, tab, open, ui);
  const shown = filterDocs(tab.docs, query);
  const row = (x) => `<li><a href="${esc(ui.href({ project: r.project, view: tab.id, item: x.name }))}"><strong>${esc(x.title)}</strong>${x.status ? `<span class="tag">${esc(x.status)}</span>` : ''}</a></li>`;
  return `<div class="docs"><h1>${esc(tab.name)}</h1>
    <p class="docs-find"><label for="doc-q">Search in ${esc(tab.name)}</label><input id="doc-q" type="search" value="${esc(query)}" autocomplete="off" aria-controls="doc-list"></p>
    <p class="muted" role="status">${shown.length === tab.docs.length ? `${tab.docs.length} ${tab.docs.length === 1 ? 'document' : 'documents'}` : `${shown.length} of ${tab.docs.length} match`}</p>
    <ul class="plain docs-list" id="doc-list">${shown.map(row).join('')}</ul>${shown.length ? '' : '<p class="empty">Nothing matches.</p>'}</div>`;
}

function openHtml(d, r, tab, x, ui) {
  const back = esc(ui.href({ project: r.project, view: tab.id }));
  const body = x.text == null ? '<p class="muted">This document is too large, or is not text, to show here.</p>' : `<div class="md page">${markdown(x.text, d.repo, { levels: true, base: x.url })}</div>`;
  return `<div class="docs"><a class="m-back" href="${back}">${ui.ic('back')}Back to ${esc(tab.name)}</a>
    <p class="docs-meta">${x.status ? `<span class="tag">${esc(x.status)}</span> ` : ''}<span class="muted">${esc(x.path)}</span> · <a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Open on GitHub</a></p>
    ${body}</div>`;
}
