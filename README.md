# Mask Garden

A small interactive art toy. Draw a single freehand curve and it simultaneously seeds a flat-colored biomorphic shape (Matisse cutout / Miro biomorph territory) and a short generative tone (Tone.js). Each curve becomes a "mask" (a shape-and-sound pair) added to an in-session gallery you can click back through.

No build step. Tone.js 14.8.49 is included in `vendor/`, so sound works offline. Open `index.html` in a browser.

## Status

Drawing, shape/sound generation, gallery, animated formation, loop mode, idle drift, three global modes (draw / canvas / creature), Hundertwasser style, sound voice presets, and persistence/export are all working. Still meant to feel like a toy you leave open and idly play with, not a finished instrument: canvas, loop, and creature mode in particular are known to need further design work (see Known limitations).

## Editions and flags

One file, two editions. The `FEATURES` object at the top of the script in `index.html` switches features on or off. Everything switched off stays in the code, so the full version is one edit away. The shipped defaults are the **portfolio edition**.

| Flag | Portfolio default | What it controls |
|---|---|---|
| `creatureMode` | off | masks drift on their own and sound off at the edges |
| `canvasMode` | off | persistent painting mode (see below) |
| `loop` | off | repeat a thumbnail's reveal and sound |
| `playbackModes` | off | layered or sequence toggle for a piece |
| `playPiece` | off | play every placed mask at once or in order |
| `firstVisitDemo` | on | animated sample curve on a visitor's very first visit |
| `newDrawingButton` | on | the "+" button beside the saved drawings |
| `share` | on | "copy link" button and the shared-link playback view |
| `exportImport` | off | "export" and "import" of a whole session as a `.json` file |

To get the full version back, set the "off" flags to `true`. A hidden control is removed from the tab order too. A saved session or a host message that names a switched-off mode falls back to draw mode.

Canvas mode is off in the portfolio edition. It works, but its resize (mouse wheel) and delete (double-click) have no touch or keyboard path, it shows no hint, and it was not re-tested together with the demo, clear, new-drawing and share changes. Turn it on only after that design work.

**Menu.** The canvas carries two buttons: "+" and "Menu". The menu is a side drawer (a bottom sheet at phone width) with Sound (voice and the hundertwasser toggle), Share (copy link, save image), Drawing (clear) and About. It is a modal dialog: focus moves in, Tab stays inside, Escape or a click on the dimmed canvas closes it, and focus returns to the Menu button. The About group has a short blurb, links to Miro, Matisse and Hundertwasser, and a collapsible "How it works" that describes how a curve becomes shape, colour and sound.

**First visit.** A fresh visitor sees one sample curve drawn, grow into a mask and fade out. It is drawn on the canvas only (nothing is saved), the first pointer-down ends it, and it never plays again once it has finished or the visitor has drawn (flag `maskGardenDemoSeen` in local storage). With `prefers-reduced-motion` it shows the finished sample mask without animation, and stays until the visitor draws.

**Clear and new.** "clear" removes the drawing on screen for good (stage, thumbnail and stored session). "+" keeps every saved drawing and opens a blank screen.

**Sharing.** "copy link" puts the whole mask into the URL hash (`#d=<base64url JSON>`, about 2.5 KB) and copies the address, so the link reopens the same drawing from any copy of the static file. Audio is rebuilt from the curve. The hash is untrusted input: every field is checked and capped, and it only ever feeds canvas drawing. "save image" is the picture version. A link that carries a drawing opens a playback-only view instead of the toy: the one curve growing in on a loop inside a postcard frame, a Play button (browsers block sound until a tap) and a "Draw your own" link to the page without the hash. That view reads and writes nothing in local storage. "copy link" only puts the link in the address bar when the clipboard is unavailable, so reloading the page after copying still gives the toy.

**Tests.** `node tests/run-checks.mjs [page] [width] [height]` drives headless Chromium (`/snap/bin/chromium`, over a debugging pipe, in real time) through `tests/harness.html` and prints PASS or FAIL lines: the demo, clear-then-wait-ten-seconds (the regression check; it fails on the build before the fix), the plus button, the menu drawer, the About section, sharing and the shared-link view, layout at the given width, accessible names and contrast. `SHOT=<file.png>` with `SCENARIO=drawer-shot`, `about-shot` or `shared-shot` takes a screenshot instead. Pass an older copy of `index.html` as the first argument to watch the clear checks fail. Virtual time is deliberately not used, because it stops `requestAnimationFrame` from keeping pace and the checks would pass without testing anything.

## How it works

**Drawing.** Pointer/touch events record raw `{x, y, t}` samples while dragging. On release, the path is resampled to evenly-spaced arc-length points and smoothed (moving average) before anything is generated from it.

**Shape.** The smoothed curve becomes a tapered ribbon: width is thickest mid-curve, narrowing toward both ends, with a wobble term for an organic (not mechanical) edge. Canvas offset points perpendicular to the curve's local normal define the ribbon outline, filled flat (no gradients) from a randomly chosen 4-color palette. Two to four secondary "blob" accents (irregular radial shapes) scatter along the curve, and one or two small dot "eyes" land near the curve's point of sharpest curvature, giving the composite a mask-like character without being literal about it. Palette and all shape parameters are stored per-mask (not re-randomized) so a mask always redraws identically.

