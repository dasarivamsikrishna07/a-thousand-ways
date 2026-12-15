# Architecture

```
app/                    Next.js App Router: a single page, exported as static HTML
components/             React UI: canvas host, starfield, controls, explorer, star, reveal
lib/animation/          Framework-free engine
  heart-mask.ts         parametric curve → polygon → scanline spans, containment
  text-layout.ts        typographic packing of phrases into the heart
  particle-engine.ts    state machine, tweens, pulse, hit-testing (no DOM)
  renderer.ts           Canvas 2D drawing with cached phrase sprites
  animation-loop.ts     requestAnimationFrame driver (visibility, sleeping, fps cap)
  font-support.ts       detects scripts the device can't render (tofu)
  fonts.ts / palettes.ts
lib/translations/       dataset schema, validator, client projection + search
content/                editable story/message + experience settings
data/                   translations.json + pinned source snapshot
```

React never re-renders per frame. `LoveHeartCanvas` creates the engine, renderer and loop
once. It pushes settings in and receives rare events out (phase changes, first assembly).
The engine takes injected text widths and a time delta, so it's unit-tested without a browser.

## The opening story (`components/intro/`, `lib/intro.ts`)

`LoveExperience` shows `IntroSequence` first. The heart canvas and starfield aren't mounted
until the story finishes, so no battery is used meanwhile and the heart visibly assembles
right after the last tap. The page behind the story is `inert`.

```
greeting ──tap──▶ note ──tap──▶ question ──Yes──▶ thanks (2.6 s) ──▶ teaser ──tap──▶ heart
```

- **Greeting**: `greetingFor(hour)` picks "Good morning ☀️" (5–12), "Good afternoon 🌸"
  (12–17), "Good evening 🌙" (17–22) or "Hey night owl 🌙✨" from the visitor's local clock after hydration.
- **Tap anywhere** on a screen continues. The real button stays for keyboard and screen
  readers, and each screen's heading takes focus.
- **The question**: `ChanceQuestion` moves *No* to a random spot in its arena (avoiding *Yes*)
  on mouse enter or touch-down, so a finger never lands on it. Every attempt advances
  `noButtonStage`: the plea text changes, *No* shrinks, *Yes* grows. After the last plea, *No*
  becomes "Okay… yes 💖". Keyboard and assistive-tech presses (and reduced motion) get the
  same pleas without the button moving, so nobody is ever stuck.
- **Look**: one pink gradient per screen, cross-faded (`app/intro.css`). There are about 28
  CSS-animated emoji hearts with seeded positions (half on low-power devices), heart bursts
  on *Yes* and on leaving, and the teaser fades from pink into the plum night of the heart page.
- The text comes from `INTRO` in `content/message.ts`, passed as props from `app/page.tsx`
  (rendered into the static HTML at build time; it is public).
- **Navigation**: every screen has its own address (`#hello`, `#note`, `#question`,
  `#surprise`, `#heart`). A refresh stays on the same screen, the phone's Back/Forward and
  swipe gestures move between screens (`pushState`/`popstate` in `LoveExperience`), and a
  "‹ Back" button sits on each story screen. A "‹" on the heart page returns to the story.
  If someone opens a link mid-story with no history yet, Back steps to the previous screen
  instead of leaving the site.

## The heart mask

The curve `x = 16 sin³t`, `y = 13 cos t − 5 cos 2t − 2 cos 3t − cos 4t` is sampled 240
times and normalised into a unit box (y flipped for screen space). `fitHeart` scales it to
the largest size that fits the viewport minus the title and controls (`insets`). On tall
phone screens it stretches the shape up to 1.22× taller so it uses the space. `HeartMask`
turns that into a screen polygon and caches the interior **x-spans of each pixel row**.
That makes "is this rectangle inside the heart" a lookup of three rows (top, middle,
bottom), not a polygon test.

## Phrase placement (`text-layout.ts`)

The heart is cut into horizontal **text lines**:

1. **Row structure** (seeded by `structureSeed`): rows run top to bottom. In the middle band
   some rows become *accent rows* holding one large phrase (3 sizes with quotas). They also
   get stacked lines of small text beside the accent.
2. **Accents**: featured languages (`content/experience.ts`) take the accent rows closest
   to the visual centre, at a random, centre-biased horizontal position.
3. **Filler lines**: each line's interior interval (the intersection of its top, middle and
   bottom spans, minus accent boxes) is filled left to right from a rotating phrase queue.
   The line is then **justified**, so line ends trace the outline and the silhouette is
   crisp. Gaps too short at full size get a second try at 75% size.

Widths come from `measureText` once per phrase (at 100px, divided). They're never
measured per frame. Density scales the filler size (low 1.3×, medium 1×, high 0.8×), and
larger hearts use proportionally smaller filler text, so desktop holds more phrases. Fresh
phrases come before repeats. Layout takes about 1–5 ms and runs only on start, resize,
setting change or morph.

## Animation states (`particle-engine.ts`)

