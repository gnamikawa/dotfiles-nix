# The auth screen's look: Geist's amber ramp, one quiet light, a slow fade

The greeter and the session lock share one look (`components/auth/style.css`),
settled by prototype (issue #48).

**Colour comes only from Geist's dark amber ramp** (issue #61). The screen was
first built on a warm palette of its own, on the assumption that Geist could not
express a tungsten-lit display. That was wrong: amber's endpoints supply the
warm near-black and the cream the design needs, and side by side amber read
better, so no warm family entered `constants/` and the screen owns no colours.
Each step has one part:

| Step | Part                                        |
| ---- | ------------------------------------------- |
| 100  | the wash                                    |
| 200  | rail key at rest                            |
| 300  | the hover border                            |
| 400  | rail value at rest, resting dot             |
| 600  | rail key when lit                           |
| 700  | the date, the fault                         |
| 900  | glow falloff, pools                         |
| 1000 | clock, lit text, filled dots, the glow core |

**Failure is amber too.** The dot row blanks and shakes its head to mark an
error; a second colour language on top read as noise. (The greeter once used red
700 for fault text while the lock used amber 700; amber won.) The headshake is
two damped swings landing on centre, 420ms: a refusal, not a tantrum. While an
attempt is checked, the dots breathe slowly, adding no copy, no layout change,
and no progress the screen cannot know.

**The clock is the one light.** Its glow is a cream core plus a wide, faint
falloff of amber 900: warmer than a neutral halo, nowhere near a filament. There
is no ambient pool behind it, because spilling light onto the background read as
a lamp behind the screen rather than a lit display.

**The bottom band rests nearly invisible and lifts together** when the pointer
approaches (ghost and lit). The rail lifts by colour alone; light anchored to a
glyph was tried at length and came out either invisible or a smear. A PNG cannot
cast light, so a power icon's glow is painted behind it, and a second, harder
level on hover marks which button you would actually click.

**The lift is eased: 90ms in, 2400ms out.** A GTK transition is read from the
state being moved to, so the `.lit` rules time the light-up and the `.ghost`
rules time the fade, which is how the two directions are tuned separately. The
out curve covers about two thirds of the distance in its first tenth and then
flattens hard, so the fade leaves promptly and trails off slowly, with no knee
to land on. 2400ms beat 1100, 1400 and 1800 from below (those read as a light
switch) and 3200, 4200 and 5600 from above (those left the tail hanging after
attention had moved on).

Fonts are named with no fallback chain (ADR-0017), and Geist is installed
system-wide by system-nix. The stylesheet is written against GTK 4.20.3, which
has no `backdrop-filter` and no `prefers-reduced-motion`.

## Considered options

- **A warm palette of the screen's own.** Rejected: amber already expresses it
  and read better.
- **Red failure text.** Rejected: the shake and blank already say it.
- **An ambient light pool behind the clock; light anchored to rail glyphs.**
  Rejected as described above.

## Consequences

The `auth-screens-carry-their-tokens-and-icons` check fails if the stylesheet
uses any Geist colour outside the amber ramp and black.
