/**
 * Deterministic JSON extraction, structural repair, and schema normalization
 * for ScreenCoder model outputs.
 *
 * Works as a UMD module (CommonJS in Node.js and global in browsers).
 * Zero external dependencies.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./schema.js'));
  } else {
    root.ScreenRepair = factory(root.ScreenSchema);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Schema) {
  'use strict';

  const STRING_LIMITS = {
    source: 240,
    region: 80,
    headingText: 200,
    textText: 2000,
    buttonLabel: 80,
    inputPlaceholder: 120,
    imageAlt: 200,
    imageAssetId: 80,
    styleWidth: 40,
    styleGridColumns: 60
  };

  const TYPE_ALIASES = {
    // Containers -> section
    view: 'section',
    container: 'section',
    box: 'section',
    div: 'section',
    header: 'section',
    footer: 'section',
    main: 'section',
    row: 'section',
    column: 'section',
    col: 'section',
    stack: 'section',
    nav: 'section',
    form: 'section',
    navbar: 'section',
    topbar: 'section',
    toolbar: 'section',
    sidebar: 'section',
    aside: 'section',
    panel: 'section',
    group: 'section',
    wrapper: 'section',
    list: 'section',
    grid: 'section',
    flex: 'section',
    tabs: 'section',
    hero: 'section',
    banner: 'section',
    layout: 'section',
    menu: 'section',
    ul: 'section',
    ol: 'section',
    dropdown: 'section',
    // Containers -> card
    article: 'card',
    tile: 'card',
    post: 'card',
    item: 'card',
    widget: 'card',
    modal: 'card',
    dialog: 'card',
    popup: 'card',
    popover: 'card',
    callout: 'card',
    // Headings
    title: 'heading',
    h1: 'heading',
    h2: 'heading',
    h3: 'heading',
    h4: 'heading',
    h5: 'heading',
    h6: 'heading',
    subheading: 'heading',
    subhead: 'heading',
    headline: 'heading',
    // Text
    paragraph: 'text',
    label: 'text',
    span: 'text',
    p: 'text',
    subtitle: 'text',
    caption: 'text',
    badge: 'text',
    tag: 'text',
    chip: 'text',
    stat: 'text',
    metric: 'text',
    listitem: 'text',
    li: 'text',
    copy: 'text',
    description: 'text',
    summary: 'text',
    small: 'text',
    strong: 'text',
    em: 'text',
    code: 'text',
    blockquote: 'text',
    time: 'text',
    date: 'text',
    kpi: 'text',
    // Buttons
    btn: 'button',
    cta: 'button',
    link: 'button',
    a: 'button',
    tab: 'button',
    action: 'button',
    submit: 'button',
    toggle: 'button',
    menuitem: 'button',
    // Inputs
    textfield: 'input',
    textarea: 'input',
    search: 'input',
    searchbar: 'input',
    searchbox: 'input',
    select: 'input',
    field: 'input',
    textbox: 'input',
    checkbox: 'input',
    radio: 'input',
    switch: 'input',
    slider: 'input',
    // Images
    img: 'image',
    photo: 'image',
    picture: 'image',
    avatar: 'image',
    thumbnail: 'image',
    thumb: 'image',
    media: 'image',
    poster: 'image',
    illustration: 'image',
    // Icons
    svg: 'icon',
    glyph: 'icon',
    logo: 'icon',
    emoji: 'icon',
    symbol: 'icon',
    // Dividers
    hr: 'divider',
    separator: 'divider',
    line: 'divider',
    rule: 'divider',
    spacer: 'divider'
  };

  const ICON_ALIASES = {
    // globe / brand
    linkedin: 'globe',
    brand: 'globe',
    logo: 'globe',
    world: 'globe',
    web: 'globe',
    earth: 'globe',
    internet: 'globe',
    website: 'globe',
    link: 'globe',
    public: 'globe',
    company: 'globe',
    social: 'globe',
    // bell
    notifications: 'bell',
    notification: 'bell',
    notif: 'bell',
    alert: 'bell',
    alerts: 'bell',
    alarm: 'bell',
    ring: 'bell',
    // message
    mail: 'message',
    email: 'message',
    envelope: 'message',
    chat: 'message',
    comment: 'message',
    comments: 'message',
    dm: 'message',
    messaging: 'message',
    inbox: 'message',
    messages: 'message',
    sms: 'message',
    // briefcase
    jobs: 'briefcase',
    job: 'briefcase',
    work: 'briefcase',
    bag: 'briefcase',
    career: 'briefcase',
    careers: 'briefcase',
    portfolio: 'briefcase',
    business: 'briefcase',
    suitcase: 'briefcase',
    office: 'briefcase',
    // people
    network: 'people',
    users: 'people',
    group: 'people',
    team: 'people',
    community: 'people',
    friends: 'people',
    contacts: 'people',
    members: 'people',
    connections: 'people',
    followers: 'people',
    // user
    profile: 'user',
    account: 'user',
    avatar: 'user',
    person: 'user',
    me: 'user',
    member: 'user',
    author: 'user',
    // heart
    like: 'heart',
    likes: 'heart',
    'thumbs-up': 'heart',
    thumbsup: 'heart',
    favorite: 'heart',
    favourite: 'heart',
    love: 'heart',
    reaction: 'heart',
    // refresh
    repost: 'refresh',
    repeat: 'refresh',
    sync: 'refresh',
    reload: 'refresh',
    retweet: 'refresh',
    rotate: 'refresh',
    update: 'refresh',
    reset: 'refresh',
    // edit
    write: 'edit',
    compose: 'edit',
    pencil: 'edit',
    pen: 'edit',
    modify: 'edit',
    note: 'edit',
    draft: 'edit',
    // bookmark
    save: 'bookmark',
    saved: 'bookmark',
    tag: 'bookmark',
    pin: 'bookmark',
    flag: 'bookmark',
    // image
    photo: 'image',
    photos: 'image',
    camera: 'image',
    picture: 'image',
    gallery: 'image',
    media: 'image',
    img: 'image',
    // video
    play: 'video',
    film: 'video',
    movie: 'video',
    clip: 'video',
    stream: 'video',
    reel: 'video',
    youtube: 'video',
    // more
    dots: 'more',
    ellipsis: 'more',
    'dots-horizontal': 'more',
    'dots-vertical': 'more',
    'more-horiz': 'more',
    'more-vert': 'more',
    options: 'more',
    kebab: 'more',
    // plus
    add: 'plus',
    new: 'plus',
    insert: 'plus',
    create: 'plus',
    // close
    times: 'close',
    x: 'close',
    cancel: 'close',
    dismiss: 'close',
    remove: 'close',
    delete: 'close',
    clear: 'close',
    exit: 'close',
    // chevron
    'chevron-down': 'chevron',
    'chevron-right': 'chevron',
    'chevron-left': 'chevron',
    'chevron-up': 'chevron',
    caret: 'chevron',
    'caret-down': 'chevron',
    dropdown: 'chevron',
    expand: 'chevron',
    collapse: 'chevron',
    // arrow
    'arrow-right': 'arrow',
    'arrow-left': 'arrow',
    'arrow-up': 'arrow',
    'arrow-down': 'arrow',
    send: 'arrow',
    forward: 'arrow',
    back: 'arrow',
    next: 'arrow',
    prev: 'arrow',
    'external-link': 'arrow',
    // search
    find: 'search',
    magnifier: 'search',
    'magnifying-glass': 'search',
    lookup: 'search',
    filter: 'search',
    // home
    house: 'home',
    feed: 'home',
    dashboard: 'home',
    main: 'home',
    start: 'home',
    // calendar
    date: 'calendar',
    event: 'calendar',
    events: 'calendar',
    schedule: 'calendar',
    time: 'calendar',
    clock: 'calendar',
    // menu
    hamburger: 'menu',
    bars: 'menu',
    nav: 'menu',
    list: 'menu',
    sidebar: 'menu',
    // check
    done: 'check',
    tick: 'check',
    ok: 'check',
    verified: 'check',
    success: 'check',
    complete: 'check',
    confirm: 'check'
  };

  const NAMED_COLORS = {
    transparent: '',
    white: '#ffffff',
    black: '#000000',
    red: '#ff0000',
    green: '#008000',
    blue: '#0000ff',
    gray: '#808080',
    grey: '#808080',
    lightgray: '#d3d3d3',
    lightgrey: '#d3d3d3',
    darkgray: '#a9a9a9',
    darkgrey: '#a9a9a9',
    silver: '#c0c0c0',
    navy: '#000080',
    teal: '#008080',
    orange: '#ffa500',
    yellow: '#ffff00',
    purple: '#800080',
    pink: '#ffc0cb',
    indigo: '#4b0082',
    cyan: '#00ffff',
    aqua: '#00ffff',
    lime: '#00ff00',
    maroon: '#800000',
    olive: '#808000',
    fuchsia: '#ff00ff',
    magenta: '#ff00ff',
    coral: '#ff7f50',
    crimson: '#dc143c',
    gold: '#ffd700',
    ivory: '#fffff0',
    khaki: '#f0e68c',
    lavender: '#e6e6fa',
    plum: '#dda0dd',
    salmon: '#fa8072',
    tan: '#d2b48c',
    turquoise: '#40e0d0',
    violet: '#ee82ee',
    wheat: '#f5deb3',
    whitesmoke: '#f5f5f5',
    beige: '#f5f5dc',
    azure: '#f0ffff',
    aliceblue: '#f0f8ff',
    ghostwhite: '#f8f8ff',
    mintcream: '#f5fffa',
    snow: '#fffafa'
  };

  const DROPPED_COLOR_KEYWORDS = new Set([
    'inherit', 'currentcolor', 'initial', 'unset', 'revert', 'revert-layer', 'auto', 'none'
  ]);

  const PX_ONLY_STYLE_FIELDS = new Set([
    'fontSize', 'padding', 'paddingX', 'paddingY', 'gap',
    'borderRadius', 'borderWidth', 'height', 'minHeight'
  ]);

  const UNITLESS_STYLE_FIELDS = new Set([
    'fontWeight', 'lineHeight', 'aspectRatio', 'flexGrow'
  ]);

  const FONT_WEIGHT_KEYWORDS = {
    thin: 100,
    hairline: 100,
    extralight: 200,
    ultralight: 200,
    light: 300,
    lighter: 300,
    normal: 400,
    regular: 400,
    medium: 500,
    semibold: 600,
    'semi-bold': 600,
    demibold: 600,
    bold: 700,
    bolder: 700,
    extrabold: 800,
    ultrabold: 800,
    black: 900,
    heavy: 900
  };

  const GRID_REGEX = /^([1-9]\d?(\.\d+)?fr)(\s+([1-9]\d?(\.\d+)?fr)){1,3}$/;
  const WIDTH_REGEX = /^\d+(\.\d+)?(px|%)$/;

  function truncateString(value, max) {
    if (typeof value !== 'string') return '';
    if (max === undefined || value.length <= max) return value;
    return value.slice(0, max);
  }

  function clamp(num, min, max) {
    return Math.min(max, Math.max(min, num));
  }

  // ============ 1. JSON Extraction & Structural Repair ============

  function flattenMessageContent(content) {
    if (typeof content === 'string') return content;
    if (Array.isArray(content)) {
      return content
        .map(part => {
          if (typeof part === 'string') return part;
          if (part && typeof part === 'object' && typeof part.text === 'string') return part.text;
          return '';
        })
        .join('\n');
    }
    return '';
  }

  function stripThinkingAndFences(rawText) {
    let text = rawText.trim();
    text = text.replace(/<think>[\s\S]*?<\/think>/gi, '');
    text = text.replace(/<thought>[\s\S]*?<\/thought>/gi, '');
    // Strip any prefix ending with a closing </think> or </thought> tag
    text = text.replace(/^[\s\S]*?<\/(?:think|thought)>/i, '');
    text = text.trim();

    // Extract fenced JSON block if present (even after unclosed <think>/<thought>)
    const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch && fenceMatch[1].includes('{')) {
      return fenceMatch[1].trim();
    }

    // Handle unclosed leading <think> or <thought> tag
    text = text.replace(/^\s*<(?:think|thought)>\s*/i, '');
    // Strip leading/trailing fences even if unclosed at EOF
    text = text.replace(/^```(?:json)?\s*/i, '');
    text = text.replace(/\s*```\s*$/i, '');
    return text.trim();
  }

  function parsePlainObject(str) {
    const parsed = JSON.parse(str);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    return null;
  }

  function nextNonWhitespace(str, idx) {
    for (let i = idx; i < str.length; i += 1) {
      const ch = str[i];
      if (ch !== ' ' && ch !== '\t' && ch !== '\n' && ch !== '\r') {
        return ch;
      }
    }
    return '';
  }

  function lastNonWhitespace(str) {
    for (let i = str.length - 1; i >= 0; i -= 1) {
      const ch = str[i];
      if (ch !== ' ' && ch !== '\t' && ch !== '\n' && ch !== '\r') {
        return { ch, index: i };
      }
    }
    return { ch: '', index: -1 };
  }

  function stripTrailingCommaBeforeClose(out) {
    const last = lastNonWhitespace(out);
    if (last.ch === ',') {
      return out.slice(0, last.index) + out.slice(last.index + 1);
    }
    return out;
  }

  function stripIncompleteTailAtEOF(out, stack) {
    let text = out;
    for (let pass = 0; pass < 4; pass += 1) {
      text = text.replace(/\s+$/, '');
      if (!text) break;

      // Trailing comma
      if (text.endsWith(',')) {
        text = text.slice(0, -1).replace(/\s+$/, '');
        continue;
      }

      // Trailing colon after property key: ,"key": or {"key":
      const colonMatch = text.match(/(,\s*)?"([^"\\]*(?:\\.[^"\\]*)*)"\s*:\s*$/);
      if (colonMatch) {
        const prefixLen = text.length - colonMatch[0].length;
        const prev = lastNonWhitespace(text.slice(0, prefixLen));
        if (colonMatch[1] || prev.ch === '{' || prefixLen === 0) {
          text = text.slice(0, prefixLen).replace(/\s+$/, '');
          continue;
        }
      }

      // Trailing bare key inside an object without colon: ,"key" or {"key"
      if (stack.length && stack[stack.length - 1] === '{') {
        const bareKeyMatch = text.match(/(,\s*)?"([^"\\]*(?:\\.[^"\\]*)*)"\s*$/);
        if (bareKeyMatch) {
          const prefixLen = text.length - bareKeyMatch[0].length;
          const prev = lastNonWhitespace(text.slice(0, prefixLen));
          if (bareKeyMatch[1] || prev.ch === '{') {
            text = text.slice(0, prefixLen).replace(/\s+$/, '');
            continue;
          }
        }
      }

      // Incomplete primitive literal or number at EOF (after : , or [)
      const partialTokenMatch = text.match(/(?:[,:\[])\s*(-|\d+\.(?!\d)|\d+(?:\.\d+)?[eE][+-]?|tru|tr|t|fals|fal|fa|f|nul|nu|n)$/);
      if (partialTokenMatch) {
        const token = partialTokenMatch[1];
        const cutIdx = text.length - token.length;
        text = text.slice(0, cutIdx).replace(/\s+$/, '');
        continue;
      }

      break;
    }
    return text.replace(/\s+$/, '');
  }

  function isMissingKeyQuoteBeforeColon(src, colonIdx) {
    const after = src.slice(colonIdx + 1);
    const wsMatch = /^\s*/.exec(after);
    const valIdx = colonIdx + 1 + (wsMatch ? wsMatch[0].length : 0);
    if (valIdx >= src.length) return false;
    const tail = src.slice(valIdx);

    // Primitive JSON value starter: number, true, false, null
    if (/^(?:-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true\b|false\b|null\b)/.test(tail)) {
      for (let j = valIdx; j < src.length; j += 1) {
        const c = src[j];
        if (c === '\\') {
          j += 1;
          continue;
        }
        if (c === '"') return false;
        if (c === ',' || c === '}' || c === ']') return true;
      }
      return true;
    }

    // String JSON value starter: "..." followed by ',', '}', ']', or EOF (not ':')
    if (tail[0] === '"') {
      let esc = false;
      for (let j = valIdx + 1; j < src.length; j += 1) {
        const c = src[j];
        if (esc) {
          esc = false;
          continue;
        }
        if (c === '\\') {
          esc = true;
          continue;
        }
        if (c === '"') {
          const next = nextNonWhitespace(src, j + 1);
          return next === ',' || next === '}' || next === ']' || next === '';
        }
      }
      return false;
    }

    // Object or array JSON value starter: {...} or [...] followed by ',', '}', ']', or EOF (not ':' or '"')
    if (tail[0] === '{' || tail[0] === '[') {
      let depth = 0;
      let inStr = false;
      let esc = false;
      for (let j = valIdx; j < src.length; j += 1) {
        const c = src[j];
        if (inStr) {
          if (esc) esc = false;
          else if (c === '\\') esc = true;
          else if (c === '"') inStr = false;
          continue;
        }
        if (c === '"') {
          inStr = true;
          continue;
        }
        if (c === '{' || c === '[') depth += 1;
        else if (c === '}' || c === ']') {
          depth -= 1;
          if (depth === 0) {
            const next = nextNonWhitespace(src, j + 1);
            return next === ',' || next === '}' || next === ']' || next === '';
          }
        }
      }
      return true;
    }

    return false;
  }

  function repairJSONString(src) {
    const stack = [];
    let out = '';
    let inString = false;
    let escape = false;
    let stringStartOutIndex = -1;
    let stringIsObjectKey = false;

    for (let i = 0; i < src.length; i += 1) {
      const ch = src[i];

      if (inString) {
        if (escape) {
          // Validate JSON escape character
          if ('"\\/bfnrtu'.includes(ch)) {
            out += ch;
          } else {
            // Preserve invalid escape as literal escaped backslash + char or plain char
            out = out.slice(0, -1) + ch;
          }
          escape = false;
          continue;
        }
        if (ch === '\\') {
          out += ch;
          escape = true;
          continue;
        }
        if (ch === '"') {
          if (stringIsObjectKey) {
            const nextAfterKey = nextNonWhitespace(src, i + 1);
            if (nextAfterKey === ',' || nextAfterKey === '}' || nextAfterKey === ']') {
              const rawKeyText = out.slice(stringStartOutIndex + 1);
              const colonPos = rawKeyText.indexOf(':');
              if (colonPos > 0) {
                const afterColonInKey = rawKeyText.slice(colonPos + 1).trim();
                if (/^(?:-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)$/.test(afterColonInKey)) {
                  out = out.slice(0, stringStartOutIndex + 1 + colonPos) + '":' + afterColonInKey;
                  inString = false;
                  stringIsObjectKey = false;
                  continue;
                }
              }
            }
          }
          out += ch;
          inString = false;
          stringIsObjectKey = false;
          continue;
        }
        if (ch === ':' && stringIsObjectKey && isMissingKeyQuoteBeforeColon(src, i)) {
          out += '":';
          inString = false;
          stringIsObjectKey = false;
          continue;
        }
        const code = ch.charCodeAt(0);
        if (code < 0x20) {
          if (ch === '\n') out += '\\n';
          else if (ch === '\r') out += '\\r';
          else if (ch === '\t') out += '\\t';
          else out += ' ';
          continue;
        }
        out += ch;
        continue;
      }

      // Outside string: skip JS line/block comments if emitted by model
      if (ch === '/' && src[i + 1] === '/') {
        const nl = src.indexOf('\n', i + 2);
        if (nl === -1) break;
        i = nl;
        continue;
      }
      if (ch === '/' && src[i + 1] === '*') {
        const closeComment = src.indexOf('*/', i + 2);
        if (closeComment === -1) break;
        i = closeComment + 1;
        continue;
      }

      if (ch === '"') {
        const prev = lastNonWhitespace(out);
        stringIsObjectKey = stack.length > 0 && stack[stack.length - 1] === '{' && (prev.ch === '{' || prev.ch === ',');
        stringStartOutIndex = out.length;
        inString = true;
        escape = false;
        out += ch;
        continue;
      }

      if (ch === '{' || ch === '[') {
        stack.push(ch);
        out += ch;
        continue;
      }

      if (ch === '}' || ch === ']') {
        if (!stack.length) {
          // Extra closing bracket after root already closed or before valid root
          continue;
        }
        out = stripTrailingCommaBeforeClose(out);
        const top = stack[stack.length - 1];
        const expected = ch === '}' ? '{' : '[';

        if (top === expected) {
          stack.pop();
          out += ch;
          if (!stack.length) break;
          continue;
        }

        // Mismatched closing bracket
        const look = nextNonWhitespace(src, i + 1);
        if (ch === '}' && top === '[') {
          if (look === ',' || look === ']' || look === '"') {
            // Model typed '}' instead of ']'
            stack.pop();
            out += ']';
            if (!stack.length) break;
            continue;
          }
          // Close the inner '[' first, then unwind '{' if present
          stack.pop();
          out += ']';
          if (stack.length && stack[stack.length - 1] === '{') {
            stack.pop();
            out += '}';
            if (!stack.length) break;
          }
          continue;
        }

        if (ch === ']' && top === '{') {
          const hasOpenBracket = stack.includes('[');
          if (hasOpenBracket) {
            // Close inner '{' then '['
            stack.pop();
            out += '}';
            if (stack.length && stack[stack.length - 1] === '[') {
              stack.pop();
              out += ']';
            }
            if (!stack.length) break;
            continue;
          }
          // No '[' on stack -> treat ']' as typo for '}'
          stack.pop();
          out += '}';
          if (!stack.length) break;
          continue;
        }
      }

      out += ch;
    }

    if (inString) {
      if (escape) {
        out = out.slice(0, -1);
      }
      // Strip partial \uXX escape at EOF
      out = out.replace(/\\u[0-9a-fA-F]{0,3}$/, '');
      if (stringIsObjectKey) {
        // Incomplete key at EOF: discard it and any preceding comma
        out = out.slice(0, stringStartOutIndex);
      } else {
        out += '"';
      }
    }

    if (stack.length) {
      out = stripIncompleteTailAtEOF(out, stack);
      out = stripTrailingCommaBeforeClose(out);
      while (stack.length) {
        const open = stack.pop();
        out = stripTrailingCommaBeforeClose(out);
        out += open === '{' ? '}' : ']';
      }
    }

    return out;
  }

  function isLikelyDesignOrPlan(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
    return Boolean(
      obj.screen || obj.regions || obj.components || obj.meta ||
      obj.columns !== undefined || obj.layout || obj.assets ||
      obj.design || obj.pageStyle || obj.name
    );
  }

  function findBalancedObjectEnd(str, startIdx) {
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let i = startIdx; i < str.length; i += 1) {
      const ch = str[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') {
        inStr = true;
        continue;
      }
      if (ch === '{') depth += 1;
      else if (ch === '}') {
        depth -= 1;
        if (depth === 0) return i;
      }
    }
    return -1;
  }

  function collectBraceCandidates(cleaned) {
    const jsonLike = [];
    const fallback = [];
    for (let i = 0; i < cleaned.length; i += 1) {
      if (cleaned[i] !== '{') continue;
      if (fallback.length < 25) fallback.push(i);
      if (/^\{\s*(?:"|\})/.test(cleaned.slice(i, i + 32))) {
        jsonLike.push(i);
        if (jsonLike.length >= 25) break;
      }
    }
    if (!jsonLike.length) return fallback;
    // Preserve document order across jsonLike candidates, plus up to 3 earliest non-quote '{' if before first jsonLike
    const merged = [];
    const firstJsonLike = jsonLike[0];
    for (const idx of fallback) {
      if (idx < firstJsonLike && merged.length < 3) merged.push(idx);
    }
    for (const idx of jsonLike) {
      if (!merged.includes(idx) && merged.length < 25) merged.push(idx);
    }
    return merged;
  }

  function extractAndRepairJSON(content) {
    const text = flattenMessageContent(content);
    if (!text || !text.trim()) {
      throw new Error('No JSON object found in model response.');
    }

    const cleaned = stripThinkingAndFences(text);
    try {
      const direct = parsePlainObject(cleaned);
      if (direct) return direct;
    } catch {
      // fall through to candidate slice / repair
    }

    const candidates = collectBraceCandidates(cleaned);
    if (!candidates.length) {
      throw new Error('No JSON object found in model response.');
    }

    const lastBrace = cleaned.lastIndexOf('}');
    let fallbackObj = null;
    let skipUntil = -1;

    for (const start of candidates) {
      if (start < skipUntil) continue;

      // 1. Try balanced object span from `start`
      const balancedEnd = findBalancedObjectEnd(cleaned, start);
      if (balancedEnd > start) {
        try {
          const parsedBalanced = parsePlainObject(cleaned.slice(start, balancedEnd + 1));
          if (parsedBalanced) {
            if (isLikelyDesignOrPlan(parsedBalanced)) return parsedBalanced;
            if (!fallbackObj) fallbackObj = parsedBalanced;
            skipUntil = balancedEnd + 1;
            continue;
          }
        } catch {
          // try lastBrace / repair below
        }
      }

      // 2. Try slice up to last '}'
      if (lastBrace > start && lastBrace !== balancedEnd) {
        try {
          const sliced = parsePlainObject(cleaned.slice(start, lastBrace + 1));
          if (sliced) {
            if (isLikelyDesignOrPlan(sliced)) return sliced;
            if (!fallbackObj) fallbackObj = sliced;
            skipUntil = lastBrace + 1;
            continue;
          }
        } catch {
          // fall through to structural repair
        }
      }

      // 3. Structural repair from `start`
      const candidate = cleaned.slice(start).replace(/\s*```\s*$/i, '');
      const repaired = repairJSONString(candidate);
      try {
        const parsed = parsePlainObject(repaired);
        if (parsed) {
          if (isLikelyDesignOrPlan(parsed)) return parsed;
          if (!fallbackObj) fallbackObj = parsed;
          skipUntil = balancedEnd > start ? balancedEnd + 1 : start + repaired.length;
          continue;
        }
      } catch {
        // continue to next candidate
      }
    }

    if (fallbackObj) return fallbackObj;

    // 4. Last-resort truncation fallback on the primary candidate
    for (const start of candidates.slice(0, 3)) {
      const candidate = cleaned.slice(start).replace(/\s*```\s*$/i, '');
      let trimmed = candidate;
      for (let i = 0; i < 6; i += 1) {
        const lastComma = trimmed.lastIndexOf(',');
        const cutBrace = trimmed.lastIndexOf('}');
        const cut = Math.max(lastComma, cutBrace);
        if (cut <= 0) break;
        trimmed = trimmed.slice(0, cut + (cut === cutBrace ? 1 : 0));
        try {
          const parsed = parsePlainObject(repairJSONString(trimmed));
          if (parsed) return parsed;
        } catch {
          if (cut === cutBrace && lastComma > 0 && lastComma < cutBrace) {
            trimmed = trimmed.slice(0, lastComma);
          } else {
            trimmed = trimmed.slice(0, cut);
          }
        }
      }
    }

    throw new Error('No JSON object found in model response.');
  }

  // ============ 2. box_2d -> crop ============

  function box2dToCrop(box2d) {
    if (!Array.isArray(box2d) || box2d.length !== 4) return null;
    const nums = [];
    for (let i = 0; i < 4; i += 1) {
      const raw = box2d[i];
      if (raw === '' || raw == null || typeof raw === 'boolean') return null;
      const n = typeof raw === 'string' ? Number(raw.trim()) : raw;
      if (typeof n !== 'number' || !Number.isFinite(n)) return null;
      nums.push(n);
    }
    const crop = {
      x: nums[1],
      y: nums[0],
      width: nums[3] - nums[1],
      height: nums[2] - nums[0]
    };
    return Schema.isValidCrop(crop) ? crop : null;
  }

  // ============ 3. Style Normalization ============

  function normalizeColor(raw) {
    if (typeof raw !== 'string') return undefined;
    const trimmed = raw.trim();
    if (trimmed === '') return '';
    const lower = trimmed.toLowerCase();
    if (DROPPED_COLOR_KEYWORDS.has(lower)) return undefined;
    if (Object.hasOwn(NAMED_COLORS, lower)) return NAMED_COLORS[lower];

    // #RGB or #RRGGBB
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(trimmed)) {
      return trimmed;
    }

    // #RGBA
    const hex4 = /^#([0-9a-f])([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(trimmed);
    if (hex4) {
      const r = parseInt(hex4[1] + hex4[1], 16);
      const g = parseInt(hex4[2] + hex4[2], 16);
      const b = parseInt(hex4[3] + hex4[3], 16);
      const a = parseInt(hex4[4] + hex4[4], 16);
      if (a === 255) {
        return ('#' + hex4[1] + hex4[1] + hex4[2] + hex4[2] + hex4[3] + hex4[3]).toLowerCase();
      }
      const alpha = Number((a / 255).toFixed(3));
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    // #RRGGBBAA
    const hex8 = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(trimmed);
    if (hex8) {
      const r = parseInt(hex8[1], 16);
      const g = parseInt(hex8[2], 16);
      const b = parseInt(hex8[3], 16);
      const a = parseInt(hex8[4], 16);
      if (a === 255) {
        return ('#' + hex8[1] + hex8[2] + hex8[3]).toLowerCase();
      }
      const alpha = Number((a / 255).toFixed(3));
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    // rgb(r, g, b) or rgba(r, g, b, a)
    const rgbaComma = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*(\d*(?:\.\d+)?)\s*)?\)$/i.exec(trimmed);
    if (rgbaComma) {
      const r = clamp(Number(rgbaComma[1]), 0, 255);
      const g = clamp(Number(rgbaComma[2]), 0, 255);
      const b = clamp(Number(rgbaComma[3]), 0, 255);
      if (rgbaComma[4] !== undefined && rgbaComma[4] !== '') {
        const a = clamp(Number(rgbaComma[4]), 0, 1);
        if (!Number.isFinite(a)) return undefined;
        return `rgba(${r}, ${g}, ${b}, ${a})`;
      }
      return `rgb(${r}, ${g}, ${b})`;
    }

    // CSS4 space-separated rgb(r g b / a)
    const rgbaSpace = /^rgba?\(\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})\s*(?:\/\s*(\d*(?:\.\d+)?)(%?)\s*)?\)$/i.exec(trimmed);
    if (rgbaSpace) {
      const r = clamp(Number(rgbaSpace[1]), 0, 255);
      const g = clamp(Number(rgbaSpace[2]), 0, 255);
      const b = clamp(Number(rgbaSpace[3]), 0, 255);
      if (rgbaSpace[4] !== undefined && rgbaSpace[4] !== '') {
        let a = Number(rgbaSpace[4]);
        if (!Number.isFinite(a)) return undefined;
        if (rgbaSpace[5] === '%') a /= 100;
        a = clamp(a, 0, 1);
        return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
      }
      return `rgb(${r}, ${g}, ${b})`;
    }

    return undefined;
  }

  function parsePxNumber(val) {
    if (typeof val === 'number') return Number.isFinite(val) ? val : null;
    if (typeof val !== 'string') return null;
    const trimmed = val.trim();
    const match = /^([+-]?(?:\d+\.?\d*|\.\d+))(?:\s*px)?$/i.exec(trimmed);
    if (!match) return null;
    const num = Number(match[1]);
    return Number.isFinite(num) ? num : null;
  }

  function parseUnitlessNumber(val) {
    if (typeof val === 'number') return Number.isFinite(val) ? val : null;
    if (typeof val !== 'string') return null;
    const trimmed = val.trim();
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(trimmed)) return null;
    const num = Number(trimmed);
    return Number.isFinite(num) ? num : null;
  }

  function splitTopLevelTokens(str) {
    const tokens = [];
    let current = '';
    let depth = 0;
    for (let i = 0; i < str.length; i += 1) {
      const ch = str[i];
      if (ch === '(') depth += 1;
      else if (ch === ')' && depth > 0) depth -= 1;
      if (/\s/.test(ch) && depth === 0) {
        if (current) {
          tokens.push(current);
          current = '';
        }
      } else {
        current += ch;
      }
    }
    if (current) tokens.push(current);
    return tokens;
  }

  function parseGridTrackWeight(token) {
    let t = String(token || '').trim();
    // Unwrap minmax(a, b) -> use b
    const minmax = /^minmax\(\s*[^,]+,\s*([^)]+)\)$/i.exec(t);
    if (minmax) t = minmax[1].trim();
    const match = /^(\d+\.?\d*|\.\d+)\s*(?:fr|px|%)?$/i.exec(t);
    if (!match) return null;
    const n = Number(match[1]);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  function formatGridTracks(weights, decimals) {
    const formatted = weights.map(w => {
      const rounded = decimals === 0 ? Math.round(w) : Number(w.toFixed(decimals));
      const bounded = clamp(rounded, 1, 99);
      return `${bounded}fr`;
    });
    return formatted.join(' ');
  }

  function normalizeGridColumns(raw) {
    if (typeof raw !== 'string') return undefined;
    const trimmed = raw.trim();
    if (!trimmed) return undefined;

    let weights = [];
    const repeatMatch = /^repeat\(\s*(\d+)\s*,\s*([^)]+(?:\([^)]*\))?)\s*\)$/i.exec(trimmed);
    if (repeatMatch) {
      const count = Number(repeatMatch[1]);
      if (!Number.isInteger(count) || count < 2 || count > 4) return undefined;
      const trackVal = parseGridTrackWeight(repeatMatch[2]);
      if (trackVal === null) return undefined;
      weights = Array(count).fill(trackVal);
    } else {
      const tokens = splitTopLevelTokens(trimmed);
      if (tokens.length < 2 || tokens.length > 4) return undefined;
      for (const tok of tokens) {
        const w = parseGridTrackWeight(tok);
        if (w === null) return undefined;
        weights.push(w);
      }
    }

    const minVal = Math.min(...weights);
    if (minVal <= 0 || !Number.isFinite(minVal)) return undefined;

    let scaled = minVal < 1
      ? weights.map(w => w / minVal)
      : weights.slice();

    const maxVal = Math.max(...scaled);
    if (maxVal >= 100) {
      // Normalize relative to minVal first (handles px lists like 225px 600px 300px cleanly)
      scaled = weights.map(w => w / minVal);
      const newMax = Math.max(...scaled);
      if (newMax >= 100) {
        const factor = 99 / newMax;
        scaled = scaled.map(w => clamp(w * factor, 1, 99));
      }
    }

    for (const decimals of [2, 1, 0]) {
      const candidate = formatGridTracks(scaled, decimals);
      if (candidate.length <= STRING_LIMITS.styleGridColumns && GRID_REGEX.test(candidate)) {
        return candidate;
      }
    }
    return undefined;
  }

  function normalizeWidth(raw) {
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw) || raw < 0) return undefined;
      const str = `${Number(raw.toFixed(2))}px`;
      return str.length <= STRING_LIMITS.styleWidth && WIDTH_REGEX.test(str) ? str : undefined;
    }
    if (typeof raw !== 'string') return undefined;
    let trimmed = raw.trim().toLowerCase();
    if (!trimmed) return undefined;
    if (trimmed.endsWith('vw')) {
      trimmed = trimmed.slice(0, -2).trim() + '%';
    } else if (/^\d+(\.\d+)?$/.test(trimmed)) {
      trimmed += 'px';
    } else {
      trimmed = trimmed.replace(/\s+(px|%)$/, '$1');
    }
    if (trimmed.length > STRING_LIMITS.styleWidth) return undefined;
    return WIDTH_REGEX.test(trimmed) ? trimmed : undefined;
  }

  function applyPaddingShorthand(rawPadding, out) {
    const spec = Schema.STYLE_SPECS.padding;
    if (typeof rawPadding === 'number') {
      if (Number.isFinite(rawPadding)) out.padding = clamp(rawPadding, spec.min, spec.max);
      return;
    }
    if (typeof rawPadding !== 'string') return;
    const trimmed = rawPadding.trim();
    if (!trimmed) return;
    const parts = trimmed.split(/\s+/);
    if (parts.length === 1) {
      const n = parsePxNumber(parts[0]);
      if (n !== null) out.padding = clamp(n, spec.min, spec.max);
      return;
    }
    if (parts.length === 2 || parts.length === 3 || parts.length === 4) {
      const nums = parts.map(parsePxNumber);
      if (nums.some(n => n === null)) return;
      if (parts.length === 2) {
        out.paddingY = clamp(nums[0], spec.min, spec.max);
        out.paddingX = clamp(nums[1], spec.min, spec.max);
      } else if (parts.length === 3) {
        out.paddingY = clamp((nums[0] + nums[2]) / 2, spec.min, spec.max);
        out.paddingX = clamp(nums[1], spec.min, spec.max);
      } else {
        out.paddingY = clamp((nums[0] + nums[2]) / 2, spec.min, spec.max);
        out.paddingX = clamp((nums[1] + nums[3]) / 2, spec.min, spec.max);
      }
    }
  }

  function normalizeStyle(rawStyle) {
    const out = {};
    if (!rawStyle || typeof rawStyle !== 'object' || Array.isArray(rawStyle)) return out;

    // 1. Shorthands first (explicit canonical keys processed later override shorthands)
    if (typeof rawStyle.flexDirection === 'string') {
      const fd = rawStyle.flexDirection.trim().toLowerCase();
      if (fd === 'row' || fd === 'row-reverse') out.direction = 'row';
      else if (fd === 'column' || fd === 'column-reverse') out.direction = 'column';
    }

    if (rawStyle.padding !== undefined && rawStyle.padding !== null && rawStyle.padding !== '') {
      applyPaddingShorthand(rawStyle.padding, out);
    }

    if (rawStyle.paddingInline !== undefined && out.paddingX === undefined) {
      const n = parsePxNumber(rawStyle.paddingInline);
      if (n !== null) out.paddingX = clamp(n, Schema.STYLE_SPECS.paddingX.min, Schema.STYLE_SPECS.paddingX.max);
    }
    if (rawStyle.paddingBlock !== undefined && out.paddingY === undefined) {
      const n = parsePxNumber(rawStyle.paddingBlock);
      if (n !== null) out.paddingY = clamp(n, Schema.STYLE_SPECS.paddingY.min, Schema.STYLE_SPECS.paddingY.max);
    }

    if (typeof rawStyle.justifyContent === 'string') {
      const jc = rawStyle.justifyContent.trim().toLowerCase();
      const map = {
        'space-between': 'between',
        between: 'between',
        'flex-start': 'start',
        start: 'start',
        left: 'start',
        'flex-end': 'end',
        end: 'end',
        right: 'end',
        center: 'center'
      };
      if (map[jc]) out.justify = map[jc];
    }

    if (rawStyle.flex !== undefined && rawStyle.flex !== null && rawStyle.flex !== '') {
      let fg = null;
      if (typeof rawStyle.flex === 'number') {
        fg = rawStyle.flex;
      } else if (typeof rawStyle.flex === 'string') {
        const ft = rawStyle.flex.trim().toLowerCase();
        if (ft === 'none') fg = 0;
        else {
          const lead = /^([+-]?(?:\d+\.?\d*|\.\d+))(?:\s|$)/.exec(ft);
          if (lead) fg = Number(lead[1]);
        }
      }
      if (fg !== null && Number.isFinite(fg)) {
        out.flexGrow = clamp(fg, Schema.STYLE_SPECS.flexGrow.min, Schema.STYLE_SPECS.flexGrow.max);
      }
    }

    const rawGrid = rawStyle.gridColumns !== undefined ? rawStyle.gridColumns : rawStyle.gridTemplateColumns;
    if (rawGrid !== undefined) {
      const normalizedGrid = normalizeGridColumns(rawGrid);
      if (normalizedGrid) {
        out.gridColumns = normalizedGrid;
        out.direction = 'grid';
      }
    }

    if (typeof rawStyle.display === 'string' && rawStyle.display.trim().toLowerCase() === 'grid' && out.gridColumns) {
      out.direction = 'grid';
    }

    if (typeof rawStyle.objectFit === 'string') {
      const of = rawStyle.objectFit.trim().toLowerCase();
      if (of === 'cover' || of === 'contain') out.fit = of;
    }

    // 2. Canonical STYLE_SPECS fields
    for (const [k, spec] of Object.entries(Schema.STYLE_SPECS)) {
      if (!Object.hasOwn(rawStyle, k)) continue;
      const v = rawStyle[k];
      if (v === undefined || v === null) continue;

      if (k === 'padding') continue; // already handled via applyPaddingShorthand
      if (k === 'gridColumns') continue; // already handled above

      if (k === 'width') {
        if (v === '') continue;
        const w = normalizeWidth(v);
        if (w !== undefined) out.width = w;
        continue;
      }

      if (spec.type === 'color') {
        const c = normalizeColor(v);
        if (c !== undefined) out[k] = c;
        continue;
      }

      if (spec.type === 'number') {
        if (v === '') continue;
        if (k === 'borderRadius' && typeof v === 'string' && /^50\s*%$/.test(v.trim())) {
          out.borderRadius = 500;
          continue;
        }
        if (k === 'fontWeight' && typeof v === 'string') {
          const fwKey = v.trim().toLowerCase();
          if (Object.hasOwn(FONT_WEIGHT_KEYWORDS, fwKey)) {
            out.fontWeight = FONT_WEIGHT_KEYWORDS[fwKey];
            continue;
          }
        }
        let num = null;
        if (PX_ONLY_STYLE_FIELDS.has(k)) {
          num = parsePxNumber(v);
        } else if (UNITLESS_STYLE_FIELDS.has(k)) {
          num = parseUnitlessNumber(v);
        } else {
          num = parseUnitlessNumber(v);
        }
        if (num !== null && Number.isFinite(num)) {
          out[k] = clamp(num, spec.min, spec.max);
        }
        continue;
      }

      if (spec.type === 'string' && spec.enum) {
        if (typeof v !== 'string') continue;
        let val = v.trim().toLowerCase();
        if (k === 'alignItems') {
          if (val === 'flex-start') val = 'start';
          else if (val === 'flex-end') val = 'end';
        } else if (k === 'justify') {
          if (val === 'space-between') val = 'between';
          else if (val === 'flex-start' || val === 'left') val = 'start';
          else if (val === 'flex-end' || val === 'right') val = 'end';
        } else if (k === 'alignment' || k === 'textAlign') {
          if (val === 'start') val = 'left';
          else if (val === 'end') val = 'right';
        }
        if (spec.enum.includes(val)) out[k] = val;
      }
    }

    if (out.gridColumns) out.direction = 'grid';
    return out;
  }

  // ============ 4. Icon & Component Type Normalization ============

  function normalizeIconName(name) {
    if (typeof name !== 'string') return 'plus';
    const trimmed = name.trim().toLowerCase();
    if (!trimmed) return 'plus';

    const normalized = trimmed
      .replace(/^(?:fa|mdi|lucide|heroicon|bi|ri|icon)[-_:\s]+/, '')
      .replace(/[_\s]+/g, '-');

    if (Schema.ICON_NAMES.includes(normalized)) return normalized;
    if (Object.hasOwn(ICON_ALIASES, normalized)) return ICON_ALIASES[normalized];

    // Try stripped variant without trailing -icon / -outline / -filled
    const stripped = normalized.replace(/-(?:icon|outline|filled|solid|line)$/, '');
    if (Schema.ICON_NAMES.includes(stripped)) return stripped;
    if (Object.hasOwn(ICON_ALIASES, stripped)) return ICON_ALIASES[stripped];

    // Contextual substring checks
    if (normalized.includes('logo') || normalized.includes('brand') || normalized.includes('globe') || normalized.includes('world')) {
      return 'globe';
    }
    if (normalized.includes('notif') || normalized.includes('bell') || normalized.includes('alert')) return 'bell';
    if (normalized.includes('mail') || normalized.includes('chat') || normalized.includes('messag') || normalized.includes('comment')) return 'message';
    if (normalized.includes('job') || normalized.includes('briefcase') || normalized.includes('work')) return 'briefcase';
    if (normalized.includes('people') || normalized.includes('network') || normalized.includes('users') || normalized.includes('group')) return 'people';
    if (normalized.includes('user') || normalized.includes('profile') || normalized.includes('account')) return 'user';
    if (normalized.includes('heart') || normalized.includes('like') || normalized.includes('thumb')) return 'heart';
    if (normalized.includes('repost') || normalized.includes('refresh') || normalized.includes('sync')) return 'refresh';
    if (normalized.includes('edit') || normalized.includes('pencil') || normalized.includes('write')) return 'edit';
    if (normalized.includes('save') || normalized.includes('bookmark')) return 'bookmark';
    if (normalized.includes('photo') || normalized.includes('camera') || normalized.includes('image')) return 'image';
    if (normalized.includes('video') || normalized.includes('play') || normalized.includes('film')) return 'video';
    if (normalized.includes('chevron') || normalized.includes('caret')) return 'chevron';
    if (normalized.includes('arrow')) return 'arrow';
    if (normalized.includes('search')) return 'search';
    if (normalized.includes('home')) return 'home';
    if (normalized.includes('calendar') || normalized.includes('event')) return 'calendar';
    if (normalized.includes('menu') || normalized.includes('hamburger')) return 'menu';
    if (normalized.includes('check')) return 'check';
    if (normalized.includes('close') || normalized.includes('cancel')) return 'close';
    if (normalized.includes('more') || normalized.includes('dots') || normalized.includes('ellipsis')) return 'more';

    return 'plus';
  }

  function hasNonEmptyStr(val) {
    return typeof val === 'string' && val.trim().length > 0;
  }

  function promoteLeafContainer(node, rawTypeLower) {
    if (!node || typeof node !== 'object') return null;
    const hasChildren = (Array.isArray(node.children) && node.children.length > 0) ||
      (Array.isArray(node.nodes) && node.nodes.length > 0) ||
      node._hasFlatChildren === true;
    if (hasChildren) return null;

    const props = (node.props && typeof node.props === 'object' && !Array.isArray(node.props)) ? node.props : {};
    if (hasNonEmptyStr(props.src) || hasNonEmptyStr(props.assetId) || Array.isArray(props.box_2d) ||
        (props.crop && typeof props.crop === 'object') ||
        hasNonEmptyStr(node.src) || hasNonEmptyStr(node.assetId) || Array.isArray(node.box_2d) ||
        (node.crop && typeof node.crop === 'object')) {
      return 'image';
    }
    if (hasNonEmptyStr(props.placeholder) || hasNonEmptyStr(node.placeholder)) {
      return 'input';
    }
    if (hasNonEmptyStr(props.label) || hasNonEmptyStr(node.label)) {
      return 'button';
    }
    if (hasNonEmptyStr(props.title) || hasNonEmptyStr(props.heading) ||
        hasNonEmptyStr(node.title) || hasNonEmptyStr(node.heading)) {
      return 'heading';
    }
    if (hasNonEmptyStr(props.text) || hasNonEmptyStr(node.text)) {
      if (props.level !== undefined || rawTypeLower === 'header' || rawTypeLower === 'hero') {
        return 'heading';
      }
      return 'text';
    }
    return null;
  }

  function fallbackTypeForNode(node) {
    if (!node || typeof node !== 'object') return 'text';
    const hasChildren = (Array.isArray(node.children) && node.children.length > 0) ||
      (Array.isArray(node.nodes) && node.nodes.length > 0) ||
      node._hasFlatChildren === true;
    if (hasChildren) {
      return (node.region || node._isTopLevel) ? 'section' : 'card';
    }

    const props = (node.props && typeof node.props === 'object' && !Array.isArray(node.props)) ? node.props : {};
    if (hasNonEmptyStr(props.src) || hasNonEmptyStr(props.assetId) || Array.isArray(props.box_2d) ||
        (props.crop && typeof props.crop === 'object') ||
        hasNonEmptyStr(node.src) || hasNonEmptyStr(node.assetId) || Array.isArray(node.box_2d) ||
        (node.crop && typeof node.crop === 'object')) {
      return 'image';
    }
    if (hasNonEmptyStr(props.placeholder) || hasNonEmptyStr(node.placeholder)) {
      return 'input';
    }
    if (hasNonEmptyStr(props.label) || hasNonEmptyStr(node.label)) {
      return 'button';
    }
    if (hasNonEmptyStr(props.title) || hasNonEmptyStr(props.heading) ||
        hasNonEmptyStr(node.title) || hasNonEmptyStr(node.heading)) {
      return 'heading';
    }
    return 'text';
  }

  function normalizeComponentType(type, node) {
    if (typeof type !== 'string' || !type.trim()) {
      return fallbackTypeForNode(node);
    }
    const lower = type.trim().toLowerCase();
    let resolved = Object.hasOwn(Schema.TYPES, lower)
      ? lower
      : (Object.hasOwn(TYPE_ALIASES, lower) ? TYPE_ALIASES[lower] : null);

    if (!resolved || !Object.hasOwn(Schema.TYPES, resolved)) {
      resolved = fallbackTypeForNode(node);
    }

    if (resolved === 'section' || resolved === 'card') {
      const promoted = promoteLeafContainer(node, lower);
      if (promoted) resolved = promoted;
    }
    return resolved;
  }

  // ============ 5. Nested Node Flattening ============

  function flattenRegionNodes(nodes, options) {
    if (!Array.isArray(nodes)) return [];
    const preserveFlatTopIds = Boolean(options && options.preserveFlatTopIds);
    const out = [];
    const usedIds = new Set();
    let seq = 1;

    function allocateId(rawId, allowDuplicate) {
      const base = (typeof rawId === 'string' && rawId.trim()) ? rawId.trim() : '';
      if (allowDuplicate && base) {
        usedIds.add(base);
        return base;
      }
      if (base && !usedIds.has(base)) {
        usedIds.add(base);
        return base;
      }
      const prefix = base || 'node';
      let candidate = base ? `${prefix}-${seq}` : `node-${seq}`;
      seq += 1;
      while (usedIds.has(candidate)) {
        candidate = `${prefix}-${seq}`;
        seq += 1;
      }
      usedIds.add(candidate);
      return candidate;
    }

    function walk(list, parentId, depth) {
      if (!Array.isArray(list) || depth > 24) return;
      for (const rawNode of list) {
        if (!rawNode || typeof rawNode !== 'object' || Array.isArray(rawNode)) continue;
        const nestedNodes = Array.isArray(rawNode.nodes) ? rawNode.nodes : [];
        const nestedChildren = Array.isArray(rawNode.children) ? rawNode.children : [];
        const combined = nestedNodes.length && nestedChildren.length
          ? nestedNodes.concat(nestedChildren)
          : (nestedNodes.length ? nestedNodes : nestedChildren);

        const isTopFlat = depth === 0 && !combined.length && preserveFlatTopIds;
        const finalId = allocateId(rawNode.id, isTopFlat);

        const flat = Object.assign({}, rawNode);
        delete flat.nodes;
        delete flat.children;
        flat.id = finalId;

        if (parentId) {
          flat.parent = parentId;
          delete flat.parentId;
        } else if (flat.parentId && !flat.parent) {
          flat.parent = flat.parentId;
          delete flat.parentId;
        }

        out.push(flat);
        if (combined.length) {
          walk(combined, finalId, depth + 1);
        }
      }
    }

    walk(nodes, null, 0);
    return out;
  }

  // ============ 6. Node & Payload Normalization ============

  function normalizeNodePropsAndStyle(node, image, plan, originalType, hasFlatChildren) {
    const out = Object.assign({}, node);
    const rawTypeLower = typeof originalType === 'string' ? originalType.trim().toLowerCase() : '';
    const type = normalizeComponentType(
      out.type,
      hasFlatChildren ? Object.assign({}, out, { _hasFlatChildren: true }) : out
    );
    out.type = type;

    if (out.source !== undefined) {
      out.source = typeof out.source === 'string' ? truncateString(out.source, STRING_LIMITS.source) : '';
      if (!out.source.trim()) delete out.source;
    }
    if (out.region !== undefined) {
      out.region = typeof out.region === 'string' ? truncateString(out.region, STRING_LIMITS.region) : '';
      if (!out.region) delete out.region;
    }

    const props = (out.props && typeof out.props === 'object' && !Array.isArray(out.props))
      ? Object.assign({}, out.props)
      : {};

    // Hoist common misplaced top-level props when props field is absent
    for (const key of ['text', 'label', 'title', 'heading', 'content', 'caption', 'value', 'level', 'variant', 'icon', 'placeholder', 'kind', 'name', 'src', 'alt', 'assetId', 'box_2d', 'crop']) {
      if (props[key] === undefined && out[key] !== undefined) {
        props[key] = out[key];
      }
      if (key !== 'name' && key !== 'icon' && out[key] !== undefined) {
        delete out[key];
      }
    }
    delete out.box_2d;

    out.style = normalizeStyle(out.style);

    if (type === 'heading') {
      const textVal = hasNonEmptyStr(props.text)
        ? props.text
        : (hasNonEmptyStr(props.label)
          ? props.label
          : (hasNonEmptyStr(props.title)
            ? props.title
            : (hasNonEmptyStr(props.heading) ? props.heading : 'Heading')));
      props.text = truncateString(String(textVal), STRING_LIMITS.headingText);
      const tagLevelMatch = /^h([1-6])$/.exec(rawTypeLower);
      const rawLevel = props.level !== undefined ? Number(props.level) : (tagLevelMatch ? Number(tagLevelMatch[1]) : 2);
      props.level = Number.isFinite(rawLevel) ? clamp(Math.round(rawLevel), 1, 6) : 2;
      out.props = { text: props.text, level: props.level };
    } else if (type === 'text') {
      const textVal = hasNonEmptyStr(props.text)
        ? props.text
        : (hasNonEmptyStr(props.label)
          ? props.label
          : (hasNonEmptyStr(props.content)
            ? props.content
            : (hasNonEmptyStr(props.caption)
              ? props.caption
              : (hasNonEmptyStr(props.title)
                ? props.title
                : (props.value !== undefined && props.value !== null && String(props.value).trim()
                  ? String(props.value)
                  : (rawTypeLower && !Object.hasOwn(Schema.TYPES, rawTypeLower) ? rawTypeLower : 'Text'))))));
      out.props = { text: truncateString(String(textVal), STRING_LIMITS.textText) };
    } else if (type === 'button') {
      const labelVal = hasNonEmptyStr(props.label)
        ? props.label
        : (hasNonEmptyStr(props.text) ? props.text : 'Button');
      const variant = ['primary', 'secondary', 'ghost'].includes(props.variant) ? props.variant : 'primary';
      out.props = { label: truncateString(String(labelVal), STRING_LIMITS.buttonLabel), variant };
      if (typeof props.icon === 'string' && props.icon.trim()) {
        out.props.icon = normalizeIconName(props.icon);
      }
    } else if (type === 'input') {
      const placeholder = typeof props.placeholder === 'string'
        ? props.placeholder
        : (typeof props.label === 'string' ? props.label : 'Enter text');
      const kind = ['text', 'search'].includes(props.kind)
        ? props.kind
        : (rawTypeLower.includes('search') ? 'search' : 'text');
      out.props = { placeholder: truncateString(placeholder, STRING_LIMITS.inputPlaceholder), kind };
    } else if (type === 'icon') {
      out.props = { name: normalizeIconName(props.name || props.icon) };
    } else if (type === 'divider') {
      out.props = {};
    } else if (type === 'image') {
      let src = typeof props.src === 'string' ? props.src.trim() : '';
      if (!/^(https?:\/\/|data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$)/i.test(src) || src.length > 300000) {
        src = '';
      } else if (/^https?:\/\//i.test(src)) {
        try {
          const u = new URL(src);
          if (u.protocol !== 'http:' && u.protocol !== 'https:') src = '';
        } catch {
          src = '';
        }
      }
      const alt = truncateString(typeof props.alt === 'string' ? props.alt : 'Image', STRING_LIMITS.imageAlt);
      const nextProps = { src, alt };

      if (typeof props.assetId === 'string' && props.assetId.trim()) {
        nextProps.assetId = truncateString(props.assetId.trim(), STRING_LIMITS.imageAssetId);
      }

      if (Array.isArray(props.box_2d)) {
        const converted = box2dToCrop(props.box_2d);
        if (converted) nextProps.crop = converted;
      } else if (props.crop && Schema.isValidCrop(props.crop)) {
        nextProps.crop = {
          x: props.crop.x,
          y: props.crop.y,
          width: props.crop.width,
          height: props.crop.height
        };
      }

      if (plan && Array.isArray(plan.assets) && nextProps.assetId) {
        const asset = plan.assets.find(item => item.id === nextProps.assetId);
        if (asset) {
          nextProps.crop = asset.crop;
          nextProps.src = '';
          nextProps.alt = truncateString(asset.alt || nextProps.alt, STRING_LIMITS.imageAlt);
        }
      }

      out.props = nextProps;
    } else if (type === 'section' || type === 'card') {
      out.props = {};
      if (out.style.gridColumns) out.style.direction = 'grid';
    } else {
      out.props = props;
    }

    if (image && (!out.source || typeof out.source !== 'string' || !out.source.trim())) {
      out.source = truncateString(`inferred from sketch (${type || 'element'})`, STRING_LIMITS.source);
    }

    if (type !== 'section' && type !== 'card') {
      delete out.children;
      delete out.nodes;
    }
    return out;
  }

  function topologicalSortFlatNodes(nodes) {
    const byId = new Map();
    for (const node of nodes) {
      byId.set(node.id, node);
    }

    // Build case-insensitive fallback map for parent ID resolution
    const lowerMap = new Map();
    for (const node of nodes) {
      const k = node.id.toLowerCase();
      if (!lowerMap.has(k)) lowerMap.set(k, node.id);
    }

    const referencedAsParent = new Set();
    for (const node of nodes) {
      let parentId = typeof node.parent === 'string' && node.parent.trim()
        ? node.parent.trim()
        : (typeof node.parentId === 'string' && node.parentId.trim() ? node.parentId.trim() : '');
      delete node.parentId;
      if (!parentId) {
        delete node.parent;
        continue;
      }
      if (!byId.has(parentId)) {
        const ci = lowerMap.get(parentId.toLowerCase());
        if (ci && ci !== node.id) {
          parentId = ci;
        } else {
          delete node.parent;
          continue;
        }
      }
      if (parentId === node.id) {
        delete node.parent;
        continue;
      }
      node.parent = parentId;
      referencedAsParent.add(parentId);
    }

    const state = new Map(); // 0/undefined = unvisited, 1 = visiting, 2 = done
    const sorted = [];

    function visit(node) {
      const st = state.get(node.id);
      if (st === 2) return;
      if (st === 1) return; // cycle guard
      state.set(node.id, 1);
      if (node.parent && byId.has(node.parent)) {
        const parentNode = byId.get(node.parent);
        if (state.get(parentNode.id) === 1) {
          // Break cycle by promoting current node to region root
          delete node.parent;
        } else {
          visit(parentNode);
        }
      }
      state.set(node.id, 2);
      sorted.push(node);
    }

    for (const node of nodes) {
      visit(node);
    }

    return { sorted, referencedAsParent };
  }

  function stripRegionPrefix(id) {
    return String(id || '')
      .trim()
      .replace(/^region[-_\s]+/i, '')
      .replace(/[-_\s]+region$/i, '')
      .replace(/[_\s]+/g, '-');
  }

  function unwrapPayload(raw) {
    if (!raw || typeof raw !== 'object') return raw;
    if (!Array.isArray(raw) && !raw.screen && !raw.regions && !Array.isArray(raw.components) &&
        raw.design && typeof raw.design === 'object' && !Array.isArray(raw.design)) {
      return raw.design;
    }
    return raw;
  }

  function repairDetailedPayload(raw, plan) {
    const unwrapped = unwrapPayload(raw);
    if (!unwrapped || typeof unwrapped !== 'object' || Array.isArray(unwrapped)) return unwrapped;
    if (unwrapped.screen || !Array.isArray(unwrapped.regions)) {
      if (!unwrapped.screen && Array.isArray(unwrapped.components)) {
        return {
          meta: unwrapped.meta && typeof unwrapped.meta === 'object' ? Schema.deepClone(unwrapped.meta) : {
            name: typeof unwrapped.name === 'string' && unwrapped.name.trim() ? unwrapped.name.trim() : 'Generated Design',
            schemaVersion: Schema.VERSION
          },
          screen: { id: 's1', components: Schema.deepClone(unwrapped.components) }
        };
      }
      return unwrapped;
    }

    const cloned = Schema.deepClone(unwrapped);
    const rawPageStyle = cloned.pageStyle && typeof cloned.pageStyle === 'object' && !Array.isArray(cloned.pageStyle)
      ? cloned.pageStyle
      : null;
    const normalizedPageStyle = rawPageStyle ? normalizeStyle(rawPageStyle) : undefined;
    const pageGridRaw = rawPageStyle
      ? (typeof rawPageStyle.gridColumns === 'string'
        ? rawPageStyle.gridColumns
        : (typeof rawPageStyle.gridTemplateColumns === 'string' ? rawPageStyle.gridTemplateColumns : undefined))
      : undefined;
    const topGrid = typeof cloned.gridColumns === 'string' ? normalizeGridColumns(cloned.gridColumns) : undefined;
    const pageGrid = typeof pageGridRaw === 'string' ? normalizeGridColumns(pageGridRaw) : undefined;
    if (normalizedPageStyle) {
      delete normalizedPageStyle.gridColumns;
      if (normalizedPageStyle.direction === 'grid') delete normalizedPageStyle.direction;
    }

    const out = {
      name: typeof cloned.name === 'string' && cloned.name.trim() ? cloned.name.trim() : undefined,
      pageStyle: normalizedPageStyle,
      gridColumns: topGrid || pageGrid,
      regions: []
    };

    const rawRegions = cloned.regions.filter(r => r && typeof r === 'object');
    const matchedIndices = new Set();

    function coerceOptionalInt(val) {
      if (val === undefined || val === null || val === '' || typeof val === 'boolean') return undefined;
      const n = typeof val === 'string' ? Number(val.trim()) : val;
      return Number.isInteger(n) ? n : undefined;
    }

    function normalizeRegionEntry(regionObj, resolvedId) {
      const rawNodes = Array.isArray(regionObj.nodes)
        ? regionObj.nodes
        : (Array.isArray(regionObj.children) ? regionObj.children : []);
      const flattened = flattenRegionNodes(rawNodes);
      const { sorted, referencedAsParent } = topologicalSortFlatNodes(flattened);
      const normalizedNodes = sorted.map(n =>
        normalizeNodePropsAndStyle(n, false, plan, n.type, referencedAsParent.has(n.id))
      );

      const entry = {
        id: truncateString(resolvedId, STRING_LIMITS.region),
        style: normalizeStyle(regionObj.style),
        nodes: normalizedNodes
      };
      const row = coerceOptionalInt(regionObj.row);
      const column = coerceOptionalInt(regionObj.column);
      if (row !== undefined) entry.row = row;
      if (column !== undefined) entry.column = column;
      return entry;
    }

    if (plan && Array.isArray(plan.regions) && plan.regions.length) {
      const regionAssignments = new Map(); // planRegionId -> array of raw indices

      const matchers = [
        (rawId, planId) => rawId === planId,
        (rawId, planId) => rawId.toLowerCase() === planId.toLowerCase(),
        (rawId, planId) => stripRegionPrefix(rawId).toLowerCase() === stripRegionPrefix(planId).toLowerCase()
      ];

      for (const matcher of matchers) {
        for (const planRegion of plan.regions) {
          if (regionAssignments.has(planRegion.id)) continue;
          for (let i = 0; i < rawRegions.length; i += 1) {
            if (matchedIndices.has(i)) continue;
            const r = rawRegions[i];
            const rawId = typeof r.id === 'string' ? r.id.trim() : (typeof r.region === 'string' ? r.region.trim() : '');
            if (rawId && matcher(rawId, planRegion.id)) {
              regionAssignments.set(planRegion.id, [i]);
              matchedIndices.add(i);
              break;
            }
          }
        }
      }

      for (const planRegion of plan.regions) {
        const indices = regionAssignments.get(planRegion.id);
        if (!indices) continue;
        const primary = rawRegions[indices[0]];
        out.regions.push(normalizeRegionEntry(primary, planRegion.id));
      }

      // Preserve any unmatched regions with their own IDs
      for (let i = 0; i < rawRegions.length; i += 1) {
        if (matchedIndices.has(i)) continue;
        const r = rawRegions[i];
        const rawId = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : `region-${i + 1}`;
        out.regions.push(normalizeRegionEntry(r, rawId));
      }
    } else {
      for (let i = 0; i < rawRegions.length; i += 1) {
        const r = rawRegions[i];
        const rawId = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : `region-${i + 1}`;
        out.regions.push(normalizeRegionEntry(r, rawId));
      }
    }

    return out;
  }

  function pruneEmptyTreeContainers(components) {
    if (!Array.isArray(components)) return [];
    const kept = [];
    for (const comp of components) {
      if (Schema.isContainer(comp.type)) {
        comp.children = pruneEmptyTreeContainers(comp.children);
        if (!comp.children.length) continue;
      }
      kept.push(comp);
    }
    return kept;
  }

  function buildRegionTreeFromNodes(region, nextIdRef, plan) {
    const container = {
      id: 'region-' + region.id,
      region: region.id,
      type: 'section',
      props: {},
      style: Object.assign({ direction: 'column', gap: 10 }, region.style || {}),
      source: truncateString(region.id, STRING_LIMITS.source),
      children: []
    };
    const byId = new Map();
    for (const node of region.nodes || []) {
      const comp = {
        id: `${region.id}-node-${++nextIdRef.value}`,
        type: node.type,
        props: node.props ? Schema.deepClone(node.props) : {},
        style: node.style ? Schema.deepClone(node.style) : {},
        source: node.source || truncateString(`${region.id} reference content`, STRING_LIMITS.source)
      };
      if (Schema.isContainer(comp.type)) comp.children = [];
      if (node.parent && byId.has(node.parent) && Array.isArray(byId.get(node.parent).children)) {
        byId.get(node.parent).children.push(comp);
      } else {
        container.children.push(comp);
      }
      byId.set(node.id, comp);
    }
    container.children = pruneEmptyTreeContainers(container.children);
    return container;
  }

  function inferRegionPlacement(region, index) {
    const id = String(region.id || '').toLowerCase();
    if (/^(header|nav|navbar|topbar|toolbar|banner|hero)/.test(id)) {
      return { role: 'header', row: 0, column: 0, weight: 1 };
    }
    if (/^(footer|bottom|copyright)/.test(id)) {
      return { role: 'footer', row: 99, column: 0, weight: 1 };
    }
    if (/^(side|sidebar|left|profile|menu)/.test(id)) {
      return { role: 'left', row: 1, column: 1, weight: 1 };
    }
    if (/^(main|feed|content|center|body|posts|timeline|primary)/.test(id)) {
      return { role: 'main', row: 1, column: 2, weight: 2.4 };
    }
    if (/^(updates|right|aside|news|trends|widgets|secondary|extra|panel)/.test(id)) {
      return { role: 'right', row: 1, column: 3, weight: 1.3 };
    }
    return { role: 'body', row: 1, column: 10 + index, weight: 1 };
  }

  function compileRegionsToScreen(repaired, plan) {
    const nextIdRef = { value: 0 };
    const entries = [];
    for (let i = 0; i < repaired.regions.length; i += 1) {
      const region = repaired.regions[i];
      const container = buildRegionTreeFromNodes(region, nextIdRef, plan);
      if (!container.children.length) continue;
      entries.push({ region, container, index: i });
    }

    const pageStyle = Object.assign({ padding: 12, gap: 14 }, repaired.pageStyle || {}, { direction: 'column' });
    const root = {
      id: 'page',
      type: 'section',
      props: {},
      style: pageStyle,
      source: 'Reference screen',
      children: []
    };

    if (plan && Array.isArray(plan.regions) && plan.regions.length) {
      const containerMap = new Map(entries.map(e => [e.region.id, e.container]));
      const rows = new Map();
      for (const pReg of plan.regions) {
        const container = containerMap.get(pReg.id);
        if (!container) continue;
        if (!rows.has(pReg.row)) rows.set(pReg.row, new Map());
        const cols = rows.get(pReg.row);
        if (!cols.has(pReg.column)) cols.set(pReg.column, []);
        cols.get(pReg.column).push(container);
      }
      const weights = (plan.gridColumns || '').split(/\s+/);
      for (const [row, cols] of [...rows].sort((a, b) => a[0] - b[0])) {
        root.children.push(...(cols.get(0) || []));
        const slots = [...cols].filter(([c]) => c > 0).sort((a, b) => a[0] - b[0]);
        if (slots.length === 1) root.children.push(...slots[0][1]);
        if (slots.length > 1) {
          const gridCols = normalizeGridColumns(slots.map(([col]) => weights[col - 1] || '1fr').join(' ')) ||
            slots.map(() => '1fr').join(' ');
          root.children.push({
            id: `row-${row}`,
            type: 'section',
            props: {},
            source: `Reference row ${row}`,
            style: { direction: 'grid', gridColumns: gridCols, gap: 12, alignItems: 'start' },
            children: slots.map(([col, children]) => ({
              id: `row-${row}-col-${col}`,
              type: 'section',
              props: {},
              source: `Reference column ${col}`,
              style: { direction: 'column', gap: 10 },
              children: children.map(c => {
                if (c.style && c.style.width) delete c.style.width;
                return c;
              })
            }))
          });
        }
      }
    } else {
      // Plan is null: group by explicit row/column if present, otherwise infer multi-column roles
      const hasExplicitRows = entries.some(e => Number.isInteger(e.region.row));
      const rows = new Map();

      if (hasExplicitRows) {
        const byRow = new Map();
        for (const e of entries) {
          const r = Number.isInteger(e.region.row) ? e.region.row : 1;
          if (!byRow.has(r)) byRow.set(r, []);
          byRow.get(r).push(e);
        }
        for (const [r, list] of byRow) {
          const cols = new Map();
          let nextAutoCol = 1;
          for (const e of list) {
            const c = Number.isInteger(e.region.column)
              ? e.region.column
              : (list.length === 1 ? 0 : nextAutoCol++);
            if (!cols.has(c)) cols.set(c, []);
            cols.get(c).push({ container: e.container, weight: 1 });
          }
          rows.set(r, cols);
        }
      } else {
        const bodyEntries = [];
        for (const e of entries) {
          const inferred = inferRegionPlacement(e.region, e.index);
          if (inferred.role === 'header' || inferred.role === 'footer') {
            if (!rows.has(inferred.row)) rows.set(inferred.row, new Map());
            const cols = rows.get(inferred.row);
            if (!cols.has(0)) cols.set(0, []);
            cols.get(0).push({ container: e.container, weight: 1 });
          } else {
            bodyEntries.push({ e, inferred });
          }
        }
        if (bodyEntries.length === 1) {
          if (!rows.has(1)) rows.set(1, new Map());
          rows.get(1).set(0, [{ container: bodyEntries[0].e.container, weight: 1 }]);
        } else if (bodyEntries.length >= 2) {
          // Group into rows of up to 4 parallel columns
          bodyEntries.sort((a, b) => a.inferred.column - b.inferred.column);
          for (let start = 0; start < bodyEntries.length; start += 4) {
            const chunk = bodyEntries.slice(start, start + 4);
            const rowIdx = 1 + Math.floor(start / 4);
            if (chunk.length === 1) {
              if (!rows.has(rowIdx)) rows.set(rowIdx, new Map());
              rows.get(rowIdx).set(0, [{ container: chunk[0].e.container, weight: 1 }]);
            } else {
              if (!rows.has(rowIdx)) rows.set(rowIdx, new Map());
              const cols = rows.get(rowIdx);
              chunk.forEach((item, slotIdx) => {
                const slotCol = slotIdx + 1;
                if (!cols.has(slotCol)) cols.set(slotCol, []);
                cols.get(slotCol).push({ container: item.e.container, weight: item.inferred.weight });
              });
            }
          }
        }
      }

      for (const [row, cols] of [...rows].sort((a, b) => a[0] - b[0])) {
        const fullWidth = cols.get(0) || [];
        for (const item of fullWidth) root.children.push(item.container);
        const slots = [...cols].filter(([c]) => c > 0).sort((a, b) => a[0] - b[0]);
        if (slots.length === 1) {
          for (const item of slots[0][1]) root.children.push(item.container);
        } else if (slots.length > 1) {
          const rawWeights = slots.map(([, items]) => items[0].weight || 1);
          const candidateGrid = (repaired.gridColumns && repaired.gridColumns.split(/\s+/).length === slots.length)
            ? repaired.gridColumns
            : normalizeGridColumns(rawWeights.map(w => `${w}fr`).join(' '));
          const gridColumns = candidateGrid || slots.map(() => '1fr').join(' ');
          root.children.push({
            id: `row-${row}`,
            type: 'section',
            props: {},
            source: `Reference row ${row}`,
            style: { direction: 'grid', gridColumns, gap: 12, alignItems: 'start' },
            children: slots.map(([col, items]) => ({
              id: `row-${row}-col-${col}`,
              type: 'section',
              props: {},
              source: `Reference column ${col}`,
              style: { direction: 'column', gap: 10 },
              children: items.map(item => {
                const c = item.container;
                if (c.style && c.style.width) delete c.style.width;
                return c;
              })
            }))
          });
        }
      }
    }

    const design = Schema.createDesign(repaired.name || 'Generated interface');
    design.screen.components = root.children.length ? [root] : [];
    return design;
  }

  function normalizeDesignPayload(raw, plan) {
    let doc = unwrapPayload(raw);
    if (!doc || typeof doc !== 'object') {
      return Schema.createDesign('Generated Design');
    }

    if (Array.isArray(doc)) {
      doc = {
        meta: { name: 'Generated Design', schemaVersion: Schema.VERSION },
        screen: { id: 's1', components: doc }
      };
    } else if (!doc.screen && Array.isArray(doc.regions)) {
      const repaired = repairDetailedPayload(doc, plan);
      doc = compileRegionsToScreen(repaired, plan);
    } else if (!doc.screen && Array.isArray(doc.components)) {
      doc = {
        meta: doc.meta && typeof doc.meta === 'object' ? doc.meta : {
          name: typeof doc.name === 'string' && doc.name.trim() ? doc.name.trim() : 'Generated Design',
          schemaVersion: Schema.VERSION
        },
        screen: { id: 's1', components: doc.components }
      };
    } else {
      doc = Schema.deepClone(doc);
    }

    const now = new Date().toISOString();
    if (!doc.meta || typeof doc.meta !== 'object' || Array.isArray(doc.meta)) {
      doc.meta = { name: 'Generated Design', schemaVersion: Schema.VERSION, createdAt: now, updatedAt: now };
    } else {
      doc.meta.name = typeof doc.meta.name === 'string' && doc.meta.name.trim()
        ? truncateString(doc.meta.name.trim(), 200)
        : 'Generated Design';
      doc.meta.schemaVersion = doc.meta.schemaVersion || Schema.VERSION;
      doc.meta.createdAt = doc.meta.createdAt || now;
      doc.meta.updatedAt = doc.meta.updatedAt || now;
    }

    if (!doc.screen || typeof doc.screen !== 'object' || Array.isArray(doc.screen)) {
      doc.screen = { id: 's1', components: [] };
    }
    doc.screen.id = typeof doc.screen.id === 'string' && doc.screen.id.trim() ? doc.screen.id.trim() : 's1';
    if (!Array.isArray(doc.screen.components)) {
      doc.screen.components = [];
    }

    const usedIds = new Set();
    let seq = 1;
    function uniqueId(rawId) {
      let id = (typeof rawId === 'string' && rawId.trim()) ? rawId.trim() : `c${seq++}`;
      while (usedIds.has(id)) id = `c${seq++}`;
      usedIds.add(id);
      return id;
    }

    function walkComponent(rawNode, depth) {
      if (!rawNode || typeof rawNode !== 'object' || Array.isArray(rawNode) || depth > 24) return null;
      const originalType = rawNode.type;
      const working = Object.assign({}, rawNode);

      if (working.children === undefined && Array.isArray(working.nodes)) {
        working.children = working.nodes;
      }
      delete working.nodes;

      const normalized = normalizeNodePropsAndStyle(working, false, plan, originalType, false);
      normalized.id = uniqueId(normalized.id);

      if (plan && !normalized.region && Array.isArray(plan.regions) &&
          plan.regions.some(r => r.id === normalized.id)) {
        normalized.region = normalized.id;
      }

      if (normalized.type === 'section' || normalized.type === 'card') {
        const rawChildren = Array.isArray(working.children) ? working.children : [];
        normalized.children = rawChildren
          .map(child => walkComponent(child, depth + 1))
          .filter(Boolean);
      } else {
        delete normalized.children;
      }

      return normalized;
    }

    doc.screen.components = doc.screen.components
      .map(comp => walkComponent(comp, 0))
      .filter(Boolean);

    return doc;
  }

  return {
    extractAndRepairJSON,
    box2dToCrop,
    normalizeStyle,
    normalizeIconName,
    normalizeComponentType,
    flattenRegionNodes,
    repairDetailedPayload,
    normalizeDesignPayload
  };
});
