const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const Schema = require('./src/schema.js');
const Demo = require('./src/demo.js');

const publicDir = path.join(__dirname, 'public');
const sourceDir = path.join(__dirname, 'src');
const maxImageBytes = 5 * 1024 * 1024;
const maxBodyBytes = 8 * 1024 * 1024;
const defaultVisionModel = 'qwen/qwen3.8-27b';
const defaultVisionFallbacks = ['qwen2.5-vl-72b', 'glm-4.6v-flash', 'llama-3.2-11b-vision'];
const visionModelPattern = /(-vl\b|vl-|vision|moondream|omni|4\.6v|qwen\/?3\.8|^gemini-|^gemma-4|^llama-4-scout|^mistral-small-3\.[12]|^auto$|^fusion$)/i;
const mediaTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png'
};

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

function isVisionCapableModel(modelId) {
  return visionModelPattern.test(String(modelId || ''));
}

function buildModelConfig(env = {}) {
  const isGroq = Boolean(env.GROQ_API_KEY && !env.FREELLM_BASE_URL && !env.OPENAI_BASE_URL);
  const apiKey = env.FREELLM_API_KEY || env.GROQ_API_KEY || env.OPENAI_API_KEY || '';
  const rawBase = env.FREELLM_BASE_URL || env.OPENAI_BASE_URL || (env.GROQ_API_KEY ? 'https://api.groq.com/openai/v1' : (env.OPENAI_API_KEY ? 'https://api.openai.com/v1' : ''));
  const baseURL = rawBase.replace(/\/+$/, '');
  const textModel = env.FREELLM_TEXT_MODEL || env.OPENAI_MODEL || (isGroq ? 'qwen/qwen3.8-27b' : 'auto');
  const visionModel = env.FREELLM_VISION_MODEL || env.OPENAI_MODEL || defaultVisionModel;
  const visionFallbacks = env.FREELLM_VISION_FALLBACKS !== undefined
    ? env.FREELLM_VISION_FALLBACKS.split(',').map(s => s.trim()).filter(Boolean)
    : (isGroq || baseURL.includes('api.groq.com') ? [] : defaultVisionFallbacks);
  const timeoutMs = Number(env.FREELLM_TIMEOUT_MS) || 60000;
  return { apiKey, baseURL, textModel, visionModel, visionFallbacks, timeoutMs };
}

function getVisionChain(config, requestedModel) {
  if (requestedModel) return [requestedModel];
  return [...new Set([config.visionModel, ...config.visionFallbacks])];
}

function authHeaders(config) {
  return {
    'Content-Type': 'application/json',
    ...(config.apiKey ? { Authorization: 'Bearer ' + config.apiKey } : {})
  };
}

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
  if (body.imageUrl != null && typeof body.imageUrl === 'string' && /^https?:\/\//i.test(body.imageUrl.trim())) {
    return body.imageUrl.trim();
  }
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

async function fetchModels(config, { visionOnly = false, availableOnly = false } = {}) {
  if (!config.baseURL) {
    throw new RequestError(503, 'No LLM provider configured. Set FREELLM_BASE_URL or OPENAI_BASE_URL.');
  }
  let response;
  try {
    response = await fetch(config.baseURL + '/models', {
      method: 'GET',
      headers: authHeaders(config),
      signal: AbortSignal.timeout(Math.min(config.timeoutMs, 10000))
    });
  } catch {
    throw new RequestError(502, 'Could not reach the model provider.');
  }
  if (!response.ok) {
    throw new RequestError(502, 'The model provider rejected /models. Check its configuration.');
  }
  const payload = await response.json();
  const rawModels = Array.isArray(payload.data) ? payload.data : [];
  let models = rawModels.map(m => ({
    id: m.id,
    name: m.name || m.id,
    owned_by: m.owned_by || 'freellmapi',
    context_window: m.context_window ?? m.context_length ?? null,
    available: m.available !== false,
    unavailable_reason: m.unavailable_reason || null,
    isVision: isVisionCapableModel(m.id)
  }));
  if (availableOnly) models = models.filter(m => m.available);
  if (visionOnly) models = models.filter(m => m.isVision);
  return {
    baseURL: config.baseURL,
    defaultTextModel: config.textModel,
    defaultVisionModel: config.visionModel,
    visionFallbacks: config.visionFallbacks,
    total: models.length,
    models
  };
}

