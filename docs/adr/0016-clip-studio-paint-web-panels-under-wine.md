# Clip Studio Paint's web panels under Wine: Gecko, a DirectComposition shim, DXVK and a fixed WebView2

Clip Studio Paint 3 runs under Wine-Staging. It shows web pages in two different
embedded browsers, and Wine needs help with both.

**Internet Explorer panels**, such as the "New features" page shown after
first-run setup, are drawn by Wine Gecko. Without Gecko, or with Wine's HTML
engine (`mshtml`) left unregistered, every page fails with "class not
registered" (80040154). Clip Studio treats that as being offline, loads its
offline page, which fails too, and the panel reloads forever as a white window
whose close button never answers. On 2026-10-27 this was measured at about
48,000 reloads in a few minutes. Wine-Staging _Full_ ships the Gecko installer
inside Wine itself, so a new prefix installs Gecko without a download or a
prompt. That is why the repository uses `wineWow64Packages.stagingFull`, and why
the general-purpose Wine in the user applications is the same package: the
prefix is never opened by two Wine versions.

**WebView2 panels**, an embedded Edge browser used for sign-in and the store,
need DirectComposition: the system that places WebView2's drawn output into a
window. Wine, Staging included, has only a placeholder for it. Three pieces fill
the gap:

- A DirectComposition shim (`dcomp.dll`) from the CSPenguin installer. It fakes
  DirectComposition on top of Direct3D 11 and copies WebView2's frames into the
  window.
- DXVK, which runs Direct3D 9–11 on Vulkan. The shim is written against it: DXVK
  refuses the composition swap chain WebView2 asks for, and the shim hands back
  its own instead.
- The Fixed Version WebView2 runtime: a plain archive with no installer and no
  updater.

The launcher links the Nix-built DLLs into the prefix's `system32` on every
start, because Wine loads a native DLL only from inside the prefix, and
relinking keeps the links on current store paths after a rebuild. It sets
`WINEDLLOVERRIDES` for that run only, so the prefix itself stays unchanged.

## Considered options

- **The prebuilt `dcomp.dll` the CSPenguin installer ships.** Rejected in favour
  of building it from its source at a pinned commit, with the same command as
  the upstream build script, so the binary is reproducible and reviewable.
- **The Evergreen WebView2 runtime, or Edge's own installer.** Rejected: both
  come with Microsoft's updater, which reports back to Microsoft. The Fixed
  Version runtime does neither.
- **Wine-Staging without the Full variant.** Rejected: a new prefix would then
  download Gecko or prompt for it, and a prefix made while dodging that prompt
  can end up with `mshtml` unregistered, which is the reload loop above.

## Consequences

Microsoft hosts only the latest two major Fixed Versions, so the pinned WebView2
download eventually disappears and a fresh build then fails at that fetch until
the version is bumped. Setting up a prefix is a manual, per-user step;
`docs/maintenance.md` has the steps.

## Keeping the prefix in step with the Wine build

A prefix holds copies of Wine's own DLLs, made when the prefix was created. Wine
refreshes them when it sees that it is newer than the prefix, by comparing the
time stamp of its `wine.inf` with one the prefix keeps. Every file in the Nix
store carries the same fixed time stamp, so on NixOS that comparison never finds
a difference and the prefix never updates.

That broke the store and sign-in panels. A later Wine moved three `netapi32.dll`
functions into `dsrole.dll` and `wkscli.dll`, forwarding to them. The prefix,
made with the earlier Wine, had neither file, so the forwarded functions failed
to load. WebView2 loads them a minute after starting, and Edge treats a function
that fails to load that way as fatal: its crash dumps named `NETAPI32.dll` with
error 127, the code for a missing function. The panel drew, then went blank.

So the launcher keeps its own record: the store path of the Wine it last updated
the prefix with, in the prefix's `.nix-wine-build`. When the running Wine
differs, it runs `wineboot -u` before starting Clip Studio, and links the DXVK
and DirectComposition DLLs only afterwards, because the update rewrites Wine's
DLLs in `system32`.

