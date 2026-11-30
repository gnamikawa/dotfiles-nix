# Clip Studio Paint's settings live in the repository, linked into the prefix

Clip Studio Paint keeps its settings as binary files inside its Wine prefix:
tools and brushes, shortcuts, workspaces, colour sets, auto actions and the
preferences database (`Config.sqlite`). A new prefix starts with the defaults,
so a new machine or a rebuilt prefix used to mean setting everything up again by
hand.

The settings now live under `assets/clip-studio/`, laid out like the prefix's
`AppData/Roaming`. The clip-studio module links two folders from the prefix to
the repository, out of the Nix store, the same way assets under `.config` are
linked: the Paint settings folder
`CELSYSUserData/CELSYS/CLIPStudioPaintVer1_5_0` and the palette layout
`CELSYS/CLIPStudioPaint/1.5.0/Placement`. Clip Studio writes through the links,
so a setting changed in the app becomes a change in git, and every machine that
runs this config gets the same settings.

The first contents came from the Windows install. One value was changed on the
way in: the tablet's "Use mouse mode" is on and the tablet maps to monitor 1,
because under XWayland Wine reports the pen tip as the wrong button and Clip
Studio never sees the pen touch down otherwise. A bats test checks the stored
value.

Clip Studio Paint is installed only on GEN-DPC, the host with the pen tablet.
The preferences database also holds values that belong to one machine, such as
the tablet's monitor and the GPU name, so one shared copy only works while one
host uses it.

## Left out

- **Per-session files**: usage counters, recent files, colour history, the
  current colour, the last open document and the app's own state. Clip Studio
  rewrites them on every quit, so they are ignored by git and recreated on a new
  machine.
- **Materials** (about 530 MB). About 310 MB are downloads from Clip Studio
  Assets that the account downloads again; the rest are materials registered by
  hand. Too large for git.
- **The account login** (`CLIPStudioCommon/Preference/LoginInfo.sqlite`):
  secrets stay out of this repository.
- **Document backups** (`CLIPStudioPaintData`): documents, not settings.

## Considered options

- **A copy in the repository that the launcher puts into a new prefix once.**
  Rejected: the repository is then clean, but any setting changed on Linux never
  gets back into it unless copied by hand, so the stored copy drifts.
- **Linking each file instead of whole folders.** Rejected: Clip Studio may
  replace a file instead of writing into it, which would break a file link, and
  a new settings file it adds later would not be stored.

## Consequences

- The settings are binary, so `git diff` shows only that a file changed. Clip
  Studio may also rewrite a file with identical settings but different bytes,
  for example SQLite's change counter, which shows up as a change to commit or
  discard.
- Home Manager will not replace a real folder with a link, so a prefix that
  already has these folders needs them moved aside once; `docs/maintenance.md`
  has the steps.
- The links follow the default prefix path only. A prefix at
  `$CLIP_STUDIO_PREFIX` does not get them.
- If a second host with a tablet ever runs Clip Studio, the machine-specific
  values in `Config.sqlite` need a per-host answer, for example the launcher
  setting them before each start.
