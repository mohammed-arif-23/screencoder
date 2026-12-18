/**
 * Test the mock generator and validation
 */
const Schema = require('../src/schema.js');

// Test pickTemplate logic (copied from server.js)
const MOCK_TEMPLATES = [
  { keywords: ['event', 'register'], build: () => ({ meta: { name: 'Event' }, screen: { components: [] } }) },
  { keywords: ['landing', 'hero'], build: () => ({ meta: { name: 'Landing' }, screen: { components: [] } }) },
  { keywords: ['dashboard'], build: () => ({ meta: { name: 'Dashboard' }, screen: { components: [] } }) },
  { keywords: ['blog', 'article'], build: () => ({ meta: { name: 'Blog' }, screen: { components: [] } }) }
];

function pickTemplate(prompt) {
  const lower = (prompt || '').toLowerCase();
  for (const t of MOCK_TEMPLATES) {
    if (t.keywords.some(k => lower.includes(k))) return t.build();
  }
  return MOCK_TEMPLATES[1].build();
}

console.log('\n=== Generator Tests ===\n');

let passed = 0, failed = 0;
function assert(cond, msg) {
  if (cond) { console.log('✓', msg); passed++; }
  else { console.error('✗', msg); failed++; }
}

// pickTemplate
assert(JSON.stringify(pickTemplate('event registration')).includes('Event'), 'picks event template');
assert(JSON.stringify(pickTemplate('landing page')).includes('Landing'), 'picks landing template');
assert(JSON.stringify(pickTemplate('dashboard analytics')).includes('Dashboard'), 'picks dashboard template');
assert(JSON.stringify(pickTemplate('blog post')).includes('Blog'), 'picks blog template');
assert(JSON.stringify(pickTemplate('random unknown')).includes('Landing'), 'falls back to landing');

// validate generated designs
const templates = ['event registration', 'landing page', 'dashboard metrics', 'blog article'];
templates.forEach(prompt => {
  const design = pickTemplate(prompt);
  const val = Schema.validateDesign(design);
  assert(val.valid, `generated "${prompt}" is valid`);
  if (!val.valid) console.error('  Errors:', val.errors);
});

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
