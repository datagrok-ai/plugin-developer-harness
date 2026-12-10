# Harness trial

`run-trial.mjs` tests the harness the way an outside developer meets it. It uses three fresh Claude Code agents
with no memory, no user settings and no MCP servers:

| Agent | Works in | Knows |
|---|---|---|
| developer | an empty folder | a brief (`features/*.md`, above "Acceptance criteria"): what they want and the details to give when asked |
| harness | a fresh clone of this harness, without `maintainers/trial` | only what the developer tells it |
| reviewer | the same clone, after the work | the brief and the acceptance criteria |

The harness agent's questions go to the developer agent; nobody else is asked. After the developer ends the
conversation, the reviewer writes `review.md`. If the verdict is not ACCEPT, the review goes back to the
harness agent for one round of fixes (`--fix-rounds`), followed by another review.

Every shell command the agents run sees a sandbox home (`<out>/home`). Its `~/.grok/config.yaml` holds only the
stand given with `--stand`, so no other server is reachable through grok. On macOS each agent also runs under
`sandbox-exec`. It cannot read the maintainer's own checkouts and notes (Desktop, Documents, Downloads, `~/.grok`,
other Claude projects and their memory; `--deny` adds more), so the developer really starts with no clones.
Elsewhere, run the trial in a container. The agents keep their own Playwright browsers: a shared cache would let
their `playwright install` delete browsers that your other installations still need. The agents run with permission
prompts bypassed: run the trial only on a machine and a stand where that is acceptable.

```bash
node maintainers/trial/run-trial.mjs --feature maintainers/trial/features/helm-viewer.md \
  --stand <alias> --out ~/harness-trials/<name> [--harness <git url or folder>] [--claude <claude binary>]
# an extension of what a finished trial built:
node maintainers/trial/run-trial.mjs --feature maintainers/trial/features/helm-viewer-monomer-highlight.md \
  --stand <alias> --out ~/harness-trials/<that trial> --reuse
```

`--harness` defaults to this folder. Commit first: the trial clones it, so uncommitted changes are not
in the trial. Pass the GitHub URL to test what outside developers get.

On macOS, keep `--out` out of Desktop, Documents and Downloads. In those folders every browser or tool the agents
start asks for permission in a dialog, which stalls an unattended run.

Read afterwards:
- `transcript.md`: the whole conversation;
- `review.md`: the verdict per criterion and what misled the agent;
- `work/plugin-developer-harness/workspace/`: the plugin.

A trial of a medium feature takes hours.

To add a trial, write a `features/<name>.md`: a brief in the developer's words, the details they have in
mind, and `## Acceptance criteria` with what a reviewer must check.
