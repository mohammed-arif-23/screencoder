const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const {
  createServer,
  parseLayoutPlan,
  mergeDetailedRegions,
  assembleDetailedDesign,
  sanitizeDesign,
  modelErrors
} = require('../server.js');
const Schema = require('../src/schema.js');
const Repair = require('../src/repair.js');
const Renderer = require('../src/renderer.js');

const sketch = fs.readFileSync(path.join(__dirname, '../public/campus-build-day-sketch.png'));
const imageDataUrl = 'data:image/png;base64,' + sketch.toString('base64');

// Self-contained fixture captured from live Cloudflare Workers AI output (raw-cf-gen)
const RAW_CF_GEN_FIXTURE = '{"name":"LinkedIn Feed Interface","pageStyle":{"backgroundColor":"#f3f2ef","padding":0,"gap":0},"regions":[{"id":"header","style":{"display":"flex","flexDirection":"row","alignItems":"center","padding":"8px 24px","backgroundColor":"#ffffff","gap":16,"justifyContent":"space-between"},"nodes":[{"id":"logo","type":"icon","props":{"name":"linkedin"},"style":{"fontSize":24}},{"id":"search-bar","type":"input","props":{"placeholder":"Search","kind":"search"},"style":{"flex":1,"maxWidth":350}},{"id":"nav-home","type":"button","props":{"label":"Home","variant":"ghost"},"style":{"flexDirection":"column"}},{"id":"nav-network","type":"button","props":{"label":"Network","variant":"ghost"},"style":{"flexDirection":"column"}},{"id":"nav-jobs","type":"button","props":{"label":"Jobs","variant":"ghost"},"style":{"flexDirection":"column"}},{"id":"nav-msg","type":"button","props":{"label":"Messaging","variant":"ghost"},"style":{"flexDirection":"column"}},{"id":"nav-notif","type":"button","props":{"label":"Notifications","variant":"ghost"},"style":{"flexDirection":"column"}},{"id":"user-menu","type":"button","props":{"label":"Me","variant":"ghost"},"style":{"flexDirection":"column"}}]},{"id":"side","style":{"display":"flex","flexDirection":"column","padding":12,"gap":12,"width":"225px"},"nodes":[{"id":"profile-card","type":"card","style":{"padding":12},"nodes":[{"id":"avatar","type":"image","props":{"assetId":"photo-1","alt":"User Avatar"},"style":{"width":"60px","height":"60px","borderRadius":"50%"}},{"id":"name","type":"heading","props":{"text":"Mohammed Arif","level":3},"style":{"fontSize":14}},{"id":"title","type":"text","props":{"text":"Full Stack Developer"},"style":{"fontSize":12}}]},{"id":"menu-list","type":"card","style":{"padding":8},"nodes":[{"id":"item-saved","type":"button","props":{"label":"Saved items","variant":"ghost"},"style":{"width":"100%"}},{"id":"item-groups","type":"button","props":{"label":"Groups","variant":"ghost"},"style":{"width":"100%"}},{"id":"item-news","type":"button","props":{"label":"Newsletters","variant":"ghost"},"style":{"width":"100%"}},{"id":"item-events","type":"button","props":{"label":"Events","variant":"ghost"},"style":{"width":"100%"}}]}]},{"id":"main","style":{"display":"flex","flexDirection":"column","padding":12,"gap":12,"flex":1},"nodes":[{"id":"feed-tabs","type":"card","style":{"padding":0},"nodes":[{"id":"tab-you","type":"button","props":{"label":"For you","variant":"primary"}},{"id":"tab-network","type":"button","props":{"label":"Network","variant":"ghost"}}]},{"id":"post-box","type":"card","style":{"padding":12},"nodes":[{"id":"start-post","type":"input","props":{"placeholder":"Start a post","kind":"text"},"style":{"borderRadius":35}},{"id":"post-actions","type":"card","style":{"display":"flex","flexDirection":"row","gap":8},"nodes":[{"id":"act-video","type":"button","props":{"label":"Video","variant":"ghost"}},{"id":"act-photo","type":"button","props":{"label":"Photo","variant":"ghost"}},{"id":"act-article","type":"button","props":{"label":"Write article","variant":"ghost"}}]}]},{"id":"feed-item","type":"card","style":{"padding":12},"nodes":[{"id":"post-header","type":"card","style":{"display":"flex","flexDirection":"row","gap":8,"paddingBottom":8},"nodes":[{"id":"post-avatar","type":"image","props":{"assetId":"photo-1","alt":"Author"},"style":{"width":48,"height":48,"borderRadius":"50%"}},{"id":"post-info","type":"card","style":{"display":"flex","flexDirection":"column"},"nodes":[{"id":"post-name","type":"heading","props":{"text":"Mohammed Nadeem","level":4},"style":{"fontSize":14}},{"id":"post-sub","type":"text","props":{"text":"Software Engineer"},"style":{"fontSize":12}}]}]},{"id":"post-content","type":"text","props":{"text":"Debugging my one mistakes..."},"style":{"margin":"8px 0"}},{"id":"post-image","type":"image","props":{"assetId":"photo-1","alt":"Post content"},"style":{"width":"100%","borderRadius":4}},{"id":"post-stats","type":"card","style":{"display":"flex","flexDirection":"row","gap":16,"paddingTop":8},"nodes":[{"id":"like-btn","type":"button","props":{"label":"32","variant":"ghost"}},{"id":"comment-btn","type":"button","props":{"label":"1","variant":"ghost"}},{"id":"share-btn","type":"button","props":{"label":"Share","variant":"ghost"}}]}]}]},{"id":"updates","style":{"display":"flex","flexDirection":"column","padding":12,"gap":12,"width":"300px"},"nodes":[{"id":"news-card","type":"card","style":{"padding":12},"nodes":[{"id":"news-title","type":"heading","props":{"text":"LinkedIn News","level":3},"style":{"fontSize":16}},{"id":"news-item-1","type":"button","props":{"label":"The sports conversations...","variant":"ghost"}},{"id":"news-item-2","type":"button","props":{"label":"Here\'s what India talking...","variant":"ghost"}},{"id":"news-item-3","type":"button","props":{"label":"India\'s homebuyers are...","variant":"ghost"}},{"id":"show-more-news","type":"button","props":{"label":"Show more news","variant":"ghost"}}]},{"id":"puzzles-card","type":"card","style":{"padding":12},"nodes":[{"id":"puzzle-title","type":"heading","props":{"text":"Today\'s puzzles","level":3},"style":{"fontSize":16}},{"id":"puzz-1","type":"button","props":{"label":"Sumbreak #32","variant":"ghost"}},{"id":"puzz-2","type":"button","props":{"label":"Zip #642","variant":"ghost"}},{"id":"puzz-3","type":"button","props":{"label":"Wend #194","variant":"ghost"}},{"id":"show-more-puzzles","type":"button","props":{"label":"Show more","variant":"ghost"}}]}]}]}';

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

