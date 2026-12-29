/* The example homes as a page of their own: a folder of plain files, for GitHub Pages or any other web server.

     node scripts/demo_site.mjs <out> [--from <repo folder>] [--repo owner/name] [--address https://…/] [--pack]
     node scripts/demo_site.mjs --check <folder>

   The page tells the example in the units, the money and the sun of the country the browser is in. ?country=AU in the address shows another one (US, GB, SE …).

   Only the files the card can ask for in a demo home follow. They are read out of the code: every import, every address and every name of a file.
   The card is the one in the repo. Two things are changed in the copy: addresses that only exist in Home Assistant (/windowlit_static/…) lead to the
   file beside, and the links to shops and sources in the catalogues are left out. Then the folder is served under a subfolder and every address is
   asked for (--check does only that). Nothing is published here.

   --pack   fewer files (produkt/pack_modules.py, needs Python and npm). */
import { execFile, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

const SELF = fileURLToPath(import.meta.url), HERE = path.dirname(SELF), CARD = "windowlit-card.js", FLAG = "--expose-internals";
const WWW = "custom_components/windowlit/www/windowlit", STATIC = "/windowlit_static/windowlit/", SHARE = "images/house-day-to-night.webp";
const first = (...l) => l.find((p) => existsSync(p)) || l[0];
const PAGE = first(path.join(HERE, "../produkt/demo-site"), path.join(HERE, "../demo-site")), SOURCE = first(path.join(HERE, "../produkt/src"), path.join(HERE, "../.."));
const PRIVATE = path.join(HERE, "../produkt/exportera_repo.py");

/** Named in the code, but never asked for in a demo home. */
export const LEAVE = {
  "datasource/mqtt.js": "only with dataSource: mqtt",
  "datasource/demo-devices.json": "only a demo without a home of its own",
  "fn/editor.js": "only Home Assistant's card editor",
  "fn/quick-card.js": "a card of its own",
  "fn/adjust-card.js": "a card of its own",
};
/** Asked for, but a new home has none and the card goes on without. The answer here means the same as "not there", so that nothing is missing. */
export const ANSWERS = { "fn/robot-map.json": "{}\n", "fn/grasmatta.json": "null\n", "zb-modeller.json": "null\n", "bild/quick-plan.json": "null\n" };
/** Named as an address, but only asked for without a demo home. */
export const NOT_ASKED = { "house.json": "only a card without a demo home" };
/** The home that begins empty (?home=own): not one of the card's examples, so the page brings it. */
const EMPTY = "own", EMPTY_HOME = '{ "use": true, "wallList": [], "room": [], "openings": [] }\n';
const TEXT = /\.(js|json|html|css|svg|txt|md)$/, KINDS = { js: "text/javascript", json: "application/json", html: "text/html", svg: "image/svg+xml", webp: "image/webp", png: "image/png", jpg: "image/jpeg", woff2: "font/woff2", txt: "text/plain", md: "text/plain" };

const walk = (dir, out = [], base = dir) => { for (const e of readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p, out, base); else out.push(path.relative(base, p).replaceAll("\\", "/")); } return out; };
const text = (...p) => readFileSync(path.join(...p), "utf8");
const bare = (s) => s.replace(/[?#].*$/, "");
const slash = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** What a module names: { imports: [{ address, to }], names: [text], patterns: [RegExp], words: Set, places: [{ start, end, value }] }. at: its own path. */
function reads(code, at) {
  const { parse } = createRequire(import.meta.url)("internal/deps/acorn/acorn/dist/acorn");
  const out = { imports: [], names: new Set(), patterns: [], words: new Set(), places: [], strings: [] };
  const literal = (n) => (n?.type === "Literal" && typeof n.value === "string" ? n.value : n?.type === "TemplateLiteral" && !n.expressions.length ? n.quasis[0].value.cooked : null);
  const start = (n) => { while (n?.type === "BinaryExpression") n = n.left; return literal(n); };   // "./x.js" + version
  const goes = (address, base) => out.imports.push({ address, to: path.posix.normalize(path.posix.join(path.posix.dirname(base), bare(address))) });
  // The module an address starts from: this one, or in a packed file the one it was: new URL("../fn/x.js", import.meta.url).href
  const baseOf = (n) => { if (n?.type === "MemberExpression" && n.object.type === "NewExpression") n = n.object; const a = n?.type === "NewExpression" && start(n.arguments[0]); return a ? path.posix.join(path.posix.dirname(baseOf(n.arguments[1])), bare(a)) : at; };
  const fits = (n, base) => {   // `./fn/${name}.js`: the files that fit, when their name is a word somewhere in the code
    const whole = bare(n.quasis.map((x) => x.value.cooked || "").join("\0"));
    if (/^\.{0,2}\//.test(whole) && /\0[^/]*\.(js|json|jpg|png|svg|woff2)$/.test(whole)) out.patterns.push(new RegExp("^" + path.posix.normalize(path.posix.join(path.posix.dirname(base), whole.replace(/^\//, ""))).split("\0").map(slash).join("([\\w-]+)") + "$"));
  };
  const said = (s) => { out.strings.push(s); if (/^[\w-]+$/.test(s)) out.words.add(s); else for (const w of s.match(/[\w./-]+/g) || []) { if (/\w\.(js|json|woff2|jpg|png|svg|webp)$/.test(w)) out.names.add(w); } };
  const seen = (n) => {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n)) { n.forEach(seen); return; }
    if (!n.type) return;
    if (/^(Import|Export(Named|All))Declaration$/.test(n.type) && n.source) { goes(n.source.value, at); if (n.type !== "ImportDeclaration") seen(n.declaration); return; }
    if (n.type === "ImportExpression" && start(n.source)) goes(start(n.source), at);
    if (n.type === "NewExpression" && n.callee.name === "URL" && /import\.meta|HERE/.test(code.slice(n.start, n.end))) { const a = start(n.arguments[0]), b = baseOf(n.arguments[1]); if (a && /\w\.\w+$/.test(bare(a))) goes(a, b); let q = n.arguments[0]; while (q?.type === "BinaryExpression") q = q.left; if (b !== at && q?.type === "TemplateLiteral") fits(q, b); }
    if (n.type === "Literal" && typeof n.value === "string") { said(n.value); if (n.value.startsWith(STATIC)) out.places.push({ start: n.start, end: n.end, value: n.value }); }
    if (n.type === "TemplateElement") said(n.value.cooked || "");
    if (n.type === "Property" && n.key.type === "Identifier") out.words.add(n.key.name);
    if (n.type === "TemplateLiteral" && n.expressions.length) fits(n, at);
    for (const k in n) if (k !== "type") seen(n[k]);
  };
  seen(parse(code, { ecmaVersion: "latest", sourceType: "module" }));
  return out;
}

/** The files a demo home can ask for: { files: Map(path → who names it), missing: [{ from, address }], patterns }. */
export function needed(www, homes) {
  const all = walk(www), have = new Set(all), byName = Map.groupBy(all, (f) => path.posix.basename(f)), files = new Map(), missing = [], patterns = [], words = new Set(), queue = [];
  const leave = (f) => Object.hasOwn(LEAVE, f) || (f.startsWith("demo_homes/") && !homes.includes(path.posix.basename(f, ".json")));
  const add = (f, from) => { if (files.has(f) || leave(f)) return; files.set(f, from); queue.push(f); };
  add(CARD, "the page"); for (const h of homes) add(`demo_homes/${h}.json`, "the page");
  while (queue.length) {
    while (queue.length) {
      const f = queue.shift(), dir = path.posix.dirname(f), to = (s) => path.posix.normalize(path.posix.join(dir, bare(s)));
      if (f.endsWith(".json")) for (const w of text(www, f).match(/(?<=")[\w-]+(?=")/g) || []) words.add(w);
      if (!f.endsWith(".js")) continue;
      const r = reads(text(www, f), f); r.words.forEach((w) => words.add(w)); r.patterns.forEach((p) => patterns.push([p, f]));
      for (const { address, to: t } of r.imports) if (have.has(t)) add(t, f); else if (!Object.hasOwn(ANSWERS, t) && !Object.hasOwn(NOT_ASKED, t)) missing.push({ from: f, address });
      for (const s of r.names) { const t = s.startsWith(STATIC) ? s.slice(STATIC.length) : to(s), same = byName.get(path.posix.basename(s)) || []; if (have.has(t)) add(t, f); else if (same.length === 1) add(same[0], f); }
    }
    for (const [p, from] of patterns) for (const f of all) { const m = p.exec(f); if (m && m.slice(1).every((w) => words.has(w))) add(f, from); }
  }
  if ([...files.keys()].some((f) => f.startsWith("fonts/"))) add("fonts/LICENSE.txt", "the fonts");
  return { files, missing, all };
}

/** Addresses that only exist in Home Assistant lead to the file beside instead. */
function beside(code, at) {
  if (!code.includes(STATIC)) return code;
  for (const p of reads(code, at).places.sort((a, b) => b.start - a.start)) {
    let to = path.posix.relative(path.posix.dirname(at), p.value.slice(STATIC.length)) || "."; if (!to.startsWith(".")) to = "./" + to; if (p.value.endsWith("/")) to += "/";
    code = code.slice(0, p.start) + `new URL(${JSON.stringify(to)}, import.meta.url).pathname` + code.slice(p.end);
  }
  return code;
}
/** The catalogues without the links to shops and sources. The credit in battery-types.json stays: it belongs to the licence. */
function unlinked(value) {
  const link = (v) => typeof v === "string" && /^https?:\/\//.test(v);
  if (Array.isArray(value)) return value.map((v) => (link(v) ? "" : unlinked(v)));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).filter(([, v]) => !link(v) && !(Array.isArray(v) && v.length && v.every(link))).map(([k, v]) => [k, unlinked(v)]));
  return value;
}

