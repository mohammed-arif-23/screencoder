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

## Cloudflare Workers AI

Copy the blank settings from [.env.example](.env.example) to the server's local `.env`. Keep secrets out of Git and browser code. In the [Workers AI dashboard](https://dash.cloudflare.com/), copy your account ID and create a scoped [Workers AI API token](https://developers.cloudflare.com/workers-ai/get-started/rest-api/) with Workers AI Read and Edit. Set both Cloudflare fields, then restart with `npm start`. A partial configuration or global key prevents startup.

Cloudflare takes precedence over the desktop gateway. The default model is Gemma 4 26B. For a quick check, open `/api/health` to verify model discovery, then use **Generate draft** with the included sketch and Detailed layout off. Discovery alone does not test generation. Detailed mode uses extra calls.

To allow Groq to receive prompts and images when Cloudflare fails, set `GROQ_API_KEY` and `CLOUDFLARE_GROQ_FALLBACK=true`. With both Cloudflare fields blank and only a Groq key configured, Groq runs directly. To use the offline sample, leave all provider credentials and URLs unset.

## Local `gemini-web2api` (Gemini Web proxy)

For local Gemini vision access without API token billing, ScreenCoder works with [`Sophomoresty/gemini-web2api`](https://github.com/Sophomoresty/gemini-web2api) over its OpenAI-compatible endpoint (`http://127.0.0.1:8081/v1`). Keep cookies and `config.json` **outside Git** with `chmod 600`.

1. **Clone and install `httpx`:**
   ```sh
   git clone --depth 1 https://github.com/Sophomoresty/gemini-web2api.git ../gemini-web2api
   pip install httpx
   ```
2. **Create `../gemini-web2api/cookie.json`** (placeholder values only — export your real cookies from `gemini.google.com` DevTools → Application → Cookies):
   ```json
   {
     "cookie": "SID=...; HSID=...; SSID=...; APISID=...; SAPISID=...; __Secure-1PSID=...; __Secure-1PSIDTS=...",
     "sapisid": "..."
   }
   ```
3. **Create `../gemini-web2api/config.json`:**
   ```json
   {
     "port": 8081,
     "host": "127.0.0.1",
     "cookie_file": "./cookie.json",
     "auth_user": "0",
     "xsrf_token": "SNlM0e-value-from-gemini-page-source",
     "gemini_bl": "boq_gemini-web-uiserver_YYYYMMDD.xx_p0",
     "api_keys": [],
     "log_requests": true,
     "temporary_chats": true
   }
   ```
   Match `auth_user` to the `/u/<index>/` part of your Gemini browser URL (if any), and set `chmod 600 cookie.json config.json`.
4. **Apply multimodal fixes if image calls return `content: null` or `BardErrorInfo 1003`:**
   - In `gemini_web2api/multimodal.py`: fetch tokens from `/u/{auth_user}/app` and send `X-Goog-AuthUser` on both Scotty upload steps.
   - In `gemini_web2api.py`: format uploaded attachments as `[[ref, 1, None, mime], filename]` instead of `[[None, None, ref]]` in both `gemini_stream_generate` and `gemini_stream_generate_iter`.
5. **Start the proxy and point ScreenCoder's `.env` at it** (remove/comment out `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`, since Cloudflare takes precedence):
   ```sh
   cd ../gemini-web2api && python3 gemini_web2api.py
   ```
   ```sh
   FREELLM_BASE_URL=http://127.0.0.1:8081/v1
   FREELLM_API_KEY=none
   FREELLM_TEXT_MODEL=gemini-3.6-flash
   FREELLM_VISION_MODEL=gemini-3.6-flash
   FREELLM_VISION_FALLBACKS=gemini-3.7-flash,gemini-3.5-flash-thinking
   FREELLM_TIMEOUT_MS=120000
   FREELLM_MAX_TOKENS=8000
   FREELLM_GROQ_FALLBACK=false
   ```

## Alternative providers (FreeLLMAPI / Groq)

The server accepts FreeLLMAPI, Groq, or any OpenAI-compatible Chat Completions endpoint. Copy `.env.example` to `.env` (or export variables in your shell / hosting provider). The sample and offline editor still work without an AI provider.

**FreeLLMAPI:**

Run the FreeLLMAPI desktop gateway and copy its unified API key from the Keys page. Set the base URL to the port shown in the app. Both configured Gemini Flash-Lite models support image inputs and have free-tier access, subject to provider quotas.

```sh
export FREELLM_BASE_URL=http://127.0.0.1:31415/v1
export FREELLM_API_KEY=your-freellmapi-key-here
export FREELLM_TEXT_MODEL=gemini-3.1-flash-lite
export FREELLM_VISION_MODEL=gemini-3.1-flash-lite
export FREELLM_VISION_FALLBACKS=gemini-3.5-flash-lite
npm start
```

For an independent backup, set a free-tier `GROQ_API_KEY` and `FREELLM_GROQ_FALLBACK=true`. If the configured FreeLLMAPI vision models fail, ScreenCoder can send the image to Groq's `qwen/qwen3.8-27b` directly. Without a custom base URL, a Groq key also supports standalone operation at `https://api.groq.com/openai/v1`.

For other OpenAI-compatible providers, set the base URL, key, and model IDs supported by that provider. Vision requests are routed through the configured vision chain; specify an explicit `model` in an API request to test an individual model.

Legacy `OPENAI_BASE_URL`, `OPENAI_API_KEY`, and `OPENAI_MODEL` variables are also supported as fallbacks. The backend sends the current prompt and sketch to the configured provider. Browser storage keeps the structured design in one local slot, including each component’s sketch source description. Uploaded sketch files stay in the current editor session and are omitted from saved or exported design files.

Expand **Analyze image** in the sketch panel to describe photographs, drawings, screenshots, diagrams or documents and ask a question about the selected image. This action leaves the current design available for editing. **Generate draft** creates the structured interface from the same reference image.

## API and validation

- `GET /api/health` returns server status, provider reachability, active default text/vision models, and available model counts.
- `GET /api/models` lists the configured Cloudflare model or proxies the provider model catalog with `isVision` metadata. Supports `?vision=true` and `?available=true`.
- `POST /api/vision/analyze` accepts `{ "imageDataUrl": "data:image/png;base64,..." }` (or `imageBase64` / `imageUrl`), optional `prompt`, and optional `model`. It supports general image description, text extraction and visual questions and returns `{ "analysis": "...", "model": "...", "servedModel": "...", "routedVia": "...", "usage": {...}, "warnings": [] }`.
- `POST /api/generate` accepts `{ "prompt": "...", "imageDataUrl": "data:image/png;base64,..." }` (or `imageBase64` / `imageUrl`), optional `model`, and optional `useVision`. Returns `{ "design": {...}, "model": "...", "usedVision": true|false, "warnings": [] }`. When an image is supplied, it automatically routes through the vision model and fallback chain. With no configured model, text-only calls use local templates and image calls report that model setup is needed.
- `POST /api/validate` accepts a design document directly and returns `{ "valid": true, "errors": [] }`.

The backend runs a two-stage vision pipeline by default for uploaded images (`detailed: true`):

1. **Layout mapping:** identifies desktop columns, row hierarchy, substantive regions (with `minElements` counts), and photographic assets with normalized bounding boxes (`box_2d` / `crop`).
2. **Flat-node generation & region repair:** generates compact flat-node JSON per region, compiles nested responsive grids with `public/design.css`, prunes accidental empty descendant containers, normalizes component type aliases, and validates each region independently. When a retry or fallback model is needed, validated regions are retained and only missing or incomplete regions (and missing image assets) are requested.

New schema components include `input` (text/search), `icon`, `divider`, and responsive CSS `grid` layouts alongside `section`, `card`, `heading`, `text`, `button`, and `image`. Cropped photographs from the original image can be extracted into the exported design as embedded data URLs.

The backend validates model output against the shared schema and retries malformed responses once per model with targeted feedback. A failed model or an invalid design after correction triggers the next configured vision model. If all configured models fail, the editor preserves the current design. AI responses also report `servedModel` and `routedVia` when the provider supplies routing information.

Use **Export HTML / CSS** in the editor toolbar to download a standalone responsive HTML file with inline CSS from `public/design.css`, the same markup rendered by `src/renderer.js`, and embedded image assets. JSON export and import remain available for editing and versioning.

`src/schema.js` defines the document, `src/renderer.js` renders it, `src/editor.js` edits and exports it, `public/design.css` provides shared interface styles, and `server.js` serves the editor and API.

```sh
npm test
```

