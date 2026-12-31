/* The texts in the drawing tool on a phone, with the real tool and a canvas that writes down what is written on it: no text lies on another, and what had no room is in the list. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Tool, HOMES } from "./drawing-promises.mjs";
const F = "../custom_components/windowlit/www/windowlit/fn/", { default: designer } = await import(F + "drawer.js"), L = await import(F + "lang.js"), { inFeetWords } = await import(F + "feet.js"), { gather } = await import(F + "label-order.js"), { number } = await import("../custom_components/windowlit/www/windowlit/overview.js"), { outdoorMethods } = await import(F + "drawer-outdoor.js").then((m) => ({ outdoorMethods: Object.values(m).find((v) => v?.outdoorDraw) || {} }));
const SV = JSON.parse(fs.readFileSync([new URL("../custom_components/windowlit/lang/sv.json", import.meta.url), new URL("../../lang/sv.json", import.meta.url)].find((f) => fs.existsSync(f)), "utf8")), hass = (language, length = "km") => ({ language, states: {}, areas: {}, config: { unit_system: { length } }, connection: {}, callWS: async (m) => (/data_info/.test(m.type) ? { url: "/d/", files: { "lang/sv.json": 1 } } : { language: "auto" }) });
async function speak(language, length) { const old = globalThis.fetch, h = hass(language, length); globalThis.fetch = async () => ({ ok: true, json: async () => SV }); try { await L.options(h); await L.loadLanguage(h); } finally { globalThis.fetch = old; } assert.equal(L.say("Kitchen"), language === "sv" ? SV.Kitchen : "Kitchen"); return h; }

const tape = await import(F + "drawer-measure.js").catch(() => null);   // the letters of the corners, when package 208 is in
globalThis.window.devicePixelRatio = 2; globalThis.document ??= { activeElement: null };
/** A canvas that remembers its texts as boxes, as wide as a heavy sans-serif writes them. feet: as feet.js turns them. */
function paper(feet) {
  const texts = [], turn = (t) => (feet ? inFeetWords(String(t)) : String(t)), state = { font: "600 13px system-ui", textAlign: "center", lineWidth: 1, tx: 0, ty: 0, upright: false }, stack = [], px = () => parseFloat(/([\d.]+)px/.exec(state.font)?.[1] || 16), wide = (t) => [...turn(t)].reduce((n, c) => n + (/[mwMW…]/.test(c) ? 0.9 : /[il.,′ ]/.test(c) ? 0.32 : 0.6), 0) * px();
  const x = new Proxy(state, { get: (_, k) => (k in state ? state[k] : k === "measureText" ? (t) => ({ width: wide(t) }) : k === "canvas" ? { clientWidth: 390 } : k === "save" ? () => stack.push({ ...state }) : k === "restore" ? () => Object.assign(state, stack.pop()) : k === "translate" ? (a, b) => { state.tx += a; state.ty += b; } : k === "rotate" ? (v) => { state.upright = Math.abs(Math.sin(v)) > 0.7; } : k === "fillText" ? (t, a, b) => { const w = wide(t), l = state.textAlign === "left" ? a : a - w / 2, { tx, ty } = state; texts.push({ text: turn(t), box: state.upright ? [tx - px() / 2, ty - w / 2, tx + px() / 2, ty + w / 2] : [tx + l, ty + b - px() / 2, tx + l + w, ty + b + px() / 2] }); } : () => {}), set: (_, k, v) => { state[k] = v; return true; } }); return { x, texts };
}
const over = (a, b) => a[0] < b[2] - 0.01 && a[2] > b[0] + 0.01 && a[1] < b[3] - 0.01 && a[3] > b[1] + 0.01;
class El { constructor(tag, doc) { this.tag = tag; this.ownerDocument = doc; this.children = []; this.dataset = {}; this.style = {}; this.textContent = ""; } append(...l) { this.children.push(...l); } replaceChildren(...l) { this.children = l; } contains(q) { return this === q || this.children.some((c) => c.contains(q)); } focus() {} all(tag) { return this.children.flatMap((c) => [...(c.tag === tag ? [c] : []), ...c.all(tag)]); } }
/** The tool on a screen of w × h, ready to draw for real. */
function phone(home, h, [w, high] = [390, 420], feet = false) {
  const T = new Tool(home), { rt } = T, doc = { createElement: (t) => new El(t, doc) }, host = new El("div", doc); Object.assign(rt, outdoorMethods); rt.k._hass = { ...h, areas: T.areas }; T.box[".rtleft"] = host; delete rt.r3Upd; rt.r3Upd = () => {}; rt.updFinish = () => {}; rt.drawUnderlay = rt.drawUlGround = rt.drawDkGround = rt.drawViGround = rt.drawVfGround = () => {};
  let page; Object.assign(rt.cv, { isConnected: true, width: 0, height: 0, getBoundingClientRect: () => ({ left: 0, top: 0, width: w, height: high }), getContext: () => page.x }); rt._mat ||= { surf: { drawFloors() {} }, doors: { glassDraw() {} } };
  if (tape) { rt._tape = tape; rt.folds.tape = true; }
  const draw = () => { page = paper(feet); designer.draw.call(rt); return page.texts; }; rt.draw = () => {}; rt.adapt(); return { T, rt, draw, host, w, high };
}
function apart(texts, what) { for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) assert.ok(!over(texts[i].box, texts[j].box), `${what}: "${texts[i].text}" lies on "${texts[j].text}"`); }
const listed = (host) => [...host.all("button"), ...host.all("li").filter((l) => !l.children.length)].map((e) => e.textContent);

