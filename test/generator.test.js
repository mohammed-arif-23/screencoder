const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { test } = require('node:test');
const {
  createServer,
  parseLayoutPlan,
  compileDetailedDesign,
  pruneEmptyContainers,
  sanitizeDesign,
  modelErrors
} = require('../server.js');
const { createEventDesign } = require('../src/demo.js');
const Schema = require('../src/schema.js');

const sketch = fs.readFileSync(path.join(__dirname, '../public/campus-build-day-sketch.png'));
const imageDataUrl = 'data:image/png;base64,' + sketch.toString('base64');

async function listen(testContext, server) {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  testContext.after(() => new Promise(resolve => {
    server.close(resolve);
    server.closeAllConnections();
  }));
  return 'http://127.0.0.1:' + server.address().port;
}

function post(url, body, route = '/api/generate') {
  return fetch(url + route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

test('serves the shared browser schema and classifies text-only templates', async t => {
  const url = await listen(t, createServer({}));
  const response = await fetch(url + '/src/schema.js');
  assert.equal(response.status, 200);
  const schemaFile = fs.readFileSync(path.join(__dirname, '../src/schema.js'), 'utf8');
  assert.equal(await response.text(), schemaFile);

  for (const [prompt, name] of [
    ['event registration', 'Event Registration'],
    ['product landing', 'Product Landing'],
    ['dashboard analytics', 'Analytics Dashboard'],
    ['blog article', 'Blog Post'],
    ['general brief', 'Product Landing']
  ]) {
    const generated = await post(url, { prompt });
    assert.equal(generated.status, 200);
    const { design } = await generated.json();
    assert.equal(design.meta.name, name);
    assert.equal(design.meta.generatedFrom, 'template');
    assert.equal(Schema.validateDesign(design).valid, true);
  }
});

test('requires a model for an uploaded sketch and rejects malformed inputs', async t => {
  const url = await listen(t, createServer({}));
  const response = await post(url, { imageDataUrl });
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /vision model/);

  const invalidImage = await post(url, { imageDataUrl: 'data:image/jpeg;base64,YWFh' });
  assert.equal(invalidImage.status, 400);
  const malformedDesign = createEventDesign();
  malformedDesign.screen.components[0].children = {};
  const validation = await post(url, malformedDesign, '/api/validate');
  assert.equal(validation.status, 200);
  assert.equal((await validation.json()).valid, false);
});

test('retries invalid model output with validation errors and forwards the sketch', async t => {
  const requests = [];
  const provider = await listen(t, http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    requests.push(JSON.parse(body));
    const design = createEventDesign();
    if (requests.length === 1) design.screen.components[0].children = {};
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(design) } }] }));
  }));
  const url = await listen(t, createServer({ OPENAI_BASE_URL: provider, OPENAI_MODEL: 'test-vision' }));
  const response = await post(url, { imageDataUrl, prompt: 'Make the event registration page', detailed: false });

  assert.equal(response.status, 200);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].model, 'test-vision');
  assert.equal(requests[0].messages[1].content[1].image_url.url, imageDataUrl);
  assert.match(requests[1].messages.at(-1).content, /children: expected array/);
  const result = await response.json();
  assert.equal(result.design.meta.generatedFrom, 'sketch');
  assert.match(result.warnings[0], /validated on retry/);
});

test('reports unusable model output after one bounded retry', async t => {
  let calls = 0;
  const provider = await listen(t, http.createServer((req, res) => {
    req.resume();
    calls += 1;
    res.end(JSON.stringify({ choices: [{ message: { content: 'not JSON' } }] }));
  }));
  const url = await listen(t, createServer({ OPENAI_BASE_URL: provider }));
  const response = await post(url, { imageDataUrl, detailed: false });
  assert.equal(response.status, 422);
  assert.equal(calls, 2);
  assert.match((await response.json()).error, /try generating again/);
});