function webpSize(file) {
  const b = readFileSync(file), kind = b.toString("latin1", 12, 16);
  if (kind === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (kind === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, (n >> 14 & 0x3fff) + 1];
}

export function build({ out, from = SOURCE, repo, address, pack = false }) {
  if (!existsSync(path.join(from, WWW, CARD))) throw new Error(`No Windowlit in ${from}`);
  const manifest = JSON.parse(text(from, "custom_components/windowlit/manifest.json")); repo ||= /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)/.exec(manifest.documentation)?.[1] || "";
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error("--repo must look like owner/name");
  const [owner, name] = repo.split("/"), page = new URL(address || `https://${owner.toLowerCase()}.github.io/${name}/`).href.replace(/\/?$/, "/");
  if (existsSync(out) && readdirSync(out).length && !existsSync(path.join(out, "windowlit", CARD))) throw new Error(`${out} is not empty and is not a demo page: choose another folder`);
  let www = path.join(from, WWW), temporary = "";
  try {
    if (pack && !existsSync(path.join(www, "pack"))) {
      temporary = mkdtempSync(path.join(tmpdir(), "windowlit-demo-")); cpSync(www, temporary, { recursive: true });
      const r = spawnSync("python", ["-X", "utf8", path.join(HERE, "../produkt/pack_modules.py"), "pack", temporary], { encoding: "utf8" });
      if (r.status !== 0) throw new Error("Packing failed: " + (r.stderr || r.error)); www = temporary;
    }
    const html = text(PAGE, "index.html"), homes = [...html.matchAll(/<option value="([a-z0-9-]+)" data-t>/g)].map((m) => m[1]).filter((h) => h !== EMPTY);
    const { files, missing, all } = needed(www, homes);
    if (missing.length) throw new Error("Files that are asked for and do not exist: " + missing.map((m) => `${m.address} (${m.from})`).join(", "));
    const langs = first(path.join(from, "custom_components/windowlit/lang"), path.join(HERE, "../produkt/lang")), languages = existsSync(langs) ? readdirSync(langs).filter((f) => /^[a-z]{2,3}\.json$/.test(f)).map((f) => f.slice(0, -5)).sort() : [];

    rmSync(out, { recursive: true, force: true });
    const put = (f, data) => { const p = path.join(out, f); mkdirSync(path.dirname(p), { recursive: true }); writeFileSync(p, data); };
    for (const f of files.keys()) {
      let data = readFileSync(path.join(www, f));
      if (f.endsWith(".js")) { const s = data.toString("utf8"), n = beside(s, f); if (n !== s) data = n; }
      else if (f.endsWith(".json") && f !== "fn/battery-types.json" && data.includes('"http')) data = JSON.stringify(unlinked(JSON.parse(data)));
      put("windowlit/" + f, data);
    }
    for (const [f, data] of Object.entries(ANSWERS)) put("windowlit/" + f, data);
    put(`windowlit/demo_homes/${EMPTY}.json`, EMPTY_HOME);
    for (const l of languages) { put(`lang/${l}.json`, readFileSync(path.join(langs, l + ".json"))); if (existsSync(path.join(PAGE, "texts", l + ".json"))) put(`texts/${l}.json`, readFileSync(path.join(PAGE, "texts", l + ".json"))); }
    const word = (l) => { const s = new Intl.DisplayNames([l], { type: "language" }).of(l); return s[0].toLocaleUpperCase(l) + s.slice(1); };
    const [width, height] = webpSize(path.join(from, SHARE)), version = manifest.version;
    const values = { VERSION: version, REPO: repo, ADDRESS: page, WIDTH: width, HEIGHT: height, LANGUAGES: ["en", ...languages].map((l) => `    <option value="${l}" lang="${l}"${existsSync(path.join(out, "texts", l + ".json")) ? " data-texts" : ""}>${word(l)}</option>`).join("\n") };
    for (const f of ["index.html", "site.js"]) put(f, text(PAGE, f).replaceAll("\r\n", "\n").replace(/%([A-Z]+)%/g, (m, k) => values[k] ?? m));
    put("share.webp", readFileSync(path.join(from, SHARE))); put("icon.png", readFileSync(path.join(from, "custom_components/windowlit/brand/icon.png"))); put(".nojekyll", "");   // without .nojekyll a branch on GitHub Pages leaves out some files
    for (const f of ["LICENSE", "THIRD-PARTY.md", "geist-ofl.txt", "instrumentserif-ofl.txt", ...(files.has("pdf.min.js") ? ["pdfjs-license.txt"] : [])]) put(f, readFileSync(path.join(from, f)));
    return { version, homes, languages, page, repo, left: all.filter((f) => !files.has(f)) };
  } finally { if (temporary) rmSync(temporary, { recursive: true, force: true }); }
}

