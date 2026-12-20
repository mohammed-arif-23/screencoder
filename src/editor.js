(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./schema.js'), require('./renderer.js'), require('./demo.js'));
  } else {
    root.ScreenEditor = factory(root.ScreenSchema, root.ScreenRenderer, root.ScreenDemo);
  }
})(globalThis, function (schema, renderer, demo) {
  const storageKey = 'sc-design';
  const imageTypes = ['image/png', 'image/jpeg', 'image/webp'];

  function createEditor(root) {
    root.innerHTML = `
      <div class="workspace">
        <header class="topbar">
          <div class="brand"><span class="brand-mark" aria-hidden="true">✦</span>
            <div><h1>DesignCraft AI</h1><span>ScreenCoder Studio</span></div>
          </div>
          <div class="project-title">
            <strong id="project-name"></strong><span id="project-state"></span>
          </div>
          <div class="actions">
            <button data-action="new">New</button>
            <button data-action="reopen">Reopen saved</button>
            <button class="primary" data-action="save">Save design</button>
          </div>
        </header>

        <div class="studio">
          <aside class="sidebar" aria-label="Sketch and layers">
            <section class="panel sketch-panel">
              <h2>Sketch input</h2>
              <div class="sketch"><img id="sketch-image" alt="Source sketch"><span id="sketch-caption"></span></div>
              <div class="actions sketch-actions">
                <button data-action="upload">Upload sketch</button>
                <button data-action="sample">Use sample</button>
              </div>
              <input id="sketch-file" type="file" accept="image/png,image/jpeg,image/webp" hidden>
              <label for="prompt">Draft brief</label>
              <textarea id="prompt" rows="3" maxlength="4000">Rebuild the reference as an editable, responsive interface. Preserve its visible layout, content and visual hierarchy.</textarea>
              <label class="field-toggle"><input id="detailed-mode" type="checkbox"> Detailed layout pass (dense screenshots)</label>
              <button class="primary full" data-action="generate">Generate draft</button>
              <details class="image-analysis">
                <summary>Analyze image</summary>
                <label for="image-question">Question (optional)</label>
                <textarea id="image-question" rows="2" maxlength="4000" placeholder="Ask about anything visible in the image"></textarea>
                <button class="full" data-action="analyze">Analyze</button>
                <p id="analysis-result" role="status"></p>
              </details>
            </section>

            <section class="panel">
              <h2>Layers</h2>
              <div id="layers"></div>
              <form id="add-component" class="add-component">
                <select aria-label="Component type" name="type"></select>
                <button type="submit">Add</button>
              </form>
            </section>
          </aside>

          <main class="workbench">
            <div class="canvas-tools">
              <div class="segmented" role="group" aria-label="Canvas mode">
                <button data-mode="edit" aria-pressed="true">Edit</button>
                <button data-mode="preview" aria-pressed="false">Preview</button>
              </div>
              <div class="width-tools" role="group" aria-label="Preview width">
                <div class="segmented">
                  <button data-width="900" aria-pressed="true">Desktop</button>
                  <button data-width="375" aria-pressed="false">Mobile</button>
                </div>
                <label class="width-value"><input aria-label="Preview width in pixels" type="number" min="280" max="1440" value="900"> px</label>
              </div>
            </div>
            <div class="stage" id="stage">
              <div id="frame-label" class="frame-label"></div>
              <div id="frame" class="frame"></div>
            </div>
            <p class="status" id="status" role="status"></p>
          </main>

          <aside class="inspector panel" aria-label="Component properties">
            <h2>Inspector</h2>
            <div id="properties"></div>
            <div class="file-actions actions">
              <button data-action="import">Import JSON</button>
              <button data-action="export">Export JSON</button>
              <button class="primary full" data-action="export-html">Export HTML / CSS</button>
              <input id="design-file" type="file" accept=".json,application/json" hidden>
            </div>
          </aside>
        </div>
      </div>
    `;

    const get = selector => root.querySelector(selector);
    const frame = get('#frame');
    const stage = get('#stage');
    const layers = get('#layers');
    const properties = get('#properties');
    const status = get('#status');
    const widthInput = get('.width-value input');
    const sketchImage = get('#sketch-image');
    const sketchCaption = get('#sketch-caption');
    const generateButton = get('[data-action="generate"]');
    const analyzeButton = get('[data-action="analyze"]');
    const analysisResult = get('#analysis-result');
    const sketchFileInput = get('#sketch-file');
    const jsonFileInput = get('#design-file');
    const componentPicker = get('#add-component select');
    const render = renderer.makeRenderer(document);

    let design = demo.createEventDesign();
    let selectedId = null;
    let width = 900;
    let mode = 'edit';
    let dirty = false;
    let revision = 0;
    let sketchFile = null;
    let sketchObjectUrl = null;
    let sketchRevision = 0;
    let generating = false;
    let analyzing = false;

    for (const [type, def] of Object.entries(schema.TYPES)) {
      componentPicker.add(new Option(def.label, type));
    }

    function notify(message, error = false) {
      status.textContent = message;
      status.dataset.error = String(error);
    }

    function readSaved() {
      const json = localStorage.getItem(storageKey);
      return json ? parseDesign(json) : null;
    }

    function parseDesign(json) {
      const parsed = JSON.parse(json);
      const result = schema.validateDesign(parsed);
      if (!result.valid) throw new Error(result.errors[0]);
      return parsed;
    }

    function updateProject() {
      get('#project-name').textContent = design.meta.name;
      get('#project-state').textContent = dirty ? 'Unsaved changes' : '';
      get('#frame-label').textContent = design.meta.name + ' · ' + width + ' px';
    }

    function save() {
      try {
        const savedAt = new Date().toISOString();
        localStorage.setItem(storageKey, JSON.stringify({
          ...design, meta: { ...design.meta, updatedAt: savedAt }
        }));
        design.meta.updatedAt = savedAt;
        dirty = false;
        updateProject();
        notify('Design saved in this browser.');
      } catch {
        notify('Browser storage is unavailable. Export JSON to keep a copy.', true);
      }
    }

    function replaceDesign(next, modified = true) {
      design = next;
      selectedId = null;
      dirty = modified;
      revision += 1;
      refresh();
    }

    function changed() {
      dirty = true;
      revision += 1;
      refresh();
    }

    function mayReplace() {
      return !dirty || window.confirm('Replace the current unsaved design?');
    }

    function labelFor(component) {
      if (component.type === 'card') {
        const heading = component.children?.find(child => child.type === 'heading');
        if (heading?.props?.text) return heading.props.text;
      }
      return component.props?.text || component.props?.label || component.props?.alt || component.props?.placeholder || component.props?.name ||
        schema.TYPES[component.type].label;
    }

    function fitFrame() {
      const available = stage.clientWidth - 32;
      // Keep desktop layout widths intact while fitting the canvas into the workspace.
      frame.style.zoom = String(Math.min(1, Math.max(0.25, available / width)));
    }

    function renderCanvas() {
      frame.style.width = width + 'px';
      frame.dataset.mode = mode;
      render.renderPage(design, frame);
      for (const element of frame.querySelectorAll('[data-sc-id]')) {
        element.classList.toggle('selected', mode === 'edit' && element.dataset.scId === selectedId);
      }
      fitFrame();
    }

    function select(id, focusSource) {
      selectedId = id;
      renderCanvas();
      renderLayers();
      renderInspector();
      if (focusSource === 'layer') {
        Array.from(layers.querySelectorAll('button')).find(button => button.dataset.id === id)?.focus();
      }
      if (focusSource === 'canvas') {
        Array.from(frame.querySelectorAll('[data-sc-id]')).find(element => element.dataset.scId === id)?.focus();
      }
    }

    function renderLayers() {
      layers.replaceChildren();
      function renderList(components, parent) {
        const list = document.createElement('ul');
        for (const component of components) {
          const item = document.createElement('li');
          const button = document.createElement('button');
          const icon = document.createElement('span');
          const label = document.createElement('span');
          button.type = 'button';
          button.dataset.id = component.id;
          button.setAttribute('aria-pressed', String(selectedId === component.id));
          icon.className = 'layer-icon';
          icon.setAttribute('aria-hidden', 'true');
          icon.textContent = { section: '▤', card: '▣', heading: 'H', text: '≡', button: '▰', image: '▧', input: '⌕', icon: '✦', divider: '—' }[component.type];
          label.textContent = labelFor(component);
          button.append(icon, label);
          button.addEventListener('click', () => {
            setMode('edit');
            select(component.id, 'layer');
          });
          item.append(button);
          if (component.children?.length) renderList(component.children, item);
          list.append(item);
        }
        parent.append(list);
      }
      renderList(design.screen.components, layers);
    }

    function selected() {
      return selectedId ? schema.findComponent(design, selectedId) : null;
    }

    function siblings(selection) {
      return selection.parent?.children || design.screen.components;
    }

    function move(offset) {
      const selection = selected();
      const list = siblings(selection);
      const next = selection.index + offset;
      if (next < 0 || next >= list.length) return;
      list.splice(selection.index, 1);
      list.splice(next, 0, selection.component);
      changed();
      get(`[data-move="${offset}"]:not(:disabled)`)?.focus();
    }

    function renderInspector() {
      properties.replaceChildren();
      const selection = selected();
      if (!selection) {
        const hint = document.createElement('p');
        hint.className = 'hint';
        hint.textContent = 'Select a component on the canvas or in Layers.';
        properties.append(hint);
        return;
      }
      const { component } = selection;
      const title = document.createElement('h3');
      title.textContent = schema.TYPES[component.type].label;
      properties.append(title);
      if (component.source) {
        const trace = document.createElement('p');
        trace.className = 'trace';
        trace.textContent = 'Sketch: ' + component.source;
        properties.append(trace);
      }

      const fields = document.createElement('div');
      fields.className = 'fields';
      for (const [key, spec] of Object.entries(schema.TYPES[component.type].props)) {
        if (key === 'crop' || key === 'assetId') continue;
        const labels = { level: 'Heading level', label: 'Button label', src: 'Image URL', alt: 'Image description' };
        addField(fields, component, 'props', key, labels[key] || key[0].toUpperCase() + key.slice(1), spec);
      }
      const styleFields = [
        ['color', 'Text colour', { placeholder: '#15352c' }],
        ['backgroundColor', 'Background', { placeholder: '#e9efe7' }],
        ['fontSize', 'Font size (px)', { type: 'number', min: 8, max: 120 }],
        ['fontWeight', 'Font weight', { type: 'number', min: 100, max: 900 }],
        ['padding', 'Padding (px)', { type: 'number', min: 0, max: 200 }],
        ['borderRadius', 'Corner radius (px)', schema.STYLE_SPECS.borderRadius],
        ['width', 'Width', { placeholder: '240px or 100%' }],
        ['height', 'Height (px)', schema.STYLE_SPECS.height],
        ['minHeight', 'Minimum height (px)', schema.STYLE_SPECS.minHeight],
        ['paddingX', 'Horizontal padding (px)', schema.STYLE_SPECS.paddingX],
        ['paddingY', 'Vertical padding (px)', schema.STYLE_SPECS.paddingY],
        ['borderColor', 'Border colour', { placeholder: '#dce2db' }],
        ['borderWidth', 'Border width (px)', schema.STYLE_SPECS.borderWidth],
        ['flexGrow', 'Flex grow', schema.STYLE_SPECS.flexGrow],
        ['textAlign', 'Text alignment', schema.STYLE_SPECS.textAlign],
        ['lineHeight', 'Line height', schema.STYLE_SPECS.lineHeight]
      ];
      if (schema.isContainer(component.type)) {
        styleFields.push(
          ['direction', 'Layout', schema.STYLE_SPECS.direction],
          ['gridColumns', 'Grid columns', { placeholder: '1fr 2.5fr 1.4fr' }],
          ['alignment', 'Alignment', { enum: ['left', 'center', 'right'] }],
          ['alignItems', 'Item alignment', schema.STYLE_SPECS.alignItems],
          ['justify', 'Distribution', schema.STYLE_SPECS.justify],
          ['responsive', 'Mobile layout', schema.STYLE_SPECS.responsive],
          ['gap', 'Gap (px)', { type: 'number', min: 0, max: 200 }]
        );
      }
      if (component.type === 'image') {
        styleFields.push(['aspectRatio', 'Aspect ratio', schema.STYLE_SPECS.aspectRatio], ['fit', 'Image fit', schema.STYLE_SPECS.fit]);
      }
      for (const [key, label, spec] of styleFields) addField(fields, component, 'style', key, label, spec);
      properties.append(fields);

      const controls = document.createElement('div');
      controls.className = 'actions position-actions';
      for (const [offset, label] of [[-1, 'Move earlier'], [1, 'Move later']]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.move = offset;
        button.textContent = label;
        button.disabled = selection.index + offset < 0 || selection.index + offset >= siblings(selection).length;
        button.addEventListener('click', () => move(offset));
        controls.append(button);
      }
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Delete component';
      remove.className = 'remove';
      remove.addEventListener('click', () => {
        if (!window.confirm('Delete this component and its children?')) return;
        siblings(selection).splice(selection.index, 1);
        selectedId = null;
        changed();
      });
      controls.append(remove);
      properties.append(controls);
    }

    function addField(parent, component, group, key, labelText, spec) {
      const label = document.createElement('label');
      label.textContent = labelText;
      const field = document.createElement(spec.enum ? 'select' : key === 'text' && component.type === 'text' ? 'textarea' : 'input');
      const value = component[group]?.[key];
      if (spec.enum) {
        field.add(new Option('Default', ''));
        for (const option of spec.enum) field.add(new Option(option, option));
      } else if (spec.type === 'number') {
        field.type = 'number';
        field.min = spec.min;
        field.max = spec.max;
        field.step = key === 'level' ? '1' : 'any';
      } else {
        field.maxLength = spec.max || 120;
        field.placeholder = spec.placeholder || '';
      }
      field.value = value ?? '';
      field.addEventListener('input', () => {
        field.setCustomValidity('');
        if (!field.validity.valid) return;
        const next = { ...component[group] };
        if (field.value === '' && !spec.required) delete next[key];
        else next[key] = field.type === 'number' ? Number(field.value) : field.value;
        const errors = schema.validateComponent({ ...component, [group]: next });
        if (errors.length) {
          field.setCustomValidity(errors[0]);
          field.reportValidity();
          return;
        }
        component[group] = next;
        dirty = true;
        revision += 1;
        updateProject();
        renderCanvas();
        renderLayers();
      });
      label.append(field);
      parent.append(label);
    }

    function refresh() {
      updateProject();
      renderCanvas();
      renderLayers();
      renderInspector();
    }

    function setMode(next) {
      mode = next;
      for (const button of root.querySelectorAll('[data-mode]')) {
        button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
      }
      renderCanvas();
    }

    function setWidth(next) {
      width = next;
      widthInput.value = width;
      for (const button of root.querySelectorAll('[data-width]')) {
        button.setAttribute('aria-pressed', String(Number(button.dataset.width) === width));
      }
      updateProject();
      renderCanvas();
    }

    function useSketch(file) {
      if (sketchObjectUrl) URL.revokeObjectURL(sketchObjectUrl);
      sketchFile = file;
      sketchObjectUrl = file ? URL.createObjectURL(file) : null;
      sketchImage.src = sketchObjectUrl || root.dataset.sketch;
      sketchCaption.textContent = file ? file.name : 'Campus Build Day · sample sketch';
      sketchRevision += 1;
      analysisResult.textContent = '';
    }

    async function imageData() {
      const file = sketchFile || await fetch(root.dataset.sketch).then(response => {
        if (!response.ok) throw new Error('Could not load the sample sketch.');
        return response.blob();
      });
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Could not read the sketch.'));
        reader.readAsDataURL(file);
      });
    }

    async function decodeImage(dataUrl) {
      const source = new Image();
      source.src = dataUrl;
      await source.decode();
      return source;
    }

    async function optimizedImageData(dataUrl) {
      const source = await decodeImage(dataUrl);
      const scale = Math.min(1, 2000 / Math.max(source.naturalWidth, source.naturalHeight));
      if (scale === 1) return dataUrl;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(source.naturalWidth * scale);
      canvas.height = Math.round(source.naturalHeight * scale);
      canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.92);
    }

    async function embedImageCrops(next, original) {
      const source = await decodeImage(original);
      const canvas = document.createElement('canvas');
      function visit(components) {
        for (const component of components) {
          const crop = component.type === 'image' && component.props?.crop;
          if (crop && !component.props.src) {
            const { x, y, width, height } = crop;
            const sx = x * source.naturalWidth / 1000;
            const sy = y * source.naturalHeight / 1000;
            const sw = width * source.naturalWidth / 1000;
            const sh = height * source.naturalHeight / 1000;
            const scale = Math.min(1, 720 / Math.max(sw, sh));
            canvas.width = Math.max(1, Math.round(sw * scale));
            canvas.height = Math.max(1, Math.round(sh * scale));
            canvas.getContext('2d').drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
            let quality = 0.84;
            let url = canvas.toDataURL('image/jpeg', quality);
            while (url.length > 300000 && quality > 0.25) {
              quality -= 0.1;
              url = canvas.toDataURL('image/jpeg', quality);
            }
            if (url.length <= 300000) component.props.src = url;
          }
          if (component.children) visit(component.children);
        }
      }
      visit(next.screen.components);
    }

    async function generate() {
      if (generating || !mayReplace()) return;
      const requestedRevision = revision;
      const requestedSketch = sketchRevision;
      const detailed = Boolean(get('#detailed-mode')?.checked);
      generating = true;
      generateButton.disabled = true;
      notify(detailed ? 'Reading the reference and building its detailed layout…' : 'Generating draft…');
      try {
        const original = await imageData();
        const response = await fetch('/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: get('#prompt').value.trim(), imageDataUrl: await optimizedImageData(original), detailed })
        });
        if (!response.headers.get('Content-Type')?.includes('application/json')) {
          throw new Error('Start the ScreenCoder server to generate from an image, or choose Use sample.');
        }
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Generation failed. Try again.');
        const next = parseDesign(JSON.stringify(result.design));
        await embedImageCrops(next, original);
        if (requestedRevision !== revision) {
          notify('The design changed while generation was running. Generate again to replace it.', true);
          return;
        }
        if (requestedSketch !== sketchRevision) {
          notify('The reference image changed during generation. Generate again for the new image.', true);
          return;
        }
        replaceDesign(next);
        setMode('edit');
        const model = result.servedModel || result.model;
        notify(['Draft ready' + (model ? ' using ' + model + '.' : '.'), ...(result.warnings || [])].join(' '));
      } catch (error) {
        notify(error.message, true);
      } finally {
        generating = false;
        generateButton.disabled = false;
      }
    }

    async function analyze() {
      if (analyzing) return;
      const requestedSketch = sketchRevision;
      analyzing = true;
      analyzeButton.disabled = true;
      analysisResult.textContent = 'Analyzing image…';
      try {
        const response = await fetch('/api/vision/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: get('#image-question').value.trim(), imageDataUrl: await imageData() })
        });
        if (requestedSketch !== sketchRevision) return;
        if (!response.headers.get('Content-Type')?.includes('application/json')) {
          throw new Error('Start the ScreenCoder server to analyze an image.');
        }
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Image analysis failed. Try again.');
        if (requestedSketch !== sketchRevision) return;
        analysisResult.textContent = [result.analysis, 'Model: ' + (result.servedModel || result.model), ...(result.warnings || [])].join('\n\n');
      } catch (error) {
        if (requestedSketch === sketchRevision) analysisResult.textContent = error.message;
      } finally {
        analyzing = false;
        analyzeButton.disabled = false;
      }
    }

    function exportJSON() {
      const link = document.createElement('a');
      const url = URL.createObjectURL(new Blob([JSON.stringify(design, null, 2)], { type: 'application/json' }));
      link.href = url;
      link.download = 'screen-design.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    async function buildHTML() {
      const stylesheet = new URL('design.css', document.querySelector('link[rel="stylesheet"]').href);
      const response = await fetch(stylesheet);
      if (!response.ok) throw new Error('Could not load interface styles.');
      const css = await response.text();
      const exported = document.implementation.createHTMLDocument(design.meta.name);
      exported.documentElement.lang = 'en';
      const charset = exported.createElement('meta');
      charset.setAttribute('charset', 'utf-8');
      exported.head.prepend(charset);
      const viewport = exported.createElement('meta');
      viewport.name = 'viewport';
      viewport.content = 'width=device-width, initial-scale=1';
      exported.head.append(viewport);
      const style = exported.createElement('style');
      style.textContent = `:root { font-family: "Instrument Sans", system-ui, sans-serif; font-size: 14px; color: #202c27; --line: #dce2db; --green: #1b4738; --accent: #e7efe8; --muted: #53645c; }\nbody { margin: 0; background: #f5f6f2; }\n.sc-export-frame { max-width: 1440px; margin-inline: auto; container-type: inline-size; }\n${css}`;
      exported.head.append(style);
      const main = exported.createElement('main');
      main.className = 'sc-export-frame';
      renderer.makeRenderer(exported).renderPage(design, main);
      for (const element of main.querySelectorAll('[data-sc-id]')) element.removeAttribute('data-sc-id');
      exported.body.append(main);
      return '<!doctype html>\n' + exported.documentElement.outerHTML;
    }

    async function exportHTML() {
      try {
        const html = await buildHTML();
        const link = document.createElement('a');
        const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
        const name = design.meta.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'screen-design';
        link.href = url;
        link.download = name + '.html';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        notify('HTML and CSS exported as a standalone page.');
      } catch (error) {
        notify(error.message, true);
      }
    }

    const actions = {
      new() {
        if (!mayReplace()) return;
        replaceDesign(schema.createDesign('Untitled design'));
        setMode('edit');
        notify('New design started.');
      },
      save,
      reopen() {
        try {
          const saved = readSaved();
          if (!saved) return notify('Save a design first.', true);
          if (!mayReplace()) return;
          replaceDesign(saved, false);
          notify('Saved design reopened.');
        } catch (error) {
          notify('Could not reopen the saved design. ' + error.message, true);
        }
      },
      import: () => jsonFileInput.click(),
      export: exportJSON,
      'export-html': exportHTML,
      upload: () => sketchFileInput.click(),
      sample() {
        if (!mayReplace()) return;
        useSketch(null);
        replaceDesign(demo.createEventDesign());
        setMode('edit');
        notify('Sample loaded. Select a component to compare it with the sketch.');
      },
      generate,
      analyze
    };

    root.addEventListener('click', event => {
      const action = event.target.closest('[data-action]');
      if (action) actions[action.dataset.action]();
      const modeButton = event.target.closest('[data-mode]');
      if (modeButton) setMode(modeButton.dataset.mode);
      const widthButton = event.target.closest('[data-width]');
      if (widthButton) setWidth(Number(widthButton.dataset.width));
    });

    frame.addEventListener('click', event => {
      if (mode !== 'edit') return;
      const component = event.target.closest('[data-sc-id]');
      select(component?.dataset.scId, event.detail === 0 ? 'canvas' : undefined);
    });

    widthInput.addEventListener('change', () => {
      if (widthInput.validity.valid && widthInput.value) setWidth(Number(widthInput.value));
      else widthInput.value = width;
    });

    get('#add-component').addEventListener('submit', event => {
      event.preventDefault();
      const component = schema.createComponent(componentPicker.value);
      // Defaults live in the renderer until a property is explicitly edited.
      component.style = {};
      const parent = selected()?.component;
      if (parent && schema.isContainer(parent.type)) {
        (parent.children ||= []).push(component);
      } else {
        design.screen.components.push(component);
      }
      selectedId = component.id;
      setMode('edit');
      changed();
    });

    sketchFileInput.addEventListener('change', () => {
      const [file] = sketchFileInput.files;
      sketchFileInput.value = '';
      if (!file) return;
      if (!imageTypes.includes(file.type) || file.size > 5 * 1024 * 1024) {
        return notify('Choose a PNG, JPEG or WebP sketch up to 5 MB.', true);
      }
      useSketch(file);
      notify('Sketch ready. Generate a draft to interpret it.');
    });

    jsonFileInput.addEventListener('change', async () => {
      const [file] = jsonFileInput.files;
      jsonFileInput.value = '';
      if (!file || !mayReplace()) return;
      const importedAt = revision;
      try {
        const next = parseDesign(await file.text());
        if (importedAt !== revision) return notify('Design changed during import. Import again to replace it.', true);
        replaceDesign(next);
        setMode('edit');
        notify('Design imported.');
      } catch (error) {
        notify('Invalid design file. ' + error.message, true);
      }
    });

    useSketch(null);
    try {
      design = readSaved() || design;
    } catch {
      notify('The saved design could not be opened. The sample is ready to edit.', true);
    }
    new ResizeObserver(fitFrame).observe(stage);
    refresh();

    return {
      getDesign: () => schema.deepClone(design),
      setDesign: next => replaceDesign(parseDesign(JSON.stringify(next))),
      exportJSON: () => JSON.stringify(design, null, 2),
      exportHTML: buildHTML,
      importJSON: json => replaceDesign(parseDesign(json))
    };
  }

  return { createEditor };
});
