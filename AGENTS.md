# Agent instructions

## Working style

For length, plain language, jargon, and standalone-sentence rules, see
`CONTEXT.md` `## Working style`. Those rules govern both conversation and any
prose written into the repository (ADRs, research notes, commit messages).

## Git

- Never push to `master` (or `main`).
- When working on a feature with the user, changes go to whatever branch is
  active at that moment. Do not create or switch branches unless the user names
  one.
- A job is finished only when its changes are committed. Before reporting work
  as done, commit it on the active branch and check `git status`, so no staged
  or unstaged change is left behind to be forgotten. If something must stay
  uncommitted, say exactly what and why.

## Formatting

- Run `nix fmt` before committing. Always do this when one file has both staged
  and unstaged changes: the pre-commit hook rewrites staged files in place and
  would overwrite the unstaged part.
- When the hook fails a commit, it has already reformatted the file. Re-stage it
  and commit again.
- Enable the hook once in the main checkout with
  `git config core.hooksPath .githooks`. Worktrees inherit it from there.
- When a new language or a new generated tree enters the repository, update
  `treefmt.nix`. `nix flake check` checks the formatting of every tracked file,
  catching what the per-commit hook missed.

## Keybinds

- Keep keybinds as similar as possible between hosts. A new bind goes in the
  shared `assets/home/.config/hypr/binds.lua`, on keys every keyboard has.
- Some devices have a unique layout or form factor that makes a different bind
  the better choice there. Put that bind in the host's own `binds-host.lua`
  slice (`hosts/<NAME>/hyprland-outputs.nix`), and keep the shared bind working
  beside it where the keyboard allows.
- Only the left Alt belongs to the desktop. While the right Alt is held every
  desktop bind is off, so apps receive their own Alt shortcuts.
- Shift means global. For audio, Alt acts on the focused window and Alt+Shift on
  the output device under the cursor; the volume keys follow the same rule with
  and without Shift, where Shift alone means the default device. Extend that
  pattern rather than choosing unrelated keys.

## Agent skills

### Issue tracker

Issues are tracked on GitHub. External pull requests are not an automatic triage
surface. See `docs/agents/issue-tracker.md`.

### Triage labels

Triage uses the canonical state label names. See `docs/agents/triage-labels.md`.

### Domain docs

`dotfiles-nix` is a standalone user-environment producer; `system-nix` is its
NixOS consumer. See `docs/agents/domain.md`.

### Coding style

Repository coding style — pipe-operator preference, multi-line argument
handling, comments, and type definitions for every global. See `STYLE.md`. Its
comment rule (§3) replaces any global "docstring on every named function" rule
while working in this repository.

## Where to find why

The code carries no comments explaining itself. Before changing something whose
reason is unclear, look in this order:

1. `CONTEXT.md` — what a term means.
2. The tests (`tests/`, and the `checks` in `flake.nix`) — what must stay true,
   and why. A failing test's name is the explanation you need: fix the code, or
   change the test only if the reason it states no longer holds.
3. `docs/adr/` — decisions and the alternatives they beat.
4. `STYLE.md` and `docs/maintenance.md` — standing rules.
5. Git history — `git log -- <file>` for a file,
   `git log -L <start>,<end>:<file>` or `git log -L :<funcname>:<file>` for a
   line range or function, and `git log -S<string>` for when a piece of text
   appeared or disappeared.