async function requestChatCompletion(config, modelName, messages, maxTokens = 4000) {
  let response;
  try {
    response = await fetch(config.baseURL + '/chat/completions', {
      method: 'POST',
      headers: authHeaders(config),
      body: JSON.stringify({ model: modelName, messages, max_tokens: maxTokens }),
      signal: AbortSignal.timeout(config.timeoutMs)
    });
  } catch {
    throw new RequestError(502, 'Could not reach the model provider. Try generating again.');
  }

  if (!response.ok) {
    let detail = '';
    try {
      const errBody = await response.json();
      detail = errBody?.error?.message || '';
    } catch {
      try { detail = await response.text(); } catch {}
    }
    if (response.status === 429) {
      throw new RequestError(429, detail || `Rate limit reached for ${modelName}. Wait a few seconds and try again.`);
    }
    throw new RequestError(502, detail
      ? `Model provider error (${response.status}): ${detail}`
      : 'The model provider rejected the request. Check its configuration and image support.');
  }

  try {
    return await response.json();
  } catch {
    return {};
  }
}

async function requestWithFallback(config, modelChain, messages, maxTokens = 4000) {
  const warnings = [];
  let lastError;
  for (const modelName of modelChain) {
    try {
      const payload = await requestChatCompletion(config, modelName, messages, maxTokens);
      return { payload, model: modelName, warnings };
    } catch (error) {
      lastError = error;
      warnings.push(`${modelName} failed: ${error.message}`);
    }
  }
  throw lastError || new RequestError(502, 'All configured models failed.');
}

async function analyzeWithVision(config, prompt, image, requestedModel) {
  if (!config.baseURL) {
    throw new RequestError(503, 'Vision analysis needs a configured vision model. Set FREELLM_BASE_URL or OPENAI_BASE_URL.');
  }
  if (!image) {
    throw new RequestError(400, 'Provide imageDataUrl, imageBase64, or an http(s) imageUrl.');
  }
  const instruction = prompt || 'Analyze this UI sketch or screenshot. List layout sections, components, visible text labels, colors, and recommended responsive structure.';
  const messages = [
    { role: 'system', content: 'You are a UI/UX vision assistant. Provide clear, concise, structured analysis of sketches and screenshots.' },
    { role: 'user', content: [{ type: 'text', text: instruction }, { type: 'image_url', image_url: { url: image } }] }
  ];
  const { payload, model, warnings } = await requestWithFallback(config, getVisionChain(config, requestedModel), messages, 1500);
  return {
    analysis: payload.choices?.[0]?.message?.content?.trim() || '',
    model,
    usage: payload.usage || null,
    warnings
  };
}

function extractJSON(content) {
  if (typeof content !== 'string') return null;
  const cleaned = content.trim().replace(/^```(?:json)?\s*|\s*```$/gi, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('No JSON object found in model response.');
  }
}

const TYPE_ALIASES = {
  view: 'section',
  container: 'section',
  box: 'section',
  div: 'section',
  header: 'section',
  footer: 'section',
  main: 'section',
  row: 'section',
  column: 'section',
  stack: 'section',
  nav: 'section',
  form: 'section',
  title: 'heading',
  h1: 'heading',
  h2: 'heading',
  h3: 'heading',
  paragraph: 'text',
  label: 'text',
  span: 'text',
  p: 'text',
  subtitle: 'text',
  caption: 'text',
  btn: 'button',
  cta: 'button',
  link: 'button',
  img: 'image',
  photo: 'image',
  picture: 'image'
};

const VALID_STYLE_KEYS = new Set([
  'color', 'backgroundColor', 'fontSize', 'fontWeight',
  'padding', 'gap', 'borderRadius', 'width', 'alignment', 'direction'
]);

