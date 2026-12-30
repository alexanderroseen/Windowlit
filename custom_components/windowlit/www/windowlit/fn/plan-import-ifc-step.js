import { INSTEAD } from "./file-kind.js";

// STEP physical file. Keep the arguments as text until a drawing actually needs them.
const decode = s => s.replace(/''/g, "'").replace(/\\X2\\([0-9a-f]+)\\X0\\/gi,
  (_, hex) => hex.replace(/..../g, x => String.fromCharCode(parseInt(x, 16))))
  .replace(/\\S\\(.)/g, (_, c) => String.fromCharCode(c.charCodeAt(0) + 128))
  .replace(/\\X\\(..)/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));

function values(raw) {
  const tokens = raw.match(/'(?:''|[^'])*'|[()]|[^(),\s']+/g) || [];
  const stack = [[]];
  for (const t of tokens) {
    if (t === "(") {
      if (stack.length > 64) throw new Error(damaged);
      stack.push([]);
    }
    else if (t === ")") {
      const row = stack.pop();
      if (!stack.length) return [];
      const list = stack.at(-1);
      if (typeof list.at(-1) === "string" && /^IFC\w+$/i.test(list.at(-1))) list.pop(); // typed measure
      list.push(row);
    } else stack.at(-1).push(t[0] === "'" ? decode(t.slice(1, -1)) : /^[*$]$/.test(t) ? null : Number.isFinite(+t) ? +t : t);
  }
  return stack[0];
}

export const list = x => Array.isArray(x) ? x : [];
export const MAX_BYTES = 64_000_000;
const damaged = INSTEAD.incompleteIfc;

// Keep quote and comment state across chunks. A semicolon inside a name is data.
async function statements(file, accept) {
  const decoder = new TextDecoder(), chunk = 256 * 1024;
  let part = "", quoted = false, comment = false, carry = "", last = performance.now();
  for (let offset = 0; offset < file.size; offset += chunk) {
    const bytes = await file.slice(offset, offset + chunk).arrayBuffer();
    const more = offset + chunk < file.size;
    const text = carry + decoder.decode(bytes, { stream: more });
    let start = 0;
    let i = 0;
    for (; i < text.length; i++) {
      const c = text[i];
      if (more && i === text.length - 1 && (c === "/" || c === "*")) break;
      if (comment) {
        if (c === "*" && text[i+1] === "/") { comment = false; start = i + 2; i++; }
      } else if (c === "'") quoted = !quoted;
      else if (!quoted && c === "/" && text[i+1] === "*") {
        part += text.slice(start, i) + " ";
        comment = true; i++;
      } else if (!quoted && c === ";") {
        accept((part + text.slice(start, i)).trim());
        part = ""; start = i + 1;
      }
    }
    carry = text.slice(i);
    if (!comment) part += text.slice(start, i);
    if (performance.now() - last >= 8) {
      await new Promise(resolve => setTimeout(resolve, 0));
      last = performance.now();
    }
  }
  if (part.trim() || quoted || comment) throw new Error(damaged);
}

export async function step(file) {
  if (/\.ifczip$/i.test(file.name)) throw new Error(INSTEAD.ifczip);
  if (/\.ifcxml$/i.test(file.name)) throw new Error(INSTEAD.ifcxml);
  if (file.size > MAX_BYTES) throw new Error("The IFC file is larger than 64 MB. Export just the building without detailed objects");
  const rows = new Map(), groups = new Map();
  let phase = "start";
  await statements(file, line => {
    if (phase === "start" && /^ISO-10303-21$/i.test(line)) { phase = "header"; return; }
    if (phase === "header") { if (/^DATA$/i.test(line)) phase = "data"; return; }
    if (phase === "data" && /^ENDSEC$/i.test(line)) { phase = "footer"; return; }
    if (phase === "footer" && /^END-ISO-10303-21$/i.test(line)) { phase = "done"; return; }
    const m = phase === "data" && /^#(\d+)\s*=\s*IFC(\w+)\s*\(([\s\S]*)\)$/i.exec(line);
    if (!m || rows.has("#" + m[1])) throw new Error(damaged);
    const id = "#" + m[1], type = m[2].toUpperCase();
    // Validate the nesting even for records whose arguments are never requested.
    let depth = 0, quoted = false;
    for (let i=0; i<m[3].length; i++) {
      const c = m[3][i];
      if (c === "'") quoted = !quoted;
      else if (!quoted && c === "(" && ++depth > 64) throw new Error(damaged);
      else if (!quoted && c === ")" && --depth < 0) throw new Error(damaged);
    }
    if (depth || quoted) throw new Error(damaged);
    rows.set(id, { type, raw: m[3] });
    if (!groups.has(type)) groups.set(type, []);
    groups.get(type).push(id);
  });
  if (phase !== "done") throw new Error(damaged);
  const type = id => rows.get(id)?.type, all = t => groups.get(t) || [];
  const args = id => {
    const row = rows.get(id);
    return row ? row.args ??= values(row.raw) : [];
  };
  return { type, all, args };
}

const prefix = { ".MILLI.": .001, ".CENTI.": .01, ".DECI.": .1, ".KILO.": 1000 };
export function units({ args, all, type }, kind, explicit) {
  function scale(id, depth = 0) {
    const [, unit, name, factor] = args(id);
    if (unit !== kind || depth > 8) return;
    if (type(id) === "SIUNIT") return name == null ? 1 : prefix[name];
    if (type(id) === "CONVERSIONBASEDUNIT") {
      const [amount, base] = args(factor);
      return Number(amount) * scale(base, depth + 1);
    }
  }
  if (explicit) return scale(explicit);
  const assignment = args(all("PROJECT")[0])[8] ?? all("UNITASSIGNMENT")[0];
  const scales = new Set(list(args(assignment)[0]).filter(id => args(id)[1] === kind).map(id => scale(id)));
  const [n] = scales;
  if (scales.size === 1 && n > 0 && Number.isFinite(n)) return n;
}
