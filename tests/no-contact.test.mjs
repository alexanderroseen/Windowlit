// Without contact nothing is promised: no view keeps a green check mark, each says when it last knew, and nothing can be pressed that would send something.
import test from "node:test";
import assert from "node:assert/strict";
import { page, home, ticks, clean, NOW } from "./dashboard-page.mjs";
const F = "../custom_components/windowlit/www/windowlit/fn/";
const { icon } = await import(F + "icons.js"), TRESTLE = icon("trestle").match(/<path[^>]*>|href="[^"]*"/)[0], M = await import(F + "dashboard-more.js"), L = await import(F + "dashboard-lighting.js"), C = await import(F + "dashboard-care.js");
const calmHome = () => home({ "lock.front": ["locked", { friendly_name: "Front door" }], "binary_sensor.d": ["off", { device_class: "door", friendly_name: "Terrace door" }] });
const html = (n) => (n.innerHTML !== undefined && n.innerHTML) || "";

test("More: the check marks go when the contact does, and what was wrong is still told", () => {
  const h = calmHome(), g = M.groupsOf(h, {}), before = M.moreHtml(h, g, 0, NOW), lost = M.moreHtml(h, g, NOW - 6e4, NOW);
  assert.ok(before.includes(TRESTLE), "there is a check mark to lose"); assert.ok(!lost.includes(TRESTLE)); assert.doesNotMatch(lost, /class="v fine"/); assert.match(lost, /No connection\. Last known \d/);
  assert.equal((lost.match(/data-r="/g) || []).length, (lost.match(/data-r="[^>]*aria-disabled="true"/g) || []).length, "every row is marked as not to be pressed");
  const open = home({ "binary_sensor.d": ["on", { device_class: "door", friendly_name: "Terrace door" }] }); assert.match(M.moreHtml(open, M.groupsOf(open, {}), NOW - 6e4, NOW), /class="v mark"/);
});
test("Care: nothing is said to be in order without contact", () => {
  const n = { count: 0, wait: false, long: [], unknown: [] }; for (const m of C.careHtml.toString().match(/n\[id\]/) ? ["now", "soon", "silent", "battery", "weak", "due", "update", "updates", "flat"] : []) n[m] ||= [];
  const parts = new Proxy(n, { get: (o, k) => (k in o ? o[k] : typeof k === "string" ? [] : undefined) });
  assert.ok(C.careHtml(calmHome(), parts, 0, NOW).includes(TRESTLE)); const x = C.careHtml(calmHome(), parts, NOW - 6e4, NOW); assert.ok(!x.includes(TRESTLE)); assert.doesNotMatch(x, /card fine/);
});
test("Lights: no scene is said to be on, and all buttons are off", () => {
  const h = calmHome(), x = { entity: "scene.a", name: "Evening" }, o = { first: [x], more: true, off: true, now: "scene.a" };
  assert.match(L.scenesHtml(h, { ...o, lost: 0 }), /The scene is on/); const lost = L.scenesHtml(h, { ...o, lost: 1 }); assert.doesNotMatch(lost, /The scene is on|btn on/); assert.equal((lost.match(/<button/g) || []).length, (lost.match(/aria-disabled="true"/g) || []).length);
  assert.doesNotMatch(L.scenesHtml(h, { ...o, lost: 0 }), /btn main/, "turning everything off is an ordinary button");
});
test("every tab of the dashboard: contact broken while it is open", async (t) => {
  for (const tab of ["#home", "#rooms", "#lighting", "#more"]) {
    const k = await page(calmHome(), {}, tab); t.after(clean); k.hass = { ...k._h, connected: false }; await ticks(); const v = k._views[k.tab], text = k.shadowRoot.textContent.replace(/\s+/g, " ");
    assert.match(text, /No connection/, tab); assert.ok(!Object.values(typeof v.html === "string" ? { a: v.html } : v.html || {}).some((x) => typeof x === "string" && x.includes(TRESTLE)), `${tab}: a check mark is left`);
    clean();
  }
});
test("Control while it loads: one message, and Unknown is never said", async () => {
  const { ControlPanel } = await import(F + "ui/styrpanel.js"); const P = Object.create(ControlPanel.prototype);
  const L0 = { loading: true, need: [], idling: [], isLit: [], status: [], poster: null, lamps: 2, silent: 0, lit: 0, out: 0, outside: 0, waits: 0, not: 0, B: { level: "lugnt", sentence: "Loading status …", under: "" }, came: [] };
  Object.assign(P, { k: { _hass: { language: "en", states: {} }, isAdmin: () => false, _data: {}, _fn: null }, came: { upcomingHtml: () => "", whenText: () => "" } });
  const x = P.html(L0); assert.doesNotMatch(x, /Unknown/); assert.equal((x.match(/Loading/g) || []).length, 1); assert.doesNotMatch(x, /Needs you/, "no heading over nothing"); assert.doesNotMatch(P.html({ ...L0, loading: false }), /Needs you|Unknown/, "the headline says that the doors are not measured");
  const lit = P.html({ ...L0, loading: false, poster: [], isLit: [{ g: { id: "k", nameLabel: "Kitchen", light: [] }, p: [] }] }); assert.match(lit, /slackallt/); assert.doesNotMatch(lit, /sg-knapp primar/);
  const later = P.html({ ...L0, loading: false, poster: [], B: { ...L0.B, under: "According to 10 of 10 sensors" }, came: [{ text: "Bin day" }], status: [{ id: "climate", text: "21°" }] }); assert.match(later, /<p class="under">According to 10 of 10 sensors<\/p>/, "one subject under the headline");
});

test("an interrupted call on each open dashboard tab keeps the outage visible",async t=>{
  for(const tab of ["#home","#rooms","#lighting","#more"]) {
    const h=calmHome(), calls=[], pending=[];
    h.callWS=m=>{calls.push(m.type);return new Promise((ok,no)=>pending.push(no));};
    const k=await page(h,{},tab);t.after(clean);
    k.hass={...h,connected:false}; for(const no of pending) no(new Error("offline"));
    await ticks(); assert.match(k.shadowRoot.textContent,/No connection/,tab);
    assert.ok(calls.length,tab); clean();
  }
});