const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function sanitizeDesign(design, image) {
  if (!design || typeof design !== 'object' || Array.isArray(design)) return design;
  const now = new Date().toISOString();
  if (!design.meta || typeof design.meta !== 'object') {
    design.meta = { name: 'Generated Design', schemaVersion: '1.0', createdAt: now, updatedAt: now };
  } else {
    design.meta.name = design.meta.name || 'Generated Design';
    design.meta.schemaVersion = design.meta.schemaVersion || '1.0';
    design.meta.createdAt = design.meta.createdAt || now;
    design.meta.updatedAt = design.meta.updatedAt || now;
  }
  if (!design.screen || typeof design.screen !== 'object') return design;
  design.screen.id = typeof design.screen.id === 'string' && design.screen.id.trim() ? design.screen.id : 's1';
  if (!Array.isArray(design.screen.components)) return design;

  const usedIds = new Set();
  let seq = 1;
  function uniqueId(raw) {
    let id = (typeof raw === 'string' && raw.trim()) ? raw.trim() : `c${seq++}`;
    while (usedIds.has(id)) id = `c${seq++}`;
    usedIds.add(id);
    return id;
  }

  function cleanStyle(rawStyle) {
    const out = {};
    if (!rawStyle || typeof rawStyle !== 'object' || Array.isArray(rawStyle)) return out;
    if (rawStyle.flexDirection === 'row' || rawStyle.flexDirection === 'column') {
      out.direction = rawStyle.flexDirection;
    }
    for (const [k, v] of Object.entries(rawStyle)) {
      if (!VALID_STYLE_KEYS.has(k) || v == null || v === '') continue;
      if (k === 'color' || k === 'backgroundColor') {
        if (typeof v === 'string' && HEX_COLOR_RE.test(v.trim())) out[k] = v.trim();
        continue;
      }
      if (k === 'fontSize' || k === 'fontWeight' || k === 'padding' || k === 'gap' || k === 'borderRadius') {
        const num = typeof v === 'string' ? parseFloat(v) : v;
        if (typeof num === 'number' && Number.isFinite(num)) {
          out[k] = k === 'fontWeight' ? Math.min(900, Math.max(100, Math.round(num))) : Math.max(0, num);
        }
        continue;
      }
      if (k === 'alignment' && (v === 'left' || v === 'center' || v === 'right')) {
        out[k] = v;
        continue;
      }
      if (k === 'direction' && (v === 'row' || v === 'column')) {
        out[k] = v;
        continue;
      }
      if (k === 'width' && typeof v === 'string') {
        out[k] = v;
      }
    }
    return out;
  }

  function cleanNode(node) {
    if (!node || typeof node !== 'object') return node;
    node.id = uniqueId(node.id);
    if (typeof node.type === 'string') {
      const lower = node.type.toLowerCase();
      if (TYPE_ALIASES[lower]) node.type = TYPE_ALIASES[lower];
    }
    if (!node.props || typeof node.props !== 'object' || Array.isArray(node.props)) node.props = {};
    node.style = cleanStyle(node.style);

    if (node.type === 'heading') {
      if (!node.props.text && typeof node.props.label === 'string') node.props.text = node.props.label;
      if (!node.props.text) node.props.text = 'Heading';
      const lvl = Number(node.props.level);
      node.props.level = Number.isFinite(lvl) ? Math.min(6, Math.max(1, Math.round(lvl))) : 2;
    } else if (node.type === 'text') {
      if (!node.props.text && typeof node.props.label === 'string') node.props.text = node.props.label;
      if (!node.props.text) node.props.text = 'Text';
    } else if (node.type === 'button') {
      if (!node.props.label && typeof node.props.text === 'string') node.props.label = node.props.text;
      if (!node.props.label) node.props.label = 'Button';
      if (node.props.variant !== 'primary' && node.props.variant !== 'secondary') node.props.variant = 'primary';
    } else if (node.type === 'image') {
      if (typeof node.props.src !== 'string' || !/^(https?:\/\/|\/|data:image\/)/.test(node.props.src)) {
        node.props.src = '';
      }
      if (typeof node.props.alt !== 'string') node.props.alt = 'Image';
    } else if (node.type === 'section' || node.type === 'card') {
      node.props = {};
      if (Array.isArray(node.children)) {
        node.children = node.children.map(cleanNode);
      } else if (node.children === undefined) {
        node.children = [];
      }
    }

    if (image && (!node.source || typeof node.source !== 'string' || !node.source.trim())) {
      node.source = `inferred from sketch (${node.type || 'element'})`;
    }
    if (Array.isArray(node.children) && node.type !== 'section' && node.type !== 'card') {
      delete node.children;
    }
    return node;
  }

  design.screen.components = design.screen.components.map(cleanNode);
  return design;
}

