"""Fewer files at the first view: puts the card's modules together in a few packs, in an export (never in the source).

    python -X utf8 pack_modules.py pack EXPORT [--maps DIR]     packs the export in place
    python -X utf8 pack_modules.py zip EXPORT windowlit.zip     packs a copy and makes the file that HACS downloads; the export is left as it is
    python -X utf8 pack_modules.py measure TREE [TREE ...]      files, kB and rounds at the first view, packed or not
    python -X utf8 pack_modules.py where DIR pack/room.js:120:5 which source file and line a place in a pack came from

The packing is done by Rollup (MIT, https://rollupjs.org) and the comments are found by Acorn (MIT, https://github.com/acornjs/acorn). Both are
fetched from npm in the exact versions below and checked against their fingerprints. Nothing of them ends up in the export.

- Every module has one home: a pack or its own file, never both, so there is never a second copy of its state.
- Every address stays. The file of a packed module becomes a line that hands on what the pack has, for other people's cards and saved addresses.
- What was fetched when needed still is. A pack is fetched when the first of its modules is asked for.
- Names are kept and only comments are taken out (never a licence), so an error names the function; `where` gives the file and line.
"""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile

ROLLUP, ACORN = "5.2.1", "8.19.2"
FINGERPRINTS = {   # npm's own, from the day the version was chosen (2026-12-26)
    "rollup": "sha512-avEk+LLxNFNQ+khpQG0cxmUlIR8nCrVIq1uxOSLgODgnQDYgJX3u5tAOxHxRSJLCXqbacxcNWm+hD9T99hYMsw==",
    "acorn": "sha512-UlXz1bm+5jr58+6wbIbp2doUeFW8j+aQzLQjdP5o3jymYJ4GzQcYgqEKrMXG+4GSaQ3UB6pF6TmtxQwLmLq6gA==",
}
MACHINE = {   # the part of Rollup that is made for one kind of computer
    "win32": ("@rollup/rollup-win32-x64-msvc", "sha512-WrLwQSmETRyVHHNJ8Qq8gERnJMXShdPe53Lb6vbNVUd/NAxkfJL6vbmdBaWATbF+l4XdxCIhiksYqn0Dn7mnlg=="),
    "linux": ("@rollup/rollup-linux-x64-gnu", "sha512-Ii01pEVTu5X2AJWm0a4X0GGZbpPPfr9qbkTs1ibNoWrLXxZ0lSuuSBQzy3pXsZBjIdIRed/g3pb+g0Akp8aVPg=="),   # GitHub
}
WEB = Path("custom_components/windowlit/www/windowlit")
TOOL = Path(os.environ.get("WINDOWLIT_PACK_TOOL") or Path(__file__).resolve().parents[1] / "ut/pack-tool")   # not in git
PACKS = ("load", "three", "start", "readings", "plan", "shared", "house", "status", "energy", "details", "rooms", "features", "admin", "shapes", "drawing", "quick", "dashboard", "catalogue", "catalogue-indoors", "catalogue-garden")


def tool():
    """Rollup in its own folder, fetched once."""
    home = TOOL / f"{ROLLUP}-{ACORN}"
    if not (home / "node_modules/rollup/dist/es/rollup.js").is_file():
        shutil.rmtree(home, ignore_errors=True)
        home.mkdir(parents=True)
        (home / "package.json").write_text(json.dumps({"private": True, "dependencies": {"rollup": ROLLUP, "acorn": ACORN}}), encoding="utf8")
        npm = shutil.which("npm")
        if not npm:
            raise ValueError("npm is missing: install Node.js 22 or later")
        subprocess.run([npm, "install", "--ignore-scripts", "--no-audit", "--no-fund"], cwd=home, check=True, stdout=subprocess.DEVNULL)
    if sys.platform not in MACHINE:
        raise ValueError(f"No reviewed Rollup for {sys.platform}")
    lock = json.loads((home / "package-lock.json").read_text(encoding="utf8"))["packages"]
    for name, value in (*FINGERPRINTS.items(), MACHINE[sys.platform]):
        entry = lock.get("node_modules/" + name)
        if not entry or entry.get("integrity") != value:
            raise ValueError(f"{name} is not the file that was reviewed. Delete {home} and try again.")
    return home / "node_modules"