/** Files, kB, and kB as a web server sends them: text is packed with gzip, pictures and fonts are packed already. */
export function size(out) {
  let kb = 0, sent = 0; const files = walk(out);
  for (const f of files) { const b = readFileSync(path.join(out, f)); kb += b.length; sent += TEXT.test(f) ? gzipSync(b).length : b.length; }
  return { files: files.length, kB: Math.round(kb / 1000), gzip: Math.round(sent / 1000) };
}

/** A plain web server with the folder under /some/where/. */
export function serve(out, base = "/some/where/") {
  const asked = [], root = path.resolve(out);
  const server = createServer((q, a) => {
    const u = new URL(q.url, "http://x"), f = path.resolve(root, "." + path.posix.normalize("/" + decodeURIComponent(u.pathname).slice(base.length))), file = u.pathname.endsWith("/") ? path.join(f, "index.html") : f;
    const ok = u.pathname.startsWith(base) && (file + path.sep).startsWith(root + path.sep) && existsSync(file) && statSync(file).isFile(); asked.push(u.pathname + (ok ? "" : " 404"));
    a.writeHead(ok ? 200 : 404, { "Content-Type": KINDS[path.extname(file).slice(1)] || "application/octet-stream" }); a.end(ok ? readFileSync(file) : "");
  });
  return new Promise((done) => server.listen(0, "127.0.0.1", () => done({ server, asked, address: `http://127.0.0.1:${server.address().port}${base}` })));
}