function collectComponents(list, out = []) {
  for (const item of list || []) {
    out.push(item);
    if (Array.isArray(item.children)) collectComponents(item.children, out);
  }
  return out;
}

// ============ 1. JSON Repair Unit Tests ============

test('extractAndRepairJSON recovers truncated objects/arrays mid-string and mid-property', () => {
  const midString = '{"name":"Feed","regions":[{"id":"header","nodes":[{"id":"h1","type":"heading","props":{"text":"Hello wor';
  const parsedStr = Repair.extractAndRepairJSON(midString);
  assert.equal(parsedStr.name, 'Feed');
  assert.equal(parsedStr.regions[0].nodes[0].props.text, 'Hello wor');

  const midProp = '{"name":"Feed","regions":[{"id":"header","nodes":[{"id":"h1","type":"text","props":{"text":"Done"},"style":';
  const parsedProp = Repair.extractAndRepairJSON(midProp);
  assert.equal(parsedProp.regions[0].nodes[0].id, 'h1');
  assert.equal(parsedProp.regions[0].nodes[0].props.text, 'Done');

  const midKey = '{"name":"Feed","regions":[{"id":"header","style":';
  const parsedKey = Repair.extractAndRepairJSON(midKey);
  assert.equal(parsedKey.regions[0].id, 'header');

  const midLiteral = '{"ok":true,"count":12,"flag":fal';
  const parsedLit = Repair.extractAndRepairJSON(midLiteral);
  assert.equal(parsedLit.ok, true);
  assert.equal(parsedLit.count, 12);
});

