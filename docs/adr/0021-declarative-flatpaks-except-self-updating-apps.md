# Declarative Flatpaks, except apps that update themselves

Supersedes ADR-0001.

Some apps are only available, or only work well, as Flatpaks: OpenToonz is not
in nixpkgs, and Discord refuses to run when its client is too old for Discord's
servers. This repository manages the whole user Flatpak installation
(`~/.local/share/flatpak`) through the home-manager module of
[nix-flatpak](https://github.com/gmodena/nix-flatpak), pinned to a release tag
(`modules/flatpak.nix`).

The rule is that every app is declarative, unless it updates itself:

- **An app that does not update itself is pinned** to an exact Flathub commit.
  Its version changes only when the pin in the config changes. OpenToonz is one.
- **An app that updates itself is declared by app ID only**, with no pin. It is
  installed when missing and never touched after that, so its own updater stays
  in charge. Discord is one: the client it loads from Discord's servers, and the
  modules it keeps under `~/.var/app`, update themselves.

Nothing else updates Flatpaks. Rebuilds do not (`update.onActivation = false`),
and there is no update timer (`update.auto.enable = false`). When nothing in the
config changed, a rebuild makes no network calls.

The config owns the whole user installation, so apps and remotes it does not
declare are removed (`uninstallUnmanaged = true`), and so are runtimes nothing
uses. Installing a Flatpak by hand is not a supported way to keep it.

## Considered options

- **The old activation script (ADR-0001's `programs.flatpakManagement`).**
  Rejected: it reinstalled and updated every app on every rebuild, which is what
  made rebuilds heavy, and it updated system installs as well as the user one.
- **Update everything on a timer.** Rejected: apps that update themselves need
  no help, and every other app should change only when the config does.
- **Pin Discord as well.** Rejected: Discord's servers decide which client
  works, so a pin would only ever lag behind them.
- **Discord from nixpkgs.** Rejected for now: the nixpkgs build can lag behind
  Discord's releases, and the hidden-at-login service (`modules/discord.nix`) is
  built around the Flatpak.

## Consequences

- nix-flatpak applies the config through a user service,
  `flatpak-managed-install.service`. A home-manager switch starts it and waits
  for it, and it also runs at every login. On a login where nothing changed it
  only checks local state. Discord's unit starts after it.
- nix-flatpak skips the run during a switch when systemd reports the system as
  degraded. The run at the next login applies the config instead.
- To upgrade OpenToonz, replace its `commit` with a newer one from
  `flatpak remote-info --user flathub io.github.OpenToonz`.
- OpenToonz is given the Wayland socket through `overrides`. Its Flathub
  manifest only grants X11, and under XWayland the NVIDIA driver gives it no
  OpenGL context (`makeCurrent() failed`), so its main window never appears.
- The system Flatpak installation, which system-nix enables and which holds
  shared runtimes such as the NVIDIA GL driver, is not managed here.
