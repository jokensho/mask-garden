# Mask Garden

A small interactive art toy. Draw a single freehand curve and it simultaneously seeds a flat-colored biomorphic shape (Matisse cutout / Miro biomorph territory) and a short generative tone (Tone.js). Each curve becomes a "mask" — a shape-and-sound pair — added to an in-session gallery you can click back through.

No build step, no dependencies beyond Tone.js loaded from CDN. Open `index.html` in a browser.

## Status

First working prototype. Single curve type (freehand drag), single sound-mapping approach, in-memory only (nothing persists across a page reload). This is meant to feel like a toy you leave open and idly play with, not a finished instrument.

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

## Known limitations

- Nothing persists across a reload — no save/load, no export.
- One curve style (freehand only — no click-to-place bezier control points yet).
- One sound-mapping approach; no alternate timbre/scale modes.
- No way to compose multiple masks together into a larger piece.

## Roadmap / ideas (not yet built)

- **Composition mode**: a way to arrange multiple drawn masks into a single audiovisual piece — spatial layout on a shared canvas plus a way to sequence or layer their sounds (timeline, or triggering masks as a chord/loop).
- **Sharing**: export a mask (or a composed piece) as a shareable artifact — a link, a recorded clip, or a compact serialized format others could load and replay or remix.
- **Reach into existing channels**: send/receive masks through the communication tools people already use (chat, messaging) rather than requiring a dedicated app — exact mechanism (file, embed, bot) still open.
- Persistence (save/load a session or a single mask).
- Additional curve-input styles (click-drag bezier control points, as originally scoped alongside freehand).

## Files

- `index.html` — the entire app (HTML/CSS/JS + Tone.js from CDN).

## Run it

Open `index.html` directly in a browser. No server required.