test('extractAndRepairJSON handles trailing commas, mismatched brackets, thinking blocks, prose, and fences', () => {
  const trailingCommas = '{"name":"App","items":[1,2,],}';
  assert.deepEqual(Repair.extractAndRepairJSON(trailingCommas), { name: 'App', items: [1, 2] });

  const mismatched = '{"regions":[{"id":"main","nodes":[{"id":"t1","type":"text"}}]}';
  const parsedMis = Repair.extractAndRepairJSON(mismatched);
  assert.equal(parsedMis.regions[0].nodes[0].id, 't1');

  const extraBrace = '{"name":"Test","screen":{"id":"s1","components":[]}}}';
  assert.deepEqual(Repair.extractAndRepairJSON(extraBrace), { name: 'Test', screen: { id: 's1', components: [] } });

  const fencedWithThought = [
    '<think>Analyzing regions and layout weights...</think>',
    '<thought>Checking props</thought>',
    'Here is the JSON output:',
    '```json',
    '{"name":"Cleaned","ok":true}',
    '```',
    'Let me know if you need changes.'
  ].join('\n');
  assert.deepEqual(Repair.extractAndRepairJSON(fencedWithThought), { name: 'Cleaned', ok: true });

  const partArray = [{ type: 'text', text: '<think>reasoning</think>\n{"name":"Parts"}' }];
  assert.deepEqual(Repair.extractAndRepairJSON(partArray), { name: 'Parts' });

  assert.throws(() => Repair.extractAndRepairJSON('No JSON object here at all'), /No JSON object found/);
});

// ============ 2. Self-Contained raw-cf-gen Replay Test ============

test('raw-cf-gen fixture replays cleanly into a valid 4-region responsive design with zero errors', () => {
  const crop = { x: 100, y: 200, width: 400, height: 300 };
  const plan = parseLayoutPlan(JSON.stringify({
    kind: 'interface',
    columns: 3,
    gridColumns: '1fr 2.4fr 1.2fr',
    layout: 'Header above three parallel columns',
    regions: [
      { id: 'header', row: 0, column: 0, description: 'Top navigation bar', minElements: 4 },
      { id: 'side', row: 1, column: 1, description: 'Profile sidebar and menu', minElements: 4 },
      { id: 'main', row: 1, column: 2, description: 'Feed tabs, post box, and post item', minElements: 5 },
      { id: 'updates', row: 1, column: 3, description: 'News and puzzles cards', minElements: 4 }
    ],
    assets: [{ id: 'photo-1', alt: 'Feed photo', crop }]
  }));

  const extracted = Repair.extractAndRepairJSON(RAW_CF_GEN_FIXTURE);
  const repaired = Repair.repairDetailedPayload(extracted, plan);

  const validRegions = new Map();
  const bestEffortRegions = new Map();
  const pageMeta = {};
  const nextIdRef = { value: 0 };
  const merged = mergeDetailedRegions(repaired, plan, imageDataUrl, validRegions, pageMeta, nextIdRef, bestEffortRegions);

  assert.equal(merged.ok, true);
  assert.equal(validRegions.size, 4);

  const assembled = assembleDetailedDesign(pageMeta, plan, validRegions);
  const design = sanitizeDesign(assembled, imageDataUrl, plan);

  const validation = Schema.validateDesign(design);
  assert.equal(validation.valid, true, 'Schema errors: ' + validation.errors.join('; '));
  assert.deepEqual(modelErrors(design, imageDataUrl, plan), []);

  const all = collectComponents(design.screen.components);
  for (const regionId of ['header', 'side', 'main', 'updates']) {
    assert.ok(all.some(c => c.region === regionId), `Missing region "${regionId}"`);
  }

  // Nested cards inside side, main, and updates are preserved (not pruned empty)
  const sideContainer = all.find(c => c.region === 'side');
  assert.equal(sideContainer.children.filter(c => c.type === 'card').length, 2);
  assert.equal(sideContainer.style.width, undefined, 'Grid slot should drop fixed width on region wrapper');

  const mainContainer = all.find(c => c.region === 'main');
  assert.equal(mainContainer.children.filter(c => c.type === 'card').length, 3);

  const updatesContainer = all.find(c => c.region === 'updates');
  assert.equal(updatesContainer.children.filter(c => c.type === 'card').length, 2);

  // Header CSS shorthands & icon normalization
  const headerContainer = all.find(c => c.region === 'header');
  assert.equal(headerContainer.style.paddingY, 8);
  assert.equal(headerContainer.style.paddingX, 24);
  assert.equal(headerContainer.style.justify, 'between');
  assert.equal(headerContainer.style.direction, 'row');
  assert.equal(headerContainer.style.alignItems, 'center');

  const searchInput = all.find(c => c.type === 'input' && c.props?.kind === 'search');
  assert.ok(searchInput);
  assert.equal(searchInput.style.flexGrow, 1);

  const icons = all.filter(c => c.type === 'icon');
  assert.ok(icons.length >= 1);
  for (const icon of icons) {
    assert.ok(Schema.ICON_NAMES.includes(icon.props.name), `Invalid icon name: ${icon.props.name}`);
  }
  assert.equal(icons[0].props.name, 'globe');

  // photo-1 crop attached
  const images = all.filter(c => c.type === 'image' && c.props?.assetId === 'photo-1');
  assert.ok(images.length >= 1);
  for (const img of images) {
    assert.deepEqual(img.props.crop, crop);
  }
});