test('analyzes arbitrary images and falls back when a vision model returns no content', async t => {
  const requests = [];
  const provider = await listen(t, http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    const input = JSON.parse(body);
    requests.push(input);
    const content = input.model === 'first-vision' ? '' : 'There are two cards side by side.';
    res.setHeader('X-Routed-Via', 'provider/' + input.model);
    res.end(JSON.stringify({ model: 'served-' + input.model, choices: [{ message: { content } }] }));
  }));
  const url = await listen(t, createServer({
    FREELLM_BASE_URL: provider,
    FREELLM_VISION_MODEL: 'first-vision',
    FREELLM_VISION_FALLBACKS: 'second-vision'
  }));
  const response = await post(url, { imageDataUrl }, '/api/vision/analyze');
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.analysis, 'There are two cards side by side.');
  assert.equal(result.model, 'second-vision');
  assert.equal(result.servedModel, 'served-second-vision');
  assert.equal(result.routedVia, 'provider/second-vision');
  assert.match(result.warnings[0], /first-vision.*empty response/);
  assert.deepEqual(requests.map(request => request.model), ['first-vision', 'second-vision']);
  assert.match(requests[0].messages[0].content, /general-purpose image understanding/);
  assert.equal(requests[1].messages[1].content[1].image_url.url, imageDataUrl);
});

test('tries the next vision model after two flattened designs', async t => {
  const models = [];
  const provider = await listen(t, http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    const { model, messages } = JSON.parse(body);
    models.push(model);
    const design = createEventDesign();
    if (model === 'first-vision') {
      const container = design.screen.components[0];
      design.screen.components.splice(1, 0, ...container.children);
      container.children = [];
      if (messages.length > 2) assert.match(messages.at(-1).content, /container is empty/);
    }
    const content = JSON.stringify(design);
    if (model === 'second-vision') assert.equal(messages.length, 2);
    res.end(JSON.stringify({ choices: [{ message: { content } }] }));
  }));
  const url = await listen(t, createServer({
    FREELLM_BASE_URL: provider,
    FREELLM_VISION_MODEL: 'first-vision',
    FREELLM_VISION_FALLBACKS: 'second-vision'
  }));
  const response = await post(url, { imageDataUrl, detailed: false });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.model, 'second-vision');
  assert.equal(Schema.validateDesign(result.design).valid, true);
  assert.deepEqual(models, ['first-vision', 'first-vision', 'second-vision']);
  assert.match(result.warnings[0], /first-vision.*invalid design twice/);
});

test('detailed generation checks desktop region coverage and attaches reference media crops', async t => {
  const crop = { x: 200, y: 400, width: 420, height: 250 };
  const plan = { kind: 'interface', columns: 3, layout: 'Three columns with a prominent central feed', regions: [
    { id: 'profile', description: 'Profile and account actions', minElements: 2 },
    { id: 'feed', description: 'Post with a photo', minElements: 2 },
    { id: 'news', description: 'News and updates', minElements: 2 }
  ], assets: [{ id: 'photo', alt: 'Reference photograph', crop }] };
  const make = (id, type, props = {}, style = {}, children) => ({ id, type, props, style, ...(children ? { children } : {}) });
  const design = Schema.createDesign('Community');
  design.screen.components = [make('layout', 'section', {}, { direction: 'grid', gridColumns: '1fr 2.5fr 1.4fr' }, [
    { ...make('left', 'card', {}, {}, [make('name', 'heading', { text: 'Profile' }), make('action', 'button', { label: 'Edit', variant: 'ghost', icon: 'edit' })]), region: 'profile' },
    { ...make('center', 'card', {}, {}, [make('composer', 'input', { placeholder: 'Start a post', kind: 'text' }), make('post-photo', 'image', { assetId: 'photo', alt: 'Photo' }, { aspectRatio: 1.6 })]), region: 'feed' },
    { ...make('right', 'card', {}, {}, [make('news-title', 'heading', { text: 'Updates' }), make('story', 'text', { text: 'Community announcement' })]), region: 'news' }
  ])];
  let requests = 0;
  const provider = await listen(t, http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    const { messages } = JSON.parse(body);
    requests += 1;
    let response = plan;
    if (requests > 1) {
      response = Schema.deepClone(design);
      if (requests === 2) response.screen.components[0].children.pop();
      if (requests === 3) assert.match(messages.at(-1).content, /Region "news"/);
    }
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(response) } }] }));
  }));
  const url = await listen(t, createServer({ OPENAI_BASE_URL: provider, OPENAI_MODEL: 'vision' }));
  const response = await post(url, { imageDataUrl });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(requests, 3);
  assert.equal(result.design.screen.components[0].children.length, 3);
  assert.deepEqual(Schema.findComponent(result.design, 'post-photo').component.props.crop, crop);
  assert.equal(Schema.validateDesign(result.design).valid, true);
});

