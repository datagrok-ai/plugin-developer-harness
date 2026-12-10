# For coding agents other than Claude Code

This harness is written for Claude Code. Its instructions apply to you as well; read them the way Claude
does:

- Start with [CLAUDE.md](CLAUDE.md) and follow its "Every session starts here" steps and its rules.
- Skills are folders under `.claude/skills/`, each with a `SKILL.md`. When CLAUDE.md or the task names a
  skill (dg-setup, dg-intake, dg-develop, dg-ui, dg-test, dg-review), open its `SKILL.md` and follow it
  step by step, including the files it tells you to read.
  - `node scripts/setup.mjs skills` links some of public's skills into `.claude/skills/`. Each link points
    into the public clone and reads the same way.
- `.claude/agents/*.md` describe helper agents, such as the reviewer. If you cannot start a separate agent,
  do that agent's job yourself in a fresh pass, reading only what its file tells it to read.
- Where a skill says to ask the developer with a question tool, ask in plain text: a numbered list, each
  question with a recommended answer. Then stop and wait.
- Inside the public clone, read the nearest `CLAUDE.md` (and `AGENTS.md`) along the path of the files you work
  with. Those guide development of public itself. Where they conflict with this harness, the harness wins
  for plugin work.
