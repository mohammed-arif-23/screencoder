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

    const icons = {
      search: 'M21 21l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0', home: 'M3 11l9-8 9 8v10h-6v-7H9v7H3z',
      people: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M20 21v-2a4 4 0 0 0-3-4 M17 3a4 4 0 0 1 0 8',
      briefcase: 'M3 7h18v13H3z M8 7V4h8v3 M3 13h18 M10 13v2h4v-2', message: 'M3 4h18v13H9l-6 4z', bell: 'M18 8a6 6 0 0 0-12 0c0 6-3 7-3 9h18c0-2-3-3-3-9 M10 21h4',
      image: 'M3 3h18v18H3z M3 17l5-5 4 4 4-6 5 7 M9 8h.01', video: 'M3 4h18v16H3z M10 8l6 4-6 4z',
      edit: 'M4 20l4-1 12-12-4-4L4 15z M13 6l4 4', bookmark: 'M6 3h12v18l-6-4-6 4z', calendar: 'M3 5h18v16H3z M7 3v4 M17 3v4 M3 10h18',
      menu: 'M4 6h16 M4 12h16 M4 18h16', arrow: 'M4 12h16 M14 6l6 6-6 6', more: 'M5 12h.01 M12 12h.01 M19 12h.01',
      heart: 'M20 5a5 5 0 0 0-8 2 5 5 0 0 0-8-2c-4 4 0 9 8 15 8-6 12-11 8-15', share: 'M4 12l16-8-7 16-2-7z',
      user: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-3a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v3', globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M2 12h20 M12 2a16 16 0 0 1 0 20 M12 2a16 16 0 0 0 0 20',
      chevron: 'M9 5l7 7-7 7', plus: 'M12 4v16 M4 12h16', check: 'M4 12l5 5L20 6', close: 'M5 5l14 14 M19 5L5 19', refresh: 'M20 7v5h-5 M4 17v-5h5 M5 8a8 8 0 0 1 14-2 M19 16a8 8 0 0 1-14 2'
    };

    function makeIcon(name) {
      const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('class', 'sc-icon-svg');
      const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', icons[name] || icons.plus);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', 'currentColor');
      path.setAttribute('stroke-width', '1.8');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
      svg.append(path);
      return svg;
    }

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
          if (props.icon) node.append(makeIcon(props.icon));
          node.append(doc.createTextNode(props.label ?? 'Button'));
          if (style.textAlign) {
            node.style.justifyContent = { left: 'flex-start', center: 'center', right: 'flex-end' }[style.textAlign] || '';
          }
          break;
        case 'input': {
          node = doc.createElement('label');
          const input = doc.createElement('input');
          input.type = props.kind === 'search' ? 'search' : 'text';
          input.placeholder = props.placeholder || '';
          input.setAttribute('aria-label', props.placeholder || 'Input');
          if (props.kind === 'search') node.append(makeIcon('search'));
          node.append(input);
          break;
        }
        case 'icon':
          node = doc.createElement('span');
          node.append(makeIcon(props.name));
          break;
        case 'divider':
          node = doc.createElement('hr');
          break;
        case 'image': {
          node = doc.createElement('figure');
          node.dataset.fit = style.fit || 'cover';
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
          node.dataset.responsive = style.responsive || 'stack';
          if (style.gridColumns) {
            const columns = style.gridColumns.split(/\s+/).map(column => `minmax(0, ${column})`).join(' ');
            node.style.setProperty('--sc-columns', columns);
          }
          if (style.alignItems) node.style.alignItems = style.alignItems === 'start' ? 'flex-start' : style.alignItems === 'end' ? 'flex-end' : style.alignItems;
          if (style.justify) node.style.justifyContent = { start: 'flex-start', end: 'flex-end', center: 'center', between: 'space-between' }[style.justify];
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
      for (const key of ['color', 'backgroundColor', 'fontWeight', 'borderColor', 'lineHeight', 'aspectRatio', 'flexGrow', 'textAlign']) {
        if (style[key] != null) node.style[key] = style[key];
      }
      for (const key of ['fontSize', 'padding', 'borderRadius', 'gap', 'width', 'height', 'minHeight', 'borderWidth']) {
        const value = cssValue(style[key]);
        if (value != null) node.style[key] = value;
      }
      if (style.paddingX != null) node.style.paddingInline = cssValue(style.paddingX);
      if (style.paddingY != null) node.style.paddingBlock = cssValue(style.paddingY);
      if (style.borderWidth > 0) node.style.borderStyle = 'solid';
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