test('flat-node compiler builds nested responsive grids, normalizes aliases, and prunes empty containers', () => {
  const plan = {
    kind: 'interface',
    columns: 3,
    gridColumns: '1fr 2.4fr 1.2fr',
    layout: 'Header above three parallel columns',
    regions: [
      { id: 'header', row: 0, column: 0, description: 'Top navigation bar', minElements: 2 },
      { id: 'side', row: 1, column: 1, description: 'Profile sidebar', minElements: 2 },
      { id: 'main', row: 1, column: 2, description: 'Feed post with photo', minElements: 2 },
      { id: 'updates', row: 1, column: 3, description: 'Updates card', minElements: 2 }
    ],
    assets: [{ id: 'photo-1', alt: 'Event photo', crop: { x: 100, y: 200, width: 500, height: 300 } }]
  };
  const raw = {
    name: 'Community Hub',
    pageStyle: { backgroundColor: '#f5f4ef', padding: 12, gap: 14 },
    regions: [
      { id: 'header', nodes: [
        { id: 'bar', type: 'container', style: { direction: 'row', justify: 'between', responsive: 'keep' } },
        { id: 'brand', parent: 'bar', type: 'heading', props: { text: 'Community Hub', level: 1 } },
        { id: 'search', parent: 'bar', type: 'input', props: { placeholder: 'Search', kind: 'search' } },
        { id: 'stray', parent: 'bar', type: 'card' }
      ]},
      { id: 'side', nodes: [
        { id: 'profile-card', type: 'card' },
        { id: 'name', parent: 'profile-card', type: 'heading', props: { text: 'Member Profile', level: 2 } },
        { id: 'edit', parent: 'profile-card', type: 'button', props: { label: 'Edit profile', variant: 'secondary' } }
      ]},
      { id: 'main', nodes: [
        { id: 'post', type: 'card' },
        { id: 'copy', parent: 'post', type: 'text', props: { text: 'Build day recap' } },
        { id: 'img', parent: 'post', type: 'image', props: { assetId: 'photo-1', alt: 'Event photo' } }
      ]},
      { id: 'updates', nodes: [
        { id: 'box', type: 'card' },
        { id: 'empty-nested', parent: 'box', type: 'section' },
        { id: 'title', parent: 'box', type: 'heading', props: { text: 'News', level: 3 } },
        { id: 'item', parent: 'box', type: 'text', props: { text: 'New workshop posted' } }
      ]}
    ]
  };
  const compiled = compileDetailedDesign(raw, plan);
  const sanitized = sanitizeDesign(compiled, imageDataUrl, plan);
  assert.deepEqual(modelErrors(sanitized, imageDataUrl, plan), []);
  assert.equal(Schema.validateDesign(sanitized).valid, true);
  assert.equal(sanitized.screen.components[0].children.length, 2);
  const gridRow = sanitized.screen.components[0].children[1];
  assert.equal(gridRow.style.direction, 'grid');
  assert.equal(gridRow.style.gridColumns, '1fr 2.4fr 1.2fr');
  assert.equal(gridRow.children.length, 3);
  const updates = gridRow.children[2].children[0];
  assert.equal(updates.children[0].children.length, 2);
  assert.deepEqual(pruneEmptyContainers([{ id: 'e', type: 'card', children: [{ id: 'f', type: 'section', children: [] }] }]), []);
});

test('flat-node compiler rejects missing regions, invalid parents, and duplicate IDs', () => {
  const plan = {
    kind: 'interface',
    columns: 1,
    gridColumns: '1fr',
    layout: 'Single column',
    regions: [{ id: 'main', row: 0, column: 0, description: 'Main', minElements: 1 }],
    assets: []
  };
  assert.throws(() => compileDetailedDesign({ regions: [] }, plan), /Missing region "main"/);
  assert.throws(() => compileDetailedDesign({ regions: [{ id: 'main', nodes: [{ id: 'a', type: 'text' }, { id: 'a', type: 'text' }] }] }, plan), /duplicate or invalid/);
  assert.throws(() => compileDetailedDesign({ regions: [{ id: 'main', nodes: [{ id: 'a', parent: 'missing', type: 'text' }] }] }, plan), /invalid parent/);
});

