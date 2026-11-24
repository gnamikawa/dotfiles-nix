# Disable flatpakManagement pending a lighter update mechanism

Superseded by ADR-0021. `modules/flatpak.nix` now holds the nix-flatpak setup
that replaced `programs.flatpakManagement`, and the old module is gone.

`programs.flatpakManagement` exists to manage apps whose update cadence is
controlled server-side — primarily Discord, where a version-mismatched client
refuses to work. The module stays in `modules/flatpak.nix` but no profile
imports it: the capability should return, but in its current form it makes
rebuilds heavy through unnecessarily long redownloads on every activation.

The intent is to reimplement this natively in Nix if possible; failing that,
with any mechanism that updates server-pinned apps without penalising every
rebuild. Reinstating it as-is is a regression against this decision.

When it was last enabled, it was imported by the apps profile and set like this:

```nix
programs.flatpakManagement.enable = true;
programs.flatpakManagement.desiredFlatpaks = [
  "com.discordapp.Discord"
  "com.visualstudio.code"
];
```

VSCode was previously managed as a flatpak but no longer needs to be; it is
installed as a regular nix package (`modules/base-linux.nix`).

## Amendment (2026-10-28)

The parked settings above used to sit in the code as commented-out blocks, and
this record told readers not to remove them. ADR-0015 moved all such knowledge
out of comments, so the settings now live only here.