def web(folder):
    folder = Path(folder).resolve()
    for root in (folder / WEB, folder):
        if (root / "windowlit-card.js").is_file():
            return root
    raise ValueError(f"No Windowlit export in {folder}")


def node(job, **values):
    values["rollup"] = tool().as_uri() + "/rollup/dist/es/"; values["acorn"] = tool().as_uri() + "/acorn/dist/acorn.mjs"
    done = subprocess.run(["node", "--input-type=module", "-e", COMMON + job, json.dumps(values)], stdout=subprocess.PIPE, encoding="utf8")
    if done.returncode:
        raise ValueError("see above")
    return json.loads(done.stdout)


def pack(folder, maps=None):
    root = web(folder)
    if (root / "pack").exists():
        raise ValueError("Already packed")
    result = node(PACK, root=str(root), packs=PACKS)
    # Everything is made before anything is written: a failure leaves the export as it was.
    for name, code in result["files"].items():
        path = root / name
        path.parent.mkdir(exist_ok=True)
        path.write_text(code, encoding="utf8", newline="")
    if maps:
        for name, text in result["maps"].items():
            path = Path(maps) / (name + ".map")
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text, encoding="utf8")
    return result


def pack_zip(folder, target, maps=None):
    """windowlit.zip: the integration with its code in packs. HACS unpacks it straight into custom_components/windowlit. The same export gives the same bytes."""
    source, target = Path(folder).resolve() / "custom_components/windowlit", Path(target).resolve()
    if target.exists():
        raise ValueError(f"{target} is already there")
    with tempfile.TemporaryDirectory() as temporary:
        copy = Path(temporary) / "custom_components/windowlit"
        shutil.copytree(source, copy, ignore=shutil.ignore_patterns("__pycache__"))
        result, half = pack(temporary, maps), Path(temporary) / "windowlit.zip"
        with zipfile.ZipFile(half, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
            for f in sorted(copy.rglob("*"), key=lambda f: f.relative_to(copy).as_posix()):
                if f.is_file():
                    row = zipfile.ZipInfo(f.relative_to(copy).as_posix(), (2026, 1, 1, 0, 0, 0)); row.compress_type = zipfile.ZIP_DEFLATED; row.external_attr = 0o644 << 16; row.create_system = 3
                    z.writestr(row, f.read_bytes(), compresslevel=9)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(half, target)
    return result


def measure(folder):
    return node(MEASURE, root=str(web(folder)))


def where(maps, places):
    return node(WHERE, root=str(web(Path(__file__).resolve().parent / "src")), maps=str(Path(maps).resolve()), places=places)


# ---------------------------------------------------------------------------------------------------------------------------------
# What is fetched at the first view. The first list is every page's, the others are what the code asks for by itself while a home is
# opened: a drawn house with a plot, for an administrator on a computer (the most there is). Read from the code: when an import moves, this follows.
COMMON = r"""
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import { pathToFileURL } from "node:url"; import { createHash } from "node:crypto";
const JOB = JSON.parse(process.argv[1]), { root } = JOB, { parseAst } = await import(JOB.rollup + "parseAst.js");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8"), has = (f) => fs.existsSync(path.join(root, f));
const files = fs.readdirSync(root, { recursive: true }).map((f) => f.replaceAll("\\", "/")).filter((f) => f.endsWith(".js")).sort();
const beside = (f, s) => path.posix.join(path.posix.dirname(f), s.split(/[?#]/)[0]);
const links = new Map();   // module -> the modules it names in import and export lines
const linksOf = (f) => { if (!links.has(f)) links.set(f, [...new Set(parseAst(read(f)).body.filter((n) => n.source).map((n) => beside(f, n.source.value)))]); return links.get(f); };
const closure = (roots, not = new Set()) => { const s = new Set(), q = [...roots]; while (q.length) { const f = q.pop(); if (!s.has(f) && !not.has(f)) { s.add(f); q.push(...linksOf(f)); } } return s; };
// Home Assistant fetches these on every page, also where there is no card. They must never bring a pack.
const EVERY_PAGE = ["fn/loader.js", "panel.js"];
const { moduleFile } = await import(pathToFileURL(path.join(root, "fn/field-names.js")).href), fn = (id) => "fn/" + moduleFile(id) + ".js";
const { FEATURES } = await import(pathToFileURL(path.join(root, "functions.js")).href);
const onAtStart = (admin) => FEATURES.filter((f) => f.standard[2] && !f.profile && !!f.admin === admin).map((f) => fn(f.id));
const QUICK_BY_ITSELF = ["fn/ask-first.js", "fn/media.js", "fn/ha-storage.js"];
const QUICK_LATER = ["fn/quick-values.js", "fn/quick-weather.js", "fn/quick-plan.js"];
const parts = (names) => names.split(" ").map((p) => `fn/home-templates-${p}.js`);
// [who asks, what]. Only what a home gets without anybody touching it.
const BY_ITSELF = [
  ["windowlit-card.js", ["datasource.js", "fn/source-row.js", "fn/version.js", "fn/surface-texture.js", "fn/ha-storage.js", "fn/collapse.js", "fn/ui/kommande.js", "fn/ui/hand-rows.js", "fn/former.js",
    "fn/planbuild-format.js", "fn/opening-build.js", "fn/opening-styles.js", "fn/planbuild-materials.js", "fn/planbuild-roof.js", "fn/planbuild-ground.js", "fn/planbygge-yard.js", "fn/planbygge-items.js", "fn/indoor-templates.js", "fn/planbygge-interior.js",
    "fn/garden-plants.js", "fn/light-map.js", "fn/water-points.js", "fn/plant-registry.js", fn("returnTo"), "fn/wall-panel.js", "fn/touch-camera.js", "fn/found-row.js", "fn/ground-snow.js", "functions.js"]],
  ["functions.js", ["fn/system.js", ...onAtStart(false), ...onAtStart(true)]],
  ["fn/trees.js", ["fn/tree-shapes.js"]], ["fn/items.js", ["fn/furnish-module.js"]], ["fn/show-when.js", ["fn/living.js", "fn/floors.js"]], ["fn/open.js", ["fn/open-surface.js"]],
  ["fn/time.js", ["fn/away-section.js", "fn/room-day-view.js"]], ["fn/weather.js", ["fn/weather-layer.js"]], ["fn/home.js", ["fn/waves.js"]], ["fn/energy.js", ["fn/energy-lines.js", "fn/system/ev-find.js"]],
  ["fn/planbuild.js", ["fn/surface-build.js"]],   // when the drawing has a floor in two parts or a wall with a colour of its own. What fewer homes have is in the pack "shapes"
];
"""

PACK = r"""
const { rollup, VERSION } = await import(JOB.rollup + "rollup.js"), { parse } = await import(JOB.acorn);
// Every line stays where it is, so that a place in a pack leads to the right line of the source.
const withoutComments = (code) => {
  const found = []; parse(code, { ecmaVersion: "latest", sourceType: "module", onComment: found });
  for (const c of found.reverse()) if (!/@license|@preserve|@cc_on|copyright|[#@]__\w+__|^!/i.test(c.value)) code = code.slice(0, c.start) + (c.value.replace(/[^\n]/g, "") || " ") + code.slice(c.end);
  return code;
};
const stop = (text) => { console.error("STOP: " + text); process.exit(1); };
const everyPage = closure(EVERY_PAGE), home = new Map(), taken = new Set(everyPage);
const put = (name, roots) => { for (const f of closure(linksIn(roots), taken)) { taken.add(f); home.set(f, name); } };
const lazy = (f) => { const out = []; for (const n of read(f).matchAll(/\bimport\(\s*(?:new URL\(\s*)?["'](\.[^"']+\.js)["']/g)) out.push(beside(f, n[1])); return out.filter(has); };

// A file that adds a card or a card editor to the page keeps its own file: whoever reads a helper in a pack must not get a card as well.
const element = (f) => /^\s*(if \(.*\) )?customElements\.define\(/m.test(read(f));
for (const f of files) if (element(f)) taken.add(f);
const linksIn = (list) => list.filter(has).flatMap((f) => (element(f) ? linksOf(f) : [f]));   // of a card: what it leans on
const card = closure(["windowlit-card.js"], everyPage), quick = closure(["fn/quick-card.js"], everyPage);
const admin = onAtStart(true), own = BY_ITSELF.flatMap(([, list]) => list).filter((f) => has(f) && !admin.includes(f));
const house = new Set([...card, ...closure([...own, ...admin], everyPage)]);
// What the other cards can fetch without the 3D view: it must never bring the 3D code with it.
const light = new Set(), look = ["fn/quick-card.js", "fn/dashboard-card.js", "fn/adjust-card.js", "windowlit-zigbee-map.js", "plants/windowlit-plant-map.js"];
for (const f of [...look, ...QUICK_BY_ITSELF, ...QUICK_LATER, "fn/dashboard-home.js"]) if (closure([f]).has("three.module.min.js")) stop(f + " must not bring the 3D view");
while (look.length) { const f = look.pop(); if (light.has(f) || f === "windowlit-card.js" || closure([f]).has("three.module.min.js")) continue; light.add(f); look.push(...linksOf(f), ...lazy(f)); }
const both = [...light].filter((f) => house.has(f));
put("three", [...card].filter((f) => /^(three\.|[A-Z]\w+\.js$)/.test(f)));
// Do not pull optional home features into the first 3D request just because a lighter card needs them.
const status = [...quick, ...QUICK_BY_ITSELF, ...closure(["fn/dashboard-card.js"])].filter(f => house.has(f));
const readings = [...closure(QUICK_LATER)].filter(f => house.has(f));
put("start", status.filter(f => card.has(f)));
put("readings", readings.filter(f => card.has(f)));
put("shared", both.filter(f => card.has(f)));
put("house", ["windowlit-card.js"]);
put("status", status);
put("energy", readings);   // what the quick card fetches next
put("plan", both.filter((f) => /^fn\/(plan|opening|road)/.test(f)));         // a drawn home
put("details", both);
put("rooms", [...closure(["fn/dashboard-home.js"])].filter(f => quick.has(f)));
put("quick", ["fn/quick-card.js"]);
put("dashboard", ["fn/dashboard-card.js"]);
// What a home fetches by itself: first what everybody gets, then what only an administrator gets.
put("features", own); put("admin", admin);
// Fetched by a home that has an edge round a roof, joints in a facade, a door with a look or a wall of glass, and by the house planner.
put("shapes", ["fn/edge-build.js", "fn/door-build.js"]);
// The house planner: what it fetches when somebody opens it. English texts and the like that others fetch too keep their own file.
// A light card can also draw round walls. Leave those dependencies independent.
const independent = [...light].filter(f => !taken.has(f));
for (const f of independent) taken.add(f);
put("drawing", lazy("fn/drawer.js").filter((f) => /^fn\/(draw|measure-guide|vector-import|lang-en-drawer|plan-furniture|lamps-in-file)/.test(f)));
// The catalogue. A home fetches the parts it needs: the common ones together, then indoors and garden. The rest, and new ones, keep their own file.
for (const f of independent) taken.delete(f);
put("catalogue", parts("simple potted lighting heating textiles bathroom garden kitchen storage").filter(has));
put("catalogue-indoors", parts("furniture beds seating office kids play worktop media other power smart fitness rooms laundry hobby mixed").filter(has));
put("catalogue-garden", parts("gardening sheds yard plants cycles energy grounds outdoor suv").filter(has));

const abs = (f) => path.join(root, f), rel = (id) => path.relative(root, id).replaceAll("\\", "/"), LOAD = "\0windowlit-load", HANDS_ON = "\0windowlit-at:";
const loader = () => `const ROOT = new URL("../", import.meta.url).href;
// Where a module lives when its address is put together while running. Everything else is fetched as before.
const PACKED = {
${[...home].map(([f]) => `  ${JSON.stringify(f)}: () => import(${JSON.stringify(abs(f))}),`).join("\n")}
};
// "?v=5" on the address of a card is told to what the card fetches, as when every module had its own address (fn/version.js looks for a newer one).
export const __here = { search: "" };
const again = new Map();   // pack -> the copy that came under a new address
const online = async (url) => { try { return (await fetch(url, { cache: "no-store" })).ok; } catch { return false; } };
export async function __load(address, from) {
  const url = new URL(address, from), plain = url.origin === "null" ? url.href.split(/[?#]/)[0] : url.origin + url.pathname, name = plain.startsWith(ROOT) ? plain.slice(ROOT.length) : "";
  if (!Object.hasOwn(PACKED, name)) return import(url.href);
  const [pack, get, pick] = PACKED[name];
  if (again.has(pack)) return pick(await again.get(pack));
  try { return pick(await get()); }
  catch (e) {
    // "#1" means: it failed before. Some browsers remember that for as long as the page is open, although the file can be fetched by now. Only then,
    // and never while the usual address can still give the pack (that would be a second copy), it is asked for under a new one.
    if (!url.hash || !(await online(new URL(pack, import.meta.url).href))) throw e;
    try { return pick(await get()); } catch { /* remembered */ }
    if (!again.has(pack)) { const copy = import(new URL(pack, import.meta.url).href + url.hash); again.set(pack, copy); copy.catch(() => again.delete(pack)); }
    return pick(await again.get(pack));
  }
}
`;
const plugin = {
  name: "windowlit",
  resolveId: (id) => (id === LOAD || id.startsWith(HANDS_ON) ? id : null),
  load(id) {
    if (id === LOAD) return loader();
    if (!id.startsWith(HANDS_ON)) return null;
    // The file at the old address: hands on everything, and always the one copy that is in the pack.
    const f = id.slice(HANDS_ON.length), own = JSON.stringify(abs(f)), body = parseAst(read(f)).body;
    const fallback = body.some((n) => n.type === "ExportDefaultDeclaration" || n.specifiers?.some((x) => (x.exported?.name ?? x.exported?.value) === "default" && n.type === "ExportNamedDeclaration"));
    return `import ${own}; export * from ${own};` + (fallback ? ` export { default } from ${own};` : "");
  },
  transform(code, id) {
    if (id.startsWith("\0") || everyPage.has(rel(id))) return null;
    // A module in a pack still counts its addresses from where its own file is.
    const f = rel(id), own = home.has(f) ? `new URL(${JSON.stringify("../" + f)} + __here.search, import.meta.url).href` : "import.meta.url", edits = [], used = new Set(element(f) ? ["__here"] : []);
    const walk = (n) => {
      if (!n || typeof n !== "object") return;
      if (Array.isArray(n)) return n.forEach(walk);
      if (n.type === "ImportExpression" && n.source.type !== "Literal") { edits.push([n.start, n.source.start, "__load("], [n.source.end, n.end, `, ${own})`]); used.add("__load"); if (home.has(f)) used.add("__here"); }
      if (n.type === "MemberExpression" && n.object.type === "MetaProperty" && home.has(f)) { edits.push([n.start, n.end, own]); used.add("__here"); return; }
      for (const k in n) if (k !== "type") walk(n[k]);
    };
    walk(this.parse(code).body);
    for (const [from, to, text] of edits.sort((x, y) => y[0] - x[0])) code = code.slice(0, from) + text + code.slice(to);
    code = withoutComments(code);
    if (used.size) code = `import { ${[...used].join(", ")} } from "\0windowlit-load"; ` + (element(f) ? "__here.search ||= new URL(import.meta.url).search; " : "") + code;
    return { code, map: null };
  },
};
const warnings = [];
const build = await rollup({
  input: Object.fromEntries(files.map((f) => [f.slice(0, -3), home.has(f) ? HANDS_ON + f : abs(f)])), plugins: [plugin], treeshake: false, preserveEntrySignatures: "strict",
  onwarn: (w) => { if (w.code !== "CIRCULAR_DEPENDENCY") warnings.push(w.code + ": " + w.message); },
});
const { output } = await build.generate({
  dir: root, format: "es", entryFileNames: "[name].js", chunkFileNames: "[name].js", sourcemap: "hidden", minifyInternalExports: false, generatedCode: { constBindings: true },
  manualChunks: (id) => (id.startsWith(HANDS_ON) ? null : id === LOAD ? "pack/load" : home.has(rel(id)) ? "pack/" + home.get(rel(id)) : null),
});
const chunks = output.filter((c) => c.type === "chunk"), out = {}, maps = {}, modules = {};
const finished = (c) => /\.min\.js$/.test(c.fileName) && !c.fileName.startsWith("pack/") && !home.has(c.fileName) && !c.imports.length;
if (warnings.length) stop(warnings.join("\n"));
for (const c of chunks) {
  const inPack = c.fileName.startsWith("pack/"), name = c.fileName.slice(5, -3);
  if (inPack && !JOB.packs.includes(name)) stop("unexpected pack " + c.fileName);
  if (!inPack && !files.includes(c.fileName)) stop("unexpected file " + c.fileName);
  for (const id of c.moduleIds) if (!id.startsWith("\0")) { const f = rel(id); if (modules[f]) stop(f + " is in two places"); modules[f] = c.fileName; }
  if (everyPage.has(c.fileName)) { if (c.imports.some((x) => x.startsWith("pack/"))) stop(c.fileName + " is on every page and must not bring a pack"); continue; }   // left exactly as it is
  if (finished(c)) continue;   // so is a finished library in a file of its own (pdf.min.js, pdf.worker.min.js)
  out[c.fileName] = c.code;
  if (c.map && c.moduleIds.some((id) => !id.startsWith(HANDS_ON))) { c.map.sources = c.map.sources.map((s) => s.includes("windowlit-load") ? "pack/load.js" : path.posix.join(path.posix.dirname(c.fileName), s)); delete c.map.sourcesContent; maps[c.fileName] = JSON.stringify(c.map); }
}
// A page that was open during an update has the earlier packs in memory and is given the new ones for what it fetches later. The names packs share
// (CSS$3) can have changed meaning by then, so all of them ask for the mark of their own build: a mix stops with an error, it never runs.
// Two modules send a function as text to a worker, where only its own names exist: a name that was changed to fit in the pack would be unknown there.
for (const c of chunks) if (!finished(c)) for (const [, f] of c.code.matchAll(/\$\{([\w$]+)\.toString\(\)\}/g)) {
  const body = c.code.slice(c.code.indexOf(`function ${f}(`)), text = body.slice(0, body.indexOf("\n}"));
  if (/\$/.test(f) || !text || /\w\$\w+\b/.test(text)) stop(`${c.fileName}: ${f} is sent to a worker, and a name in it was changed`);
}
// The loader needs to know which pack a module is in, not only how to get it: Rollup's line is taken apart into the pack, the fetch and the pick.
let known = 0; const ways = chunks.find((c) => c.fileName === "pack/load.js");
ways.code = ways.code.replace(/\(\) => (import\(['"](\.\/[\w-]+\.js)['"]\))\.then\(function \(n\) \{ return ([^;]+); \}\)/g, (_, get, pack, pick) => (known++, `["${pack}", () => ${get}, (n) => ${pick}]`));
// The only module that is fetched from its pack is the whole of what the pack gives: Rollup then writes the fetch without a pick.
ways.code = ways.code.replace(/^(\s*"[^"\n]+": )\(\) => (import\(['"](\.\/[\w-]+\.js)['"]\))(?=,?$)/gm, (_, key, get, pack) => (known++, `${key}["${pack}", () => ${get}, (n) => n]`));
if (known !== home.size) stop(`the loader knows ${known} of ${home.size} modules`);
const mark = "build_" + createHash("sha256").update(chunks.map((c) => c.fileName + c.code).sort().join("\n")).digest("hex").slice(0, 12);
for (const c of chunks) if (out[c.fileName]) {
  if (c.fileName === "pack/load.js") out[c.fileName] = c.code.trimEnd() + `\nexport const ${mark} = 1;\n`;
  else if (c.imports.some((x) => x.startsWith("pack/"))) out[c.fileName] = `import { ${mark} } from ${JSON.stringify(c.fileName.startsWith("pack/") ? "./load.js" : "./" .repeat(c.fileName.includes("/") ? 0 : 1) + "../".repeat(c.fileName.split("/").length - 1) + "pack/load.js")}; ` + c.code;
}
for (const f of files) if (!modules[f]) stop(f + " was lost");
// Packs may only lean on each other one way: in a circle a module could run before what it needs.
const by = new Map(chunks.map((c) => [c.fileName, c])), state = new Map(), visit = (f, trail) => {
  if (state.get(f) === 2 || !by.has(f)) return;
  if (state.get(f) === 1) stop("packs in a circle: " + [...trail, f].join(" > "));
  state.set(f, 1); for (const t of by.get(f).imports) visit(t, [...trail, f]); state.set(f, 2);
};
for (const c of chunks) if (c.fileName.startsWith("pack/")) visit(c.fileName, []);
for (const c of chunks) if (/^pack\/(load|start|readings|plan|shared|status|energy|details|rooms|quick|dashboard)\.js$/.test(c.fileName) || light.has(c.fileName)) for (const t of c.imports) if (/^pack\/(three|house|features|admin|drawing)/.test(t)) stop(`${c.fileName} must not bring ${t}`);
const about = chunks.filter((c) => c.fileName.startsWith("pack/")).map((c) => ({ pack: c.fileName, modules: c.moduleIds.length, kB: Math.round(Buffer.byteLength(c.code) / 1e3), packed: Math.round(zlib.gzipSync(c.code, { level: 6 }).length / 1e3), leansOn: c.imports }));
process.stdout.write(JSON.stringify({ rollup: VERSION, files: out, maps, about, modules }));
"""

MEASURE = r"""
const { partsFor } = await import(pathToFileURL(path.join(root, "fn/home-templates-parts.js")).href);
// Packed: which pack a module is in stands in pack/load.js.
const inPack = has("pack/load.js") ? new Map([...read("pack/load.js").matchAll(/^\s*"([^"]+)": \["\.\/([^"]+)"/gm)].map((m) => [m[1], "pack/" + m[2]])) : new Map();
const at = (f) => inPack.get(f) || f, sizes = new Map(), size = (f) => { if (!sizes.has(f)) { const b = fs.readFileSync(path.join(root, f)); sizes.set(f, [b.length, zlib.gzipSync(b, { level: 6 }).length]); } return sizes.get(f); };
const partFile = (home) => { const types = {}; const walk = (o) => { if (o && typeof o === "object") { if (typeof o.type === "string") types[Object.keys(types).length] = { type: o.type }; Object.values(o).forEach(walk); } }; walk(JSON.parse(read("demo_homes/" + home + ".json"))); return partsFor(types).map((p) => `fn/home-templates-${p}.js`); };
// Rounds: a file named in an import line is asked for when the file that names it has come; a module fetched while running when the one that asks, with all it names, has come.
function view(start, later) {
  const came = new Map(), ready = new Map();
  const fetch = (f, round) => {
    let now = [f], n = round, last = round - 1; const seen = new Set();
    while (now.length) { const next = []; for (const x of now) { if (seen.has(x)) continue; seen.add(x); if (!came.has(x)) came.set(x, n); last = Math.max(last, came.get(x)); next.push(...linksOf(x)); } now = next; n++; }
    return last;
  };
  let round = 0; for (const f of start) { round = fetch(f, round + 1); ready.set(f, round); }
  for (const [from, list] of later) { const after = ready.get(from) ?? came.get(at(from)); if (after === undefined) throw new Error(from + " asks but was never fetched"); for (const f of list.filter(has)) ready.set(f, came.has(at(f)) && !came.has(f) || came.has(f) ? Math.max(after, ready.get(f) ?? 0) : fetch(at(f), after + 1)); }
  const all = [...came.keys()], sum = (i) => Math.round(all.reduce((a, f) => a + size(f)[i], 0) / 1e3);
  return { files: all.length, kB: sum(0), packed: sum(1), rounds: Math.max(...came.values()), list: all.sort() };
}
const DATA = ["fn/catalog.json"], house = (demo) => [...BY_ITSELF.slice(0, 1).map(([w, l]) => [w, [...l, ...partFile(demo)]]), ...BY_ITSELF.slice(1)];
const guest = (list) => { const no = new Set(onAtStart(true)); return list.map(([w, l]) => [w, l.filter((f) => !no.has(f))]); };
const views = {
  "every page of Home Assistant": view(["fn/loader.js"], []),
  "3D card, its import lines only": view(["fn/loader.js", "windowlit-card.js"], []),
  "3D card, villa, administrator on a computer": view(["fn/loader.js", "windowlit-card.js"], house("villa-1-storey")),
  "3D card, show home, administrator on a computer": view(["fn/loader.js", "windowlit-card.js"], house("show-home")),
  "3D card, flat, not an administrator": view(["fn/loader.js", "windowlit-card.js"], guest(house("flat-2-rooms"))),
  "quick card": view(["fn/loader.js", "fn/quick-card.js"], [["fn/quick-card.js", [...QUICK_BY_ITSELF, "fn/quick-values.js"]]]),
  "quick card, drawn home, weather": view(["fn/loader.js", "fn/quick-card.js"], [["fn/quick-card.js", [...QUICK_BY_ITSELF, ...QUICK_LATER]]]),
  "whole dashboard, first page": view(["fn/loader.js", "fn/dashboard-card.js"], [["fn/dashboard-card.js", ["fn/dashboard-home.js"]]]),
};
process.stdout.write(JSON.stringify(views));
"""

WHERE = r"""
const C = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", maps = new Map();
const rows = (file) => {   // per line of the pack: [column, source, line in the source]
  if (maps.has(file)) return maps.get(file);
  const map = JSON.parse(fs.readFileSync(path.join(JOB.maps, file + ".map"), "utf8")), out = []; let source = 0, from = 0;
  for (const row of map.mappings.split(";")) { let x = 0; const list = []; out.push(list); for (const part of row ? row.split(",") : []) {
    const v = []; let n = 0, s = 0; for (const c of part) { const d = C.indexOf(c); n |= (d & 31) << s; if (d & 32) s += 5; else { v.push(n & 1 ? -(n >> 1) : n >> 1); n = s = 0; } }
    x += v[0]; if (v.length > 3) { source += v[1]; from += v[2]; list.push([x, map.sources[source], from + 1]); }
  } }
  maps.set(file, out); return out;
};
process.stdout.write(JSON.stringify(JOB.places.map((place) => {
  const [, file, line, column] = /^(.+?):(\d+)(?::(\d+))?$/.exec(place) || [];
  if (!file) { console.error("STOP: write the place as pack/house.js:120:5"); process.exit(1); }
  const list = rows(file)[line - 1] || [], hit = list.findLast((m) => m[0] < (+column || 1)) || list[0];
  return hit ? `${hit[1]}:${hit[2]}` : null;
})));
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="action", required=True)
    one = sub.add_parser("pack"); one.add_argument("export", type=Path); one.add_argument("--maps", type=Path)
    four = sub.add_parser("zip"); four.add_argument("export", type=Path); four.add_argument("target", type=Path); four.add_argument("--maps", type=Path)
    two = sub.add_parser("measure"); two.add_argument("trees", type=Path, nargs="+"); two.add_argument("--list", action="store_true")
    three = sub.add_parser("where"); three.add_argument("maps", type=Path); three.add_argument("places", nargs="+")
    args = parser.parse_args()
    if args.action in ("pack", "zip"):
        result = pack(args.export, args.maps) if args.action == "pack" else pack_zip(args.export, args.target, args.maps)
        print(f"Rollup {result['rollup']} (MIT)")
        for row in sorted(result["about"], key=lambda r: PACKS.index(r["pack"][5:-3])):
            print(f"  {row['pack']:28} {row['modules']:4} modules {row['kB']:5} kB {row['packed']:4} kB packed   needs {', '.join(x[5:-3] if x.startswith('pack/') else x for x in row['leansOn']) or '-'}")
    elif args.action == "measure":
        rows = [measure(tree) for tree in args.trees]
        for name in rows[0]:
            print(f"{name:50}" + "   ".join(f"{r[name]['files']:4} files {r[name]['kB']:5} kB {r[name]['packed']:5} kB packed {r[name]['rounds']:3} rounds" for r in rows))
            if args.list:
                print("\n".join("    " + f for f in rows[-1][name]["list"]))
    else:
        for place, found in zip(args.places, where(args.maps, args.places)):
            print(f"{place}  {found or 'not from a source file'}")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError) as error:
        sys.exit(f"STOP: {error}")
    except subprocess.CalledProcessError:
        sys.exit("STOP: npm could not fetch the tools")
