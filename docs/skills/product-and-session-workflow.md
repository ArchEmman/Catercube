# Product discovery, engineering workflow, and session continuity

**Use for every task.** Distilled from the two user-uploaded skills, Addy Osmani's agent-skills lifecycle, AI Hero's skills workflow, Impeccable context/process ideas, and the project-as-a-brain pattern.

## 1. Orient before action
Read `AGENTS.md` and all core project records. Inspect actual code, tests, git diff, branch, and existing decisions. Reconstruct status from repository evidence, not prior chat memory. Identify next unblocked task. Avoid re-asking already answered questions.

## 2. Discover and scope
For new product or large feature work, write down:
- target user, pain/job, value proposition, and success measure;
- main user journey, constraints, trust boundaries, and failure paths;
- user-approved must-have vs later/not-now cut list;
- assumptions, unresolved owner answers, policy/legal/provider dependencies.
Ask concise questions where a wrong guess would materially change product, safety, compliance, cost, architecture, or destructive action. Batch questions; continue safe reversible work in parallel only when it does not encode an unapproved answer.

## 3. Plan first, then small slices
Update requirements/acceptance criteria and roadmap tasks before broad implementation. Prefer end-to-end vertical slices over large disconnected scaffolds. Each task should have a clear artifact, tests, and done criterion. For high-impact architecture/brand/security choices, record an ADR/rationale and alternatives. Do not overbuild future categories before validating catering loop.

## 4. Build with modularity and evidence
Use strict types and clear domain boundaries; separate business rules/API contracts from screens; validate inputs and external responses; maintain one source of truth for design tokens. Reuse patterns consistent with selected stack. No dead buttons or fictional provider behavior. Keep secrets out of Git; use fixtures clearly labelled as synthetic.

## 5. Verify, review, refine
Run the narrowest relevant tests during work and full available gates before delivery: format/lint, static types, unit/integration/e2e where present, build, security checks. Run the app when possible, inspect screenshots at target screen sizes, test primary interactions and failure states, then fix findings. Record exact commands and results, not a vague “works”. Missing capability, skipped checks, and failed checks must remain visibly unpassed.

## 6. Cross-session handoff is mandatory
At end of every session synchronize `PROGRESS.md`, `ROADMAP.md`, `DECISIONS.md`, `SESSION_HANDOFF.md`; revise project brain/spec/architecture/security records if understanding changed. Handoff should allow a fresh agent to start without chat history: state current branch/worktree, artifact paths, exact next action, prerequisites/blocker, tests to run, and safe assumptions. This filesystem contract is more reliable than asking Arena to retain memory.

## 7. Autonomy boundaries
Proceed autonomously with local reversible work, tests, documentation, and previews. Do not independently make high-risk legal/commercial decisions, activate a live provider, spend paid quota, collect real payments, send real customer messages, or publish a release. Prepare review-ready options/checklists and pause at actual owner authorization or account-only steps. Never request passwords/tokens in chat.