**Sound.** The same smoothed curve drives three parallel envelopes over a bounded duration (roughly 1.1–3.2s, scaled from curve length, not literal drawing time):
- height on screen → pitch, mapped exponentially across ~two octaves (higher on screen = higher pitch)
- local curvature (angle change between segments) → lowpass filter cutoff (sharper turns = brighter filter sweep)
- local drawing speed (derived from interpolated timestamps carried through resampling) → vibrato depth (faster strokes = more vibrato)

These are scheduled as `linearRampToValueAtTime` automation on a two-oscillator (sine + detuned triangle) voice through a vibrato → filter → gain chain, routed to a shared ping-pong delay + reverb bus. It's meant to read as a curve-shaped envelope/LFO, not a note-by-note transcription.

**Gallery.** Each finalized mask renders a small thumbnail (same draw function, scaled) into a bottom strip. Clicking a thumbnail redraws that mask large on the main stage and replays its stored audio profile exactly.

**Resilience.** Drawing and shape generation never depend on Tone.js loading successfully: audio calls are guarded and fail silently (with a console warning) if the Tone.js script doesn't load, so the toy stays usable even audio-less.

**Animated formation.** A mask no longer just appears: it grows in along its own curve (the ribbon extends progressively, tip tapering to nothing at the growing edge; each blob/eye pops in once the growing tip reaches the curve position it was anchored to). The reveal is timed to exactly match the mask's own audio duration, so the shape finishes growing right as the sound resolves: visual and audio read as one continuous gesture instead of two things that happen to start together. This runs both when a mask is first drawn and whenever it's replayed from the gallery.

**Loop mode.** A "loop" toggle in the top-right controls. While active, clicking a gallery thumbnail repeats that mask's reveal+sound on an ongoing cycle (a short gap between repeats) instead of playing once; the thumbnail gets a pulsing gold glow while looping. Clicking the same thumbnail again, clicking a different one, or starting a new freehand draw all stop it.

**Idle ambient drift.** After about 2 seconds with no pointer, wheel, or key activity (was 9s, dropped down because it read better; a proper user-adjustable setting is still a roadmap item), the mask currently on stage starts a slow, subtle breathing pulse: scale oscillation plus a soft edge glow (colored from the mask's own primary color) that brightens and dims in sync with the pulse. Any interaction stops it instantly, and it won't kick in while something else is already animating (a reveal, a loop) or while in canvas/creature mode.

**Three global modes.** A row of buttons (draw / canvas / creature) switches the whole toy's behavior:

- *draw*: the original mode: one curve, one mask on stage at a time, replacing the last.
- *canvas*: a persistent audiovisual painting. Draw directly on the stage and each curve is added at the exact place and size you drew it, without clearing what's already there: masks accumulate into one evolving piece. You can also drop a mask in from the gallery (placed at a default size), drag anything to reposition it, scroll over it to resize (aspect ratio preserved), double-click to remove it. "layered"/"sequence" toggles how "play piece" replays everything currently on the canvas.
- *creature*: the same persistent world, but every mask placed while in this mode gets a random heading and speed and wanders on its own. Heading takes a gentle continuous random walk each frame rather than holding a fixed direction, so paths curve organically; hitting a stage edge reflects the heading (not a hard velocity flip) and bounces away. The frame redraws with a low-alpha fill instead of a hard clear, so each creature leaves a fading trail behind it as it moves: the trajectory itself becomes part of the picture. Sound comes from two places: a soft cooldown-limited chime on each edge bounce, and an independent, occasional quiet hum on its own randomized timer (roughly every 5–11s), so there's ambient sound even between bounces. Dragging a creature pauses its physics while held; it resumes wandering on release. Switching out of creature mode freezes everything in place (and stops the trail fade); switching back into it wakes anything that doesn't already have motion, including pieces built in canvas mode.

Canvas and creature share the same underlying data (the same placed instances), so building a piece in canvas mode and then flipping to creature just brings that piece to life, nothing needs to be redone. This directly grew out of "audiovisual painting" and "sound creature moving through a world" being close enough in structure that they could live on one shared canvas rather than as two separate features. Placing something into either mode (by drawing directly or dropping a mask in from the gallery) now grows in with the same animated-formation reveal draw mode has, instead of popping in instantly. And when canvas mode sits idle, the whole painting breathes gently (each instance on its own desynced phase) rather than sitting frozen.

**Hundertwasser style.** A separate toggle, independent of draw/canvas/creature: it changes what gets drawn next, not how the toy behaves. On: palette shifts from the primary-color Matisse/Miro set to an earthy gold/ochre/terracotta/black/deep-green set, and each mask gets two extra inset "ring" bands nested inside the main ribbon in alternating palette colors: a concentric, tree-ring/onion-dome motif standing in for a single flat fill. Sonically, the second oscillator detunes further (22 cents vs. 6) and gains a slow secondary vibrato stage in series, giving the tone a more organic, imperfect wobble instead of the cleaner default voice. Like everything else, the style is captured on the mask at the moment it's drawn, so flipping the toggle later doesn't change masks already made.

**Sound voice presets.** A second, independent toggle ("voice: clean/warm/glass/deep") cycles the timbre of whatever's drawn next: oscillator waveforms, detune amount, filter range, vibrato depth, and reverb/delay wet, all shifted per preset (clean = the original two-osc default; warm = lower and rounder; glass = brighter, more overtones, more delay/shimmer; deep = very low cutoff, minimal vibrato, heavy reverb). Combines with Hundertwasser style rather than replacing it: style changes shape+palette+organic wobble, voice changes the underlying timbre character, so the two stack. Captured per-mask at creation, same as style.

**Persistence.** The session (every mask, the current composition layout, current mode, and both style/voice toggles) autosaves to the browser's local storage a moment after anything changes, and restores automatically the next time the page loads: closing the tab or refreshing no longer loses everything. This is local to one browser/machine, not synced anywhere.

**Export / import / snapshot.** Three buttons: "save image" downloads a PNG of exactly what's on stage right now: the simplest way to share a single moment. "export" downloads the full session as a `.json` file (every mask's shape and audio data, the composition layout, both toggle states): open it back up with "import" on any copy of this same `index.html`, here or on another machine, to restore that exact session, including replayable sound. This is the "shareable" piece: no server, no account, just a file someone can hand you.

