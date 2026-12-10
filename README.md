# Datagrok plugin developer harness

Instructions, skills and scripts that let a coding agent (Claude Code first, others through
[AGENTS.md](AGENTS.md)) build [Datagrok](https://datagrok.ai) plugins the way the Datagrok team does. The agent:

- reuses what the platform and its plugins already provide;
- builds UI with u2;
- tests on your stand with package tests and BDD features;
- publishes in debug mode only while you iterate.

The knowledge itself lives in two public repositories, which you clone once and the harness keeps up to date:

- [public](https://github.com/datagrok-ai/public): the JS API, libraries, plugins, the `grok` CLI.
- [help](https://github.com/datagrok-ai/help): the documentation.

## Start

You need git, Node.js 22.12 or later and a Datagrok server you can publish to.

```bash
git clone https://github.com/datagrok-ai/plugin-developer-harness.git
cd plugin-developer-harness
npm ci
npm install -g datagrok-tools        # the grok CLI, if you don't have it
grok login https://your-datagrok/    # once per server; or `grok config add`
claude                               # then describe what you want to build
```

To use it from your own plugin's folder instead, run once:
`node <path to the harness>/scripts/setup.mjs attach --project <your plugin folder>`. It adds a link, an import in
your CLAUDE.md and the skills; all of them are listed in your `.gitignore`, and `detach` removes them. With `--user`
instead of `--project`, the harness applies in every project you open.

On the first run the agent asks where your clones of public and help are, or clones them for you. It also
asks which server to test on. It saves the answers in `local/` (not committed). Before writing code it asks
about what you want built and how it should behave, then writes a short spec for you to confirm.

## What is here

| Path | What |
|---|---|
| [CLAUDE.md](CLAUDE.md) | the agent's entry point: session start, rules, map |
| [docs/](docs/) | how-tos and pointers into public and help, the domain guides (Chem, Bio, Helm, Peptides, SequenceTranslator, curves) |
| `.claude/skills/` | the workflow: setup, intake, develop, UI, test, review |
| `.claude/agents/` | the reviewer agent |
| [scripts/](scripts/) | setup, stand checks, running code on a stand |
| `workspace/` | your plugins (not committed here) |
| [maintainers/](maintainers/README.md) | for the Datagrok team: how this harness is kept current |