let seen = 0;
for (const [language, length] of [["en", "km"], ["sv", "km"], ["en", "mi"]]) test(`no text lies on another at 390 px, in ${language}${length === "mi" ? " with feet and inches" : ""}: every home, floor and mode, near and far, whatever is chosen`, async () => {
  const h = await speak(language, length), feet = length === "mi"; for (const home of HOMES) for (const size of [[390, 420], [358, 260]]) {
    const P = phone(home, h, size, feet), { rt, draw, host } = P, storeys = [...new Set(rt.plan.room.map((r) => r.storey || 0))];
    for (const storey of storeys) for (const mode of [null, "roof", "plot"]) {
      if (mode === "plot" && !rt.outdoorDraw) assert.fail("the plot is not drawn"); rt.storey = storey; rt.krMode = mode; rt.selected = null; rt.adapt(); const far = { ...rt.view };
      const things = mode ? [null] : [null, ...rt.vg().map((x) => ["wall", x]), ...rt.rm().map((x) => ["room", x]), ...rt.op().map((x) => ["opening", x])];
      for (const k of [1, 2, 4]) for (const v of things) {
        rt.view = { ...far, s: far.s * k }; rt.selected = v && { type: v[0], id: v[1].id }; const w = v?.[0] === "opening" ? rt.plan.wallList.find((q) => q.id === v[1].wall) : v?.[1];
        if (w && k > 1) { const Q = w.p || [w.a, w.b]; [rt.view.cx, rt.view.cz] = [0, 1].map((n) => Q.reduce((s, p) => s + p[n], 0) / Q.length); }
        const texts = draw(), what = `${home}, floor ${storey}, ${mode || "rooms"}, ${size}, ×${k}, ${v ? v[0] + " " + v[1].id : "nothing"}`; seen++; apart(texts, what);
        if (v?.[0] === "wall") { const m = `${number(rt.lengthM(v[1]), 2)} m`, t = feet ? inFeetWords(m) : m; assert.ok(texts.some((q) => q.text === t), `${what}: the chosen measure ${t} is not there: ${texts.map((q) => q.text)}`); }
        // Every room in view is there by its whole name, or in the list.
        if (!mode) for (const r of rt.rm()) { const name = L.say(r.nameLabel), [a, b] = rt.toSk([0, 1].map((n) => r.p.reduce((s, p) => s + p[n], 0) / r.p.length)); if (a < 20 || a > size[0] - 20 || b < 20 || b > size[1] - 20 || r.p.length !== 4) continue;
          assert.ok(texts.some((t) => t.text === name) || name.split(" ").every((q) => texts.some((t) => t.text.split(" ").includes(q))) || listed(host).some((t) => t.startsWith(name)), `${what}: ${name} is neither drawn nor listed`); }
      }
    }
    P.T.stop();
  }
});
test("many drawings were looked through", () => assert.ok(seen > 2500, String(seen)));

