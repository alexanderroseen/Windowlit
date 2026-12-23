// Reads the markup that the panels write in template literals, without a browser. Every ${…} is flattened: the strings inside it stay,
// the rest becomes DYN ("something that is only known when it runs"), so a tag can be read in one piece with all its possible attributes.
export const DYN = '\u0001';
const REGEX_BEFORE = /(?:^|[(,=:[!&|?{};+\-*%~^<>]|\b(?:return|typeof|case|of|in|do|else|void|delete))$/;

// Each literal: { text, at } where at[i] is the place in the source of text[i].
export function literals(src) {
  const out = [];
  const put = (o, s, at) => { for (const c of s) { o.text += c; o.at.push(at); } };
  const quoted = (i) => {   // returns [text, next]
    const q = src[i]; let s = '', j = i + 1;
    for (; j < src.length && src[j] !== q; j++) { if (src[j] === '\\') { j++; s += src[j] === 'n' ? '\n' : src[j]; } else s += src[j]; }
    return [s, j + 1];
  };
  const template = (i) => {
    const o = { text: '', at: [] }; let j = i + 1;
    while (j < src.length && src[j] !== '`') {
      if (src[j] === '\\') { put(o, src[j + 1], j); j += 2; }
      else if (src[j] === '$' && src[j + 1] === '{') {
        const inner = [], end = code(j + 2, '}', inner), expr = src.slice(j + 2, end);
        const word = /^\s*(?:h\.)?icon\(/.test(expr) && !/\+/.test(expr);
        const useful = word ? [] : inner.filter((x) => !iconName(x.start));
        if (!word && speaks(expr)) put(o, DYN, j);
        for (const x of useful) for (let n = 0; n < x.text.length; n++) { o.text += x.text[n]; o.at.push(x.at[n]); }
        j = end + 1;
      } else { put(o, src[j], j); j++; }
    }
    return [o, j + 1];
  };
  const iconName = (i) => /\bicon\(\s*(?:[^()]*[?:]\s*)?$/.test(src.slice(Math.max(0, i - 80), i));
  // An expression that can only be an icon or nothing gives no words.
  const speaks = (e) => {
    const x = e.replace(/\bicon\((?:[^()]|\([^()]*\))*\)/g, '""');
    return !/^\s*(?:[^?]*\?)?\s*(?:""|'')\s*(?::\s*(?:""|''))?\s*$/.test(x);
  };
  function code(i, stop, into) {
    let depth = 0;
    while (i < src.length) {
      const c = src[i];
      if (c === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); if (i < 0) i = src.length; continue; }
      if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i) + 2; continue; }
      if (c === '"' || c === "'") { const [s, n] = quoted(i); into.push({ text: s, at: Array.from(s, () => i), start: i }); i = n; continue; }
      if (c === '`') { const [o, n] = template(i); into.push({ ...o, start: i }); i = n; continue; }
      if (c === '/' && REGEX_BEFORE.test(src.slice(Math.max(0, i - 12), i).trimEnd())) {
        let set = false; i++;
        for (; i < src.length && (set || src[i] !== '/'); i++) { if (src[i] === '\\') i++; else if (src[i] === '[') set = true; else if (src[i] === ']') set = false; }
        i++; continue;
      }
      if (c === '{') depth++;
      if (c === '}') { if (!depth && stop === '}') return i; depth--; }
      i++;
    }
    return i;
  }
  code(0, '', out);
  return out;
}

const VOID = new Set(['input', 'img', 'br', 'hr', 'link', 'meta', 'source', 'path', 'circle', 'rect', 'line', 'use', 'stop', 'col']);
// A flat list of the tags in one literal, each with its attributes, its ancestors and the text inside it.
export function tags(lit) {
  const s = lit.text, list = [], stack = [];
  for (let i = 0; i < s.length;) {
    const m = /^<(\/?)([a-z][a-z0-9-]*)/i.exec(s.slice(i, i + 40));
    if (!m) { if (s[i] !== '<') for (const t of stack) t.inner += s[i]; i++; continue; }
    let j = i + m[0].length, q = '';
    for (; j < s.length && (q || s[j] !== '>'); j++) { if (q) { if (s[j] === q) q = ''; } else if (s[j] === '"' || s[j] === "'") q = s[j]; }
    const name = m[2].toLowerCase(), raw = s.slice(i + m[0].length, j);
    if (m[1]) { const n = stack.map((t) => t.name).lastIndexOf(name); if (n >= 0) { for (const t of stack.splice(n)) t.closed = true; } }
    else {
      const t = { name, raw, attr: attributes(raw), up: [...stack], inner: '', kids: [], at: lit.at[i], closed: false, cut: j >= s.length };
      for (const u of stack) u.kids.push(t);
      list.push(t); if (!VOID.has(name) && !/\/$/.test(raw)) stack.push(t);
    }
    i = j + 1;
  }
  return list;
}
function attributes(raw) {
  const a = {};
  for (const m of raw.matchAll(/([a-z][\w:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/gi)) a[m[1].toLowerCase()] ??= m[2] ?? m[3] ?? m[4] ?? '';
  return a;
}
export const lineOf = (src, at) => { let n = 1; for (let i = 0; i < at; i++) if (src[i] === '\n') n++; return n; };