// ============ 3. Normalizer Edge Cases ============

test('normalizeStyle handles widths, unit mismatches, borderRadius, gridColumns scaling, and colors', () => {
  const s1 = Repair.normalizeStyle({
    width: 225,
    height: '100%',
    lineHeight: '24px',
    borderRadius: '50%',
    gridColumns: '0.5fr 1fr',
    color: 'inherit',
    backgroundColor: '#112233ff',
    borderColor: 'white',
    margin: '12px'
  });
  assert.equal(s1.width, '225px');
  assert.equal(s1.height, undefined, 'height: 100% must be dropped rather than coerced to 100px');
  assert.equal(s1.lineHeight, undefined, 'lineHeight: 24px must be dropped rather than clamped to 3');
  assert.equal(s1.borderRadius, 500);
  assert.equal(s1.gridColumns, '1fr 2fr');
  assert.equal(s1.direction, 'grid');
  assert.equal(s1.color, undefined, 'CSS keyword inherit must be dropped');
  assert.equal(s1.backgroundColor, '#112233');
  assert.equal(s1.borderColor, '#ffffff');
  assert.equal(s1.margin, undefined);

  const s2 = Repair.normalizeStyle({
    width: 'auto',
    color: 'currentColor',
    backgroundColor: '#11223380',
    borderColor: 'rgb(10, 20, 30)',
    gridColumns: '225px 600px 300px'
  });
  assert.equal(s2.width, undefined);
  assert.equal(s2.color, undefined);
  assert.match(s2.backgroundColor, /^rgba\(17, 34, 51, 0\.5/);
  assert.equal(s2.borderColor, 'rgb(10, 20, 30)');
  assert.equal(Schema.validateComponent({ id: 'g', type: 'section', props: {}, style: s2, children: [] }).length, 0, `Invalid gridColumns: ${s2.gridColumns}`);
  assert.match(s2.gridColumns, /^([1-9]\d?(\.\d+)?fr)(\s+([1-9]\d?(\.\d+)?fr)){1,3}$/);

  const s3 = Repair.normalizeStyle({
    gridColumns: '1fr',
    borderColor: 'transparent',
    color: 'black'
  });
  assert.equal(s3.gridColumns, undefined);
  assert.equal(s3.borderColor, '');
  assert.equal(s3.color, '#000000');
});

test('normalizeDesignPayload enforces string limits, promotes leaf containers, resolves out-of-order parents, and compiles multi-column grids when plan is null', () => {
  const longSource = 's'.repeat(300);
  const longHeading = 'H'.repeat(250);
  const longButton = 'B'.repeat(120);

  const raw = {
    name: 'Community Feed',
    regions: [
      {
        id: 'header',
        nodes: [
          { id: 'brand', parent: 'bar', type: 'h1', props: { text: longHeading }, source: longSource },
          { id: 'bar', type: 'navbar', style: { direction: 'row', responsive: 'keep' } },
          { id: 'cta', parent: 'bar', type: 'card', props: { label: longButton } }
        ]
      },
      {
        id: 'side',
        nodes: [
          { id: 'side-title', type: 'section', props: { text: 'Profile Summary' } }
        ]
      },
      {
        id: 'main',
        nodes: [
          { id: 'feed-text', type: 'card', props: { text: 'Main feed body' } }
        ]
      },
      {
        id: 'updates',
        nodes: [
          { id: 'news-heading', type: 'text', props: { text: 'Latest news' } }
        ]
      }
    ]
  };

  const design = Repair.normalizeDesignPayload(raw, null);
  assert.equal(Schema.validateDesign(design).valid, true);

  const all = collectComponents(design.screen.components);

  // Out-of-order parent resolution placed `brand` inside `bar`
  const bar = all.find(c => c.style?.direction === 'row' && c.style?.responsive === 'keep');
  assert.ok(bar);
  assert.equal(bar.type, 'section');
  assert.equal(bar.children.length, 2);

  // String truncation
  const brand = bar.children.find(c => c.type === 'heading');
  assert.equal(brand.props.text.length, 200);
  assert.equal(brand.source.length, 240);

  // Leaf-container promotion (`card` with `label` -> `button`; `section` with `text` -> `text`)
  const cta = bar.children.find(c => c.type === 'button');
  assert.ok(cta);
  assert.equal(cta.props.label.length, 80);

  const sideLeaf = all.find(c => c.props?.text === 'Profile Summary');
  assert.equal(sideLeaf.type, 'text');

  // Multi-column grid compilation when plan is null
  const gridRow = all.find(c => c.style?.direction === 'grid');
  assert.ok(gridRow, 'Expected multi-column grid container when plan is null');
  assert.equal(gridRow.children.length, 3);
  assert.match(gridRow.style.gridColumns, /^([1-9]\d?(\.\d+)?fr)(\s+([1-9]\d?(\.\d+)?fr)){1,3}$/);
});

// ============ 4. Cloudflare Pipeline HTTP Tests ============

const cfEnv = {
  CLOUDFLARE_ACCOUNT_ID: 'b'.repeat(32),
  CLOUDFLARE_API_TOKEN: 'test-cf-token',
  GROQ_API_KEY: 'test-groq-key',
  CLOUDFLARE_GROQ_FALLBACK: 'false'
};

test('Cloudflare pipeline generates valid design from raw-cf-gen fixture with no Groq fallback', async t => {
  const url = await listen(t, createServer(cfEnv));
  const original = global.fetch;
  const routes = [];
  let stage = 0;

  const plan = {
    kind: 'interface',
    columns: 3,
    gridColumns: '1fr 2.4fr 1.2fr',
    layout: 'Header above three columns',
    regions: [
      { id: 'header', row: 0, column: 0, description: 'Top bar', minElements: 4 },
      { id: 'side', row: 1, column: 1, description: 'Sidebar', minElements: 4 },
      { id: 'main', row: 1, column: 2, description: 'Main feed', minElements: 5 },
      { id: 'updates', row: 1, column: 3, description: 'Updates', minElements: 4 }
    ],
    assets: [{ id: 'photo-1', alt: 'Feed photo', box_2d: [200, 100, 500, 500] }]
  };

  t.mock.method(global, 'fetch', async (address, options) => {
    if (address.startsWith(url)) return original(address, options);
    routes.push(new URL(address).hostname);
    stage += 1;
    const content = stage === 1 ? JSON.stringify(plan) : RAW_CF_GEN_FIXTURE;
    return Response.json({ choices: [{ message: { content } }] });
  });

  const response = await post(url, { imageDataUrl, detailed: true });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.routedVia, 'cloudflare');
  assert.equal(Schema.validateDesign(result.design).valid, true);
  assert.deepEqual(routes, ['api.cloudflare.com', 'api.cloudflare.com']);
  assert.ok(!routes.includes('api.groq.com'));
  const all = collectComponents(result.design.screen.components);
  assert.ok(all.some(c => c.type === 'image' && c.props?.assetId === 'photo-1' && c.props?.crop));
});

