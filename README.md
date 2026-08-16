# Mask Garden

A small interactive art toy. Draw a single freehand curve and it simultaneously seeds a flat-colored biomorphic shape (Matisse cutout / Miro biomorph territory) and a short generative tone (Tone.js). Each curve becomes a "mask" — a shape-and-sound pair — added to an in-session gallery you can click back through.

No build step, no dependencies beyond Tone.js loaded from CDN. Open `index.html` in a browser.

## Status

Drawing, shape/sound generation, and gallery are working. Composition mode (arranging multiple masks into one piece) is in progress — see below. Still in-memory only (nothing persists across a page reload), and still meant to feel like a toy you leave open and idly play with, not a finished instrument.

## How it works

**Drawing.** Pointer/touch events record raw `{x, y, t}` samples while dragging. On release, the path is resampled to evenly-spaced arc-length points and smoothed (moving average) before anything is generated from it.

**Shape.** The smoothed curve becomes a tapered ribbon: width is thickest mid-curve, narrowing toward both ends, with a wobble term for an organic (not mechanical) edge. Canvas offset points perpendicular to the curve's local normal define the ribbon outline, filled flat (no gradients) from a randomly chosen 4-color palette. Two to four secondary "blob" accents (irregular radial shapes) scatter along the curve, and one or two small dot "eyes" land near the curve's point of sharpest curvature, giving the composite a mask-like character without being literal about it. Palette and all shape parameters are stored per-mask (not re-randomized) so a mask always redraws identically.

**Sound.** The same smoothed curve drives three parallel envelopes over a bounded duration (roughly 1.1–3.2s, scaled from curve length, not literal drawing time):
- height on screen → pitch, mapped exponentially across ~two octaves (higher on screen = higher pitch)
- local curvature (angle change between segments) → lowpass filter cutoff (sharper turns = brighter filter sweep)
- local drawing speed (derived from interpolated timestamps carried through resampling) → vibrato depth (faster strokes = more vibrato)

These are scheduled as `linearRampToValueAtTime` automation on a two-oscillator (sine + detuned triangle) voice through a vibrato → filter → gain chain, routed to a shared ping-pong delay + reverb bus. It's meant to read as a curve-shaped envelope/LFO, not a note-by-note transcription.

**Gallery.** Each finalized mask renders a small thumbnail (same draw function, scaled) into a bottom strip. Clicking a thumbnail redraws that mask large on the main stage and replays its stored audio profile exactly.

**Resilience.** Drawing and shape generation never depend on Tone.js loading successfully — audio calls are guarded and fail silently (with a console warning) if the CDN script doesn't load, so the toy stays usable even audio-less.

**Composition mode (in progress).** A "compose" toggle switches the stage from drawing into arranging: click a gallery thumbnail to drop that mask onto a shared canvas, drag it to reposition, scroll to resize, double-click to remove. Two of the open design questions from planning were deliberately left as user choices rather than decided in code: layout is freeform (you place and size each mask yourself — no auto-arrange), and playback is a toggle between "layered" (every placed mask sounds at once) and "sequence" (masks play left-to-right in the order they sit on the canvas, each staggered by roughly its own duration). "play piece" triggers playback in whichever mode is selected.

## Known limitations

- Nothing persists across a reload — no save/load, no export.
- One curve style (freehand only — no click-to-place bezier control points yet).
- One sound-mapping approach; no alternate timbre/scale modes.
- Composition is spatial/freeform only so far — no timeline view, no per-instance volume/mute, no way to save a composed piece separately from the session.

## Roadmap / ideas (not yet built)

- **Composition mode** — in progress, see above. Still open: per-instance mixing (volume, mute, maybe pitch-shift per placement), and whether a "piece" becomes its own save-able object distinct from a single mask.
- **Bezier / de Casteljau curve mode**: an alternate curve-input style alongside freehand — click to place control points, watch the de Casteljau construction (the classic recursive-interpolation animation) sketch the curve, then generate the mask from that instead of a raw drag. Different input feel (deliberate/geometric vs. gestural), same downstream shape/sound pipeline.
- **Live-modulatable LFO / performance mode**: expose a mask's curve as an actual live-modulation source — Web MIDI or Web Audio params — so it can drive an external synth or plugin in real time, not just play itself back once. Turns a mask from a fixed recording into a reusable modulation shape.
- **Ambient / idle mode**: when nobody's interacted with it for a while, the toy starts generating its own slow drifting curves — a generative wall piece / screensaver mode rather than only a session toy.
- **Journaling / mood-diary mode**: draw one mask a day and watch the garden accumulate into a visual-audio record over time. Needs persistence first (see below), but the gallery/mask data structures already fit this shape.
- **Physical bridge**: export a mask's shape as SVG for laser-cutting or textile/print production — an actual paper cutout or fabric piece, which is very on-theme given the Matisse reference.
- **Sharing**: export a mask (or a composed piece) as a shareable artifact — a link, a recorded clip, or a compact serialized format others could load, replay, or remix.
- **Reach into existing channels**: send/receive masks through the communication tools people already use (chat, messaging) rather than requiring a dedicated app — exact mechanism (file, embed, bot) still open.
- Persistence (save/load a session or a single mask) — a prerequisite for journaling mode and for most sharing approaches.

## Files

- `index.html` — the entire app (HTML/CSS/JS + Tone.js from CDN).

## Run it

Open `index.html` directly in a browser. No server required.