const CREDIT = "https://github.com/zloirock/core-js";   // pdf.js names a library it was built with, in a text nobody is shown
const NAMESPACES = /^http:\/\/(www\.w3\.org|www\.xfa\.(org|com)|ns\.adobe\.com|www\.aiim\.org|purl\.org)\//;   // names, never fetched
/** What is wrong with the folder, as sentences: files that are asked for and not found, addresses to other sites, addresses outside the folder. */
export async function check(out) {
  const wrong = [], { server, address } = await serve(out), root = new URL(address), seen = new Map();
  const ask = async (to, from) => {
    const u = new URL(to, address); u.hash = ""; const key = u.origin + u.pathname;
    if (u.origin !== root.origin) { wrong.push(`${from} asks another site: ${u.href}`); return null; }
    if (!u.pathname.startsWith(root.pathname)) { wrong.push(`${from} asks outside the folder: ${u.pathname}`); return null; }
    if (!seen.has(key)) seen.set(key, fetch(u).then(async (r) => (r.ok ? await r.text() : null)));
    const got = await seen.get(key); if (got === null) wrong.push(`${from} asks for ${u.pathname.slice(root.pathname.length)}, which does not exist`);
    return got;
  };
  try {
    const html = await ask(address, "the visitor") || "", at = html.match(/property="og:url" content="([^"]+)"/)?.[1] || "", links = [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map((m) => m[1]);
    if (new Set(links).size !== 1 || !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+#install$/.test(links[0])) wrong.push("index.html must lead to the installation and nowhere else: " + links.join(", "));
    for (const [, s] of html.matchAll(/<(?:script|img|link)\b[^>]*\b(?:src|href)="([^"]+)"/g)) await ask(s, "index.html");
    for (const [, s] of html.matchAll(/https?:\/\/([^"'\s<]+)/g)) if (!at || !("https://" + s).startsWith(at) && !links.includes("https://" + s)) wrong.push("index.html names another site: " + s);
    if (!html.includes(`content="${at}share.webp"`) || await ask("share.webp", "the picture for sharing") === null) wrong.push("The picture for sharing is not in the folder");
    if (/%[A-Z]+%/.test(html)) wrong.push("index.html is not filled in");
    const options = (id) => [...(html.match(new RegExp(`<select id="${id}">([\\s\\S]*?)</select>`))?.[1] || "").matchAll(/<option value="([^"]+)"([^>]*)>/g)].map((m) => [m[1], m[2]]);
    for (const [h] of options("home")) await ask(`windowlit/demo_homes/${h}.json`, "the choice of home");
    for (const [l, more] of options("language")) { if (l !== "en") await ask(`lang/${l}.json`, "the choice of language"); if (more.includes("data-texts")) await ask(`texts/${l}.json`, "the choice of language"); }

    const have = new Set(walk(out)), queue = ["site.js", "windowlit/" + CARD], done = new Set(queue);
    while (queue.length) {
      const f = queue.shift(), code = await ask(f, "the page"); if (code === null) continue;
      const r = reads(code, f), named = new Set([...r.names].map((n) => path.posix.basename(n)));
      for (const s of new Set(r.imports.map((i) => (/^[a-z]+:/i.test(i.address) ? i.address : i.to)))) {
        const to = new URL(s, address), file = to.pathname.slice(root.pathname.length), own = file.replace(/^windowlit\//, "");
        if (to.origin === root.origin && (Object.hasOwn(LEAVE, own) || Object.hasOwn(NOT_ASKED, own))) continue;
        if (await ask(to, f) !== null && file.endsWith(".js") && !done.has(file)) { done.add(file); queue.push(file); }
      }
      for (const f2 of have) if (f2.endsWith(".js") && !done.has(f2) && f2 !== "site.js" && (named.has(path.posix.basename(f2)) || r.patterns.some((p) => p.test(f2)))) { done.add(f2); queue.push(f2); }
      for (const s of r.strings) for (const [link] of s.matchAll(/https?:\/\/[\w-]+(?:\.[\w-]+)+[^\s"'<>)]*/g)) if (!NAMESPACES.test(link + "/") && !(/\/pdf(\.worker)?\.min\.js$/.test(f) && link.startsWith(CREDIT))) wrong.push(`${f} names another site: ${link}`);
      if (r.places.length) wrong.push(`${f} asks Home Assistant for ${r.places[0].value}`);
    }
    for (const f of have) {
      if (f.endsWith(".js") && !done.has(f)) wrong.push(`${f} is never asked for`);
      if (f.startsWith("windowlit/") && f.endsWith(".json") && f !== "windowlit/fn/battery-types.json" && /"https?:/.test(text(out, f))) wrong.push(`${f} leads to another site`);
    }
    return { wrong: [...new Set(wrong)], asked: seen.size };
  } finally { server.close(); server.closeAllConnections(); }
}

/** pdfjs-dist 4.10.38, legacy/build/pdf.worker.min.mjs, exactly as Mozilla published it: the letters of a name can stand by chance in the programs it carries as text (base64). */
const PUBLISHED = { "windowlit/pdf.worker.min.js": "bd88805178a26c729db8c0107a5b630cb900ec070f4d8c7529a3e45530afd41d" };
/** The search for private data that every release goes through (exportera_repo.py), on the page. null where that script is not: in the public repo everything has been through it. */
export async function privateData(out, { repo, page }) {
  if (!existsSync(PRIVATE)) return null;
  const copy = mkdtempSync(path.join(tmpdir(), "windowlit-private-")), parts = Array.from({ length: 4 }, () => ({ size: 0 })), owner = /Copyright \(c\) [\d-]+ (.+)/.exec(text(out, "LICENSE"))?.[1].trim() || "";
  const code = "import json,pathlib,sys;sys.path.insert(0,sys.argv[1]);import exportera_repo as e;print(json.dumps(e.privata_data(pathlib.Path(sys.argv[2]),None,sys.argv[3])))";
  try {   // laid out as in the repo, since the pictures and fonts are compared with the approved ones by their place there, in four parts that are searched at the same time
    for (const [f, size] of walk(out).map((f) => [f, statSync(path.join(out, f)).size]).sort((a, b) => b[1] - a[1])) {
      if (f === ".nojekyll" || PUBLISHED[f] && createHash("sha256").update(text(out, f).replaceAll("\r\n", "\n")).digest("hex") === PUBLISHED[f]) continue;
      const part = parts.reduce((a, b) => (b.size < a.size ? b : a)); part.size += size;
      const to = path.join(copy, String(parts.indexOf(part)), f.startsWith("windowlit/") ? path.posix.join(WWW, f.slice(10)) : f === "share.webp" ? SHARE : f === "index.html" ? "index.html.txt" : f);
      mkdirSync(path.dirname(to), { recursive: true }); let data = readFileSync(path.join(out, f));
      if (f === "index.html") data = data.toString("utf8").replaceAll(`https://github.com/${repo}#`, "repo#").replaceAll(page, "page/");   // as the release does with the links in the README
      writeFileSync(to, data);
    }
    const found = await Promise.all(parts.map((part, i) => (part.size ? new Promise((ok, no) => execFile("python", ["-X", "utf8", "-B", "-c", code, path.dirname(PRIVATE), path.join(copy, String(i)), owner], { encoding: "utf8", maxBuffer: 1e8 }, (e, said) => (e ? no(new Error("The search for private data could not run: " + e.message)) : ok(JSON.parse(said))))) : [])));
    return found.flat();
  } finally { rmSync(copy, { recursive: true, force: true }); }
}

async function main(args) {
  const value = (n) => { const i = args.indexOf(n); return i < 0 ? undefined : args.splice(i, 2)[1]; }, flag = (n) => { const i = args.indexOf(n); return i >= 0 && !!args.splice(i, 1); };
  const only = flag("--check"), pack = flag("--pack"), from = value("--from"), repo = value("--repo"), address = value("--address"), [out, ...more] = args;
  if (!out || more.length || out.startsWith("--")) throw new Error("node demo_site.mjs <out> [--from <repo folder>] [--repo owner/name] [--address https://…/] [--pack], or --check <folder>");
  const made = only ? null : build({ out, from, repo, address, pack }), { wrong, asked } = await check(out), hits = made ? await privateData(out, made) : null, s = size(out);
  if (made) console.log(`Windowlit ${made.version}: ${made.homes.length} homes, languages: ${["en", ...made.languages].join(", ")}`);
  console.log(`${s.files} files, ${s.kB} kB, ${s.gzip} kB with gzip. ${asked} addresses asked for.`);
  if (made) console.log(hits ? `Private data: ${hits.length} hits` : "Private data: not searched here, the release does that");
  for (const w of [...wrong, ...(hits || [])]) console.error("- " + w);
  return wrong.length || hits?.length ? 1 : 0;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  if (!process.execArgv.includes(FLAG)) process.exitCode = spawnSync(process.execPath, [FLAG, SELF, ...process.argv.slice(2)], { stdio: "inherit" }).status ?? 1;   // Node's own reader of JavaScript, so that nothing has to be installed
  else try { process.exitCode = await main(process.argv.slice(2)); } catch (e) { console.error("STOP: " + e.message); process.exitCode = 1; }
}
