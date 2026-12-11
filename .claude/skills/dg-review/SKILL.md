---
name: dg-review
description: Review a Datagrok plugin change before calling it done, in a fresh context. Checks reuse versus reinvention, u2 and ownership, leaks, speed, tests against the spec, publishing and secrets. Use at the end of dg-develop, or when the developer asks for a review.
---

# Review

Your own context is anchored on how you built the change. Start the **dg-reviewer** agent
(`.claude/agents/dg-reviewer.md`) in the foreground with:
- the plugin's folder;
- its `SPEC.md`;
- the stand alias;
- one line on what changed.

Wait for its report in the same turn, and fix what it finds before you report to the developer.

Do not pass your conclusions or your test results: it checks them itself. If you cannot start agents, do the
review yourself as a separate pass. Re-read the spec and the diff as if someone else wrote them, and go through
the checklist in the agent's file.

Then:
- Fix every finding marked "must", or tell the developer why not.
- For "should" findings, fix them or list them in the report.
- Run the tests again after the fixes.
- Do not argue a finding away without evidence from the code or the stand.
