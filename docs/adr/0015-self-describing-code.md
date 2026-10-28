# Code describes itself; knowledge lives in tests, ADRs and history

Comments in this repository are kept to a short, closed list (`STYLE.md` §3).
Names, types and tests carry the meaning of the code. Knowledge that used to sit
in comments moves to the first of these that fits: a test whose name states the
reason, an ADR for a heavy decision, or the commit message for history. Library
code — code whose callers live in another repository or another build output —
keeps a contract-only docstring on its public interface, because its callers
cannot read the code beside it.

Most of the repository's comments were written by AI agents. They were accurate
and descriptive when written, and then drifted as the code changed around them,
because nothing fails when a comment stops being true. Moving the same prose
into documentation does not help: a document that describes how the code works
today goes stale in the same way, whoever edits the code. Only some forms of
written knowledge cannot drift without anyone noticing. A test fails the moment
the code stops matching it. An ADR and a commit message are dated records of a
moment, so they never claim to describe later code.

## Considered options

- **Keep the comments.** Rejected: they were already out of date in places, and
  nothing tells a reader which ones.
- **Move comments into documentation.** Rejected: documentation that describes
  current behaviour rots exactly like comments do.
- **Docstrings on every named function**, the previous `STYLE.md` rule.
  Rejected: it multiplied comments, and was already ignored in places, such as
  the helpers in `packages/geistdesign.nix`.
- **ADRs for every decision.** Rejected for light decisions: a test that breaks
  is noticed, while an ADR nobody re-reads is not. ADRs are kept for decisions
  that are hard to reverse, surprising without context, and the result of a real
  trade-off.
- **An automated comment check.** Rejected: a script cannot tell an allowed trap
  warning from narration, so the rule is enforced in review.

## Consequences

The existing comments are removed in a cleanup pass, one file per commit, each
commit listing where every removed piece of knowledge went. Prose in `AGENTS.md`
and `docs/` that describes current behaviour is reduced to instructions and
rules in the same pass, without losing information. A new agent finds the
knowledge through the "Where to find why" list in `AGENTS.md`.

Nix needs a small assertion helper so evaluated values can be tested, not just
built. Lua and shell have no test harness yet, so their checkable claims fall
back to trap warnings until one exists.
