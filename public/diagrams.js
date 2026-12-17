// Shows the files with a brief: draws Camunda's BPMN and DMN, and lays out notes. Everything from the file is escaped, and nothing in it runs.
import { esc, markdown } from './markdown.js';

const KINDS = { bpmn: 'Process (BPMN)', dmn: 'Decisions (DMN)', mmd: 'Mermaid', mermaid: 'Mermaid', puml: 'UML (PlantUML)', plantuml: 'UML (PlantUML)', md: 'Notes', markdown: 'Notes', txt: 'Notes' };
const extOf = (name) => name.split('.').at(-1).toLowerCase();
export const kindOf = (name) => KINDS[extOf(name)];

const INK = '#22303b';
const all = (node, name) => [...node.getElementsByTagNameNS('*', name)];
const kids = (node, name) => [...node.children].filter((c) => c.localName === name);
const num = (node, name) => Number(node.getAttribute(name)) || 0;
const withId = (doc) => all(doc, '*').filter((e) => e.hasAttribute('id'));

function parse(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  return all(doc, 'parsererror').length ? null : doc;
}

/* ---------- BPMN ---------- */
const EVENT = { timer: '◷', message: '✉', signal: '△', error: '⚡', escalation: '⇧', conditional: '☰', terminate: '●', link: '➔', compensate: '«', cancel: '×' };
const GATE = { exclusiveGateway: '×', parallelGateway: '+', inclusiveGateway: '○', complexGateway: '✳', eventBasedGateway: '◇' };
const TASK = { userTask: 'User', serviceTask: 'Service', sendTask: 'Send', receiveTask: 'Receive', scriptTask: 'Script', manualTask: 'Manual', businessRuleTask: 'Rules', callActivity: 'Calls' };
const SUB = ['subProcess', 'transaction', 'adHocSubProcess'];