```
SCATTERED ──2.6s──▶ ASSEMBLING ──≈4.9s──▶ HEARTBEAT ──7s──▶ MORPHING ──3.6s──▶ HEARTBEAT …
```

- **Scattered**: phrases drift on slow velocities plus two incommensurate sine sways, fading in.
- **Assembling**: each phrase eases (cubic in-out) from where it is to its slot, along a
  slight arc. Delays ripple outward from the centre with jitter, so the formation is staggered.
- **Heartbeat**: a "lub-dub" curve scales the whole heart by at most 2.2% around its centre.
  Each phrase gets a sub-2px float.
- **Morphing**: one wedge of the heart (rotating by the golden angle each time) is refilled
  with new phrases on the **same text lines**. Old phrases fade and rise; new ones fade in.
  A diagonal wave staggers this. Phrases that exist in both layouts glide to their new
  place. Every 4th morph re-lays out the whole heart so density never degrades. Over a few
  cycles every language appears.
- **Restart** re-seeds and starts from scattered. A **resize** transitions to a new layout without restarting.
- **Reduced motion**: the heart appears assembled immediately, with no pulse, float or
  movement. Every 12 s phrases cross-fade in place. Between fades the loop sleeps (no frames).

`onAssembled` fires once per (re)start. The UI uses it to start the hidden-star timer (`lib/unlock.ts`).

## Rendering and performance

- `requestAnimationFrame` only. The loop stops while the tab is hidden, resumes without a time
  jump, clamps long frames, and can sleep via a timer when the engine says nothing will
  change (reduced motion).
- Canvas sized to `cssSize × devicePixelRatio` (capped at 3, or 2 on low-power devices) on
  every resize, so text stays sharp.
- **Phrase sprites**: each phrase is shaped and rasterised once into a device-resolution
  offscreen canvas (glow baked in for the 3 largest). Frames are then just `drawImage`
  calls. Shaping 100+ multi-script strings per frame was the dominant cost.
- The heart glow is a quarter-resolution blurred silhouette, rendered once per layout.
- No `shadowBlur` per frame, no `backdrop-filter` over the animating canvas.
- Low-power devices (≤ 4 cores, ≤ 2 GB, or Save-Data) get low density and a 30 fps cap.
  The starfield runs at ≤ 30 fps.

### Measured (headless Chromium, software rendering, this dev machine)

`scripts/measure-performance.mjs`, 6 s sample in the assembled heart:

| Scenario | CPU | phrases | rAF fps | p95 frame |
| --- | --- | --- | --- | --- |
| phone 390×844 @3x, medium | 1× | 70 | 58 | 16.8 ms |
| phone 390×844 @3x, high | 1× | 102 | 45 | 33 ms |
| desktop 1440×900 @2x, high | 1× | 155 | 26 | 50 ms |
| phone @3x, medium | 4× throttle | 70 | 7 | 217 ms |

Headless Chromium rasterises the canvas in software (no GPU), so large high-DPR canvases
are far slower here than in a real browser, and CPU throttling multiplies that. These
numbers are a regression baseline, **not** a device measurement. Before sharing a link,
check the experience on the actual phone (Safari → Develop → Timelines on a Mac, or
Chrome remote debugging on Android). If it stutters, choose *Low* density, which also
persists.

## Starfield

A separate canvas (`components/Starfield.tsx`, `lib/starfield.ts`). Stars come from a
seeded PRNG scaled to viewport area. A few drifting motes, and a shooting star every
9–18 s. It's static under reduced motion and paused with the main animation.

## Fonts

One web font: Cormorant Garamond (Latin, Cyrillic, Greek, Vietnamese), self-hosted at build
time by `next/font`. Every other script uses a stack of fonts that ship with Apple, Windows
and Android/Noto (`lib/animation/fonts.ts`). At startup `font-support.ts` draws a sample
glyph next to an unassigned codepoint. If they render identically (both tofu), the phrase
uses its romanization when the dataset has one. Otherwise it's left out of the canvas
(but still listed in the explorer as "no font on this device").

## Accessibility

- The canvas is `role="img"` with a description. The language explorer is the accessible
  way to read every phrase (with `lang`/`dir` set per phrase).
- All controls are real buttons, radios and range inputs with names, at least 44×44 px, and with visible focus.
- The reveal is a modal dialog: focus moves to its heading, Tab is trapped, Escape and the
  buttons close it, and focus returns to the star. The explorer and settings are
  non-modal and close with Escape, returning focus.
- `prefers-reduced-motion` is followed live; the pause button stops all motion.

## Tests

- `tests/unit`: curve, normalisation, containment, layout bounds, overlap and determinism,
  state transitions, pause/resume/restart/visibility (fake clock), reduced motion,
  renderer caching, glyph detection, dataset schema and duplicates, star threshold, prefs.
- `tests/e2e` (Playwright, against the static export in `out/` served by
  `scripts/serve-out.mjs`): the story, load, assembly, pause/restart, settings and
  persistence, explorer, surprise unlock/focus/close, keyboard, overflow and touch targets,
  reduced motion, visual baselines (mobile and desktop; regenerate with
  `npx playwright test --update-snapshots`).
