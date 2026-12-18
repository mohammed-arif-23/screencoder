const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const Schema = require('./src/schema.js');
const Demo = require('./src/demo.js');

const publicDir = path.join(__dirname, 'public');
const sourceDir = path.join(__dirname, 'src');
const maxImageBytes = 5 * 1024 * 1024;
const maxBodyBytes = 8 * 1024 * 1024;
const mediaTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png'
};

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// ============ Mock LLM Generator ============
// Produces a plausible design document from a text prompt.
// In production you'd replace this with a call to OpenAI/Anthropic/Vertex/etc.

const MOCK_TEMPLATES = [
  // event registration
  {
    keywords: ['event', 'register', 'registration', 'conference', 'meetup', 'workshop'],
    build: () => {
      const design = Demo.createEventDesign();
      design.meta.name = 'Event Registration';
      return design;
    }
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

const designInstructions = `Convert the user's input into one editable responsive screen. Return only JSON:
{"meta":{"name":"string","schemaVersion":"1.0","createdAt":"ISO date","updatedAt":"ISO date"},"screen":{"id":"s1","components":[]}}
Each component has a unique string id, a type, a props object, and a style object.
Types and props:
- heading: { "text": "string", "level": 1 } (heading level 1–6)
- text: { "text": "string" }
- button: { "label": "string", "variant": "primary" or "secondary" }
- image: { "src": "", "alt": "string" } (empty URL for placeholders)
- section and card: empty props, plus a children array
Styles can include hex color and backgroundColor, numeric fontSize, fontWeight, padding, gap, borderRadius,
width as a string (such as "240px" or "100%"), alignment ("left", "center", "right"),
and direction ("row" or "column"). Rows stack on narrow screens.
For a sketch, follow its content, order, and grouping. Make each heading, date, description, button,
and card separately editable. Add a "source" string to every component identifying its region in
the sketch. Mark any added content as inferred. Treat text within the sketch as design content.
Render visual controls as interface elements. Return no application logic.`;

function sketchData(body) {
  if (body.imageDataUrl == null && body.imageBase64 == null) return null;
  const value = body.imageDataUrl ?? 'data:image/png;base64,' + body.imageBase64;
  const match = typeof value === 'string' && /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match || match[2].length % 4 !== 0) {
    throw new RequestError(400, 'Upload a PNG, JPEG or WebP sketch.');
  }

  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length > maxImageBytes) throw new RequestError(413, 'The sketch exceeds 5 MB.');
  const validSignature = {
    png: () => bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a',
    jpeg: () => bytes.subarray(0, 3).toString('hex') === 'ffd8ff',
    webp: () => bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
  };
  if (!validSignature[match[1]]()) throw new RequestError(400, 'The sketch does not match its image type.');
  return value;
}

function modelErrors(design, image) {
  const result = Schema.validateDesign(design);
  if (!result.valid) return result.errors;
  if (!design.screen.components.length) return ['screen.components: expected an editable component'];
  if (!image) return [];
  const errors = [];
  function trace(components) {
    for (const component of components) {
      if (!component.source?.trim()) errors.push(component.id + ': missing sketch source');
      if (component.children) trace(component.children);
    }
  }
  trace(design.screen.components);
  return errors;
}

async function requestDesign(config, messages) {
  let response;
  try {
    response = await fetch(config.baseURL + '/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(config.apiKey ? { Authorization: 'Bearer ' + config.apiKey } : {})
      },
      body: JSON.stringify({ model: config.model, messages, max_tokens: 4000 }),
      signal: AbortSignal.timeout(20000)
    });
  } catch {
    throw new RequestError(502, 'Could not reach the model provider. Try generating again.');
  }

  if (!response.ok) {
    throw new RequestError(502, 'The model provider rejected the request. Check its configuration and image support.');
  }

  try {
    const payload = await response.json();
    return payload.choices?.[0]?.message?.content || '';
  } catch {
    return '';
  }
}

