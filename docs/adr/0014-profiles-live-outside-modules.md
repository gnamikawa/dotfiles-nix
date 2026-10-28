# Profiles live outside `modules/`, and hosts choose their profile

A profile is a list of modules, not a module, so the three profiles live as
plain files under `profiles/` (`terminal.nix`, `apps.nix`,
`graphical-session.nix`), each composed of the one before. `modules/` is a flat
pool that belongs to no profile: a module never assumes who includes it, and a
folder inside `modules/` exists only to keep one module's own files together.
There is no `modules/default.nix`, because a file named "default" implied a
default layout that does not exist. Each host directory imports the profile it
runs and adds what only that machine needs, such as games, so the link between a
host and its profile is written down instead of being supplied silently by
`nixosModules.default`.

## Considered options

- **Modules inside per-profile folders** (`modules/terminal/git.nix`, …). This
  was rejected because it ties each module to one profile, while hosts already
  pick modules outside any profile, and a module's location would then claim
  something only a profile should say.
- **A personal profile for non-work extras.** It held only Panel Attack. Because
  it was used only by the standalone setup, the game quietly dropped off both
  NixOS hosts. Games are decided per host instead, the same way system-nix
  enables Steam only on GEN-DPC.
- **Keeping the name "desktop"** for the profile that owns the graphical
  session. It was rejected because it reads as the kind of PC (GEN-DPC is a
  desktop PC) rather than the layer that owns the session.

## Consequences

Structure parity with system-nix (ADR-0002) gains a deliberate deviation:
system-nix has no profiles, so `profiles/` has no counterpart there. The package
bundles moved up from `modules/packages/` into `modules/`, since a bundle is a
kind of module rather than a place.
