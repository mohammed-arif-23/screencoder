/**
 * ScreenCoder preview renderer.
 *
 * Reads the same design document the editor uses and renders it into a
 * DOM container. Defensive: unknown types or bad props are skipped with
 * a warning instead of crashing, so malformed model output can still be
 * previewed (the parts that are valid still show).
 *
 * Works as an ES module in the browser and CommonJS in Node
 * (in Node, a minimal DOM stub can be injected for tests).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ScreenRenderer = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function cssValue(v, unit) {
    if (v === '' || v === undefined || v === null) return null;
    if (typeof v === 'number') return v + (unit || 'px');
    return String(v);
  }

  function makeRenderer(documentImpl) {
    const doc = documentImpl || (typeof document !== 'undefined' ? document : null);
    const warnings = [];

    function el(tag) {
      return doc.createElement(tag);
    }

    function baseDiv(style) {
      const d = el('div');
      d.classList.add('sc-el');
      if (style) {
        if (style.color) d.style.color = style.color;
        const bg = style.backgroundColor;
        if (bg) d.style.backgroundColor = bg;
        const fs = cssValue(style.fontSize);
        if (fs) d.style.fontSize = fs;
        if (style.fontWeight) d.style.fontWeight = String(style.fontWeight);
        const pad = cssValue(style.padding);
        if (pad) d.style.padding = pad;
        const br = cssValue(style.borderRadius);
        if (br && br !== '0px') d.style.borderRadius = br;
        const w = cssValue(style.width);
        if (w) {
          d.style.width = w;
          d.style.maxWidth = '100%';
        }
      }
      return d;
    }

    function stackDiv(style) {
      const d = baseDiv(style);
      d.classList.add('sc-stack');
      d.style.display = 'flex';
      d.style.flexDirection = style.direction === 'row' ? 'row' : 'column';
      const gap = cssValue(style.gap);
      if (gap) d.style.gap = gap;
      d.style.alignItems = 'stretch';
      if (style.alignment) {
        d.style.justifyContent =
          style.alignment === 'left' ? 'flex-start'
          : style.alignment === 'right' ? 'flex-end'
          : 'center';
      }
      return d;
    }

    function renderNode(comp) {
      if (!comp || typeof comp !== 'object') {
        warnings.push('skipping non-object node');
        return null;
      }
      const props = comp.props || {};
      const style = comp.style || {};

      switch (comp.type) {
        case 'heading': {
          const level = Math.min(6, Math.max(1, Math.round(Number(props.level) || 2)));
          const h = el('h' + level);
          h.classList.add('sc-el', 'sc-heading');
          if (style.color) h.style.color = style.color;
          const fs = cssValue(style.fontSize);
          if (fs) h.style.fontSize = fs;
          h.textContent = String(props.text != null ? props.text : '');
          return h;
        }
        case 'text': {
          const p = el('p');
          p.classList.add('sc-el', 'sc-text');
          if (style.color) p.style.color = style.color;
          const fs = cssValue(style.fontSize);
          if (fs) p.style.fontSize = fs;
          p.style.lineHeight = '1.5';
          p.textContent = String(props.text != null ? props.text : '');
          return p;
        }
        case 'button': {
          const b = el('button');
          b.classList.add('sc-el', 'sc-button');
          b.setAttribute('type', 'button');
          const primary = props.variant !== 'secondary';
          b.classList.add(primary ? 'sc-btn-primary' : 'sc-btn-secondary');
          if (style.fontSize) b.style.fontSize = cssValue(style.fontSize);
          if (style.padding) b.style.padding = cssValue(style.padding);
          if (style.borderRadius) b.style.borderRadius = cssValue(style.borderRadius);
          b.textContent = String(props.label != null ? props.label : 'Button');
          return b;
        }
        case 'image': {
          const fig = el('figure');
          fig.classList.add('sc-el', 'sc-image');
          const img = el('img');
          if (props.src) {
            img.src = props.src;
            img.alt = String(props.alt || '');
          } else {
            // placeholder when the model output a missing or broken source
            img.alt = String(props.alt || 'Image placeholder');
            img.classList.add('sc-image-placeholder');
          }
          if (style.width) {
            img.style.width = cssValue(style.width);
            img.style.maxWidth = '100%';
          }
          if (style.borderRadius) img.style.borderRadius = cssValue(style.borderRadius);
          fig.appendChild(img);
          return fig;
        }
        case 'section':
        case 'card': {
          const d = stackDiv(style);
          d.classList.add(comp.type === 'card' ? 'sc-card' : 'sc-section');
          (Array.isArray(comp.children) ? comp.children : []).forEach(function (child) {
            const node = renderNode(child);
            if (node) d.appendChild(node);
          });
          return d;
        }
        default:
          warnings.push('unknown component type "' + comp.type + '" skipped');
          const w = el('div');
          w.classList.add('sc-unknown');
          w.textContent = '[' + comp.type + ']';
          return w;
      }
    }

    function renderPage(doc, container) {
      warnings.length = 0;
      while (container.firstChild) container.removeChild(container.firstChild);
      const page = el('div');
      page.classList.add('sc-page');
      page.style.display = 'flex';
      page.style.flexDirection = 'column';
      page.style.gap = '24px';
      page.style.padding = '24px';
      page.style.boxSizing = 'border-box';
      page.style.width = '100%';

      const comps = (doc && doc.screen && Array.isArray(doc.screen.components))
        ? doc.screen.components
        : [];
      comps.forEach(function (comp) {
        const node = renderNode(comp);
        if (node) page.appendChild(node);
      });

      if (comps.length === 0) {
        const empty = el('div');
        empty.classList.add('sc-empty');
        empty.textContent = 'No components yet. Add one from the panel, or generate from a sketch.';
        page.appendChild(empty);
      }

      container.appendChild(page);
      return { warnings: warnings.slice() };
    }

    return { renderPage: renderPage, getWarnings: function () { return warnings.slice(); } };
  }

  return { makeRenderer: makeRenderer, cssValue: cssValue };
});
