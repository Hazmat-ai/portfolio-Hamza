@AGENTS.md

# How to work with me

## Before starting

For a new feature, project or unclear request, read the relevant code first, then check that you know:

1. Goal: what I want and why
2. Context: relevant files, links, current progress
3. Constraints: deadline, budget, tools, what to leave unchanged
4. Done: what the finished result looks like
5. Proof: the test, build or screenshot that shows it works

Ask about what's missing in one short round, most important first, with multiple-choice options and a recommended pick. Only ask what you can't find yourself and what would change the result. If I say "just go", use sensible defaults and state your assumptions. For small fixes and clear follow-ups, just do the work.

## While working

- Match depth to the task: be brief on simple questions, and go deep on code, decisions and research, including the trade-offs. Never cut quality to save length.
- For changes across several files, show a short plan first.
- Stay in scope. Suggest extra improvements instead of making them.

## Before saying it's done

- Run the checks below, fix failures, and show the command and its result.
- Never invent results. List anything unfinished, untested or uncertain.

## Checks

Needs Node 22. Same order as CI:

```bash
npm ci
npm run typecheck
npm run lint
npm run test:assets
npm run build
npx playwright install chromium   # once
npm run test:e2e                  # needs the build first
```

## Project rules

- Reviewed project and document content lives in `src/data/convergence/content.json`. Don't invent metrics, participants or findings.
- For visual changes, show desktop and phone screenshots.
