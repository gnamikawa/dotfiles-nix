# Constants transcribe Geist verbatim, grouped by kind

Most of `constants/` is a transcription of Geist's published tokens, so it can
be diffed against the source. The source is one stylesheet, pinned by its
content hash so the diff can be re-run against the same bytes:
<https://vercel.com/vc-ap-b3331f/_next/static/immutable/chunks/02y9t7j2e779d.css>.
`palette.nix`, `focus.nix`, `motion.nix`, `radius.nix`, `shadow.nix`,
`space.nix` and `type.nix` are transcriptions. `theme.nix` (Geist's role
vocabulary laid over the ramps, ten roles for ten steps) and `terminal.nix`
(kitty's sixteen ANSI slots mapped onto those roles; Geist publishes no ANSI
palette) are this repository's own and have no upstream counterpart to diff
against. The research behind the values is in
`docs/research/geist-design-system-audit.md`.

These rules decide how a value is transcribed:

- **Published, never derived.** A value is copied as Geist publishes it, even
  where it looks wrong. Geist's ramps have deliberate dips: gray-alpha 800 is
  less opaque than 700 in dark, gray 700 and 800 coincide, light gray-alpha 200
  and 400 are the same byte. A `color-mix()` derivation would smooth those and
  get them silently wrong. Missing members are not invented either: the spacing
  scale has no negative twin for 3x, 6x or 10x, and there is no negative section
  gap.
- **Every member, not only the ones in use.** All thirty type classes are
  transcribed, not the subset the shell uses today.
- **The theme name sits near the front of the path**
  (`palette.dark.colors.gray."400"`), never at the leaf, because `theme.nix`
  maps over the colour ramps assuming each leaf is a value. A family whose
  values are the same in both themes carries no theme level at all: motion,
  radius, space and type. Shadow and focus do carry it. Geist restates the whole
  shadow set in its dark rule and seven of nineteen values differ; those seven
  are the arguments to `family` in `shadow.nix`, so the difference between the
  themes is exactly that argument list. Focus differs in its ring colour
  (blue-700 light, blue-900 dark) and in its outer glow (black light, white
  dark). `debug` (the magenta "this surface is unstyled" sentinel), `black`,
  `white` and `contrast-fg` (the text over a saturated fill) are declared once
  by Geist outside either theme, so they carry no theme level.
- **Grouped by kind, not by Geist's prefix.** Lengths live in `space.nix`, radii
  in `radius.nix`, colours on the colour side. So the popover lengths and row
  radius moved out of the colour family, while the overlay backdrop colour and
  its opacity live together in `theme.nix`: the colour half varies by theme
  (gray-100 light, background-200 dark), and an opacity apart from its colour
  means nothing. The overlay's scale from 0.96 stays in motion, because it is
  how the overlay moves. Geist's spacing, gap, control-height and form families
  are one 4px scale seen four ways, so they share `space.nix`, and their aliases
  are written as Nix references so the alias stays visible.
- **References to colour tokens stay symbolic.** Focus and shadow keep Geist's
  `var(--ds-...)` references to the colour ramps instead of resolving them,
  because the design decision is which step they use, and resolving would copy a
  palette byte. GTK CSS has supported `var()` since 4.16, and the generated
  stylesheet resolves them the way Geist's does. Shadow composites are otherwise
  written out in full, so each value is a complete `box-shadow`.
- **Units follow the consumers.** Motion durations are integer milliseconds, not
  Geist's `.3s`, because CSS takes `300ms` and GTK's Revealer and Stack take
  transition durations as a millisecond widget property. Form sizes Geist writes
  in rem (against a 16px root) are converted to px, because rem in GTK
  multiplies `gtk-font-name`. Font weights are integers. Letter-spacing gets a
  leading zero (`-0.28px` where Geist writes `-.28px`).
- **Font fallback chains are dropped.** They answer "what if the machine lacks
  the font", which Nix answers by installing it. A fallback would let a broken
  install land on DejaVu Sans Mono or Cantarell and look almost right rather
  than obviously wrong.
- **Superseded and out-of-scope families are left out:** the older unprefixed
  `--shadow-*` family (superseded, and every member collapses to a flat 1px ring
  in dark), `--geist-marketing-radius` (the marketing family), and the
  `> strong` rule each type class pairs with (it styles an HTML child, which GTK
  does not have).

Two transcriptions need their own note. The dark hexes carry more precision than
the integer HSL triples Geist publishes: converted back, they land exactly on
Geist's triples 69 times in 82 and one unit out in one component otherwise, so
they are the values the triples were rounded from. Light has no such source, so
the light hexes are converted from the triples; they are what a browser paints
for those `hsl()` values and may sit 1/255 per channel from Geist's own hex.
Purple 200 in dark used to hold purple 300's colour (`#432155`, which is
`hsl(279, 44%, 23%)`). Geist's two generations disagree on the real value: the
current one resolves to `hsl(281, 38%, 16%)` = `#2E1938`, the older literal
hexes say `#341142`. The current generation wins, because it wins the sRGB
cascade and the rest of the ramp already matches it.

## Considered options

- **Derive ramps or steps with colour maths.** Rejected: it smooths Geist's
  deliberate dips.
- **Transcribe only what the shell uses.** Rejected: the transcription is meant
  to diff against the source as a whole.
- **Group by Geist's prefixes.** Rejected: values of one kind would scatter
  across files, and a theme-varying colour would sit beside a theme-blind
  timing.

## Consequences

`tests/constants-facts.nix` checks the rules a machine can check. A future
upstream change is applied by diffing the pinned stylesheet against a new one,
then editing values here.