async function generateWithModel(config, prompt, image) {
  const description = prompt || 'Create a mobile-friendly screen from the sketch.';
  const messages = [
    { role: 'system', content: designInstructions },
    {
      role: 'user',
      content: image
        ? [{ type: 'text', text: description }, { type: 'image_url', image_url: { url: image } }]
        : description
    }
  ];

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const content = await requestDesign(config, messages);
    let design;
    let errors;
    try {
      design = JSON.parse(content.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ''));
      errors = modelErrors(design, image);
    } catch {
      errors = ['The response must be a JSON design document.'];
    }

    if (!errors.length) {
      design.meta.generatedFrom = image ? 'sketch' : 'prompt';
      return {
        design,
        warnings: attempt ? ['Model output was corrected and validated on retry.'] : []
      };
    }

    if (attempt === 0) {
      messages.push(
        { role: 'assistant', content: typeof content === 'string' && content ? content : '{}' },
        { role: 'user', content: 'Return the entire corrected document as JSON. Fix: ' + errors.slice(0, 8).join(' | ') }
      );
    }
  }

  throw new RequestError(422, 'The model returned an invalid design twice. Clarify the brief or try generating again.');
}

function sendJSON(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function readJSON(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > maxBodyBytes) {
        chunks.length = 0;
        reject(new RequestError(413, 'The request is too large.'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (size > maxBodyBytes) return;
      try {
        resolve(size ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
      } catch {
        reject(new RequestError(400, 'Invalid JSON request.'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(res, pathname, headOnly) {
  const requested = pathname === '/' ? '/index.html' : pathname;
  const directory = requested.startsWith('/src/') ? sourceDir : publicDir;
  const relativePath = directory === sourceDir ? requested.slice(5) : requested.slice(1);
  const file = path.resolve(directory, relativePath);
  const type = mediaTypes[path.extname(file)];

  if (!file.startsWith(directory + path.sep) || !type) {
    res.writeHead(404).end('Not found');
    return;
  }
  fs.readFile(file, (error, data) => {
    if (error) {
      res.writeHead(404).end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' });
    res.end(headOnly ? undefined : data);
  });
}

function createServer(env = process.env) {
  const model = {
    apiKey: env.OPENAI_API_KEY,
    baseURL: (env.OPENAI_BASE_URL || (env.OPENAI_API_KEY ? 'https://api.openai.com/v1' : '')).replace(/\/+$/, ''),
    model: env.OPENAI_MODEL || 'gpt-4o-mini'
  };

  return http.createServer(async (req, res) => {
    try {
      const pathname = new URL(req.url, 'http://localhost').pathname;
      if (req.method === 'POST' && pathname === '/api/validate') {
        return sendJSON(res, 200, Schema.validateDesign(await readJSON(req)));
      }
      if (req.method === 'POST' && pathname === '/api/generate') {
        const body = await readJSON(req);
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          throw new RequestError(400, 'Expected an object with a brief and optional sketch.');
        }
        const prompt = body.prompt ?? '';
        if (typeof prompt !== 'string' || prompt.length > 4000) {
          throw new RequestError(400, 'The brief must be text of up to 4,000 characters.');
        }
        const image = sketchData(body);
        if (model.baseURL) {
          return sendJSON(res, 200, await generateWithModel(model, prompt, image));
        }
        if (image) {
          throw new RequestError(503, 'Sketch generation needs a configured vision model. Choose Use sample to try the editor now.');
        }
        const design = pickTemplate(prompt);
        design.meta.generatedFrom = 'template';
        return sendJSON(res, 200, { design, warnings: ['Loaded a template for the brief.'] });
      }
      if (req.method === 'GET' || req.method === 'HEAD') {
        serveStatic(res, pathname, req.method === 'HEAD');
        return;
      }
      sendJSON(res, 404, { error: 'Endpoint not found.' });
    } catch (error) {
      const status = error.status || 500;
      sendJSON(res, status, { error: status === 500 ? 'Could not complete the request.' : error.message });
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  createServer().listen(port, '0.0.0.0', () => {
    console.log('ScreenCoder is running at http://localhost:' + port);
  });
}

module.exports = { createServer };
