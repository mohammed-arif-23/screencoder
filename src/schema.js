/**
 * ScreenCoder design document schema.
 *
 * The design document is the single source of truth: the canvas editor,
 * the preview renderer, and the backend validator all read and write the
 * same JSON structure, so changes stay consistent across views.
 *
 * Works as an ES module in the browser and CommonJS in Node.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ScreenSchema = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const VERSION = '1.0';

  const CONTAINER_TYPES = ['section', 'card'];

  const TYPES = {
    heading: {
      label: 'Heading',
      container: false,
      props: {
        text: { type: 'string', required: true, default: 'Heading', max: 200 },
        level: { type: 'number', min: 1, max: 6, default: 2 }
      }
    },
    text: {
      label: 'Text',
      container: false,
      props: {
        text: { type: 'string', required: true, default: 'Text', max: 2000 }
      }
    },
    button: {
      label: 'Button',
      container: false,
      props: {
        label: { type: 'string', required: true, default: 'Click', max: 80 },
        variant: { type: 'string', enum: ['primary', 'secondary'], default: 'primary' }
      }
    },
    image: {
      label: 'Image',
      container: false,
      props: {
        src: { type: 'src', required: false, default: '', max: 4096 },
        alt: { type: 'string', required: false, default: 'Image', max: 200 }
      }
    },
    section: {
      label: 'Section (stack)',
      container: true,
      props: {}
    },
    card: {
      label: 'Card',
      container: true,
      props: {}
    }
  };

  const STYLE_DEFAULTS = {
    color: '#1f2328',
    backgroundColor: '',
    fontSize: 16,
    fontWeight: 400,
    padding: 0,
    gap: 12,
    alignment: 'left',
    direction: 'column',
    borderRadius: 0,
    width: ''
  };

  let idCounter = 0;
  function uniqueId(prefix) {
    idCounter += 1;
    const rand = Math.random().toString(36).slice(2, 7);
    return (prefix || 'c') + idCounter + '-' + rand;
  }

  function deepClone(obj) {
    return obj === undefined ? obj : JSON.parse(JSON.stringify(obj));
  }

  /**
   * Create a component with valid defaults for its type.
   * overrides: { props?: {...}, style?: {...}, children?: [...] }
   */
  function createComponent(type, overrides) {
    if (typeof type !== 'string' || !Object.hasOwn(TYPES, type)) {
      throw new Error('Unknown component type: ' + type);
    }
    const def = TYPES[type];
    const comp = { id: uniqueId('c'), type: type, props: {}, style: {} };

    Object.keys(def.props).forEach(function (key) {
      const p = def.props[key];
      if (p.default !== undefined) comp.props[key] = deepClone(p.default);
    });

    Object.assign(comp.style, STYLE_DEFAULTS);

    if (overrides) {
      if (overrides.props) Object.assign(comp.props, overrides.props);
      if (overrides.style) Object.assign(comp.style, overrides.style);
      if (overrides.children) comp.children = overrides.children;
      if (overrides.id) comp.id = overrides.id;
    }
    return comp;
  }

  /**
   * Create a fresh design document with an empty screen.
   */
  function createDesign(name) {
    return {
      meta: {
        name: name || 'Untitled design',
        schemaVersion: VERSION,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      screen: {
        id: uniqueId('s'),
        components: []
      }
    };
  }

  function isContainer(type) {
    return CONTAINER_TYPES.indexOf(type) !== -1;
  }

  function isValidColor(v) {
    return typeof v === 'string' &&
      (v === '' || /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v) ||
        /^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(,\s*[\d.]+\s*)?\)$/.test(v));
  }

  function isValidSrc(v) {
    if (typeof v !== 'string' || v.length > 4096) return false;
    if (v === '') return true;
    if (/^data:image\//.test(v)) return true;
    // Must be absolute URL (with protocol)
    if (!/^https?:\/\//i.test(v)) return false;
    try {
      const u = new URL(v);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch (e) {
      return false;
    }
  }

  function checkValue(value, spec, path, errors) {
    // errors is passed by reference, mutating is fine
    if (value === undefined) {
      if (spec.required) errors.push(path + ': required property is missing');
      return;
    }
    if (spec.enum && !spec.enum.includes(value)) {
      errors.push(path + ': must be one of ' + spec.enum.join(', '));
      return;
    }
    if (spec.type === 'string') {
      if (typeof value !== 'string') {
        errors.push(path + ': expected string, got ' + typeof value);
      } else if (spec.max !== undefined && value.length > spec.max) {
        errors.push(path + ': string longer than ' + spec.max + ' chars');
      }
    } else if (spec.type === 'number') {
      if (typeof value !== 'number' || !isFinite(value)) {
        errors.push(path + ': expected number, got ' + typeof value);
      } else {
        if (spec.min !== undefined && value < spec.min) errors.push(path + ': below minimum ' + spec.min);
        if (spec.max !== undefined && value > spec.max) errors.push(path + ': above maximum ' + spec.max);
      }
    } else if (spec.type === 'color') {
      if (!isValidColor(value)) errors.push(path + ': not a valid color (' + value + ')');
    } else if (spec.type === 'src') {
      if (!isValidSrc(value)) errors.push(path + ': not a valid image source');
    }
  }

  /**
   * Validate a single component. Returns an array of error strings.
   */
  function validateComponent(comp, path, depth = 0) {
    let errors = [];
    path = path || 'component';

    if (depth > 24) return [path + ': nesting is too deep'];

    if (!comp || typeof comp !== 'object' || Array.isArray(comp)) {
      errors.push(path + ': component must be an object');
      return errors;
    }
    if (typeof comp.id !== 'string' || comp.id.length === 0) {
      errors.push(path + ': missing id');
    }
    if (typeof comp.type !== 'string' || !Object.hasOwn(TYPES, comp.type)) {
      const typeName = typeof comp.type === 'string' ? comp.type : typeof comp.type;
      errors.push(path + ': unknown type "' + typeName + '"');
      return errors;
    }

    const def = TYPES[comp.type];
    checkValue(comp.source, { type: 'string', max: 240 }, path + '.source', errors);
    for (const key of ['props', 'style']) {
      const value = comp[key];
      if (value !== undefined && (!value || typeof value !== 'object' || Array.isArray(value))) {
        errors.push(path + '.' + key + ': expected object');
      }
    }

    // Props
    const props = comp.props && typeof comp.props === 'object' ? comp.props : {};
    Object.keys(def.props).forEach(function (key) {
      checkValue(props[key], def.props[key], path + '.props.' + key, errors);
    });

    // Style
    const style = comp.style && typeof comp.style === 'object' ? comp.style : {};
    const styleSpecs = {
      color: { type: 'color' },
      backgroundColor: { type: 'color' },
      fontSize: { type: 'number', min: 8, max: 120 },
      fontWeight: { type: 'number', min: 100, max: 900 },
      padding: { type: 'number', min: 0, max: 200 },
      gap: { type: 'number', min: 0, max: 200 },
      borderRadius: { type: 'number', min: 0, max: 100 },
      width: { type: 'string', max: 40 }
    };
    Object.keys(styleSpecs).forEach(function (key) {
      if (style[key] !== undefined) {
        checkValue(style[key], styleSpecs[key], path + '.style.' + key, errors);
      }
    });
    if (style.alignment !== undefined &&
        ['left', 'center', 'right'].indexOf(style.alignment) === -1) {
      errors.push(path + '.style.alignment: must be left, center or right');
    }
    if (style.direction !== undefined &&
        ['column', 'row'].indexOf(style.direction) === -1) {
      errors.push(path + '.style.direction: must be column or row');
    }
    if (style.width !== '' && style.width !== undefined) {
      const w = String(style.width);
      if (!/^\d+(\.\d+)?(px|%)$/.test(w)) {
        errors.push(path + '.style.width: must be like "240px" or "100%"');
      }
    }

    // Children
    if (comp.children !== undefined && !Array.isArray(comp.children)) {
      errors.push(path + '.children: expected array');
    }
    if (def.container) {
      const children = Array.isArray(comp.children) ? comp.children : [];
      children.forEach(function (child, i) {
        errors = errors.concat(validateComponent(child, path + '.children[' + i + ']', depth + 1));
      });
    } else if (Array.isArray(comp.children) && comp.children.length > 0) {
      errors.push(path + ': type "' + comp.type + '" cannot have children');
    }
    return errors;
  }

  /**
   * Validate a full design document.
   * Returns { valid, errors }.
   */
  function validateDesign(doc) {
    let errors = [];
    if (!doc || typeof doc !== 'object') {
      return { valid: false, errors: ['design document must be an object'] };
    }
    if (!doc.meta || typeof doc.meta !== 'object') {
      errors.push('meta: missing');
    } else {
      if (typeof doc.meta.name !== 'string') errors.push('meta.name: expected string');
    }
    if (!doc.screen || typeof doc.screen !== 'object') {
      errors.push('screen: missing');
      return { valid: false, errors: errors };
    }
    const components = doc.screen.components;
    if (!Array.isArray(components)) {
      errors.push('screen.components: expected array');
      return { valid: false, errors: errors };
    }
    const seen = new Set();
    components.forEach(function (comp, i) {
      const errs = validateComponent(comp, 'screen.components[' + i + ']');
      errors = [].concat(errors, errs);
      // check duplicate ids
      (function walk(c, depth) {
        if (!c || depth > 24) return;
        if (typeof c.id === 'string') {
          if (seen.has(c.id)) errors.push('duplicate id "' + c.id + '"');
          seen.add(c.id);
        }
        if (Array.isArray(c.children)) c.children.forEach(child => walk(child, depth + 1));
      })(comp, 0);
    });
    return { valid: errors.length === 0, errors: errors };
  }

  /**
   * Find a component (and its parent) by id, recursively.
   * Returns { component, parent, path } or null.
   */
  function findComponent(doc, id) {
    const walk = function (list, parent) {
      for (let i = 0; i < list.length; i++) {
        const comp = list[i];
        if (comp.id === id) return { component: comp, parent: parent, index: i };
        if (Array.isArray(comp.children)) {
          const r = walk(comp.children, comp);
          if (r) return r;
        }
      }
      return null;
    };
    return walk(doc.screen.components, null);
  }

  return {
    VERSION: VERSION,
    TYPES: TYPES,
    isContainer: isContainer,
    createComponent: createComponent,
    createDesign: createDesign,
    validateDesign: validateDesign,
    validateComponent: validateComponent,
    findComponent: findComponent,
    uniqueId: uniqueId,
    deepClone: deepClone
  };
});
