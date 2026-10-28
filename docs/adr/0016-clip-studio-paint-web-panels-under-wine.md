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
