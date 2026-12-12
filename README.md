# Nowhere

A pocket app maker. Type what you want (or drop in screenshots) and a language model running on your own device writes a small React app that runs right there. Press and hold anything for its second meaning; inside an app, hold for a full second on any part to change just that part.

Apps vanish at the first midnight after you make them, unless you keep them. Keeping lasts until the next midnight, so a favorite needs keeping once a day. Anything made or kept during the 11 pm hour survives one extra midnight.

**Try it:** https://cwervo.github.io/nowhere/ (installable as a PWA, works offline once loaded)

## How it works

- **Models, all local.** WebLLM on WebGPU (Qwen2.5-Coder 7B by default on desktop, 1.5B on phones; Phi-3.5-vision for screenshots), Chrome's built-in Gemini Nano, or Ollama on your machine (`OLLAMA_ORIGINS="*" ollama serve`). A demo engine serves ready-made apps when there's no model. The model starts loading one second after launch, while you type; the screen goes from plain gray to a dim green as it loads.
- **Always React.** The model writes one JSX/TSX file with `export default function App()`, importing only from `react`, `nowhere` and `tldraw`.
- **The `nowhere` kit** (`build/src/kit.jsx`): `Screen`, `Stack`, `Row`, `Grid`, `Button`, `Input`, `TextArea`, `Toggle`, `Slider`, `List`, `Card`, `Sheet`, `Big`, `Muted`, `Camera`, `Canvas` (a full tldraw whiteboard), `Sketch` (a raw `<canvas>` loop), plus `useSaved` (state Nowhere keeps until midnight), `useHold`, `useInterval`, `useNow`, `toast` and `ask` (apps can ask the local model). Everything is IBM Plex Mono, soft gray on green.
- **Vendored runtime.** React 18, the kit and tldraw 3 are bundled into `runtime.json` as plain scripts that share one React. Each app boots in a sandboxed `srcdoc` frame with no network access; tldraw loads only when an app uses `Canvas`. Sucrase compiles the model's JSX in the page.
- **Forgiving of model output.** A normalizer picks the right code block, drops prose, self-mounting code and `'use client'`, adds a missing default export, and stubs common imports (`uuid`, `clsx`, icon packs, CSS files). If the app fails to compile or crashes on start, Nowhere sends the error back to the model and retries, up to twice.

## Fuzz suite

`build/fuzz.py` runs the real pipeline in headless Chromium:

1. Ten reference apps (`examples.js`: todo, notes, contacts, expenses, habits, camera roll, tally, timer, sketch, board) × 15 ways a model mangles a reply (prose around it, no fence, TSX types, missing or named export, self-mounting, arrow components, unclosed fence, extra blocks, stray imports, CRLF/tabs, `React.useState` without an import, `'use client'`).
2. Bad replies (empty, prose only, syntax errors, unknown packages, render crashes, garbage) must fail with a clear error and never hang.
3. Random CRUD sessions per app: typing odd strings, taps, holds, sheet edits and deletes, then a reload from saved state, checking that nothing threw and that the data and row counts survive.

The suite tests Nowhere's side of the contract (normalizing, compiling, booting, the kit, persistence), not how well a given model writes apps.

```sh
cd build && npm install && npm run build      # rebuilds runtime.json, sucrase.js, fonts
python3 -m http.server 8123 --directory ..    # in another shell
pip install playwright && playwright install chromium && npm run fuzz
```
