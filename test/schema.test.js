/**
 * Unit tests for schema.js
 * Run with: node test/schema.test.js
 */
const Schema = require('../src/schema.js');

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) {
    console.log('✓', msg);
    passed++;
  } else {
    console.error('✗', msg);
    failed++;
  }
}

function assertEqual(actual, expected, msg) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) {
    console.log('✓', msg);
    passed++;
  } else {
    console.error('✗', msg);
    console.error('  Expected:', JSON.stringify(expected));
    console.error('  Actual:  ', JSON.stringify(actual));
    failed++;
  }
}

console.log('\n=== Schema Tests ===\n');

// createDesign
const design = Schema.createDesign('Test');
assert(design.meta.name === 'Test', 'createDesign sets name');
assert(design.meta.schemaVersion === '1.0', 'createDesign sets schemaVersion');
assert(Array.isArray(design.screen.components), 'createDesign has components array');

// createComponent
const heading = Schema.createComponent('heading', { props: { text: 'Hello', level: 1 } });
assert(heading.type === 'heading', 'createComponent type');
assert(heading.props.text === 'Hello', 'createComponent props');
assert(heading.props.level === 1, 'createComponent level');
assert(heading.id.startsWith('c'), 'createComponent generates id');

// isContainer
assert(Schema.isContainer('section') === true, 'section is container');
assert(Schema.isContainer('card') === true, 'card is container');
assert(Schema.isContainer('heading') === false, 'heading is not container');
assert(Schema.isContainer('button') === false, 'button is not container');

// validateDesign - valid
const validDesign = Schema.createDesign('Valid');
validDesign.screen.components = [Schema.createComponent('heading', { props: { text: 'Test' } })];
const val1 = Schema.validateDesign(validDesign);
assert(val1.valid === true, 'validateDesign accepts valid design');
assert(val1.errors.length === 0, 'validateDesign no errors for valid');

// validateDesign - missing meta
const noMeta = { screen: { components: [] } };
const val2 = Schema.validateDesign(noMeta);
assert(val2.valid === false, 'validateDesign rejects missing meta');

// validateDesign - unknown type
const badType = Schema.createDesign('Bad');
badType.screen.components = [{ id: 'x', type: 'unknown', props: {} }];
const val3 = Schema.validateDesign(badType);
assert(val3.valid === false, 'validateDesign rejects unknown type');
assert(val3.errors.some(e => e.includes('unknown type')), 'validateDesign error mentions unknown type');

// validateDesign - heading missing required text
const noText = Schema.createDesign('NoText');
noText.screen.components = [Schema.createComponent('heading', { props: {} })];
noText.screen.components[0].props.text = undefined;
const val4 = Schema.validateDesign(noText);
assert(val4.valid === false, 'validateDesign rejects missing required prop');

// validateDesign - duplicate ids
const dup = Schema.createDesign('Dup');
const c1 = Schema.createComponent('heading', { id: 'same-id', props: { text: 'A' } });
const c2 = Schema.createComponent('text', { id: 'same-id', props: { text: 'B' } });
dup.screen.components = [c1, c2];
const val5 = Schema.validateDesign(dup);
assert(val5.valid === false, 'validateDesign rejects duplicate ids');
assert(val5.errors.some(e => e.includes('duplicate id')), 'validateDesign error mentions duplicate id');

// validateComponent - color validation
const badColor = Schema.createComponent('heading', { props: { text: 'X' }, style: { color: 'not-a-color' } });
const val6 = Schema.validateComponent(badColor, 'test');
assert(val6.some(e => e.includes('not a valid color')), 'validateComponent rejects bad color');

// validateComponent - src validation
const badSrc = Schema.createComponent('image', { props: { src: 'not-a-url' } });
const val7 = Schema.validateComponent(badSrc, 'test');
assert(val7.some(e => e.includes('not a valid image source')), 'validateComponent rejects bad src');

// findComponent
const findDesign = Schema.createDesign('Find');
const sec = Schema.createComponent('section', { id: 'sec-1' });
sec.children = [Schema.createComponent('heading', { id: 'head-1', props: { text: 'Title' } })];
findDesign.screen.components = [sec];
const found = Schema.findComponent(findDesign, 'head-1');
assert(found !== null, 'findComponent finds nested');
assert(found.component.id === 'head-1', 'findComponent returns correct component');
assert(found.parent.id === 'sec-1', 'findComponent returns parent');
assert(found.index === 0, 'findComponent returns index');

// findComponent - not found
const notFound = Schema.findComponent(findDesign, 'nope');
assert(notFound === null, 'findComponent returns null for missing');

// deepClone
const orig = { a: { b: 1 } };
const clone = Schema.deepClone(orig);
clone.a.b = 2;
assert(orig.a.b === 1, 'deepClone does not mutate original');

// TYPES registry
assert(Schema.TYPES.heading !== undefined, 'TYPES has heading');
assert(Schema.TYPES.button !== undefined, 'TYPES has button');
assert(Schema.TYPES.section !== undefined, 'TYPES has section');

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
