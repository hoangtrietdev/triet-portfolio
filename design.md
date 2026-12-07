# Triet Live — design system

The portfolio is a gig you can play. Triet is a software engineer and technical
architect who started as a tool and game engineer (Riot Games' Legends of
Runeterra extension team) and plays guitar. The page treats the CV as a setlist:
six strings, six sections, one small rhythm game, and a guitar you can strum.

- Audience: recruiters and hiring managers first, developers second.
- Primary job: give the CV in under a minute, and be remembered for the play.
- Rule: nothing important is locked behind the game. Sound is off until the
  visitor touches the guitar.

## Colour

Base is the reference sky gradient (blush at the top, lagoon at the bottom),
anchored on Pantone's Colour of the Year 2027, PANTONE 14-4812 Aqua Splash.

| Token          | Hex       | Role                                                   |
| -------------- | --------- | ------------------------------------------------------ |
| `--blush`      | `#F4CCDF` | Top of the page gradient, warm surfaces                |
| `--lilac`      | `#CFC8E4` | Gradient midpoint, quiet panels                        |
| `--aqua`       | `#85CED1` | Aqua Splash (sRGB approximation), fretboard wood tint  |
| `--lagoon`     | `#45B8D6` | Bottom of gradient, links on dark ink, lane glow       |
| `--ink`        | `#26163F` | Text, strings, outlines, shadows (plum ink, not black) |
| `--pick`       | `#FF4F9A` | Plucked string, note hit, focus ring, live state       |
| `--tube`       | `#FFB23E` | Amp LEDs and "perfect" hits only. Use sparingly.       |

Page background (fixed layer, painted once):

```css
linear-gradient(180deg, #F4CCDF 0%, #E9C9E0 30%, #CFC8E4 52%, #85CED1 78%, #45B8D6 100%)
```

Contrast: body text is always `--ink` on the light gradient (AAA on blush,
AA+ on lagoon). Pink and amber never carry body text.

## Type

Self-hosted woff2 in `public/fonts`, latin subset, ~66 KB total, `font-display: swap`.

| Family                    | Role                                                        |
| ------------------------- | ----------------------------------------------------------- |
| Bungee                    | Marquee/gig-poster display: name, section titles, scores    |
| Instrument Sans (variable)| Everything else: body, UI, lists                            |
| Instrument Serif italic   | Jazz channel only: the hero name switches to it             |

Scale (1.25 ratio, 18px body): 14.4 / 18 / 22.5 / 28 / 35 / 44 / 55 / clamp hero.
Body line-height 1.55, measure ≤ 68ch. Sentence case everywhere outside Bungee.

## Sound

Everything is synthesised with the Web Audio API. No audio files.

- Guitar: Karplus-Strong plucked string, buffers cached per pitch and channel.
- Channels (amp switch) change tone, backing groove and tempo:

| Channel | Tone                                   | Groove                                   | Tempo |
| ------- | -------------------------------------- | ---------------------------------------- | ----- |
| Rock    | Overdrive waveshaper, long sustain     | Kick/snare backbeat, 8th hats, root bass | 124   |
| Jazz    | Clean, dark low-pass, room reverb      | Swung ride, walking bass, ii-V-I-VI comp | 96    |
| Funk    | Bright, short palm-mute, envelope wah  | 16th hats, syncopated kick, E9 stabs     | 104   |

- Peak gain ≤ 0.4 into a compressor. The AudioContext starts on the first
  gesture on the guitar, amp switch or game. Sound toggle always visible.

## Layout

```
┌ HUD: name · channel switch (Rock Jazz Funk) · jam · sound · setlist strings ┐
│ HERO  big name (Bungee, stacked, left) + one-line role                       │
│       ┌ nut labels ┬───────────── fretboard canvas (6 strings, 12 frets) ──┐ │
│       │ Intro      │ ════════════════════════════════════════════════════ │ │
│       │ Tour       │ ════════════════════════════════════════════════════ │ │
│       │ Riff Run   │ ...  strum = sound, fret position = pitch            │ │
│       │ Records    │                                                      │ │
│       │ School     │                                                      │ │
│       │ Encore     │                                                      │ │
│       └────────────┴──────────────────────────────────────────────────────┘ │
│ INTRO     text column + pedalboard (skills as stomp boxes)                   │
│ TOUR      dated timeline (it is a sequence) + arcade high-score table        │
│ RIFF RUN  rhythm game canvas, notes ride the strings to the nut              │
│ RECORDS   projects as records, two columns                                   │
│ SCHOOL    degrees + certificates as unlocked badges                          │
│ ENCORE    big email, links, CV download                                      │
└──────────────────────────────────────────────────────────────────────────────┘
```

Left aligned throughout. Max content width 1120px. Sections separated by space,
not cards; outlines (2px `--ink`) and hard offset shadows (4px 4px 0 `--ink`)
only on things you can press or play.

## Principles

1. The guitar is the one loud thing. Everything else stays quiet and readable.
2. Motion answers the visitor: strings vibrate when plucked, records spin when
   hovered, notes travel only while a run is playing. No scroll-triggered fades.
3. Structure is information: numbered markers only on the timeline and the
   high-score ranks, because those are ordered.
4. Performance budget: no UI framework on the main page, one canvas loop that
   sleeps when nothing moves, DPR capped at 2, no network fonts, no audio files.
   `prefers-reduced-motion` keeps the sound but stills the vibration.
5. Recruiter path: Download CV is in the hero and the encore; `/classic` keeps
   the plain version.

## Game: Riff Run

- 6 lanes = 6 strings. Notes slide right to left into the nut.
- Keys `A S D J K L` (or `1`–`6`), or tap a lane.
- Windows: perfect ±50 ms, great ±90 ms, good ±120 ms. Combo multiplier up to ×4.
- Each note carries a skill from the CV; the results screen lists what you collected.
- Best score per channel saved in localStorage.
- Easter egg: Konami code plays a shred run.

## Skills and tools consulted

- `frontend-design` (Anthropic) for the plan-review-build process.
- Community skills reviewed for patterns, not installed: `develop-web-game`
  (openai/skills), `game-audio` (opusgamelabs/game-creator), `web-games`.
  Takeaways: resume AudioContext on first gesture, keep peak gain ≤ 0.4,
  procedural Web Audio instead of samples, validate by playing.
