/**
 * ScreenCoder backend server.
 *
 * - Serves static files from ./public (the built editor)
 * - POST /api/generate  { prompt, imageBase64? } -> { design, warnings }
 *   * Uses a mock generator by default (works without API keys)
 *   * Set OPENAI_API_KEY and OPENAI_MODEL to use a real model
 * - GET /api/validate   { design } -> { valid, errors }
 *
 * Run: node server.js [port]
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

// Load schema and renderer for validation
const Schema = require('./src/schema.js');
const Renderer = require('./src/renderer.js');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

// ============ Mock LLM Generator ============
// Produces a plausible design document from a text prompt.
// In production you'd replace this with a call to OpenAI/Anthropic/Vertex/etc.

const MOCK_TEMPLATES = [
  // event registration
  {
    keywords: ['event', 'register', 'registration', 'conference', 'meetup', 'workshop'],
    build: () => ({
      meta: { name: 'Event Registration', schemaVersion: '1.0', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      screen: {
        id: 's1', components: [
          { id: 'c1', type: 'section', props: {}, style: { padding: 16, gap: 16, alignment: 'center' }, children: [
            { id: 'c1-1', type: 'heading', props: { text: 'College Tech Fest 2025', level: 1 }, style: { fontSize: 32, fontWeight: 700, color: '#1f2328' } },
            { id: 'c1-2', type: 'text', props: { text: 'Join us for three days of talks, workshops, and networking. March 15–17, 2025 • Main Auditorium' }, style: { fontSize: 16, color: '#484f58' } },
            { id: 'c1-3', type: 'button', props: { label: 'Register Now', variant: 'primary' }, style: { fontSize: 16, padding: 12, borderRadius: 8, width: '280px' } }
          ]},
          { id: 'c2', type: 'section', props: {}, style: { padding: 16, gap: 24, direction: 'row', alignment: 'center' }, children: [
            { id: 'c2-1', type: 'card', props: {}, style: { padding: 16, gap: 12, width: '100%', borderRadius: 12, backgroundColor: '#f6f8fa' }, children: [
              { id: 'c2-1-1', type: 'heading', props: { text: 'Speakers', level: 3 }, style: { fontSize: 18, fontWeight: 600 } },
              { id: 'c2-1-2', type: 'text', props: { text: '20+ industry experts from top companies' }, style: { fontSize: 14, color: '#656d76' } }
            ]},
            { id: 'c2-2', type: 'card', props: {}, style: { padding: 16, gap: 12, width: '100%', borderRadius: 12, backgroundColor: '#f6f8fa' }, children: [
              { id: 'c2-2-1', type: 'heading', props: { text: 'Workshops', level: 3 }, style: { fontSize: 18, fontWeight: 600 } },
              { id: 'c2-2-2', type: 'text', props: { text: 'Hands-on sessions: AI, Web, Mobile, Cloud' }, style: { fontSize: 14, color: '#656d76' } }
            ]}
          ]}
        ]
      }
    })
  },
  // landing page
  {
    keywords: ['landing', 'hero', 'product', 'saas', 'startup', 'launch'],
    build: () => ({
      meta: { name: 'Product Landing', schemaVersion: '1.0', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      screen: {
        id: 's1', components: [
          { id: 'c1', type: 'section', props: {}, style: { padding: 48, gap: 24, alignment: 'center' }, children: [
            { id: 'c1-1', type: 'heading', props: { text: 'Build Faster. Ship Sooner.', level: 1 }, style: { fontSize: 48, fontWeight: 800, color: '#0d1117' } },
            { id: 'c1-2', type: 'text', props: { text: 'The developer platform that turns ideas into production code in minutes, not weeks.' }, style: { fontSize: 20, color: '#484f58' } },
            { id: 'c1-3', type: 'section', props: {}, style: { direction: 'row', gap: 12, alignment: 'center' }, children: [
              { id: 'c1-3-1', type: 'button', props: { label: 'Start Free', variant: 'primary' }, style: { fontSize: 16, padding: 14, borderRadius: 8, width: '180px' } },
              { id: 'c1-3-2', type: 'button', props: { label: 'Watch Demo', variant: 'secondary' }, style: { fontSize: 16, padding: 14, borderRadius: 8, width: '180px' } }
            ]}
          ]},
          { id: 'c2', type: 'section', props: {}, style: { padding: 32, gap: 32, direction: 'row', alignment: 'center' }, children: [
            { id: 'c2-1', type: 'card', props: {}, style: { padding: 24, gap: 12, width: '100%', borderRadius: 12 }, children: [
              { id: 'c2-1-1', type: 'heading', props: { text: '⚡ Lightning Fast', level: 3 }, style: { fontSize: 18 } },
              { id: 'c2-1-2', type: 'text', props: { text: 'Optimized builds with intelligent caching' }, style: { fontSize: 14, color: '#656d76' } }
            ]},
            { id: 'c2-2', type: 'card', props: {}, style: { padding: 24, gap: 12, width: '100%', borderRadius: 12 }, children: [
              { id: 'c2-2-1', type: 'heading', props: { text: '🔒 Secure by Default', level: 3 }, style: { fontSize: 18 } },
              { id: 'c2-2-2', type: 'text', props: { text: 'SOC2 certified, end-to-end encryption' }, style: { fontSize: 14, color: '#656d76' } }
            ]},
            { id: 'c2-3', type: 'card', props: {}, style: { padding: 24, gap: 12, width: '100%', borderRadius: 12 }, children: [
              { id: 'c2-3-1', type: 'heading', props: { text: '🤝 Team Ready', level: 3 }, style: { fontSize: 18 } },
              { id: 'c2-3-2', type: 'text', props: { text: 'Built-in collaboration and code review' }, style: { fontSize: 14, color: '#656d76' } }
            ]}
          ]}
        ]
      }
    })
  },
  // dashboard
  {
    keywords: ['dashboard', 'admin', 'analytics', 'metrics', 'panel'],
    build: () => ({
      meta: { name: 'Analytics Dashboard', schemaVersion: '1.0', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      screen: {
        id: 's1', components: [
          { id: 'c1', type: 'section', props: {}, style: { padding: 24, gap: 16 }, children: [
            { id: 'c1-1', type: 'heading', props: { text: 'Dashboard', level: 1 }, style: { fontSize: 28, fontWeight: 700 } }
          ]},
          { id: 'c2', type: 'section', props: {}, style: { padding: 0, gap: 16, direction: 'row', alignment: 'center' }, children: [
            { id: 'c2-1', type: 'card', props: {}, style: { padding: 20, gap: 8, width: '100%', borderRadius: 8 }, children: [
              { id: 'c2-1-1', type: 'text', props: { text: 'Total Users' }, style: { fontSize: 14, color: '#656d76' } },
              { id: 'c2-1-2', type: 'heading', props: { text: '12,345', level: 2 }, style: { fontSize: 32, fontWeight: 700, color: '#0969da' } },
              { id: 'c2-1-3', type: 'text', props: { text: '+12% vs last month' }, style: { fontSize: 12, color: '#1a7f37' } }
            ]},
            { id: 'c2-2', type: 'card', props: {}, style: { padding: 20, gap: 8, width: '100%', borderRadius: 8 }, children: [
              { id: 'c2-2-1', type: 'text', props: { text: 'Revenue' }, style: { fontSize: 14, color: '#656d76' } },
              { id: 'c2-2-2', type: 'heading', props: { text: '$89,420', level: 2 }, style: { fontSize: 32, fontWeight: 700, color: '#0969da' } },
              { id: 'c2-2-3', type: 'text', props: { text: '+8% vs last month' }, style: { fontSize: 12, color: '#1a7f37' } }
            ]},
            { id: 'c2-3', type: 'card', props: {}, style: { padding: 20, gap: 8, width: '100%', borderRadius: 8 }, children: [
              { id: 'c2-3-1', type: 'text', props: { text: 'Conversions' }, style: { fontSize: 14, color: '#656d76' } },
              { id: 'c2-3-2', type: 'heading', props: { text: '3.2%', level: 2 }, style: { fontSize: 32, fontWeight: 700, color: '#0969da' } },
              { id: 'c2-3-3', type: 'text', props: { text: '+0.4% vs last month' }, style: { fontSize: 12, color: '#1a7f37' } }
            ]}
          ]},
          { id: 'c3', type: 'section', props: {}, style: { padding: 24, gap: 16 }, children: [
            { id: 'c3-1', type: 'heading', props: { text: 'Recent Activity', level: 2 }, style: { fontSize: 20, fontWeight: 600 } },
            { id: 'c3-2', type: 'card', props: {}, style: { padding: 16, gap: 8, borderRadius: 8 }, children: [
              { id: 'c3-2-1', type: 'text', props: { text: '📊 New user signup — john@example.com — 2 min ago' }, style: { fontSize: 14 } },
              { id: 'c3-2-2', type: 'text', props: { text: '💰 Payment received — $49.00 — 15 min ago' }, style: { fontSize: 14 } },
              { id: 'c3-2-3', type: 'text', props: { text: '📈 Report generated — Weekly Analytics — 1 hr ago' }, style: { fontSize: 14 } }
            ]}
          ]}
        ]
      }
    })
  },
  // blog post
  {
    keywords: ['blog', 'article', 'post', 'news', 'story'],
    build: () => ({
      meta: { name: 'Blog Post', schemaVersion: '1.0', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      screen: {
        id: 's1', components: [
          { id: 'c1', type: 'section', props: {}, style: { padding: 32, gap: 24, alignment: 'center' }, children: [
            { id: 'c1-1', type: 'text', props: { text: 'March 15, 2025 · 8 min read' }, style: { fontSize: 14, color: '#656d76' } },
            { id: 'c1-2', type: 'heading', props: { text: 'Designing for Developers: A New Approach', level: 1 }, style: { fontSize: 40, fontWeight: 800, color: '#0d1117' } },
            { id: 'c1-3', type: 'image', props: { src: 'https://picsum.photos/seed/design/1200/600', alt: 'Article hero image' }, style: { width: '100%', borderRadius: 12 } }
          ]},
          { id: 'c2', type: 'section', props: {}, style: { padding: 0, gap: 24, alignment: 'center', width: '720px' }, children: [
            { id: 'c2-1', type: 'text', props: { text: 'When we started building ScreenCoder, we asked a simple question: what if designing interfaces felt more like writing code? Not in the tedious sense — but in the way that code lets you compose, reuse, and version your work.' }, style: { fontSize: 18, lineHeight: 1.7, color: '#24292f' } },
            { id: 'c2-2', type: 'heading', props: { text: 'The Problem with Traditional Tools', level: 2 }, style: { fontSize: 24, fontWeight: 700 } },
            { id: 'c2-3', type: 'text', props: { text: 'Design tools have historically been either too rigid (template-based) or too free-form (blank canvas). Neither matches how developers actually think: in components, props, and data flow.' }, style: { fontSize: 18, lineHeight: 1.7, color: '#24292f' } },
            { id: 'c2-4', type: 'heading', props: { text: 'A Component-First Approach', level: 2 }, style: { fontSize: 24, fontWeight: 700 } },
            { id: 'c2-5', type: 'text', props: { text: 'ScreenCoder treats every UI element as a typed component with a schema. The design document is just JSON — versionable, diffable, and generatable.' }, style: { fontSize: 18, lineHeight: 1.7, color: '#24292f' } }
          ]}
        ]
      }
    })
  }
];

function pickTemplate(prompt) {
  const lower = (prompt || '').toLowerCase();
  for (const t of MOCK_TEMPLATES) {
    if (t.keywords.some(k => lower.includes(k))) return t.build();
  }
  // fallback: generic landing
  return MOCK_TEMPLATES[1].build();
}

async function generateWithMock(prompt, imageBase64) {
  // Simulate network latency
  await new Promise(r => setTimeout(r, 500 + Math.random() * 500));
  const design = pickTemplate(prompt);
  if (imageBase64) {
    design.meta.generatedFrom = 'sketch';
    design.meta.imageHint = 'sketch provided (' + Math.round(imageBase64.length / 1024) + ' KB base64)';
  } else {
    design.meta.generatedFrom = 'prompt';
  }
  return { design, warnings: [] };
}

// ============ Real LLM (OpenAI-compatible) ============
async function generateWithLLM(prompt, imageBase64) {
  // Use local free LLM endpoint
  const apiKey = 'freellmapi-db3c5c031a07352408a5ea37ad056e416a95dbcd7f5fc8d8';
  const baseUrl = 'http://127.0.0.1:31415/v1';
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

  const systemPrompt = `You are a UI design generator. Output ONLY valid JSON matching this schema:
{
  "meta": { "name": "string", "schemaVersion": "1.0", "createdAt": "ISO", "updatedAt": "ISO" },
  "screen": { "id": "string", "components": Component[] }
}
Component types: heading, text, button, image, section, card.
section/card are containers with "children: Component[]".
Props per type:
- heading: { text:string, level:1-6 }
- text: { text:string }
- button: { label:string, variant:"primary"|"secondary" }
- image: { src:string, alt:string }
- section/card: {}
Style (optional): color, backgroundColor, fontSize, fontWeight, padding, gap, borderRadius, width, alignment, direction.
Return only the JSON. No markdown, no explanation.`;

  const messages = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: prompt || 'Create a modern mobile app screen.' }
  ];

  if (imageBase64) {
    messages[1].content = [
      { type: 'text', text: prompt || 'Convert this sketch to a design document.' },
      { type: 'image_url', image_url: { url: 'data:image/png;base64,' + imageBase64 } }
    ];
  }

  const res = await fetch(baseUrl + '/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
    body: JSON.stringify({ model, messages, temperature: 0.2, max_tokens: 3000 })
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error('LLM request failed: ' + res.status + ' ' + err);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content?.trim() || '';
  let design;
  try {
    // strip code fences if present
    const cleaned = content.replace(/^```json\s*|^```\s*|\s*```$/g, '');
    design = JSON.parse(cleaned);
  } catch (e) {
    throw new Error('LLM returned invalid JSON: ' + e.message + '\nContent: ' + content.slice(0, 200));
  }

  return { design, warnings: [] };
}

// ============ Validation Endpoint ============
function validateDesign(body) {
  return Schema.validateDesign(body);
}

// ============ HTTP Server ============
const MIME = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function serveStatic(req, res, pathname) {
  const filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname);
  const ext = path.extname(filePath).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': type });
    res.end(data);
  });
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => data += chunk);
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (e) {
        reject(e);
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname;

  // CORS for local dev
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // API routes
  if (pathname === '/api/generate' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      const prompt = body.prompt || '';
      const imageBase64 = body.imageBase64 || null;

      let result;
      try {
        result = await generateWithLLM(prompt, imageBase64);
      } catch (e) {
        console.error('LLM endpoint unavailable, falling back to mock:', e.message);
        result = await generateWithMock(prompt, imageBase64);
        result.warnings.unshift('LLM endpoint unavailable, used mock: ' + e.message);
      }

      // validate before returning
      const val = Schema.validateDesign(result.design);
      if (!val.valid) {
        // try to auto-fix: ensure required fields exist
        if (!result.design.meta) result.design.meta = { name: 'Generated', schemaVersion: '1.0', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
        if (!result.design.screen) result.design.screen = { id: 's1', components: [] };
        const val2 = Schema.validateDesign(result.design);
        if (!val2.valid) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Generated design invalid', errors: val2.errors }));
          return;
        }
        result.warnings.push('Auto-fixed validation issues');
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ design: result.design, warnings: result.warnings }));
    } catch (e) {
      console.error('Generate error:', e);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: e.message }));
    }
    return;
  }

  if (pathname === '/api/validate' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      const result = validateDesign(body);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
    } catch (e) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ valid: false, errors: [e.message] }));
    }
    return;
  }

  // Static files
  serveStatic(req, res, pathname);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('ScreenCoder server running at http://localhost:' + PORT);
  console.log('  POST /api/generate  { prompt, imageBase64? } -> design');
  console.log('  POST /api/validate  { design } -> { valid, errors }');
  console.log('');
  console.log('LLM Endpoint: http://127.0.0.1:31415/v1 (free LLM)');
  console.log('  OPENAI_MODEL      - model name (default: gpt-4o-mini)');
  console.log('  PORT              - server port (default: 3000)');
});