async function generateWithModel(config, prompt, image, options = {}) {
  const useVision = Boolean(image || options.useVision);
  const modelChain = useVision
    ? getVisionChain(config, options.model)
    : [options.model || config.textModel];
  const isGroq = config.baseURL.includes('api.groq.com');
  const maxTokens = Number(process.env.FREELLM_MAX_TOKENS) || (isGroq ? 950 : 4000);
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

  const allWarnings = [];
  let usedModel = modelChain[0];

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { payload, model, warnings } = await requestWithFallback(config, modelChain, messages, maxTokens);
    usedModel = model;
    if (warnings.length) allWarnings.push(...warnings);
    const content = payload.choices?.[0]?.message?.content || '';
    let design;
    let errors;
    try {
      design = sanitizeDesign(extractJSON(content), image);
      errors = modelErrors(design, image);
    } catch {
      errors = ['The response must be a JSON design document.'];
    }

    if (!errors.length) {
      design.meta.generatedFrom = image ? 'sketch' : 'prompt';
      if (attempt) allWarnings.push('Model output was corrected and validated on retry.');
      return {
        design,
        model: usedModel,
        usedVision: useVision,
        warnings: allWarnings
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
  const model = buildModelConfig(env);

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const pathname = url.pathname;
      if (req.method === 'GET' && pathname === '/api/health') {
        let reachable = false;
        let availableModelsCount = 0;
        let availableVisionModelsCount = 0;
        let error = null;
        if (model.baseURL) {
          try {
            const info = await fetchModels(model, { availableOnly: true });
            reachable = true;
            availableModelsCount = info.models.length;
            availableVisionModelsCount = info.models.filter(m => m.isVision).length;
          } catch (e) {
            error = e.message;
          }
        }
        return sendJSON(res, 200, {
          status: 'ok',
          freeLlm: {
            baseURL: model.baseURL || null,
            apiKeyConfigured: Boolean(model.apiKey),
            reachable,
            error,
            defaultTextModel: model.textModel,
            defaultVisionModel: model.visionModel,
            visionFallbacks: model.visionFallbacks,
            availableModelsCount,
            availableVisionModelsCount
          }
        });
      }
      if (req.method === 'GET' && pathname === '/api/models') {
        const visionOnly = url.searchParams.get('vision') === 'true' || url.searchParams.get('vision') === '1';
        const availableOnly = url.searchParams.get('available') === 'true' || url.searchParams.get('available') === '1';
        return sendJSON(res, 200, await fetchModels(model, { visionOnly, availableOnly }));
      }
      if (req.method === 'POST' && pathname === '/api/vision/analyze') {
        const body = await readJSON(req);
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          throw new RequestError(400, 'Expected an object with an image and optional prompt.');
        }
        const prompt = body.prompt ?? '';
        if (typeof prompt !== 'string' || prompt.length > 4000) {
          throw new RequestError(400, 'The prompt must be text of up to 4,000 characters.');
        }
        const image = sketchData(body);
        const requestedModel = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : null;
        return sendJSON(res, 200, await analyzeWithVision(model, prompt, image, requestedModel));
      }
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
          const requestedModel = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : null;
          return sendJSON(res, 200, await generateWithModel(model, prompt, image, {
            model: requestedModel,
            useVision: Boolean(image || body.useVision)
          }));
        }
        if (image) {
          throw new RequestError(503, 'Sketch generation needs a configured vision model. Choose Use sample to try the editor now.');
        }
        const design = pickTemplate(prompt);
        design.meta.generatedFrom = 'template';
        return sendJSON(res, 200, { design, model: 'template', usedVision: false, warnings: ['Loaded a template for the brief.'] });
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
  loadEnvFile(path.join(__dirname, '.env'));
  const port = Number(process.env.PORT || 3000);
  createServer().listen(port, '0.0.0.0', () => {
    console.log('ScreenCoder is running at http://localhost:' + port);
  });
}

module.exports = { createServer };
