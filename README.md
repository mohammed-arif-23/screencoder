# DesignCraft AI · ScreenCoder

ScreenCoder turns a paper sketch into a one-screen interface you can inspect, edit, preview, and reopen. The editor and preview render the same structured design document.

## Run on a basic laptop

Use Node.js 18 or later. The browser editor and sample need no dependencies, API key, or GPU.

```sh
npm start
```

Open [http://localhost:3000](http://localhost:3000). **Use sample** loads the included Campus Build Day sketch and its editable sample design. The editor also works on a static host from the root `index.html` for sample editing, preview, and browser storage. A running server is required for generation.

## Classroom demo

1. **Draw.** Sketch a college event title, date, short description, registration button, and two information cards. The repo includes an original [Campus Build Day sketch](public/campus-build-day-sketch.png) for a repeatable demo.
2. **Generate.** Upload a PNG, JPEG, or WebP up to 5 MB, request a mobile-friendly draft, and select **Generate draft**. For the included sketch, the editor starts with that image selected. Click a component and check its sketch source in the Inspector. Use **Use sample** for a demo without model access.
3. **Edit.** Select the registration button on the canvas or in Layers and change **Button label**. Select a card in Layers and use **Move earlier** or **Move later** to swap its position. Edit a stack’s direction, alignment, or gap to adjust the layout. Image components accept a replacement image URL.
4. **Preview and reopen.** Choose **Preview** and compare **Desktop** (900 px) and **Mobile** (375 px). The width field supports 280–1440 px. Select **Save design**, reload, and reopen the saved design. Check that the updated button and card order persisted. Use JSON export and import to move the document to another browser.

Compare the draft with the sketch for content and hierarchy. Check that changing one component leaves its siblings intact, cards stack and controls stay usable at 375 px, and the saved document restores the changes. The registration button is a visual prototype control. Booking, sign-in, and checkout require application logic.

## Connect a vision model (Groq / FreeLLM API)

The server accepts Groq, FreeLLM API, or any OpenAI-compatible Chat Completions endpoint. Copy `.env.example` to `.env` (or export variables in your shell / hosting provider):

**Groq (recommended fast free vision):**
```sh
export GROQ_API_KEY=your-groq-api-key-here
npm start
```
When `GROQ_API_KEY` is set without a custom base URL, the server automatically uses `https://api.groq.com/openai/v1` and `qwen/qwen3.8-27b` for vision and text generation.

**FreeLLM API / custom OpenAI-compatible endpoint:**
```sh
export FREELLM_BASE_URL=http://127.0.0.1:31415/v1
export FREELLM_API_KEY=your-freellmapi-key-here
export FREELLM_TEXT_MODEL=auto
export FREELLM_VISION_MODEL=qwen2.5-vl-72b
export FREELLM_VISION_FALLBACKS=glm-4.6v-flash,llama-3.2-11b-vision
npm start
```

Legacy `OPENAI_BASE_URL`, `OPENAI_API_KEY`, and `OPENAI_MODEL` variables are also supported as fallbacks. The backend sends the current prompt and sketch to the configured provider. Browser storage keeps the structured design in one local slot, including each component’s sketch source description. Uploaded sketch files stay in the current editor session and are omitted from saved or exported design files.

## API and validation

- `GET /api/health` returns server status, FreeLLM API reachability, active default text/vision models, and available model counts.
- `GET /api/models` proxies `/models` from FreeLLM API with `isVision` metadata. Supports `?vision=true` and `?available=true`.
- `POST /api/vision/analyze` accepts `{ "imageDataUrl": "data:image/png;base64,..." }` (or `imageBase64` / `imageUrl`), optional `prompt`, and optional `model`, and returns `{ "analysis": "...", "model": "...", "usage": {...}, "warnings": [] }`.
- `POST /api/generate` accepts `{ "prompt": "...", "imageDataUrl": "data:image/png;base64,..." }` (or `imageBase64` / `imageUrl`), optional `model`, and optional `useVision`. Returns `{ "design": {...}, "model": "...", "usedVision": true|false, "warnings": [] }`. When an image is supplied, it automatically routes through the vision model and fallback chain. With no configured model, text-only calls use local templates and image calls report that model setup is needed.
- `POST /api/validate` accepts a design document directly and returns `{ "valid": true, "errors": [] }`.

The backend validates model output against the shared schema and retries malformed responses once with validation feedback. If the second response is invalid, the editor preserves the current design and lets you revise the brief and retry.

`src/schema.js` defines the document, `src/renderer.js` renders it, `src/editor.js` edits it, and `server.js` serves the editor and API.

```sh
npm test
```
