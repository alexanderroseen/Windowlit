// Feet and inches in the drawing tool, the catalogue and for the lamps (feet.js): the screen says feet, the code gets metres.
import test from "node:test";
import assert from "node:assert/strict";
const FN = "../custom_components/windowlit/www/windowlit/fn/";
let eyes = null; globalThis.MutationObserver = class { constructor(f) { this.f = f; eyes = this; } observe(root, how) { this.root = root; this.how = how; } disconnect() {} takeRecords() { return []; } };
const { feet, inches, inFeetWords, readFeet, unitOf, turn, watch } = await import(FN + "feet.js");
const { inMiles } = await import(FN + "home-units.js");

/* As much of a page as feet.js touches. */
class Node { constructor(tag) { this.tagName = tag; this.nodeType = tag ? 1 : 3; this.childNodes = []; this.at = {}; this.style = {}; this.dataset = {}; this.isConnected = true; }
  getAttribute(a) { return this.at[a] ?? null; } setAttribute(a, v) { this.at[a] = v; }
  add(...l) { for (const c of l) { c.parentNode = this; this.childNodes.push(c); } return this; }
  get textContent() { return this.nodeType === 3 ? this.nodeValue : this.childNodes.map((c) => c.textContent).join(""); }
  closest(t) { let n = this; while (n && n.tagName !== t.toUpperCase()) n = n.parentNode; return n || null; }
  all() { return this.childNodes.flatMap((c) => [c, ...c.all()]); } querySelectorAll() { return this.all().filter((n) => /^(INPUT|TEXTAREA|CANVAS)$/.test(n.tagName)); } }
class Input extends Node { constructor(v, type = "text") { super(type === "textarea" ? "TEXTAREA" : "INPUT"); this.type = type; this._v = v; } get value() { return this._v; } set value(v) { this._v = String(v); } }
const text = (s) => Object.assign(new Node(""), { nodeValue: s }), typed = (el, s) => { el._v = s; };
const labelled = (label, v, type) => { const i = new Input(v, type), l = new Node("LABEL").add(text(label), i); turn(l); return [i, l]; };

test("a length in feet and inches, to half an inch", () => {
  for (const [m, s] of [[3.81, "12′ 6″"], [3.048, "10′"], [0.15, "6″"], [0.1016, "4″"], [2.4, "7′ 10½″"], [0, "0″"], [-0.5, "−1′ 7½″"], [0.0127, "½″"], [30.48, "100′"], [150, "492′"], [0.3, "1′"]]) assert.equal(feet(m), s, String(m));
  assert.equal(inches(60), "23½″"); assert.equal(inches(250), "98½″"); assert.equal(inches(-10), "−4″");
});

test("what somebody writes is read, in every way it is usually written", () => {
  const near = (s, m, bare) => assert.ok(Math.abs(readFeet(s, bare) - m) < 1e-6, `${s}: ${readFeet(s, bare)}`);
  for (const s of ["12′ 6″", "12' 6\"", "12'6", "12 ft 6 in", "12-6", "12.5", "12,5", "12.5 ft", "12’ 6”", "12 feet 6 inches", "150 in", "3.81 m", "381 cm"]) near(s, 3.81);
  near("6½″", 6.5 * 0.0254); near("6 1/2\"", 6.5 * 0.0254); near("12' 6 1/2\"", 150.5 * 0.0254); near("½″", 0.0127); near("−2′", -0.6096); near("23.5", 0.5969, "in"); near("2'", 0.6096, "in"); near("60 cm", 0.6, "in");
  for (const s of ["", "abc", "12 6 foo", "′", "12′ x", "1/0x"]) assert.ok(Number.isNaN(readFeet(s)), s);
});

test("everything that is shown can be read again, at most a quarter of an inch away", () => {
  for (let cm = -300; cm <= 3000; cm++) { assert.ok(Math.abs(readFeet(feet(cm / 100)) - cm / 100) <= 0.00636, `${cm}: ${feet(cm / 100)}`); assert.ok(Math.abs(readFeet(inches(cm), "in") - cm / 100) <= 0.00636, `${cm}: ${inches(cm)}`); }
  for (let half = 1; half < 600; half++) { const s = feet(half * 0.0127), cm = Math.round(readFeet(s) * 100) / 100; assert.equal(feet(cm), s, "saved to a centimetre it is still the same half inch"); }
});

