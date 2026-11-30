# Maintenance rules

Working conventions for maintaining this repository. Unlike `CONTEXT.md`
(glossary) and `docs/adr/` (decisions with trade-offs), these are standing rules
about how the code is kept.

## Manual session lock

The graphical-session profile exposes one host-selected command for manual
locking:

```sh
genzo-lock
```

On both hosts this starts the production AGS locker through the on-demand
`genzo-session-lock.service`. Hypridle uses the same command for logind lock
requests and before-suspend locking.

## Recover an abandoned AGS lock from a TTY

The compositor stays fail-closed if the AGS locker dies after acquiring the
session lock. Recovery is deliberately manual; there is no restart watchdog.

1. Switch to a TTY, log in as `genzo`, and identify the active Hyprland
   instance:

   ```sh
   export XDG_RUNTIME_DIR=/run/user/$(id -u)
   export HYPRLAND_INSTANCE_SIGNATURE=$(ls -1 "$XDG_RUNTIME_DIR/hypr")
   ```

2. Allow one replacement lock client and restart the on-demand service:

   ```sh
   hyprctl keyword misc:allow_session_lock_restore true
   systemctl --user restart genzo-session-lock.service
   ```

3. Once the Geist lock screen is visible, restore the fail-closed default:

   ```sh
   hyprctl keyword misc:allow_session_lock_restore false
   ```

4. If the replacement fails again, terminate the graphical session instead of
   repeating a crash loop:

   ```sh
   systemctl --user stop wayland-wm@hyprland.desktop.service
   ```

## Module granularity

Modules are one flat file directly under `modules/`. A folder exists only to
keep one module's own related files together; it never groups modules by kind or
by the profile that uses them. Around 100 LOC, or when distinct responsibilities
start to tangle inside one file, is the signal to refactor into a folder of
smaller files with succinct identities — not before.

A module also becomes a directory the moment it gains a Module source (a non-Nix
file pulled in via `builtins.readFile` because the option consuming it demands a
string, not an out-of-store path) — regardless of the module's own line count.
`modules/firefox/{default.nix,userChrome.css}` is the first instance:
`userChrome.css` only takes effect through a rebuild, so it gets none of the
live-edit benefit `assets/` exists to provide, and belongs beside the module
that reads it instead.

## Create the Clip Studio Paint Wine prefix

The prefix is per-user state Wine creates; this repository does not declare it.
The launcher expects it at `~/.local/share/wineprefixes/clipstudio`, or at
`$CLIP_STUDIO_PREFIX` when that is set.

1. Create the prefix without Wine's menu builder:

   ```sh
   WINEPREFIX=~/.local/share/wineprefixes/clipstudio \
     WINEDLLOVERRIDES="winemenubuilder.exe=d" wineboot -i
   ```

2. Install the runtime libraries:

   ```sh
   winetricks --optout --country=JP -q vcrun2005 vcrun2008 vcrun2010 \
     msxml4 msxml6 corefonts atmlib gdiplus fontsmooth=rgb
   ```

3. With `wine reg`, set `HKCU\Software\Wine` `Version=win10`. Under
   `AppDefaults`, set `Version=win81` for `CLIPStudioPaint.exe` and
   `CLIPStudio.exe`, and `win7` for `msedgewebview2.exe`. Set the DllOverride
   `concrt140=native`.

4. Run `CSP_308w_setup.exe` from clipstudio.net inside a virtual desktop
   (`wine explorer /desktop=CSPSetup,1600x1000 …`). Its window stays white under
   Hyprland otherwise.

The launcher runs `wineboot -u` on its own the first time each Wine build
starts, and records that build in the prefix's `.nix-wine-build` (ADR-0016).
Deleting that file makes the next start update the prefix again.

Let Gecko install when the prefix asks. Disabling `mshtml` to dodge the prompt
also skips the HTML engine registering itself, which leaves Clip Studio's web
panels reloading forever (ADR-0016). Repair a prefix made that way with
`wine regsvr32 mshtml.dll` once Gecko is installed.

For the pen: in Clip Studio, File → Preferences → Tablet is set to Wintab with
"Use mouse mode in setting of tablet driver" off. The preferences the repository
stores, below, already have this. Plain Wintab works only with the patched Wine
the clip-studio module builds (ADR-0016); with stock Wine the pen does not touch
down, or lands on the wrong monitor. Do not turn mouse mode back on: it makes
quick strokes drag into each other.

To check the pen after a Wine or Hyprland update, start the launcher with
`WINEDEBUG=+wintab32`, draw, and confirm that no `DUMPPACKET` line has
`pkButtons: 0` with a pressure above 0.

## Clip Studio Paint settings

Clip Studio's settings live in `assets/clip-studio/`, laid out like the prefix's
`AppData/Roaming`. The clip-studio module links the Paint settings folder
(`CELSYSUserData/CELSYS/CLIPStudioPaintVer1_5_0`) and the palette layout
(`CELSYS/CLIPStudioPaint/1.5.0/Placement`) from the prefix into the repository
(ADR-0022). When you change a setting in Clip Studio, the change shows up in
`git status` once you quit; commit it as you would any other config change.

The links only follow the default prefix path, not `$CLIP_STUDIO_PREFIX`.

Home Manager refuses to replace a real folder with a link. On a machine whose
prefix already has these folders, quit Clip Studio and move both folders aside
before switching. If they hold settings worth keeping, copy them into
`assets/clip-studio/` first.

Materials, the Clip Studio account login and document backups stay out of the
repository. Materials downloaded from Clip Studio Assets download again through
your account.

## Clip Studio WebView2 version

When a fresh build fails fetching the WebView2 Fixed Version runtime, Microsoft
has dropped that version. Bump `webview2Version`, the download URL and its hash
in the clip-studio module to a current Fixed Version.

## Lucide icon version

The Lucide icon set in the Geist design package is pinned to one release. Bump
it only together with a design review of the glyphs that release adds or
removes.

## Generated slices

Computed slices (ADR-0005) are emitted to `~/.config/generated/<app>/…` (e.g.
`generated/hypr/`, `generated/waybar/`), never into the asset tree. Nested
structure inside `generated/<app>/` mirrors the config it joins, so file
relationships stay legible. Raw assets reference slices by that path through the
application's own include mechanism.