test('Cloudflare Stage 1 retries malformed layout map JSON once on the same model and succeeds', async t => {
  const url = await listen(t, createServer(cfEnv));
  const original = global.fetch;
  let calls = 0;

  const validPlan = {
    kind: 'interface',
    columns: 1,
    gridColumns: '1fr',
    layout: 'Single column layout',
    regions: [{ id: 'main', row: 0, column: 0, description: 'Main card', minElements: 2 }],
    assets: []
  };

  t.mock.method(global, 'fetch', async (address, options) => {
    if (address.startsWith(url)) return original(address, options);
    calls += 1;
    if (calls === 1) {
      return Response.json({ choices: [{ message: { content: 'Not valid layout JSON at all' } }] });
    }
    if (calls === 2) {
      return Response.json({ choices: [{ message: { content: JSON.stringify(validPlan) } }] });
    }
    return Response.json({
      choices: [{
        message: {
          content: JSON.stringify({
            name: 'Recovered Page',
            regions: [{
              id: 'main',
              nodes: [
                { id: 'h1', type: 'heading', props: { text: 'Welcome', level: 1 } },
                { id: 't1', type: 'text', props: { text: 'Ready to edit' } }
              ]
            }]
          })
        }
      }]
    });
  });

  const response = await post(url, { imageDataUrl, detailed: true });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(calls, 3);
  assert.equal(Schema.validateDesign(result.design).valid, true);
  assert.match(result.warnings.join(' '), /Layout map was repaired on retry/);
});