This reaches into the prefix, which the repository does not declare, from code
that runs without anyone watching. It is the same exception the DLL links
already make, accepted because the launcher is what ties the prefix to the
Nix-built Wine: leaving the update to a manual step would break the panels again
after every Wine change, the patched rebuilds included.

## Pen input: plain Wintab on a patched Wine

Clip Studio reads the pen through Wintab, the tablet interface Wine provides. It
has two ways to use it. In mouse mode it takes pen-down and pen-up from ordinary
mouse messages and only pressure and tilt from Wintab. In plain Wintab mode
every Wintab packet carries its own tip state.

Mouse mode joins quick strokes. Windows hands a program its posted messages (the
Wintab packets) before its input messages (the mouse button-up), so a busy Clip
Studio reads the hover packets that follow a lift before it reads the lift, and
keeps drawing at the lowest pressure until the next touch. Measured with a
virtual pen, 11 of 12 rows of quick strokes grew a tail; a pause after each lift
removed them all. No setting removes this, so the stored preferences use plain
Wintab.

Plain Wintab needed three changes to Wine, kept as patches beside the
clip-studio module:

- **Buttons follow events** (`wintab-buttons-follow-events.patch`). Wine read
  the pen's buttons by asking the X server after each button event. It copied
  X's button bitmap, which numbers from 1, into Wintab's, which numbers from 0,
  so the tip arrived as the barrel button and Clip Studio never saw a touch. The
  answer to the query could also still say "down" after a release. Wine now sets
  and clears each button from the event itself.
- **No pressure while hovering** (`wintab-hover-has-no-pressure.patch`). On a
  quick lift, libinput reports the drop to zero pressure inside the tip-up
  event, and Hyprland 0.56 forwards the tip-up without that pressure. XWayland
  then repeats the last pressure on every hover movement, and Clip Studio draws
  the hover as a stroke. In a test of 65 lines, the seven joined lines were
  exactly the seven whose hover kept a pressure. Wine now reports zero pressure
  whenever the tip is up, as a hovering pen does on Windows.
- **The tablet covers the whole desktop**
  (`wintab-system-area-is-whole-desktop.patch`). XWayland scales tablet
  coordinates to the whole X screen, the monitors side by side, but a Wine
  Staging patch makes the default tablet context report only the primary
  monitor's size. Clip Studio then squeezed the pen's position into that
  monitor. The context now reports the virtual desktop.

The patched Wine is built from source, which takes tens of minutes and repeats
whenever nixpkgs updates Wine. On GEN-DPC it is also the `wine` on the `PATH`,
so the prefix is still opened by one Wine build only. The hover-pressure patch
works around Hyprland; if Hyprland starts forwarding the pressure that comes
with tip events, that patch can go.

### Considered options

- **Keep mouse mode.** Rejected: the race between posted and input messages is
  inside Windows' message queue, so no Wine or Clip Studio setting reaches it.
- **Fix the stale pressure in Hyprland or XWayland instead of Wine.** Hyprland
  is the cause, but patching the compositor rebuilds the whole session for one
  program's sake, and resetting pressure in XWayland changes every X program.
  The Wine patch stays inside Clip Studio's own Wine.

## Invisible helper windows stay unmapped

Clip Studio and Clip Studio Paint each keep a chain of small popup windows open
for as long as they run: four 1×1 windows for Paint, six 640×400 windows for the
Clip Studio launcher. They have no title, they are layered (`WS_EX_LAYERED`),
and their alpha is set to 0 with `SetLayeredWindowAttributes`. On Windows such a
window draws nothing and lets clicks through. Wine mapped each one as an X
window and only set `_NET_WM_WINDOW_OPACITY` to 0, which Hyprland does not
honour, so each showed as an empty white window.

Wine now leaves a layered window unmapped while its alpha is 0
(`transparent-layered-windows-stay-unmapped.patch`).
`SetLayeredWindowAttributes` already makes winex11 re-check the window's state,
so a window that fades in from 0 is mapped as soon as its alpha rises, and one
faded to 0 is unmapped. Windows drawn with `UpdateLayeredWindow` keep no stored
alpha and are not affected.

### Considered options

- **Send untitled Clip Studio windows to a hidden workspace with a Hyprland
  rule.** Rejected after trying it: the menus and dropdowns are untitled too,
  and Hyprland can't match on size, opacity or window type, so the rule hid the
  menus with the helpers.

