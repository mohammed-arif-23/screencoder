# ScreenCoder

**Sketch to Interface** — A tool for converting sketches to responsive UI designs.

## Features

- **Design Document Schema** — Single JSON schema shared by editor, renderer, and backend
- **Component Types** — heading, text, button, image, section, card
- **Canvas Editor** — Click-to-select, drag-drop reorder, live property editing
- **Responsive Preview** — Mobile (375px) / Desktop (max 1000px)
- **Storage** — JSON export/import, localStorage persistence
- **Backend API** — `POST /api/generate` (LLM + mock fallback), `POST /api/validate`
- **LLM Integration** — Configured for local free LLM at `http://127.0.0.1:31415/v1`

## Quick Start

```bash
# Install (no dependencies required)
npm install

# Start the server
npm start
# or: node server.js

# In another terminal, test the API
curl -X POST http://127.0.0.1:3000/api/generate \
  -H "Content-Type: application/json" \
  -d '{"prompt":"event registration page"}'

# Open the editor in your browser
open http://127.0.0.1:3000/
```

## Project Structure

```
ScreenCoder/
├── src/
│   ├── schema.js       # Design document schema + validation
│   ├── renderer.js     # Preview renderer (browser + Node)
│   ├── editor.js       # Canvas editor with tree + inspector
│   └── main.js         # Browser entry point
├── public/
│   ├── index.html      # Editor UI
│   └── src/            # Copied modules for static serving
├── server.js           # Backend with /api/generate + /api/validate
├── test/
│   ├── schema.test.js  (30 tests)
│   └── generator.test.js (9 tests)
├── package.json
├── .gitignore
└── README.md
```

## API Endpoints

### POST /api/generate
Generate a design from a text prompt (and optional image).

**Request:**
```json
{
  "prompt": "event registration page with title, date, and register button",
  "imageBase64": "optional base64 encoded image"
}
```

**Response:**
```json
{
  "design": { ... },           // Valid design document
  "warnings": ["..."]          // Any warnings (e.g., LLM fallback)
}
```

### POST /api/validate
Validate a design document against the schema.

**Request:**
```json
{
  "meta": { "name": "Test", "schemaVersion": "1.0", ... },
  "screen": {
    "id": "s1",
    "components": [ ... ]
  }
}
```

**Response:**
```json
{
  "valid": true,
  "errors": []
}
```

## Design Document Schema

The design document is the single source of truth:

```json
{
  "meta": {
    "name": "My Design",
    "schemaVersion": "1.0",
    "createdAt": "2025-01-01T00:00:00.000Z",
    "updatedAt": "2025-01-01T00:00:00.000Z"
  },
  "screen": {
    "id": "s1",
    "components": [
      {
        "id": "c1",
        "type": "section",
        "props": {},
        "style": { "padding": 16, "gap": 16, "alignment": "center" },
        "children": [
          { "id": "c1-1", "type": "heading", "props": { "text": "Title", "level": 1 }, "style": {} }
        ]
      }
    ]
  }
}
```

### Component Types

| Type | Container | Props |
|------|-----------|-------|
| `heading` | No | `text` (required), `level` (1-6) |
| `text` | No | `text` (required) |
| `button` | No | `label` (required), `variant` (primary/secondary) |
| `image` | No | `src` (URL), `alt` |
| `section` | Yes | — |
| `card` | Yes | — |

### Style Properties (all optional)

- `color`, `backgroundColor` — CSS color strings
- `fontSize` — pixels (number)
- `fontWeight` — 100-900
- `padding`, `gap`, `borderRadius` — pixels (number)
- `width` — string like `"240px"` or `"100%"`
- `alignment` — `"left"`, `"center"`, `"right"`
- `direction` — `"column"`, `"row"`

## LLM Configuration

Set these environment variables to use a real LLM:

```bash
# Required for real LLM (provided)
OPENAI_API_KEY=freellmapi-db3c5c031a07352408a5ea37ad056e416a95dbcd7f5fc8d8
OPENAI_BASE_URL=http://127.0.0.1:31415/v1
OPENAI_MODEL=gpt-4o-mini  # optional, defaults to gpt-4o-mini
PORT=3000  # optional, defaults to 3000
```

When the LLM endpoint is unavailable, the server falls back to a mock generator that produces valid designs for common patterns (event registration, landing pages, dashboards, blogs).

## Running Tests

```bash
npm test
# or:
node test/schema.test.js && node test/generator.test.js
```

## License

MIT