test('Cloudflare repair targets only asset region when missingAssets remain and salvages extra assets on final attempt', async t => {
  const url = await listen(t, createServer(cfEnv));
  const original = global.fetch;
  const stage2Prompts = [];
  let calls = 0;

  const plan = {
    kind: 'interface',
    columns: 2,
    gridColumns: '1fr 2fr',
    layout: 'Sidebar and feed',
    regions: [
      { id: 'side', row: 0, column: 1, description: 'Profile sidebar', minElements: 2 },
      { id: 'main', row: 0, column: 2, description: 'Main feed post with photo', minElements: 2 }
    ],
    assets: [
      { id: 'photo-1', alt: 'Post photograph', box_2d: [150, 350, 550, 850] },
      { id: 'photo-2', alt: 'Extra banner photo', box_2d: [600, 350, 850, 850] }
    ]
  };

  const regionPayloadWithPhoto1Only = {
    name: 'Feed View',
    regions: [
      {
        id: 'side',
        nodes: [
          { id: 's-h', type: 'heading', props: { text: 'Profile', level: 2 } },
          { id: 's-b', type: 'button', props: { label: 'Edit', variant: 'ghost' } }
        ]
      },
      {
        id: 'main',
        nodes: [
          { id: 'm-t', type: 'text', props: { text: 'Hello community' } },
          { id: 'm-i', type: 'image', props: { assetId: 'photo-1', alt: 'Post photograph' } }
        ]
      }
    ]
  };

  t.mock.method(global, 'fetch', async (address, options) => {
    if (address.startsWith(url)) return original(address, options);
    calls += 1;
    const reqBody = JSON.parse(options.body);
    if (calls === 1) {
      return Response.json({ choices: [{ message: { content: JSON.stringify(plan) } }] });
    }
    stage2Prompts.push(reqBody.messages[1]?.content?.[0]?.text || '');
    return Response.json({ choices: [{ message: { content: JSON.stringify(regionPayloadWithPhoto1Only) } }] });
  });

  const response = await post(url, { imageDataUrl, detailed: true });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(calls, 3);
  assert.equal(stage2Prompts.length, 2);

  // Repair prompt on attempt 2 must not contradict itself by listing `main` in both target and retained lists
  const repairPrompt = stage2Prompts[1];
  const generateLine = repairPrompt.match(/Generate ONLY these region\(s\): ([^\n]+)/)?.[1] || '';
  const retainedLine = repairPrompt.match(/Already validated and retained \(do not repeat\): ([^\n]+)/)?.[1] || '';
  assert.match(generateLine, /\bmain\b/);
  assert.doesNotMatch(retainedLine, /\bmain\b/);
  assert.match(retainedLine, /\bside\b/);

  assert.equal(Schema.validateDesign(result.design).valid, true);
  assert.match(result.warnings.join(' '), /salvage/i);
});