test("a text says feet where it said metres, and nothing else is touched", () => {
  for (const [a, b] of [["Wall 3: 3.81 m, 90°.", "Wall 3: 12′ 6″, 90°."], ["3.05 × 6.1 m", "10′ × 20′"], ["The ceiling height must be between 2 and 5 metres.", "The ceiling height must be between 6′ 6½″ and 16′ 5″."], ["about 0.5–3 m", "about 1′ 7½″–9′ 10″"],
    ["Kitchen, 12 m²", "Kitchen, 129 ft²"], ["0.5 m²", "5.4 ft²"], ["The door is 4 cm thick.", "The door is 1½″ thick."], ["Wall 1: 3.05 m, from 3.05; -6.10.", "Wall 1: 10′, from 10′; −20′."], ["Length (m)", "Length (ft)"], ["Width (cm)", "Width (in)"],
    ["Enter width and depth in metres (1–100), then", "Enter width and depth in feet (3′ 3½″–328′), then"], ["Enter the size in metres, for example 0.9.", "Enter the size in feet, for example 2′ 11½″."], ["The ground here is (metres above the house)", "The ground here is (feet above the house)"]]) assert.equal(inFeetWords(a), b);
  for (const s of ["5 min", "3 m/s", "4 km", "2 mm", "Room 3", "21.5 °C", "5 M", "The energy meter in the hall", "12′ 6″", "1200 lm", "3 months", "10 kWh"]) assert.equal(inFeetWords(s), s);
  for (const s of ["Wall 3: 3.81 m, 90°.", "12 m²", "in metres (1–100)"]) assert.equal(inFeetWords(inFeetWords(s)), inFeetWords(s), "twice is the same as once");
});

test("a field takes feet and gives metres, and an untouched one gives exactly what it had", () => {
  const [i, l] = labelled("Length (m)", "3.79"); assert.equal(i._v, "12′ 5″"); assert.equal(i.value, "3.79"); assert.equal(l.childNodes[0].nodeValue, "Length (ft)"); assert.equal(i.inputMode, "text");
  typed(i, "10' 6"); assert.equal(Number(i.value), 3.2004); typed(i, "4"); assert.equal(Number(i.value), 1.2192); typed(i, ""); assert.equal(i.value, ""); typed(i, "wide"); assert.ok(Number.isNaN(Number(i.value)));
  i.value = "2.40"; assert.equal(i._v, "7′ 10½″"); assert.equal(i.value, "2.40", "a value that the code puts back after an error");
  const [c] = labelled("Width (cm)", "60", "number"); assert.equal(c.type, "text"); assert.equal(c._v, "23½″"); typed(c, "24"); assert.equal(Number(c.value), 60.96);
  const [n] = labelled("Number of lamps", "4", "number"); assert.equal(n.type, "number"); assert.equal(n._v, "4");
  const [r] = labelled("Height (cm)", "50", "range"); assert.equal(r._v, "50");
  const [e] = labelled("Own ceiling height (m)", ""); assert.equal(e._v, ""); assert.equal(e.value, "", "empty is still the height of the building");
  const x = new Input("3.0"); x.dataset.exact = "3.05"; turn(new Node("LABEL").add(text("Height (m)"), x)); assert.equal(x._v, "10′", "the whole number, not the rounded one");
});

test("corners: only the one that is changed is read again", () => {
  const [a] = labelled("Corners (x; y in metres, one per line)", "0; 0\n3.79; 0\n3.79; -2.41", "textarea"); assert.equal(a._v, "0″; 0″\n12′ 5″; 0″\n12′ 5″; −7′ 11″"); assert.equal(a.value, "0; 0\n3.79; 0\n3.79; -2.41");
  typed(a, "0″; 0″\n12′ 5″; 0″\n12′ 5″; −8′"); assert.equal(a.value, "0; 0\n3.79; 0\n3.79; -2.4384"); typed(a, "0″; 0″\n12′ 5″; −8′"); assert.equal(a.value, "0; 0\n3.79; -2.4384");
  assert.equal(unitOf("Points", "points"), "points"); assert.equal(unitOf("Name (optional)"), "");
});

test("the canvas of the drawing says feet, and a canvas for 3D is left alone", () => {
  const said = [], pen = { fillText: (...a) => said.push(a), strokeText() {}, measureText: (s) => ({ width: s.length }) }, c = new Node("CANVAS"); c.getContext = (k) => (k === "2d" ? pen : { gl: true });
  turn(c); const x = c.getContext("2d"); c.getContext("2d"); x.fillText("3.81 m", 5, 6); assert.deepEqual(said, [["12′ 6″", 5, 6]]); assert.equal(x.measureText("3.81 m").width, 6); assert.deepEqual(c.getContext("webgl2"), { gl: true });
});

test("what is drawn later is turned too, and what a style sheet or a text field holds is not", () => {
  const root = new Node("DIV"), css = new Node("STYLE").add(text("a{width:3 m}")), p = new Node("P").add(text("3.05 m")); p.at["aria-label"] = "3.05 m"; root.add(css, p); watch(root); watch(root);
  assert.equal(p.textContent, "10′"); assert.equal(p.at["aria-label"], "10′"); assert.equal(css.textContent, "a{width:3 m}"); assert.equal(eyes.root, root);
  const late = new Node("P").add(text("6.1 m")), t = text("3.05 m"); p.add(t); eyes.f([{ type: "childList", target: root, addedNodes: [late] }, { type: "characterData", target: t }]); assert.equal(late.textContent, "20′"); assert.equal(t.nodeValue, "10′");
});

test("only a home that measures in miles has feet", () => { assert.equal(inMiles({ config: { unit_system: { length: "mi" } } }), true); for (const h of [null, {}, { config: { unit_system: { length: "km" } } }]) assert.equal(inMiles(h), false); });