## Tooltips never take focus

Hovering a Clip Studio button showed its tooltip, and the tooltip took focus
from the window under the cursor. An open popup palette lost focus and closed.

Hyprland gives focus to every XWayland window when it first appears. That
includes the popups Wine marks override-redirect, the X way of saying "the
window manager should leave this alone", and Wine asks for no focus for them. A
rule in `rules.lua` stops untitled `clipstudiopaint.exe` windows from taking
focus when they appear. The check `clip-studio-tooltips-never-take-focus` runs
Hyprland with this repository's config in a VM, shows a tooltip from a small
stand-in program named like Clip Studio in three ways (`SW_SHOW`,
`SW_SHOWNOACTIVATE` and a Windows tooltip control), and fails if any of them
takes focus. Without the rule all three did.

Dragging a layer in the Layer palette failed the same way. Clip Studio opens an
untitled preview window under the cursor; Hyprland focused it, and Clip Studio
cancelled the drag. With the rule, Hyprland only marks the preview window urgent
and the drag completes. The check `clip-studio-layer-drags-complete` drags in
the same VM with a virtual pointer: a stand-in named like Clip Studio opens an
untitled preview that asks to be activated, as Clip Studio's does, and the check
fails unless the drop lands on the target. Without the rule the button release
arrived as soon as Hyprland focused the preview, and the drop landed where the
drag started.

Clip Studio itself can't run in the check: it needs a license key. Its menus and
dropdowns are untitled too, so the rule covers them as well.

## Clip Studio's own font list

On Windows a system service keeps the list of installed fonts, and DirectWrite
hands it out ready-made. Wine's DirectWrite has no such cache: every start opens
each font fontconfig lists, one after another, before Clip Studio's window
appears. With the system's 2,578 font faces (mostly Noto's many scripts) that
took about half a minute.

The launcher points Wine at its own fonts.conf (`modules/clip-studio/fonts.nix`)
that lists only Noto Sans and Noto Serif for English and Noto Sans CJK for
Japanese; the CJK file also carries the Chinese and Korean variants. The rest of
the desktop keeps all its fonts. The Microsoft core fonts that winetricks put
inside the prefix still load. To use another font in Clip Studio, add it to
`fonts.nix`; the check `clip-studio-sees-only-english-and-japanese-fonts` lists
the families it allows.

A shorter fonts.conf alone changed nothing, because of how Wine keeps host fonts
in the registry. Every Wine process registers the fonts fontconfig lists under
`HKLM\...\Fonts` and `External Fonts`, and DirectWrite builds its font list from
`HKLM\...\Fonts`. At start, Wine also loads every font that key names by full
path, before it removes host fonts fontconfig no longer lists. A font loaded
that way counts as present, so it was never removed: the prefix held 804 such
entries, the old fonts plus a copy for each older store path. Any Wine program
run in the prefix without Clip Studio's fonts.conf (winetricks, a bare `wine`)
put the whole system list back.

`host-fonts-are-not-reloaded-from-the-registry.patch` makes that loader skip
fonts also listed under `External Fonts`, which are the ones Wine copied in from
the host. The host font scan decides whether they are still there, and Wine's
own cleanup drops the rest. This runs in the first process of each Wine session,
before the session's font cache is written and before Clip Studio's DirectWrite
reads the key. Fonts installed inside the prefix are registered by file name and
are not affected.

A launcher step that deleted the entries with `regedit` was tried first and
dropped. `wine regedit` returns before the import finishes, so Clip Studio read
a half-cleaned key. And each Wine helper it ran took about 8 seconds to start
while the stale fonts were still registered.

Clip Studio also runs with Wine's own gdiplus (`gdiplus=b`) instead of the
native one winetricks installed. The native gdiplus asks for font files by
upper-cased path, which makes Wine search `/nix/store` without regard to case;
Wine's own halved the start time with no visible difference.

### Considered options

- **Patch Wine's DirectWrite to keep its font list between starts**, as Windows
  does. Deferred: it is the real fix and keeps every font, but it is a large
  patch. Worth it once the font list grows.
