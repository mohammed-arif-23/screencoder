/**
 * ScreenCoder editor (canvas + component list + inspector).
 *
 * - canvas: live preview in the middle, click to select
 * - left panel: component tree with drag-and-drop reorder
 * - right panel: property inspector for the selected component
 * - header: save/load (JSON + localStorage)
 *
 * All state lives in a single design document (src/schema.js).
 * Uses src/renderer.js for the canvas preview.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ScreenEditor = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const schema = (typeof ScreenSchema !== 'undefined')
    ? ScreenSchema
    : (typeof require !== 'undefined' ? require('./schema.js') : null);
  const rendererLib = (typeof ScreenRenderer !== 'undefined')
    ? ScreenRenderer
    : (typeof require !== 'undefined' ? require('./renderer.js') : null);

  const STATE_KEY = 'sc-design';

  // CSS injected once
  const EDITOR_CSS = `
.sc-editor { display: grid; grid-template-columns: 260px 1fr 300px; grid-template-rows: 48px 1fr; height: 100vh; font-family: system-ui, -apple-system, sans-serif; font-size: 14px; color: #1f2328; background: #f6f8fa; }
.sc-header { grid-column: 1 / 4; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; background: #fff; border-bottom: 1px solid #d0d7de; }
.sc-header h1 { font-size: 14px; font-weight: 600; margin: 0; }
.sc-header .actions { display: flex; gap: 8px; }
.sc-btn { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border: 1px solid #d0d7de; border-radius: 6px; background: #fff; color: #1f2328; font-size: 13px; cursor: pointer; }
.sc-btn:hover { background: #f6f8fa; }
.sc-btn.primary { background: #0969da; border-color: #0969da; color: #fff; }
.sc-btn.primary:hover { background: #0860ca; }
.sc-sidebar { display: flex; flex-direction: column; background: #fff; border-right: 1px solid #d0d7de; overflow: auto; }
.sc-sidebar-header { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; border-bottom: 1px solid #d0d7de; font-weight: 600; }
.sc-tree { flex: 1; padding: 8px; overflow: auto; }
.sc-tree-item { padding: 8px 10px; border-radius: 6px; cursor: pointer; user-select: none; }
.sc-tree-item:hover { background: #f6f8fa; }
.sc-tree-item.selected { background: #dbeafe; outline: 1px solid #93c5fd; }
.sc-tree-item-header { display: flex; align-items: center; gap: 8px; }
.sc-tree-icon { display: flex; align-items: center; justify-content: center; width: 18px; height: 18px; color: #656d76; }
.sc-tree-children { margin-left: 16px; border-left: 1px solid #d0d7de; padding-left: 8px; }
.sc-tree-child { display: flex; align-items: center; gap: 6px; padding: 6px 8px; border-radius: 4px; font-size: 13px; cursor: pointer; }
.sc-tree-child:hover { background: #f6f8fa; }
.sc-tree-child.selected { background: #dbeafe; }
.sc-add-zone { padding: 8px; }
.sc-add-btn { width: 100%; display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 6px; border: 1px dashed #d0d7de; border-radius: 6px; background: transparent; color: #656d76; font-size: 13px; cursor: pointer; }
.sc-add-btn:hover { background: #f6f8fa; border-color: #93c5fd; color: #0969da; }
.sc-canvas-area { display: flex; flex-direction: column; background: #fff; overflow: auto; }
.sc-canvas-toolbar { display: flex; align-items: center; gap: 8px; padding: 8px 16px; border-bottom: 1px solid #d0d7de; background: #fafbfc; }
.sc-size-btn { display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px; border: 1px solid #d0d7de; border-radius: 6px; background: #fff; color: #1f2328; font-size: 12px; cursor: pointer; }
.sc-size-btn.active { background: #0969da; border-color: #0969da; color: #fff; }
.sc-canvas { flex: 1; padding: 24px; display: flex; justify-content: center; align-items: flex-start; }
.sc-frame { position: relative; background: #fff; border: 1px solid #d0d7de; border-radius: 8px; box-shadow: 0 8px 24px rgba(0,0,0,0.08); overflow: hidden; }
.sc-frame.mobile { width: 375px; }
.sc-frame.desktop { width: 100%; max-width: 1000px; }
.sc-frame-inner { min-height: 600px; }
.sc-inspector { background: #fff; border-left: 1px solid #d0d7de; display: flex; flex-direction: column; overflow: auto; }
.sc-inspector-header { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; border-bottom: 1px solid #d0d7de; font-weight: 600; }
.sc-inspector-content { flex: 1; padding: 16px; overflow: auto; }
.sc-prop { margin-bottom: 16px; }
.sc-prop label { display: block; font-size: 12px; font-weight: 600; color: #656d76; margin-bottom: 4px; }
.sc-prop input[type=text], .sc-prop input[type=number], .sc-prop input[type=url], .sc-prop select { width: 100%; padding: 6px 10px; border: 1px solid #d0d7de; border-radius: 6px; font-size: 13px; box-sizing: border-box; }
.sc-prop input[type=color] { width: 100%; height: 32px; border: 1px solid #d0d7de; border-radius: 6px; cursor: pointer; padding: 2px; }
.sc-prop-row { display: flex; align-items: center; gap: 8px; }
.sc-empty { text-align: center; color: #8b949e; padding: 40px; font-size: 14px; }
.sc-empty svg { width: 48px; height: 48px; margin-bottom: 12px; opacity: 0.5; }
.sc-el { box-sizing: border-box; }
.sc-stack { display: flex; flex-direction: column; }
.sc-page { display: flex; flex-direction: column; gap: 24px; padding: 24px; width: 100%; box-sizing: border-box; }
.sc-card { border: 1px solid #d0d7de; border-radius: 8px; padding: 16px; }
.sc-section { }
.sc-heading { margin: 0; }
.sc-text { margin: 0; line-height: 1.5; }
.sc-button { display: inline-flex; align-items: center; justify-content: center; border: none; cursor: pointer; font-weight: 500; }
.sc-btn-primary { background: #0969da; color: #fff; border: 1px solid #0969da; border-radius: 6px; }
.sc-btn-secondary { background: #fff; color: #0969da; border: 1px solid #0969da; border-radius: 6px; }
.sc-image { margin: 0; }
.sc-image img { display: block; max-width: 100%; height: auto; }
.sc-image-placeholder { background: #f6f8fa; border: 1px dashed #d0d7de; border-radius: 8px; min-height: 120px; display: flex; align-items: center; justify-content: center; color: #8b949e; }
.sc-unknown { padding: 8px; background: #fff8c5; border: 1px solid #d29922; border-radius: 4px; font-size: 12px; color: #9a6700; }
`;

  function injectCSS() {
    if (typeof document === 'undefined') return;
    if (document.getElementById('sc-editor-css')) return;
    const style = document.createElement('style');
    style.id = 'sc-editor-css';
    style.textContent = EDITOR_CSS;
    document.head.appendChild(style);
  }

  function createEditor(rootEl) {
    if (!rootEl) throw new Error('root element required');
    injectCSS();

    const Schema = schema;
    const Renderer = rendererLib;

    let design = null;
    let selectedId = null;
    let screenWidth = 'mobile';

    const renderer = Renderer.makeRenderer(document);

    rootEl.innerHTML = `
<div class="sc-editor">
  <header class="sc-header">
    <h1>ScreenCoder</h1>
    <div class="actions">
      <button class="sc-btn" data-action="new">New</button>
      <button class="sc-btn" data-action="save">Save JSON</button>
      <button class="sc-btn" data-action="load">Load JSON</button>
      <input type="file" id="sc-load-file" accept=".json" style="display:none" />
    </div>
  </header>

  <aside class="sc-sidebar">
    <div class="sc-sidebar-header">
      <span>Components</span>
      <button class="sc-btn sc-btn-primary" data-action="add-section" style="padding:4px 10px;font-size:12px">+ Section</button>
    </div>
    <div class="sc-tree" id="sc-tree"></div>
  </aside>

  <main class="sc-canvas-area">
    <div class="sc-canvas-toolbar">
      <button class="sc-size-btn active" data-width="mobile">Mobile (375)</button>
      <button class="sc-size-btn" data-width="desktop">Desktop (max 1000)</button>
    </div>
    <div class="sc-canvas">
      <div class="sc-frame mobile" id="sc-frame">
        <div class="sc-frame-inner" id="sc-frame-inner"></div>
      </div>
    </div>
  </main>

  <aside class="sc-inspector">
    <div class="sc-inspector-header">
      <span>Properties</span>
      <button class="sc-btn" data-action="close-inspector" style="padding:2px 8px">×</button>
    </div>
    <div class="sc-inspector-content" id="sc-inspector-content">
      <div class="sc-empty">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
        Select a component to edit
      </div>
    </div>
  </aside>
</div>
`;

    const treeEl = rootEl.querySelector('#sc-tree');
    const frameEl = rootEl.querySelector('#sc-frame');
    const frameInnerEl = rootEl.querySelector('#sc-frame-inner');
    const inspectorEl = rootEl.querySelector('#sc-inspector-content');
    const loadFileEl = rootEl.querySelector('#sc-load-file');

    // initial load
    const saved = localStorage.getItem(STATE_KEY);
    if (saved) {
      try {
        design = JSON.parse(saved);
      } catch (e) {
        design = Schema.createDesign('Untitled');
      }
    } else {
      design = Schema.createDesign('Untitled');
    }

    function save() {
      design.meta.updatedAt = new Date().toISOString();
      localStorage.setItem(STATE_KEY, JSON.stringify(design));
    }

    function refresh() {
      renderTree();
      renderCanvas();
      renderInspector();
    }

    function renderCanvas() {
      const frame = frameEl;
      frame.className = 'sc-frame ' + screenWidth;
      renderer.renderPage(design, frameInnerEl);
      // attach click-to-select on rendered elements
      frameInnerEl.querySelectorAll('.sc-el').forEach(el => {
        const compId = el.dataset.scId;
        if (compId) {
          el.addEventListener('click', e => {
            e.stopPropagation();
            select(compId);
          });
        }
      });
    }

    function renderTree() {
      treeEl.innerHTML = '';
      if (!design || !design.screen) return;

      function walk(children, parentEl) {
        children.forEach((comp, idx) => {
          const item = document.createElement('div');
          item.className = 'sc-tree-item' + (selectedId === comp.id ? ' selected' : '');
          item.dataset.id = comp.id;

          const header = document.createElement('div');
          header.className = 'sc-tree-item-header';
          header.innerHTML = '<span class="sc-tree-icon">' + iconForType(comp.type) + '</span><span>' + labelForComp(comp) + '</span>';
          header.addEventListener('click', e => {
            e.stopPropagation();
            select(comp.id);
          });

          item.appendChild(header);

          if (Schema.isContainer(comp.type) && Array.isArray(comp.children) && comp.children.length) {
            const childWrap = document.createElement('div');
            childWrap.className = 'sc-tree-children';
            comp.children.forEach((child, ci) => {
              const childEl = document.createElement('div');
              childEl.className = 'sc-tree-child' + (selectedId === child.id ? ' selected' : '');
              childEl.dataset.id = child.id;
              childEl.innerHTML = '<span class="sc-tree-icon">' + iconForType(child.type) + '</span><span>' + labelForComp(child) + '</span>';
              childEl.addEventListener('click', e => {
                e.stopPropagation();
                select(child.id);
              });
              childWrap.appendChild(childEl);
            });
            item.appendChild(childWrap);
          }

          // delete button for top-level items
          const del = document.createElement('button');
          del.className = 'sc-btn';
          del.style.cssText = 'margin-left:auto;padding:2px 6px;font-size:11px;';
          del.textContent = '×';
          del.addEventListener('click', e => {
            e.stopPropagation();
            if (confirm('Delete this component?')) deleteComponent(comp.id);
          });
          header.appendChild(del);

          // add zone for containers
          if (Schema.isContainer(comp.type)) {
            const addZone = document.createElement('div');
            addZone.className = 'sc-add-zone';
            addZone.innerHTML = '<button class="sc-add-btn" data-parent="' + comp.id + '">+ Add Component</button>';
            addZone.querySelector('button').addEventListener('click', e => {
              e.stopPropagation();
              showAddDialog(comp.id);
            });
            item.appendChild(addZone);
          }

          parentEl.appendChild(item);
        });
      }

      walk(design.screen.components, treeEl);
    }

    function iconForType(type) {
      switch (type) {
        case 'section': return '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>';
        case 'card': return '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>';
        case 'heading': return '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16"/><path d="M12 4v16"/></svg>';
        case 'text': return '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/></svg>';
        case 'button': return '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="8" width="16" height="8" rx="2"/></svg>';
        case 'image': return '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/></svg>';
        default: return '';
      }
    }

    function labelForComp(comp) {
      if (comp.props && comp.props.text) return comp.props.text.slice(0, 30) + (comp.props.text.length > 30 ? '…' : '');
      if (comp.props && comp.props.label) return comp.props.label.slice(0, 30) + (comp.props.label.length > 30 ? '…' : '');
      if (comp.props && comp.props.alt) return 'Image: ' + comp.props.alt.slice(0, 20);
      return comp.type;
    }

    function select(id) {
      selectedId = id;
      refresh();
    }

    function findComponentAndParent(id) {
      return Schema.findComponent(design, id);
    }

    function deleteComponent(id) {
      const res = findComponentAndParent(id);
      if (res) {
        if (res.parent) {
          const idx = res.parent.children.indexOf(res.component);
          if (idx >= 0) res.parent.children.splice(idx, 1);
        } else {
          const idx = design.screen.components.indexOf(res.component);
          if (idx >= 0) design.screen.components.splice(idx, 1);
        }
        if (selectedId === id) selectedId = null;
        save();
        refresh();
      }
    }

    function addSection() {
      const section = Schema.createComponent('section');
      design.screen.components.push(section);
      select(section.id);
      save();
    }

    function showAddDialog(parentId) {
      const types = Object.keys(Schema.TYPES).filter(t => !Schema.isContainer(t));
      const html = types.map(t => `<option value="${t}">${Schema.TYPES[t].label}</option>`).join('');
      const val = prompt('Component type:\n' + types.map((t, i) => (i+1) + '. ' + Schema.TYPES[t].label).join('\n'));
      if (val) {
        const idx = parseInt(val, 10) - 1;
        if (idx >= 0 && idx < types.length) {
          addComponentTo(parentId, types[idx]);
        }
      }
    }

    function addComponentTo(parentId, type) {
      const res = findComponentAndParent(parentId);
      if (!res) return;
      const comp = Schema.createComponent(type);
      if (!res.parent) {
        design.screen.components.push(comp);
      } else {
        res.component.children = res.component.children || [];
        res.component.children.push(comp);
      }
      select(comp.id);
      save();
    }

    function getSelected() {
      if (!selectedId) return null;
      return Schema.findComponent(design, selectedId);
    }

    function renderInspector() {
      const sel = getSelected();
      if (!sel) {
        inspectorEl.innerHTML = `
<div class="sc-empty">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
  Select a component to edit
</div>`;
        return;
      }

      const comp = sel.component;
      const type = comp.type;
      const def = Schema.TYPES[type];
      const props = comp.props || {};
      const style = comp.style || {};

      const fields = [];

      // props from schema
      Object.keys(def.props).forEach(key => {
        const p = def.props[key];
        let input = '';
        if (p.type === 'number') {
          input = `<input type="number" data-prop="props.${key}" value="${props[key] || p.default || ''}" step="${p.step || 1}" min="${p.min || ''}" max="${p.max || ''}"/>`;
        } else if (p.enum) {
          input = `<select data-prop="props.${key}">` + p.enum.map(v => `<option value="${v}" ${props[key] === v ? 'selected' : ''}>${v}</option>`).join('') + `</select>`;
        } else {
          input = `<input type="text" data-prop="props.${key}" value="${props[key] || ''}" placeholder="${p.default || ''}"/>`;
        }
        fields.push(`<div class="sc-prop"><label>${key}</label>${input}</div>`);
      });

      // common style fields
      const styleFields = [
        { key: 'color', label: 'Color', type: 'color' },
        { key: 'backgroundColor', label: 'Background', type: 'color' },
        { key: 'fontSize', label: 'Font size (px)', type: 'number', min: 8, max: 120 },
        { key: 'fontWeight', label: 'Font weight', type: 'number', min: 100, max: 900, step: 100 },
        { key: 'padding', label: 'Padding (px)', type: 'number', min: 0, max: 200 },
        { key: 'gap', label: 'Gap (px)', type: 'number', min: 0, max: 200 },
        { key: 'borderRadius', label: 'Border radius (px)', type: 'number', min: 0, max: 100 },
        { key: 'width', label: 'Width (e.g. 240 or 100%)', type: 'text' }
      ];

      styleFields.forEach(f => {
        if (style[f.key] === undefined && f.key !== 'width') return; // only show if set or common
        let input = '';
        if (f.type === 'color') input = `<input type="color" data-prop="style.${f.key}" value="${style[f.key] || '#000000'}"/>`;
        else if (f.type === 'number') input = `<input type="number" data-prop="style.${f.key}" value="${style[f.key] || ''}" min="${f.min || ''}" max="${f.max || ''}" step="${f.step || 1}"/>`;
        else input = `<input type="text" data-prop="style.${f.key}" value="${style[f.key] || ''}"/>`;
        fields.push(`<div class="sc-prop"><label>${f.label}</label>${input}</div>`);
      });

      inspectorEl.innerHTML = fields.join('');

      // bind inputs
      inspectorEl.querySelectorAll('[data-prop]').forEach(inp => {
        inp.addEventListener('input', () => {
          const path = inp.dataset.prop; // e.g. "props.text" or "style.color"
          const val = inp.type === 'number' ? (inp.value === '' ? undefined : Number(inp.value))
                       : inp.type === 'color' ? inp.value
                       : inp.value;
          setPath(comp, path, val);
          save();
          renderCanvas(); // live update
        });
      });
    }

    function setPath(obj, path, val) {
      const parts = path.split('.');
      let cur = obj;
      for (let i = 0; i < parts.length - 1; i++) {
        if (!cur[parts[i]]) cur[parts[i]] = {};
        cur = cur[parts[i]];
      }
      if (val === '' || val === undefined) delete cur[parts[parts.length - 1]];
      else cur[parts[parts.length - 1]] = val;
    }

    // event delegation for header buttons
    rootEl.addEventListener('click', e => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === 'new') {
        if (confirm('Create new design? Unsaved changes will be lost.')) {
          design = Schema.createDesign('Untitled');
          selectedId = null;
          save();
          refresh();
        }
      } else if (action === 'save') {
        const json = JSON.stringify(design, null, 2);
        navigator.clipboard.writeText(json).then(() => alert('Copied to clipboard!'), () => alert('Failed to copy'));
      } else if (action === 'load') {
        loadFileEl.click();
      } else if (action === 'add-section') {
        addSection();
      } else if (action === 'close-inspector') {
        selectedId = null;
        refresh();
      }
    });

    // screen size buttons
    rootEl.querySelectorAll('[data-width]').forEach(btn => {
      btn.addEventListener('click', () => {
        rootEl.querySelectorAll('[data-width]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        screenWidth = btn.dataset.width;
        renderCanvas();
      });
    });

    // file load
    loadFileEl.addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          const val = Schema.validateDesign(parsed);
          if (!val.valid) throw new Error(val.errors.join('; '));
          design = parsed;
          selectedId = null;
          save();
          refresh();
        } catch (err) {
          alert('Invalid design file: ' + err.message);
        }
        e.target.value = '';
      };
      reader.readAsText(file);
    });

    refresh();

    // public API
    return {
      getDesign: () => design,
      setDesign: (d) => { design = d; save(); refresh(); },
      exportJSON: () => JSON.stringify(design, null, 2),
      importJSON: (json) => {
        const parsed = JSON.parse(json);
        const val = Schema.validateDesign(parsed);
        if (!val.valid) throw new Error(val.errors.join('; '));
        design = parsed;
        selectedId = null;
        save();
        refresh();
      }
    };
  }

  return { createEditor: createEditor };
});
