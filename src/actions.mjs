// The decisions behind the two buttons. Pure functions: no network, no disk.
import { checksState, reportIsCurrent } from './board.mjs';

/** Why a PR can't be merged from the board. Empty means it can. */
export function mergeBlocks(pr, report) {
  if (pr.state !== 'OPEN') return [pr.state === 'MERGED' ? 'The PR is already merged.' : 'The PR is closed.'];
  const why = [];
  if (pr.isDraft) why.push('The PR is still a draft.');
  if (!report) why.push('There is no review report yet.');
  else if (!reportIsCurrent(report, pr)) why.push('The report is about an older commit. The newest one needs a review first.');
  const checks = checksState(pr.checks);
  if (checks === 'fail') why.push('A check fails.');
  if (checks === 'running') why.push('The checks are still running.');
  if (checks === 'none') why.push('No checks ran on this PR.');
  if (pr.mergeable === 'CONFLICTING') why.push('The PR conflicts with the branch it goes into.');
  return why;
}

// No AI as co-author, also when a commit on the branch has such a line.
const AI_COAUTHOR = /^co-authored-by:.*(claude|anthropic|copilot|openai|chatgpt|codex|cursor|gemini|devin|\[bot\]).*$/i;

/** The text of the squashed commit, from the PR's own commits. */
export function squashMessage(pr, messages) {
  const clean = messages.map((m) => m.split(/\r?\n/).filter((l) => !AI_COAUTHOR.test(l.trim())).join('\n').trim());
  const body = clean.length === 1 ? clean[0].split('\n').slice(1).join('\n').trim() : clean.map((m) => `* ${m}`).join('\n\n');
  return { subject: `${pr.title} (#${pr.number})`, body };
}

/** Turns ticked findings into a fix request, or says what is wrong with the choice. */
export function fixRequest({ pr, report, picked, note, now = new Date() }) {
  if (pr.state !== 'OPEN') throw new Error('The PR is no longer open.');
  if (!reportIsCurrent(report, pr)) throw new Error('The report is about an older commit. Look at the newest report first.');
  const all = report.findings ?? [];
  if (!Array.isArray(picked) || picked.some((i) => !Number.isInteger(i) || !all[i] || all[i].status === 'resolved')) throw new Error('That choice of findings is not valid. Reload the page.');
  const text = typeof note === 'string' ? note.trim().slice(0, 4000) : '';
  if (!picked.length && !text) throw new Error('Tick a finding or write what should change.');
  return { pr: pr.number, headSha: pr.headSha, requestedAt: now.toISOString(), status: 'new', note: text, findings: [...new Set(picked)].map((i) => all[i]) };
}

/** "My review is done": the user looked at the PR on GitHub. */
export function reviewedSignal(pr, now = new Date()) {
  if (pr.state !== 'OPEN') throw new Error('The PR is no longer open.');
  return { kind: 'reviewed', pr: pr.number, headSha: pr.headSha, requestedAt: now.toISOString(), status: 'new', note: '', findings: [] };
}

/** What the lead does after that signal. The lead reads GitHub itself, so nothing is sent yet. */
export const reviewedInstructions = ({ project, card, fix }) => ({
  kind: 'reviewed',
  project: project.id,
  pr: fix.pr,
  ticket: card.key ?? `PR #${fix.pr}`,
  to: null,
  message: [
    `The user finished their own review of PR #${fix.pr} (${card.pr.url}), at commit ${fix.headSha}.`,
    "Read the user's review and comments on GitHub. Is something asked for? Bring that to the coder's session, word for word.",
    'Is nothing asked for? Ask the user what should happen now. This signal is not a go to merge, push or post anything.',
  ].join('\n'),
  after: `node team.mjs fix-sent ${project.id} ${fix.pr}`,
});

/** What the lead sends to the coder. `to` is null when no session can take it. */
export function fixInstructions({ project, card, fix, boardDir }) {
  const coder = card.sessions.find((s) => !s.isArchived) ?? null;
  const lines = [
    `The user chose on the agent board what to fix in PR #${fix.pr} (${card.pr.url}).`,
    `Work from commit \`${fix.headSha}\`. Follow "Findings from a review" in \`${boardDir}/team/roles/coder.md\`.`,
    'Commit and push only if the go you already have covers it. Otherwise stage and stop.',
    ...fix.findings.flatMap((f, i) => ['', `${i + 1}. ${f.title} (${f.severity})`, ...(f.file ? [`   Where: \`${f.file}${f.line ? `:${f.line}` : ''}\``] : []), `   What happens: ${f.plain}`, `   Review comment: ${f.comment}`]),
    ...(fix.note ? ['', 'The user also wrote:', fix.note] : []),
  ];
  return {
    project: project.id,
    pr: fix.pr,
    ticket: card.key ?? `PR #${fix.pr}`,
    to: coder?.id ?? null,
    session: coder?.title ?? null,
    message: lines.join('\n'),
    after: `node team.mjs fix-sent ${project.id} ${fix.pr}`,
  };
}