## Known limitations

- Persistence/export is local-file/localStorage only, with no cloud sync. Sharing is a link with the drawing encoded in it, not a hosted gallery.
- Drawing itself is pointer and touch only; there is no keyboard way to draw a curve.
- One curve style (freehand only: no click-to-place bezier control points yet).
- One base sound-mapping approach; style and voice both modify it rather than replacing it with something structurally different.
- No per-instance mixing in canvas/creature mode (volume, mute), and no way to save/name an individual piece separately from the whole session.
- Idle threshold (2s) is hardcoded, not yet a real setting.
- Canvas, loop, and creature mode are all functional but still feel underdeveloped relative to the core draw-mode experience: flagged for further design work rather than more features for now.
- Creature collision is edge-only: creatures react to the stage boundary but not yet to each other.
- Creature trails fade on their own timer and aren't adjustable (speed, color, whether they're on at all).

## Roadmap / ideas (not yet built)

- **Canvas/loop/creature mode refinement**: all three work but were flagged as needing more design thought than more features; no concrete direction chosen yet.
- **Creature-to-creature interaction**: the next real step for creature mode: having them notice and react to each other (repel, attract, trigger each other's sound on near-collision) rather than only the stage edge, which is what would make it feel like an actual small ecosystem rather than several independent wanderers sharing a canvas.
- **Continuous/live audio per creature**: right now sound is event-triggered (bounce, periodic hum) rather than continuously live; a bigger rework would make each creature's position continuously modulate a sustained tone as it moves (closer to the live-modulatable-LFO idea below), rather than replaying its stored envelope as discrete one-shots.
- **Per-instance mixing** for canvas/creature (volume, mute, maybe pitch-shift per placement) and a way to save/name a piece independent of the whole session.
- **User-adjustable idle threshold**: small, straightforward, just needs a UI for it (slider or a few preset speeds).
- **Bezier / de Casteljau curve mode**: an alternate curve-input style alongside freehand: click to place control points, watch the de Casteljau construction (the classic recursive-interpolation animation) sketch the curve, then generate the mask from that instead of a raw drag. Different input feel (deliberate/geometric vs. gestural), same downstream shape/sound pipeline.
- **Live-modulatable LFO / performance mode**: expose a mask's curve as an actual live-modulation source (Web MIDI or Web Audio params) so it can drive an external synth or plugin in real time, not just play itself back once. Turns a mask from a fixed recording into a reusable modulation shape.
- **Ambient / idle mode**: when nobody's interacted with it for a while, the toy starts generating its own slow drifting curves: a generative wall piece / screensaver mode rather than only a session toy.
- **Journaling / mood-diary mode**: draw one mask a day and watch the garden accumulate into a visual-audio record over time: persistence now exists, so this is closer to feasible than before.
- **Physical bridge**: export a mask's shape as SVG for laser-cutting or textile/print production: an actual paper cutout or fabric piece, which is very on-theme given the Matisse reference.
- **Reach into existing channels**: send/receive `.json` session files (or masks) through the communication tools people already use (chat, messaging) rather than requiring a dedicated app: the export format now exists, this would be about the delivery mechanism.
- **True cloud sharing**: a link others can open without needing the `.json` file handed to them directly: would need a backend, a step up in scope from everything else here.

## Files

- `index.html`: the entire app (HTML/CSS/JS).
- `vendor/Tone.js`, `vendor/Tone-LICENSE.txt`: Tone.js 14.8.49 (MIT), served from the repository. The page falls back to cdnjs only if this file fails to load.

## Run it

Open `index.html` directly in a browser. No server required.
