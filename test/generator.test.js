const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { test } = require('node:test');
const { createServer } = require('../server.js');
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
  const response = await post(url, { imageDataUrl, prompt: 'Make the event registration page' });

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
  const response = await post(url, { imageDataUrl });
  assert.equal(response.status, 422);
  assert.equal(calls, 2);
  assert.match((await response.json()).error, /try generating again/);
});
