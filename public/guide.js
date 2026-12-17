// Shows GUIDE.md, with a list of its chapters and a copy button on everything you have to type.
import { esc, markdown } from './markdown.js';

const guide = document.getElementById('guide');
try {
  const res = await fetch('/api/guide');
  if (!res.ok) throw new Error();
  guide.innerHTML = markdown((await res.json()).text, null, { levels: true });
} catch {
  guide.innerHTML = '<p>The guide could not be read. It is in the file GUIDE.md in the agent-board folder.</p>';
}
const heads = [...guide.querySelectorAll('h3')];
heads.forEach((h, i) => (h.id = `part-${i + 1}`));
document.getElementById('toc').innerHTML = `<ol class="plain">${heads.map((h) => `<li><a href="#${h.id}">${esc(h.textContent)}</a></li>`).join('')}</ol>`;
for (const pre of guide.querySelectorAll('pre')) {
  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'quiet', textContent: 'Copy' });
  button.addEventListener('click', async () => {
    await navigator.clipboard.writeText(pre.innerText.trim());
    button.textContent = 'Copied';
    setTimeout(() => (button.textContent = 'Copy'), 1500);
  });
  const box = Object.assign(document.createElement('div'), { className: 'say' });
  pre.replaceWith(box);
  box.append(pre, button);
}
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
