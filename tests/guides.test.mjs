// The guides on GitHub: every link and picture leads somewhere, every card and feature is described, and every card in an example exists.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, access } from "node:fs/promises";

const ROOT = new URL("../", import.meta.url), WWW = new URL("custom_components/windowlit/www/windowlit/", ROOT);
const list = async (dir) => (await readdir(new URL(dir, ROOT))).filter((f) => f.endsWith(".md")).map((f) => dir + f);
const files = [...await list("./"), ...await list("docs/")];
const text = new Map(await Promise.all(files.map(async (f) => [new URL(f, ROOT).href, (await readFile(new URL(f, ROOT), "utf8")).replace(/\r/g, "")])));
const plain = (s) => s.replace(/^```[\s\S]*?^```/gm, "");
// GitHub's own rule for the address of a heading.
const anchor = (h) => h.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");
const anchors = (s) => new Set([...plain(s).matchAll(/^#{1,6} (.+)$/gm)].map((m) => anchor(m[1])));
const loader = await readFile(new URL("fn/loader.js", WWW), "utf8");
const cards = [...loader.slice(loader.indexOf("const CARDS"), loader.indexOf("};")).matchAll(/"(windowlit-[a-z-]+)":/g)].map((m) => m[1]);

test("links and pictures in the guides lead somewhere", async () => {
  let n = 0; const bad = [];
  for (const [href, s] of text) for (const [, to] of plain(s).matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^[a-z]+:/.test(to) || /^(\.\.\/)+issues$/.test(to)) continue;
    n++; const url = new URL(to, href), hash = decodeURIComponent(url.hash.slice(1)); url.hash = "";
    try { await access(url); } catch { bad.push(`${href.slice(ROOT.href.length)}: ${to}`); continue; }
    if (hash && text.has(url.href) && !anchors(text.get(url.href)).has(hash)) bad.push(`${href.slice(ROOT.href.length)}: ${to} (no such heading)`);
  }
  assert.deepEqual(bad, []); assert.ok(n > 60, `${n} links`);
});

test("every guide can be reached from the list of guides or the first page", () => {
  const from = ["README.md", "docs/README.md"].map((f) => new URL(f, ROOT).href);
  const seen = new Set(from.flatMap((h) => [...plain(text.get(h)).matchAll(/\]\(([^)\s#]+)/g)].map((m) => new URL(m[1], h).href)));
  assert.deepEqual([...text.keys()].filter((h) => !seen.has(h) && h !== from[0]).map((h) => h.slice(ROOT.href.length)), []);
});

test("every card is described, and the examples only use cards that exist", async () => {
  const all = [...text.values()].join("\n") + await readFile(new URL("dashboards/windowlit.yaml", ROOT), "utf8");
  assert.ok(cards.length >= 6);
  assert.deepEqual(cards.filter((c) => !text.get(new URL("README.md", ROOT).href).includes(`custom:${c}\``)), []);
  assert.deepEqual([...new Set([...all.matchAll(/custom:(windowlit-[a-z-]+)/g)].map((m) => m[1]))].filter((c) => !cards.includes(c)), []);
});

test("the list of features has every feature and the right number", async () => {
  const s = text.get(new URL("FEATURES.md", ROOT).href);
  globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  const { FEATURES } = await import(new URL("functions.js", WWW));
  const rows = [...s.matchAll(/^\| .*\| `([^`]+)` \|$/gm)].map((m) => m[1]);
  assert.deepEqual(FEATURES.map((f) => f.id).filter((id) => !rows.includes(id)), []);
  assert.deepEqual(rows.filter((id) => !FEATURES.some((f) => f.id === id)), []);
  assert.match(s, new RegExp(`Windowlit has ${FEATURES.length} features`));
});