const colour = (node, ...names) => [...node.attributes].find((a) => names.includes(a.localName) && /^(#[0-9a-f]{3,8}|[a-z]+)$/i.test(a.value))?.value;
const strokeOf = (di) => colour(di, 'stroke', 'border-color') ?? INK;
const bounds = (node) => {
  const b = node && kids(node, 'Bounds')[0];
  return b ? { x: num(b, 'x'), y: num(b, 'y'), w: num(b, 'width'), h: num(b, 'height') } : null;
};
const around = (b, w) => ({ x: b.x + b.w / 2 - w / 2, y: b.y, w, h: b.h });
/** Text that wraps inside a box. */
const box = (b, text, cls) =>
  text?.trim() ? `<foreignObject x="${b.x}" y="${b.y}" width="${Math.max(b.w, 1)}" height="${Math.max(b.h, 1)}"><div class="${cls}"><span>${esc(text.trim())}</span></div></foreignObject>` : '';

function shape(di, el) {
  const b = bounds(di);
  if (!b || !el) return '';
  const type = el.localName;
  const name = el.getAttribute('name') ?? '';
  const paint = `fill="${esc(colour(di, 'fill', 'background-color') ?? '#fff')}" stroke="${esc(strokeOf(di))}"`;
  const rect = (extra) => `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" ${extra}/>`;
  const mid = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  const sign = (text, size) => `<text x="${mid.x}" y="${mid.y}" font-size="${size}" text-anchor="middle" dominant-baseline="central" fill="${INK}">${esc(text)}</text>`;
  const label = bounds(kids(di, 'BPMNLabel')[0]);
  const below = () => box(label ? around(label, Math.max(label.w + 12, 60)) : { x: mid.x - 50, y: b.y + b.h + 4, w: 100, h: 60 }, name, 'small');

  if (type === 'participant' || type === 'lane') {
    if (di.getAttribute('isHorizontal') === 'false') return rect(paint) + box({ ...b, h: 30 }, name, 'mid');
    return `${rect(paint)}<path d="M${b.x + 30} ${b.y}v${b.h}" stroke="${INK}"/><g transform="translate(${b.x} ${b.y + b.h}) rotate(-90)">${box({ x: 0, y: 0, w: b.h, h: 30 }, name, 'mid')}</g>`;
  }
  if (/Event$/.test(type)) {
    const def = [...el.children].find((c) => /EventDefinition$/.test(c.localName))?.localName.replace('EventDefinition', '');
    const ring = (r, extra) => `<circle cx="${mid.x}" cy="${mid.y}" r="${r}" ${extra}/>`;
    const inner = /^(intermediate|boundary)/.test(type) ? ring(b.w / 2 - 3, `fill="none" stroke="${INK}"`) : '';
    return `${ring(b.w / 2, `${paint} stroke-width="${type === 'endEvent' ? 4 : 1.5}"`)}${inner}${def ? sign(EVENT[def] ?? '', 18) : ''}${below()}`;
  }
  if (/Gateway$/.test(type)) return `<path d="M${mid.x} ${b.y}L${b.x + b.w} ${mid.y}L${mid.x} ${b.y + b.h}L${b.x} ${mid.y}Z" ${paint} stroke-width="1.5"/>${sign(GATE[type] ?? '', 26)}${below()}`;
  if (type === 'textAnnotation') return `<path d="M${b.x + 10} ${b.y}H${b.x}v${b.h}h10" fill="none" stroke="${INK}"/>${box({ x: b.x + 5, y: b.y, w: b.w - 5, h: b.h }, kids(el, 'text')[0]?.textContent, 'left')}`;
  if (type === 'group') return rect(`rx="10" fill="none" stroke="${INK}" stroke-dasharray="10 5 2 5"`);
  if (type === 'dataStoreReference') {
    const c = b.h / 8;
    const arc = (w, sweep) => `a${b.w / 2} ${c} 0 0 ${sweep} ${w} 0`;
    return `<path d="M${b.x} ${b.y + c}${arc(b.w, 1)}v${b.h - 2 * c}${arc(-b.w, 1)}zm0 0${arc(b.w, 0)}" ${paint}/>${below()}`;
  }
  if (/^data/.test(type)) return `<path d="M${b.x} ${b.y}h${b.w - 10}l10 10v${b.h - 10}h${-b.w}z" ${paint}/>${below()}`;
  const opened = SUB.includes(type) && di.getAttribute('isExpanded') !== 'false' && b.h > 100;
  const kind = opened ? '' : box({ x: b.x + 6, y: b.y + 2, w: b.w - 12, h: 14 }, SUB.includes(type) ? '+ Subprocess' : TASK[type], 'kind');
  const dash = el.getAttribute('triggeredByEvent') === 'true' ? ' stroke-dasharray="2 4"' : '';
  return `${rect(`rx="10" ${paint} stroke-width="${type === 'callActivity' ? 4 : 1.5}"${dash}`)}${kind}${box(opened ? { ...b, h: 26 } : { x: b.x + 4, y: b.y + 4, w: b.w - 8, h: b.h - 8 }, name, 'mid')}`;
}

function edge(di, el, arrow) {
  const points = kids(di, 'waypoint').map((p) => [num(p, 'x'), num(p, 'y')]);
  if (!points.length || !el) return '';
  const type = el.localName;
  const pointed = type !== 'association' || /One|Both/.test(el.getAttribute('associationDirection') ?? '');
  const dash = type === 'sequenceFlow' ? '' : type === 'association' ? 'stroke-dasharray="1 5" stroke-linecap="round"' : 'stroke-dasharray="8 5"';
  const label = bounds(kids(di, 'BPMNLabel')[0]);
  const a = points[Math.floor((points.length - 1) / 2)];
  const z = points[Math.ceil((points.length - 1) / 2)];
  const spot = label ? around(label, label.w + 12) : { x: (a[0] + z[0]) / 2 - 45, y: (a[1] + z[1]) / 2 - 18, w: 90, h: 40 };
  return `<polyline points="${points.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${esc(strokeOf(di))}" stroke-width="1.5" ${dash}${pointed ? ` marker-end="url(#${arrow})"` : ''}/>${box(spot, el.getAttribute('name'), 'small')}`;
}

function bpmn(doc) {
  const byId = new Map(withId(doc).map((e) => [e.getAttribute('id'), e]));
  const target = (di) => byId.get((di.getAttribute('bpmnElement') ?? '').split(':').at(-1));
  const area = (s) => (bounds(s)?.w ?? 0) * (bounds(s)?.h ?? 0);
  const drawings = all(doc, 'BPMNDiagram').map((diagram, i) => {
    const xs = all(diagram, 'waypoint').map((p) => num(p, 'x'));
    const ys = all(diagram, 'waypoint').map((p) => num(p, 'y'));
    for (const b of all(diagram, 'Bounds')) {
      xs.push(num(b, 'x'), num(b, 'x') + num(b, 'width'));
      ys.push(num(b, 'y'), num(b, 'y') + num(b, 'height'));
    }
    if (!xs.length) return '';
    const [x, y] = [Math.min(...xs) - 40, Math.min(...ys) - 20];
    const [w, h] = [Math.max(...xs) + 40 - x, Math.max(...ys) + 50 - y];
    // Pools, lanes and open subprocesses lie under what is in them.
    const shapes = all(diagram, 'BPMNShape');
    const isBack = (s) => ['participant', 'lane', ...SUB].includes(target(s)?.localName);
    const isSub = (s) => Number(SUB.includes(target(s)?.localName));
    const back = shapes.filter(isBack).sort((a, b) => isSub(a) - isSub(b) || area(b) - area(a));
    const draw = (list) => list.map((s) => shape(s, target(s))).join('');
    const arrow = `arrow-${i}`;
    return `<svg viewBox="${x} ${y} ${w} ${h}" style="width:calc(${w}px * var(--zoom, 1))" role="img" aria-label="Drawing of the process">
      <defs><marker id="${arrow}" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${INK}"/></marker></defs>
      ${draw(back)}${all(diagram, 'BPMNEdge').map((e) => edge(e, target(e), arrow)).join('')}${draw(shapes.filter((s) => !isBack(s)))}</svg>`;
  });
  return drawings.some(Boolean) && `<div class="drawing" tabindex="0" role="group" aria-label="Drawing. Click to zoom in, scroll to see more.">${drawings.join('')}</div>`;
}

/* ---------- DMN ---------- */
const HIT = {
  UNIQUE: 'Only one row can match.',
  FIRST: 'The first row that matches counts, from top to bottom.',
  ANY: 'More rows can match, with the same result.',
  PRIORITY: 'More rows can match. The most important result counts.',
  COLLECT: 'All rows that match count.',
  'RULE ORDER': 'All rows that match count, in this order.',
  'OUTPUT ORDER': 'All rows that match count, most important first.',
};
const SUM = { SUM: 'The result is their sum.', MIN: 'The result is the lowest one.', MAX: 'The result is the highest one.', COUNT: 'The result is how many there are.' };
const textOf = (node) => ((node && kids(node, 'text')[0]?.textContent) ?? '').trim();

function decision(d, names) {
  const own = d.getAttribute('name') || d.getAttribute('id') || 'Decision';
  const uses = kids(d, 'informationRequirement').flatMap((r) => [...r.children]).map((r) => names.get((r.getAttribute('href') ?? '').replace(/^.*#/, ''))).filter(Boolean);
  const head = `<h3>${esc(own)}</h3>${uses.length ? `<p class="muted">Uses: ${esc(uses.join(', '))}</p>` : ''}`;
  const t = kids(d, 'decisionTable')[0];
  if (!t) {
    const literal = textOf(kids(d, 'literalExpression')[0]);
    return `<section>${head}${literal ? `<pre><code>${esc(literal)}</code></pre>` : '<p class="muted">This decision has no table.</p>'}</section>`;
  }
  const inputs = kids(t, 'input').map((i) => {
    const expression = textOf(kids(i, 'inputExpression')[0]);
    const label = i.getAttribute('label');
    return `<th scope="col">${esc(label || expression)}${label && expression && label !== expression ? `<br><code>${esc(expression)}</code>` : ''}</th>`;
  });
  const outputs = kids(t, 'output').map((o) => `<th scope="col" class="result">${esc(o.getAttribute('label') || o.getAttribute('name') || own)}</th>`);
  const rules = kids(t, 'rule');
  const note = (r) => (kids(r, 'description')[0]?.textContent ?? '').trim();
  const notes = rules.some(note);
  const cells = (r, name) => kids(r, name).map((e) => `<td>${esc(textOf(e) || '-')}</td>`).join('');
  const policy = t.getAttribute('hitPolicy') || 'UNIQUE';
  return `<section>${head}<p>${esc(HIT[policy] ?? policy)} ${esc(SUM[t.getAttribute('aggregation')] ?? '')}</p>
    <div class="table dmn"><table><thead><tr><th scope="col">Row</th>${inputs.join('')}${outputs.join('')}${notes ? '<th scope="col">Note</th>' : ''}</tr></thead>
    <tbody>${rules.map((r, i) => `<tr><th scope="row">${i + 1}</th>${cells(r, 'inputEntry')}${cells(r, 'outputEntry')}${notes ? `<td class="muted">${esc(note(r))}</td>` : ''}</tr>`).join('')}</tbody></table></div></section>`;
}

function dmn(doc) {
  const names = new Map(withId(doc).map((e) => [e.getAttribute('id'), e.getAttribute('name') || e.getAttribute('id')]));
  return all(doc, 'decision').map((d) => decision(d, names)).join('');
}

/** HTML for one file. `zoom` says whether it can be made larger and smaller. */
export function diagramHtml(name, text) {
  const ext = extOf(name);
  const asText = (why) => ({ zoom: false, html: `<section><p class="notice">${esc(why)}</p><pre><code>${esc(text)}</code></pre></section>` });
  if (ext === 'md' || ext === 'markdown') return { zoom: false, html: `<section><div class="md page notes">${markdown(text, null, { levels: true })}</div></section>` };
  if (ext === 'txt') return { zoom: false, html: `<section><p class="notes plain-text">${esc(text)}</p></section>` };
  if (ext !== 'bpmn' && ext !== 'dmn') return asText(`The board can't draw ${kindOf(name)} files yet, so this is the text.`);
  const doc = parse(text);
  if (!doc) return asText('This file is damaged, so it can’t be drawn. Export it again.');
  const html = ext === 'bpmn' ? bpmn(doc) : dmn(doc);
  if (html) return { zoom: ext === 'bpmn', html };
  return asText(ext === 'bpmn' ? 'This file describes a process but holds no drawing. Open it in Camunda Modeler and save it again.' : 'There are no decisions in this file yet.');
}