test('single-pass mode (detailed: false) converts inline box_2d on image to props.crop and deletes box_2d', async t => {
  const url = await listen(t, createServer(cfEnv));
  const original = global.fetch;

  t.mock.method(global, 'fetch', async (address, options) => {
    if (address.startsWith(url)) return original(address, options);
    return Response.json({
      choices: [{
        message: {
          content: JSON.stringify({
            meta: { name: 'Single Pass Feed', schemaVersion: '1.0' },
            screen: {
              id: 's1',
              components: [{
                id: 'feed',
                type: 'section',
                props: {},
                style: { direction: 'column', gap: 12 },
                source: 'main feed',
                children: [
                  { id: 'h1', type: 'heading', props: { text: 'Feed', level: 2 }, style: {}, source: 'top' },
                  { id: 'img1', type: 'image', props: { src: '', alt: 'Post photo', box_2d: [120, 220, 420, 720] }, style: {}, source: 'center photo' }
                ]
              }]
            }
          })
        }
      }]
    });
  });

  const response = await post(url, { imageDataUrl, detailed: false });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(Schema.validateDesign(result.design).valid, true);
  const img = Schema.findComponent(result.design, 'img1')?.component;
  assert.ok(img);
  assert.deepEqual(img.props.crop, { x: 220, y: 120, width: 500, height: 300 });
  assert.equal('box_2d' in img.props, false);
});

// ============ 5. Renderer / CSS / Editor Contract Tests ============

