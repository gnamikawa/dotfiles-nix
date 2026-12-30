# Coding style

Applies to every file authored in this repository. Sections 1 and 2 cover `.nix`
files only.

## 1. Function composition: use `|>`

Composing two or more function calls on a value uses the pipe operator `|>`.

    # Good
    fileNames = testDir |> builtins.readDir |> builtins.attrNames;

    # Bad
    fileNames = builtins.attrNames (builtins.readDir testDir);

A single call is fine as-is (`builtins.listToAttrs testResults`). Curried
multi-argument application (`import path pkgs`, `pkgs.mkShell attrs`) is not
composition — the rule doesn't touch it.

### When to skip the pipe

1. **The value isn't the "natural subject" of the next function.** Some
   functions take the data as their second or third argument. Piping it in reads
   backwards — the reader expects the piped value at position 1. Name the value
   with `let` or write the call out normally.

2. **The next step would be a long inline lambda.** If the right-hand side of
   `|>` is a lambda that uses its argument several times, give the value a name
   with `let` and use the name.

3. **The value being piped is a big parenthesised expression.**
   `(some large thing) |> f |> g` hides where the chain starts. Bind the big
   thing with `let` first, then pipe.

4. **The chain needs to grab an attribute partway through.** Nix's `.attr` isn't
   a function call, so it can't join the chain. If a pipe wants to reach into an
   attrset mid-flight, break it into `let`-bound steps.

Anything else — personal taste, "cleaner code", "conceptually separate steps" —
is not an exception.

### `lib.pipe` — one narrow use

Prefer `|>` over `lib.pipe` for hand-written chains. Use `lib.pipe` only when
the sequence of steps is a list built at eval time (e.g.
`lib.pipe x (map wrap fns)`) — something `|>` cannot express.

## 2. Multi-line arguments to multi-argument calls

In a function call with **two or more positional arguments**, no positional
argument may span **five or more lines** at the call site. Let-bind the
multi-line argument and pass the name.

    # Bad — 37-line script buried behind two positional args
    fixtureFlake = pkgs.runCommand "project-env-fixture" { } ''
      mkdir $out
      ...
    '';

    # Good
    let
      fixtureFlakeScript = ''
        mkdir $out
        ...
      '';
      fixtureFlake = pkgs.runCommand "project-env-fixture" { } fixtureFlakeScript;

Single-argument calls are untouched — `stdenv.mkDerivation { … }` and
`pkgs.writeTextFile { … }` stay in their idiomatic attrset form.

## 3. Comments: the code describes itself

Applies to every language. The reasons are recorded in
`docs/adr/0015-self-describing-code.md`.

Comments go stale silently, and so does any prose that describes how the code
currently works. Names, types and tests carry the meaning instead. When a name
needs a comment to be understood, rename it or restructure the code.

### Library code

**Library code** is code whose callers live in another repository or another
build output: the flake outputs system-nix consumes (`nixosModules`, `packages`,
`devShells`) and the CSS and TypeScript that `packages/geistdesign.nix`
generates. Each item of a library's public interface carries a docstring in the
language's default format (TSDoc, JSDoc, a `#` block above a Nix binding). The
docstring states the **contract** only: what goes in, what comes out, what is
guaranteed. It names no other file, issue or ADR, and does not narrate how the
code works.

### Client code

**Client code** is everything else, tests included. It carries only these
comments:

1. Lines a tool requires: shebangs, lint or type-check suppressions, type
   annotations (§5), license headers.
2. "Do not edit" markers inside generated output.
3. A **trap warning**: one line beside code that looks wrong but is not, stating
   the hazard. Write one only when no test can check the hazard.

### Where the knowledge goes

When writing code, or removing an existing comment, sort each piece of knowledge
in this order and stop at the first match:

1. It restates what the code already says: delete it.
2. A machine can check it, or it is a light decision: write a **test as
   documentation**. The test name is a full sentence stating the reason, and
   `describe` blocks group tests by the `CONTEXT.md` term they concern. A fact
   about the evaluated home configuration goes in
   `tests/home-configuration-facts.nix`, and one about a single host in
   `tests/host-facts.nix`, as a sentence that names the reason. Hyprland config
   behaviour goes in a busted spec under `tests/hyprland/`, which runs the real
   Lua against a recording `hl` stub. Shell script behaviour goes in a bats test
   under `tests/shell/`. AGS shell behaviour goes in a vitest test under
   `tests/ags/`; imports of `gi://<Name>` and `ags` resolve to the recording
   stubs in `tests/ags/stubs/`, so a module that talks to GTK can still be
   tested in Node.
3. It is a heavy decision — hard to reverse, surprising without context, and the
   result of a real trade-off: record it in an ADR, extending the area's
   existing ADR where one covers it.
4. It is history, or a light decision no test can check: write it in the commit
   message, and keep that commit to the one file it explains so
   `git log -- <file>` finds it.

A commit that removes comments lists, in its message, where each removed piece
of knowledge went, so a reviewer can confirm nothing was lost.

## 4. AGS stylesheets

Applies to the CSS under `assets/home/.config/ags/`.

- One stylesheet per shell surface, beside its component, imported from the
  top-level `style.css`.
- Design tokens come only from the generated geistdesign stylesheet; a surface
  stylesheet never defines tokens of its own.
- Every selector starts with its surface's own class root, so one surface's
  rules never reach another's.

## 5. Globals: every one has an autocomplete target

Applies to JavaScript, TypeScript, Lua and any other language where a host
program puts names into scope without an import: `Services` in Firefox, `hl` in
Hyprland, `vim` in Neovim.

An **autocomplete target** is a type definition the editor finds for a name, so
that completion, hover and go-to-definition work on it. Every global a file uses
has one. A global the editor shows as `any` or `unknown` breaks this rule.

- Take the definitions from the program that provides the global, at the version
  in use where possible. Write your own declaration only when it ships none, in
  a declaration file beside the code (`env.d.ts`, a `---@meta` Lua file).
- Wire them into the editor config in the code's own directory (`jsconfig.json`,
  `tsconfig.json`, `.luarc.json`), at a path this repository installs.
- Listing a name in `diagnostics.globals`, or declaring it as `any`, only hides
  the warning. It is not an autocomplete target.
- Annotate a parameter or value the editor cannot infer, such as a callback's
  `window`, with JSDoc or LuaLS types. JavaScript files that use host globals
  start with `// @ts-check`.
- Add a check that runs the type checker over the files, so a global without a
  definition fails `nix flake check`.
