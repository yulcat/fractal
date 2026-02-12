# 🌀 Fractal Explorer

Interactive WebGL2 fractal viewer with GPU-accelerated rendering, smooth coloring, and touch support.

## Features

- **4 fractal types** — Mandelbrot, Julia Set, Burning Ship, Tricorn
- **WebGL2 GPU rendering** — fragment shader computes fractals per-pixel in real-time
- **Smooth coloring** — normalized iteration count with 8 cosine gradient palettes
- **Exploration presets** — jump to famous locations (Seahorse Valley, Elephant Valley, etc.)
- **Julia animation** — watch Julia sets morph as the c parameter orbits
- **Full interaction** — mouse wheel zoom (cursor-centered), drag pan, pinch-to-zoom on touch
- **Keyboard shortcuts** — R reset, S screenshot, F fullscreen, 1-4 switch type
- **URL state sharing** — every view encodes to a shareable URL hash
- **Screenshot export** — save the current view as PNG
- **PWA** — installable, works offline

## Run

```bash
node server.js
```

Open http://localhost:3462

## Controls

| Input | Action |
|-------|--------|
| Scroll wheel | Zoom (centered on cursor) |
| Drag | Pan |
| Double-click | Zoom in 3× |
| Pinch (touch) | Zoom + pan |
| `R` | Reset view |
| `S` | Save screenshot |
| `F` | Toggle fullscreen |
| `C` | Toggle crosshair |
| `1`–`4` | Switch fractal type |
| `+` / `-` | Zoom in / out |
| Arrow keys | Pan |

## Color Palettes

Colors are generated using Inigo Quilez's cosine gradient method:

```
color(t) = a + b × cos(2π(c × t + d))
```

8 built-in palettes: Classic, Fire, Ocean, Electric, Pastel, Grayscale, Rainbow, Ice.

## Tech

- Pure WebGL2 — no dependencies
- Single fullscreen quad + fragment shader
- Escape radius 16 (|z|² > 256) for smooth coloring
- `preserveDrawingBuffer` for screenshots
- Network-first service worker with cache fallback

## License

MIT