test('parseLayoutPlan converts Gemini box_2d and drops out-of-bounds crops', () => {
  const plan = parseLayoutPlan(JSON.stringify({
    kind: 'interface',
    columns: 2,
    gridColumns: '1fr 2fr',
    layout: 'Two columns',
    regions: [
      { id: 'left', row: 0, column: 1, description: 'Left', minElements: 2 },
      { id: 'right', row: 0, column: 2, description: 'Right', minElements: 2 }
    ],
    assets: [
      { id: 'valid-photo', alt: 'Valid', box_2d: [100, 200, 500, 700] },
      { id: 'bad-photo', alt: 'Invalid', box_2d: [500, 200, 100, 700] },
      { id: 'oob-photo', alt: 'Out of bounds', box_2d: [0, 0, 1200, 500] }
    ]
  }));
  assert.equal(plan.assets.length, 1);
  assert.equal(plan.assets[0].id, 'valid-photo');
  assert.deepEqual(plan.assets[0].crop, { x: 200, y: 100, width: 500, height: 400 });
});

test('detailed flat-node generation retains valid regions and repairs only missing ones across fallback models', async t => {
  const crop = { x: 150, y: 250, width: 400, height: 300 };
  const plan = {
    kind: 'interface',
    columns: 3,
    gridColumns: '1fr 2fr 1fr',
    layout: 'Header and three columns',
    regions: [
      { id: 'header', row: 0, column: 0, description: 'Header', minElements: 2 },
      { id: 'side', row: 1, column: 1, description: 'Sidebar', minElements: 2 },
      { id: 'feed', row: 1, column: 2, description: 'Feed with photo', minElements: 2 },
      { id: 'updates', row: 1, column: 3, description: 'Updates list', minElements: 2 }
    ],
    assets: [{ id: 'photo-1', alt: 'Workshop photo', crop }]
  };
  const calls = [];
  const provider = await listen(t, http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    const { model, messages } = JSON.parse(body);
    calls.push({ model, text: messages[1]?.content?.[0]?.text || '' });
    if (calls.length === 1) {
      return res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(plan) } }] }));
    }
    if (model === 'first-vision' && calls.length === 2) {
      return res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({
        name: 'Workspace Feed',
        regions: [
          { id: 'header', nodes: [
            { id: 'h1', type: 'heading', props: { text: 'Workspace Feed', level: 1 } },
            { id: 's1', type: 'input', props: { placeholder: 'Search', kind: 'search' } }
          ]},
          { id: 'side', nodes: [
            { id: 'c1', type: 'card' },
            { id: 'n1', parent: 'c1', type: 'heading', props: { text: 'Alex', level: 2 } },
            { id: 'b1', parent: 'c1', type: 'button', props: { label: 'Profile', variant: 'ghost' } },
            { id: 'empty', parent: 'c1', type: 'section' }
          ]},
          { id: 'feed', nodes: [
            { id: 'p1', type: 'card' },
            { id: 't1', parent: 'p1', type: 'text', props: { text: 'Demo update' } },
            { id: 'i1', parent: 'p1', type: 'image', props: { assetId: 'photo-1', alt: 'Workshop photo' } }
          ]},
          { id: 'updates', nodes: [
            { id: 'u1', type: 'heading', props: { text: 'Updates', level: 3 } }
          ]}
        ]
      }) } }] }));
    }
    if (model === 'first-vision') {
      return res.end(JSON.stringify({ choices: [{ message: { content: 'not valid json' } }] }));
    }
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({
      regions: [
        { id: 'updates', nodes: [
          { id: 'uc', type: 'card' },
          { id: 'uh', parent: 'uc', type: 'heading', props: { text: 'Updates', level: 3 } },
          { id: 'ut', parent: 'uc', type: 'text', props: { text: 'Three new posts today' } }
        ]}
      ]
    }) } }] }));
  }));
  const url = await listen(t, createServer({
    FREELLM_BASE_URL: provider,
    FREELLM_VISION_MODEL: 'first-vision',
    FREELLM_VISION_FALLBACKS: 'second-vision'
  }));
  const response = await post(url, { imageDataUrl });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.model, 'second-vision');
  assert.match(calls[2].text, /Generate ONLY these region\(s\): updates/);
  assert.match(calls[2].text, /Already validated and retained.*header, side, feed/);
  assert.match(calls[3].text, /Generate ONLY these region\(s\): updates/);
  assert.equal(Schema.validateDesign(result.design).valid, true);
  assert.equal(result.design.screen.components[0].children[1].children.length, 3);
  const imageNode = result.design.screen.components[0].children[1].children[1].children[0].children[0].children[1];
  assert.deepEqual(imageNode.props.crop, crop);
  assert.match(result.warnings.join(' '), /retained regions/);
});