for (const [language, length] of [["en", "km"], ["sv", "km"], ["en", "mi"]]) test(`no text lies on another at 390 px when a wall is round, in ${language}${length === "mi" ? " with feet and inches" : ""}: length and depth of the chosen one are there, and nothing is written on its handle`, async () => {
  const h = await speak(language, length), feet = length === "mi", { bend } = await import(F + "bend-wall.js"), { lengthOf, pointAt } = await import(F + "wall-arc.js"), round = await import(F + "drawer-round.js"); let tried = 0, told = 0;
  for (const home of HOMES) for (const size of language === "en" && !feet ? [[390, 420], [358, 260]] : [[358, 260]]) {
    const P = phone(home, h, size, feet), { rt, draw } = P, was = { walls: rt.plan.wallList, rooms: rt.plan.room, openings: rt.plan.openings }; rt._round = round; rt.storey = 0; rt.krMode = null; rt.selected = null; rt.adapt(); const far = { ...rt.view };
    for (const v of rt.vg()) for (const out of [-0.4, 1.5]) {
      const y = bend(was, v.id, out); if (!y.ok) continue; tried++; [rt.plan.wallList, rt.plan.room, rt.plan.openings] = [y.walls, y.rooms, y.openings]; const w = y.walls.find((q) => q.id === v.id);
      for (const k of [1, 2, 4]) for (const chosen of [null, { type: "wall", id: v.id }]) {
        rt.view = { ...far, s: far.s * k }; if (k > 1) [rt.view.cx, rt.view.cz] = pointAt(w, lengthOf(w) / 2).p; rt.selected = chosen; rt.tools = "choose";
        const texts = draw(), what = `${home}, ${size}, ×${k}, ${v.id} ${out} m out, ${chosen ? "chosen" : "not chosen"}`; apart(texts, what); if (!chosen) continue;
        const m = round.label(rt, w), t = feet ? inFeetWords(m) : m, short = `${number(rt.lengthM(w), 2)} m`; const all = texts.some((q) => q.text === t); if (all) told++; assert.ok(all || (texts.some((q) => q.text === (feet ? inFeetWords(short) : short)) && listed(P.host).some((q) => q.includes(m))), `${what}: ${t} is not there: ${texts.map((q) => q.text)}`);
        const g = round.knob(rt); if (g) for (const q of texts) assert.ok(!over(q.box, [g.at[0] - 10, g.at[1] - 10, g.at[0] + 10, g.at[1] + 10]), `${what}: "${q.text}" lies on the handle`);
      }
    }
    P.T.stop();
  }
  assert.ok(tried > 40 && told > tried * 2.5, `${tried} ${told}`);   // of three each, the whole text nearly always
});

test("a row in the list chooses the wall, and then its measure is the first to get a place", async () => {
  const P = phone("show-home", await speak("en")), { rt, host, draw } = P; draw(); assert.equal(host.hidden, false); assert.equal(host.all("summary")[0].textContent, "Not shown in the drawing");
  const b = host.all("button").find((q) => /^Wall \d+: /.test(q.textContent)), [, n, m] = /^Wall (\d+): (.*)$/.exec(b.textContent); b.onclick({ stopPropagation() {} }); assert.equal(rt.selected.id, rt.plan.wallList[n - 1].id); const own = `${number(rt.lengthM(rt.plan.wallList[n - 1]), 2)} m`; assert.ok(draw().some((t) => t.text === own), own); assert.ok(parseFloat(m) <= parseFloat(own), "the row says the measure between the walls, the chosen wall the length in its field"); assert.ok(!listed(host).some((t) => t.startsWith(`Wall ${n}: `))); P.T.stop();
});
test("a row in the list with a room brings the room so close that its name and area are there in full, on every floor of every home", async () => {
  const h = await speak("en"); let tried = 0;
  for (const home of HOMES) {
    const p = phone(home, h), { rt } = p;
    for (let floor = 0; floor < (rt.plan.storeys || 1); floor++) for (const r of rt.plan.room.filter((q) => (q.storey || 0) === floor)) {
      rt.storey = floor; rt.selected = null; rt.adapt(); rt.view.s *= 0.6; p.draw(); const b = p.host.all("button").find((e) => e.textContent.startsWith(`${L.say(r.nameLabel)}: `)); if (!b) continue;
      tried++; b.onclick({ stopPropagation() {} }); const own = p.draw().map((t) => t.text), left = listed(p.host).filter((t) => t.startsWith(`${L.say(r.nameLabel)}: `)); assert.deepEqual(left, [], `${home}: ${r.nameLabel}`); assert.ok(own.includes(`${number(rt.m2Of(r.p), 2)} m²`) || own.some((t) => t.startsWith("≈")), `${home}: ${r.nameLabel}: ${own.join(" | ")}`);
      const s = rt.view.s; rt.view.s = 390; b.onclick({ stopPropagation() {} }); assert.ok(rt.view.s >= Math.min(390, s), "never further away");
    }
  }
  assert.ok(tried > 5, String(tried));
});
test("letters of corners stay where they are, and a drawing without texts hides the list", async () => {
  const label = gather((t) => t.length * 8), c = label.canvas({ fillStyle: "#abc", strokeText() { throw new Error("written twice"); }, fillText() { throw new Error("written at once"); } }); c.fillStyle = "#def"; c.strokeText("A", 50, 50); c.fillText("A", 50, 50); label("Hall 2", 50, 50, "#fff", "name");
  const { shown } = label.place({ w: 200, h: 200 }); assert.deepEqual(shown.map((t) => [t.text, ...t.at, t.colour]), [["A", 50, 50, "#def"], ["Hall 2", 50, 68, "#fff"]]);
  const P = phone("studio-stairs", await speak("en")), { rt } = P; rt.plan.room = []; rt.plan.wallList = []; rt.plan.openings = []; P.draw(); assert.equal(P.host.hidden, true); P.T.stop();
});
