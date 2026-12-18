/**
 * Render the shared document into the editor canvas or a clean preview.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ScreenRenderer = factory();
  }
})(globalThis, function () {
  function cssValue(value, unit = 'px') {
    if (value === '' || value == null) return null;
    return typeof value === 'number' ? value + unit : String(value);
  }

  function makeRenderer(doc = document) {
    let warnings = [];

    function renderNode(component) {
      const { id, type, props = {}, style = {}, children = [] } = component || {};
      let node;

      switch (type) {
        case 'heading': {
          const level = Math.min(6, Math.max(1, Math.round(Number(props.level) || 2)));
          node = doc.createElement('h' + level);
          node.textContent = props.text ?? '';
          break;
        }
        case 'text':
          node = doc.createElement('p');
          node.textContent = props.text ?? '';
          break;
        case 'button':
          node = doc.createElement('button');
          node.type = 'button';
          node.dataset.variant = props.variant || 'primary';
          node.textContent = props.label ?? 'Button';
          break;
        case 'image': {
          node = doc.createElement('figure');
          const placeholder = doc.createElement('span');
          placeholder.className = 'sc-image-placeholder';
          placeholder.textContent = props.alt || 'Image placeholder';
          if (props.src) {
            const image = doc.createElement('img');
            image.alt = props.alt || '';
            image.referrerPolicy = 'no-referrer';
            image.addEventListener('error', () => image.replaceWith(placeholder));
            image.src = props.src;
            node.append(image);
          } else {
            node.append(placeholder);
          }
          break;
        }
        case 'section':
        case 'card':
          node = doc.createElement(type === 'section' ? 'section' : 'article');
          node.classList.add('sc-stack');
          node.dataset.direction = style.direction || 'column';
          node.dataset.alignment = style.alignment || 'stretch';
          for (const child of children) {
            const childNode = renderNode(child);
            if (childNode) node.append(childNode);
          }
          break;
        default:
          warnings.push('Unknown component type: ' + type);
          return null;
      }

      node.classList.add('sc-el', 'sc-' + type);
      node.dataset.scId = id;
      for (const key of ['color', 'backgroundColor', 'fontWeight']) {
        if (style[key] != null) node.style[key] = style[key];
      }
      for (const key of ['fontSize', 'padding', 'borderRadius', 'gap', 'width']) {
        const value = cssValue(style[key]);
        if (value != null) node.style[key] = value;
      }
      return node;
    }

    function renderPage(design, container) {
      warnings = [];
      const page = doc.createElement('div');
      page.className = 'sc-page';
      for (const component of design?.screen?.components || []) {
        const node = renderNode(component);
        if (node) page.append(node);
      }
      if (!page.children.length) {
        const empty = doc.createElement('p');
        empty.className = 'sc-empty';
        empty.textContent = 'Add a component or generate a draft from a sketch.';
        page.append(empty);
      }
      container.replaceChildren(page);
      return { warnings: warnings.slice() };
    }

    return { renderPage, getWarnings: () => warnings.slice() };
  }

  return { makeRenderer, cssValue };
});