const cfEnv = {
  CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32),
  CLOUDFLARE_API_TOKEN: 'test-cloud-token',
  GROQ_API_KEY: 'test-backup',
  FREELLM_BASE_URL: 'http://localhost:31415/v1'
};
const cfModel = '@cf/google/gemma-4-26b-a4b-it';

test('Cloudflare configuration requires an account and a scoped token', () => {
  assert.throws(() => createServer({ CLOUDFLARE_API_TOKEN: 'test' }), /ACCOUNT_ID/);
  assert.throws(() => createServer({ ...cfEnv, CLOUDFLARE_API_TOKEN: 'cfk_mock' }), /Global keys/);
});

test('Cloudflare takes precedence and sends the sketch in one fast request', async t => {
  const url = await listen(t, createServer(cfEnv));
  const base = 'https://api.cloudflare.com/client/v4/accounts/' + cfEnv.CLOUDFLARE_ACCOUNT_ID + '/ai';
  const original = global.fetch;
  const calls = [];
  t.mock.method(global, 'fetch', async (address, options) => {
    if (address.startsWith(url)) return original(address, options);
    calls.push([address, options]);
    if (address.includes('/models/search')) return Response.json({ result: [{ name: cfModel }] });
    return Response.json({ choices: [{ message: { content: JSON.stringify(createEventDesign()) } }] });
  });
  const health = await (await fetch(url + '/api/health')).json();
  assert.equal(health.freeLlm.availableVisionModelsCount, 1);
  assert.ok(!JSON.stringify(health).includes(cfEnv.CLOUDFLARE_ACCOUNT_ID));
  const result = await (await post(url, { imageDataUrl, detailed: false })).json();
  assert.equal(result.routedVia, 'cloudflare');
  assert.equal(calls.length, 2);
  assert.equal(calls[1][0], base + '/v1/chat/completions');
  assert.equal(calls[1][1].headers.Authorization, 'Bearer test-cloud-token');
  const body = JSON.parse(calls[1][1].body);
  assert.equal(body.model, cfModel);
  assert.equal(body.messages[1].content[1].image_url.url, imageDataUrl);
});

test('Cloudflare quota errors only send images to Groq with explicit fallback enabled', async t => {
  const original = global.fetch;
  const routes = [];
  t.mock.method(global, 'fetch', async (address, options) => {
    if (address.startsWith('http://127.0.0.1:')) return original(address, options);
    routes.push([new URL(address).hostname, options.headers.Authorization]);
    if (address.includes('api.cloudflare.com')) return new Response('', { status: 429 });
    return Response.json({ choices: [{ message: { content: 'Sample sketch' } }] });
  });
  for (const enabled of [false, true]) {
    const url = await listen(t, createServer({ ...cfEnv, CLOUDFLARE_GROQ_FALLBACK: String(enabled) }));
    const response = await post(url, { imageDataUrl }, '/api/vision/analyze');
    assert.equal(response.status, enabled ? 200 : 429);
  }
  assert.deepEqual(routes, [
    ['api.cloudflare.com', 'Bearer test-cloud-token'],
    ['api.cloudflare.com', 'Bearer test-cloud-token'],
    ['api.groq.com', 'Bearer test-backup']
  ]);
});
