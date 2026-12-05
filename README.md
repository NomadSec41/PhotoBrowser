# LUMEN — Infinite Visual Field

An immersive, full-screen 3D photograph wall inspired by Cooliris/PicLens, built with React, Three.js and GSAP.

![LUMEN](https://img.shields.io/badge/LUMEN-infinite%20field-dbcdb4?style=flat-square)

## The idea

A single continuous field of photographs, hundreds deep, extending far beyond the viewport in every direction. There is no page, no feed, no dashboard — only spatial navigation through images. Dragging drifts the wall; scrolling and pinching change depth; hovering lifts a print into the light; clicking flies it to the centre at full resolution.

## Features

- **Infinite wall** — 352 cards on a gently concave plane, wrapping toroidally so panning never hits an edge.
- **Cinematic camera** — inertia, damped parallax, dolly/zoom, idle drift, pointer and touch controls.
- **Focus flight** — a clicked photograph is lifted from its exact place in the wall, flies to centre, and crossfades from a thumbnail to the 1280×853 original over a dark veil.
- **Shader cards** — rounded corners, placeholder reveals, hover rim light, atmospheric depth fade and grain, all in one custom GLSL material.
- **Search & collections** — filter by title, author or collection without leaving the field; the wall re-composes around the result set.
- **Progressive loading** — prioritised thumbnail queue, tonal placeholders, preloader with progress and hover prefetching.
- **Textures with a ceiling** — full-resolution textures use an LRU store so a long session does not exhaust GPU memory.
- **Minimal editorial UI** — Cormorant Garamond and Inter, warm bone accents, discreet loading and fullscreen controls.
- **Accessible focus view** — keyboard navigation (`←` `→`), `Esc` to close, focus management and reduced-motion support.

## Controls

| Action | Input |
| --- | --- |
| Explore | Drag, trackpad, arrow keys |
| Scroll the wall | Wheel / vertical scroll |
| Depth | Pinch, `Ctrl`/`⌘` + wheel, `+` / `−`, depth buttons |
| Reset the field | `0` |
| Focus a photograph | Click / tap |
| Previous / next in focus | `←` / `→` |
| Close focus | `Esc`, `Close`, or click the surround |
| Search | `/` |
| Fullscreen | `F` or the corner control |

## Running locally

```bash
npm install
npm run dev
```

The photographs and their metadata are already committed under `public/photos` and `src/data`. To regenerate them deterministically from Lorem Picsum:

```bash
npm run prepare-assets
```

Build for production:

```bash
npm run build
npm run preview
```

## Project structure

```
src/
  App.tsx                application state, search, focus, keyboard, fullscreen
  data/                  photo metadata and collection helpers
  lib/
    layout.ts            wall geometry, camera bounds, toroidal wrap
    textures.ts          prioritised texture store + LRU eviction
    controls.ts          shared wall uniforms and scene command channel
    useTexture.ts        store-backed texture hooks
  scene/
    GalleryScene.tsx     R3F canvas and scene composition
    Wall.tsx             infinite grid, input, inertia, hover, focus origins
    Card.tsx             per-photo shader card
    FocusStage.tsx       GSAP fly-in/out, veil, hero crossfade
    Atmosphere.tsx       backdrop glow and dust particles
    shaders.ts           GLSL for cards, hero, veil, glow, backdrop, dust
  ui/                    top bar, collections, focus panel, preloader, icons
  styles.css             editorial chrome, focus layout, responsive rules
scripts/
  prepare-assets.mjs     deterministic photo download, resize and metadata
  make-sheets.mjs        contact-sheet helper used to curate the collection
```

## Notes

- The scene is intentionally GPU-only; WebGL2 is required.
- Image assets are local, so the gallery runs without any runtime network calls.
- Reduced-motion preferences collapse the camera and focus animations to short fades.

## License

MIT — see [LICENSE](LICENSE).