test('public/design.css enforces card background, tablet/mobile @container breakpoints, and keep-row wrapping', () => {
  const css = fs.readFileSync(path.join(__dirname, '../public/design.css'), 'utf8');
  assert.match(css, /\.sc-card\s*\{[^}]*background:\s*#ffffff/i);
  assert.match(css, /@container\s*\(max-width:\s*820px\)[\s\S]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /@container\s*\(max-width:\s*560px\)[\s\S]*\.sc-stack\[data-direction="row"\]\[data-responsive="keep"\]\s*\{[^}]*flex-wrap:\s*wrap/);
});

test('src/editor.js includes Tablet 768px preset, non-blocking inspector input, export frame, and crop white-fill/step-down', () => {
  const editorSrc = fs.readFileSync(path.join(__dirname, '../src/editor.js'), 'utf8');
  assert.match(editorSrc, /data-width="768"[^>]*>Tablet</);
  assert.match(editorSrc, /addEventListener\('input',\s*\(\)\s*=>\s*applyField\(false\)\)/);
  assert.match(editorSrc, /addEventListener\('change',\s*\(\)\s*=>\s*applyField\(true\)\)/);
  assert.match(editorSrc, /\.sc-export-frame/);
  assert.match(editorSrc, /embedImageCrops[\s\S]*?\[720,\s*480,\s*320\][\s\S]*?ctx\.fillStyle\s*=\s*'#ffffff'[\s\S]*?ctx\.fillRect/);
});

test('src/renderer.js maps button textAlign to justifyContent and sets responsive grid variables', () => {
  function makeMockDoc() {
    function makeEl(tag) {
      const styleProps = {};
      const style = new Proxy(styleProps, {
        set(target, prop, val) { target[prop] = val; return true; },
        get(target, prop) {
          if (prop === 'setProperty') return (k, v) => { target[k] = v; };
          return target[prop];
        }
      });
      const el = {
        tagName: tag.toUpperCase(),
        dataset: {},
        style,
        children: [],
        className: '',
        classList: { add(...cls) { el.className = [el.className, ...cls].filter(Boolean).join(' '); } },
        setAttribute() {},
        addEventListener() {},
        append(...nodes) { el.children.push(...nodes); },
        replaceChildren(...nodes) { el.children = [...nodes]; }
      };
      return el;
    }
    return {
      createElement: makeEl,
      createElementNS: (_ns, tag) => makeEl(tag),
      createTextNode: text => ({ nodeType: 3, textContent: text })
    };
  }

  const renderer = Renderer.makeRenderer(makeMockDoc());
  const container = { children: [], replaceChildren(...nodes) { this.children = [...nodes]; } };
  const design = Schema.createDesign('Button Align');
  design.screen.components = [
    Schema.createComponent('section', {
      id: 'grid-sec',
      style: { direction: 'grid', gridColumns: '1fr 2fr', responsive: 'stack' },
      children: [
        Schema.createComponent('button', { id: 'b-left', props: { label: 'Saved' }, style: { textAlign: 'left' } }),
        Schema.createComponent('button', { id: 'b-center', props: { label: 'Center' }, style: { textAlign: 'center' } }),
        Schema.createComponent('button', { id: 'b-right', props: { label: 'Right' }, style: { textAlign: 'right' } })
      ]
    })
  ];

  renderer.renderPage(design, container);
  const page = container.children[0];
  const grid = page.children[0];
  assert.equal(grid.style['--sc-columns'], 'minmax(0, 1fr) minmax(0, 2fr)');
  assert.equal(grid.children[0].style.justifyContent, 'flex-start');
  assert.equal(grid.children[1].style.justifyContent, 'center');
  assert.equal(grid.children[2].style.justifyContent, 'flex-end');
});

// ============ 6. Gate 1 & Gate 2 Regression Tests ============

test('extractAndRepairJSON repairs missing closing quote on object key while preserving colons in string values', () => {
  assert.deepEqual(
    Repair.extractAndRepairJSON('{"style":{"direction":"row","gap:4"}}'),
    { style: { direction: 'row', gap: 4 } }
  );

  assert.deepEqual(
    Repair.extractAndRepairJSON('{"time":"10:30","url":"https://a.com:8080"}'),
    { time: '10:30', url: 'https://a.com:8080' }
  );
});

test('extractAndRepairJSON recovers JSON after unclosed <think> or leading prose containing braces', () => {
  assert.deepEqual(
    Repair.extractAndRepairJSON('<think>Consider {a:1}\n{"name":"ok"}'),
    { name: 'ok' }
  );

  assert.deepEqual(
    Repair.extractAndRepairJSON('Here is the design using {id, type} nodes:\n{"meta":{"name":"Ok"},"screen":{"id":"s1","components":[]}}'),
    { meta: { name: 'Ok' }, screen: { id: 's1', components: [] } }
  );
});

test('normalizeDesignPayload maps unknown component types deterministically to valid Schema.TYPES', () => {
  const raw = {
    meta: { name: 'Fallback Types', schemaVersion: '1.0' },
    screen: {
      id: 's1',
      components: [
        {
          id: 'root',
          type: 'section',
          props: {},
          style: {},
          children: [
            { id: 'u1', type: 'video', props: { alt: 'Demo video' }, style: {} },
            { id: 'u2', type: 'custom-widget', props: { text: 'Widget text' }, style: {} },
            { id: 'u3', type: 'progress', props: { value: 60 }, style: {} }
          ]
        }
      ]
    }
  };

  const normalized = Repair.normalizeDesignPayload(raw, null);
  const validation = Schema.validateDesign(normalized);
  assert.equal(validation.valid, true, 'Validation errors: ' + validation.errors.join('; '));
  assert.deepEqual(validation.errors, []);

  for (const id of ['u1', 'u2', 'u3']) {
    const comp = Schema.findComponent(normalized, id)?.component;
    assert.ok(comp, `Missing component ${id}`);
    assert.ok(Object.hasOwn(Schema.TYPES, comp.type), `Component ${id} has invalid type ${comp.type}`);
  }
});

test('POST /api/generate handles OpenAI content-part array in choices[0].message.content', async t => {
  const url = await listen(t, createServer(cfEnv));
  const original = global.fetch;

  const validSinglePass = {
    meta: { name: 'Array Content Design', schemaVersion: '1.0' },
    screen: {
      id: 's1',
      components: [{
        id: 'sec',
        type: 'section',
        props: {},
        style: { direction: 'column', gap: 10 },
        source: 'page root',
        children: [
          { id: 'h1', type: 'heading', props: { text: 'Array Response', level: 1 }, style: {}, source: 'top' }
        ]
      }]
    }
  };

  t.mock.method(global, 'fetch', async (address, options) => {
    if (address.startsWith(url)) return original(address, options);
    return Response.json({
      choices: [{
        message: {
          content: [{ type: 'text', text: JSON.stringify(validSinglePass) }]
        }
      }]
    });
  });

  const response = await post(url, { imageDataUrl, detailed: false });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(Schema.validateDesign(result.design).valid, true);
  assert.equal(result.design.meta.name, 'Array Content Design');
});
