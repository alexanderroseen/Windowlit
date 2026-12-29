// The picture of a person or a tracked device: own, Home Assistant's, initials, icon, in that order, and who may change it.
import test from "node:test";
import assert from "node:assert/strict";
const F = new URL("../custom_components/windowlit/www/windowlit/fn/", import.meta.url), at = (n) => import(new URL(n, F).href);

globalThis.self ??= globalThis;
// A browser as far as pictures go: an address in `bad` cannot be shown.
const bad = new Set(), asked = [];
globalThis.Image = class { set src(u) { asked.push(u); queueMicrotask(() => (bad.has(u) ? this.onerror() : this.onload())); } };
const files = new Map(); let blobs = 0, broken = false;
globalThis.fetch = async (u) => { asked.push(u); const b = files.get(new URL(u, "http://ha").pathname.split("/").pop()); return b ? { ok: true, blob: async () => b } : { ok: false, status: 404 }; };
URL.createObjectURL = () => { const u = "blob:x/" + ++blobs; if (broken) bad.add(u); return u; }; URL.revokeObjectURL = () => {};

const P = await at("person-picture.js"), Q = await at("person-picture-panel.js");
const A = "person.test_one", B = "device_tracker.test_phone", tick = () => new Promise((r) => setTimeout(r, 5)), root = () => ({ host: { isConnected: true }, querySelectorAll: () => [], querySelector: () => ({}), addEventListener() {}, removeEventListener() {} });
/** A home with Windowlit's storage and a media folder. Like Home Assistant it says no to everyone but an administrator. */
function home({ admin = true, picture = null, store = {}, stuck = false } = {}) {
  const calls = [], subs = [], no = () => { throw Object.assign(new Error("Unauthorized"), { code: "unauthorized" }); };
  const h = { user: { is_admin: admin }, language: "en", calls, store, states: { [A]: { entity_id: A, state: "home", attributes: { friendly_name: "Test One", entity_picture: picture } }, [B]: { entity_id: B, state: "not_home", attributes: { friendly_name: "Test phone", source_type: "gps" } } },
    hassUrl: (u) => "http://ha" + u,
    callWS: async (m) => { calls.push(m); const k = m.type.split("/").pop();
      if (k === "read") return { value: store[m.key] ?? null, exists: m.key in store }; if (k === "get_system_data") return { value: null };
      if (k === "write") { if (!admin || stuck) no(); store[m.key] = m.value; subs.forEach((f) => f({ value: m.value, exists: true })); return {}; }
      if (k === "sign_path") return { path: m.path + "?authSig=x" }; if (k === "remove") { files.delete(m.media_content_id.split("/").pop()); return {}; } throw Object.assign(new Error(m.type), { code: "unknown_command" }); },
    fetchWithAuth: async (u, o) => { new URL("http://ha:8123" + u); assert.equal(u[0], "/", u); calls.push({ type: "upload" }); if (!admin) return { ok: false, status: 401 }; const f = o.body.get("file"); files.set(f.name, f); return { ok: true, json: async () => ({ media_content_id: o.body.get("media_content_id") + "/" + f.name }) }; } };
  h.connection = { subscribeMessage: async (f, m) => { subs.push(f); f({ value: store[m.key] ?? null, exists: m.key in store }); return () => {}; }, addEventListener() {}, removeEventListener() {} };
  return h;
}
const png = (n = 2000) => new Blob([new Uint8Array(n)], { type: "image/webp" });
const settled = async (h, id) => { P.shown(h, id); await tick(); return P.shown(h, id); };

test("step 1: the chosen picture comes first, by an address signed for a minute and shown from memory", async () => {
  const h = home({ picture: "/api/image/serve/a/512x512" }); P.mount(root(), () => h); await P.savePicture(h, A, png()); await tick();
  const s = await settled(h, A); assert.equal(s.type, "own"); assert.match(s.url, /^blob:/);
  assert.equal(h.calls.find((c) => c.type === "auth/sign_path").expires, 60);
  const html = P.pictureHtml(h, A); assert.doesNotMatch(html, /authSig|media\/local/); assert.match(html, /role="img" aria-label="Test One"/);
});
test("step 2: the picture in Home Assistant", async () => { const h = home({ picture: "/api/image/serve/b/512x512" }), s = await settled(h, A); assert.equal(s.type, "ha"); assert.equal(s.url, "http://ha/api/image/serve/b/512x512"); });
test("step 3: initials on a colour that can be read", () => {
  const h = home(), s = P.shown(h, A); assert.deepEqual([s.type, s.text], ["initials", "TO"]); assert.match(P.pictureHtml(h, A), new RegExp(`data-i="TO" data-t="${P.tone(A)}"`));
  for (const [n, i] of [["Åsa", "Å"], ["anna maria berg", "AB"], ["", ""], ["🙂", ""], ["Bo (guest)", "BG"]]) assert.equal(P.initials(n), i);
  const lin = (v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; assert.equal(P.COLOURS.length, P.TONES);
  for (const c of P.COLOURS) { const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(c.slice(i, i + 2), 16))); assert.ok(1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) >= 4.5, c); }
});
test("step 4: an icon for a device, and for a person whose name has no letters", () => {
  const h = home(); assert.deepEqual(P.shown(h, B), { type: "icon", icon: "phone" }); assert.match(P.pictureHtml(h, B), /<svg/);
  assert.equal(P.iconFor(B, { attributes: { icon: "mdi:car-side" } }), "car"); assert.equal(P.shown(h, A, "🙂").type, "icon");
});
test("a broken picture gives way to the next, one step at a time", async () => {
  const h = home({ picture: "/api/image/serve/c/512x512" }); P.mount(root(), () => h); broken = true; await P.savePicture(h, A, png()); await tick(); P.shown(h, A); await tick(); broken = false;
  assert.equal((await settled(h, A)).type, "ha", "the own one cannot be read");
  const g = home({ picture: "/api/image/serve/d/512x512" }); bad.add("http://ha/api/image/serve/d/512x512"); assert.equal((await settled(g, A)).type, "initials", "nor can the one in Home Assistant");
  const m = home({ store: { [P.KEY]: { entities: { [A]: { use: "own", media: "media-source://media_source/local/sgbild/person_gone12345678.webp" } } } } }); P.mount(root(), () => m); await tick(); assert.equal((await settled(m, A)).type, "initials", "the file is gone");
});
test("a picture that is on its way is not waited for", () => { const h = home({ picture: "/api/image/serve/slow/1" }); assert.equal(P.shown(h, A).type, "initials"); });
test("a picture that is too large is made smaller, or refused before anything is sent", async () => {
  assert.equal(Q.cropOf(4000, 3000).out, 256); assert.deepEqual(Q.cropOf(4000, 3000), { x: 500, y: 0, s: 3000, out: 256 }); assert.equal(Q.cropOf(4000, 3000, { zoom: 4 }).out, 256); assert.equal(Q.cropOf(90, 200).out, 90, "never made larger");
  const c = Q.cropOf(3000, 4000, { zoom: 9, x: 5, y: -1 }); assert.deepEqual([c.s, c.x, c.y], [750, 2250, 0], "never outside the picture");
  await assert.rejects(Q.open({ size: 41e6, type: "image/jpeg" }), /larger than 40 MB/); await assert.rejects(Q.open({ size: 10, type: "application/pdf" }), /not an image/);
  const h = home(); await assert.rejects(P.savePicture(h, A, png(P.MAX_BYTES + 1)), /too large/); assert.equal(h.calls.length, 0);
});
test("someone who is no administrator can change nothing and is not offered it", async () => {
  const h = home({ admin: false, store: { [P.KEY]: { entities: { [A]: { use: "icon" } } } } }), was = JSON.stringify(h.store);
  for (const f of [() => P.savePicture(h, A, png()), () => P.setUse(h, A, "ha"), () => P.removePicture(h, A)]) await assert.rejects(f, /Only an administrator/);
  assert.equal(h.calls.length, 0); assert.equal(JSON.stringify(h.store), was);
  const el = {}; Q.panel({ k: { _hassLive: h, shadowRoot: root() } }, el); assert.match(el.innerHTML, /Only an administrator/); assert.doesNotMatch(el.innerHTML, /<button|<input/);
  P.mount(root(), () => h); await tick(); assert.equal(P.shown(h, A).type, "icon", "but sees what has been chosen");
});
test("changing: from Home Assistant, icon, own again, remove; files that are not used are taken away", async () => {
  const h = home({ picture: "/api/image/serve/e/1" }); P.mount(root(), () => h); await P.savePicture(h, A, png()); const first = h.store[P.KEY].entities[A].media; assert.ok(files.has(first.split("/").pop()));
  await P.setUse(h, A, "ha"); assert.equal((await settled(h, A)).type, "ha"); await P.setUse(h, A, "icon"); assert.equal(P.shown(h, A).type, "icon"); await P.setUse(h, A, "own"); assert.equal((await settled(h, A)).type, "own");
  await P.savePicture(h, A, png()); const second = h.store[P.KEY].entities[A].media; assert.notEqual(first, second); assert.ok(!files.has(first.split("/").pop()));
  await P.removePicture(h, A); assert.deepEqual(h.store[P.KEY].entities, {}); assert.ok(!files.has(second.split("/").pop()));
});
test("a save that fails leaves the old choice and no file behind", async () => { const n = files.size, h = home({ stuck: true }); await assert.rejects(P.savePicture(h, A, png())); assert.equal(files.size, n); assert.deepEqual(h.store, {}); });
test("private: the storage and the file name hold neither the picture nor the name", async () => {
  const h = home(); await P.savePicture(h, A, png()); const v = h.store[P.KEY]; assert.deepEqual(Object.keys(v.entities[A]).sort(), ["media", "use"]); assert.match(v.entities[A].media, P.MEDIA_RE); assert.doesNotMatch(JSON.stringify(v), /data:|Test One/); assert.doesNotMatch(v.entities[A].media, /test/i);
});
test("only what is understood is read", () => assert.deepEqual(P.clean({ entities: { "light.x": { use: "icon" }, [A]: { use: "own", media: "http://elsewhere/x.png" }, [B]: { use: "icon", more: 1 }, "person.x": null } }), { [B]: { use: "icon" } }));
test("a name with markup is text", () => { const h = home(); h.states[A].attributes.friendly_name = '<img src=x onerror="a">'; assert.doesNotMatch(P.pictureHtml(h, A), /<img/); assert.doesNotMatch(Q.rowHtml(h, A), /<img/); });
test("a row says home or away in words and which picture is shown; pressed, it offers to remove only an own one", async () => {
  const h = home(), open = (id) => Q.rowHtml(h, id, null, true); assert.match(Q.rowHtml(h, A), /Home · Shows: Initials/); assert.match(Q.rowHtml(h, B), /Away · Shows: Icon/);
  assert.equal(Q.rowHtml(h, A).split("<button").length - 1, 1, "one row, one button"); assert.match(Q.rowHtml(h, A), /data-pa="row" aria-expanded="false"/); assert.match(open(A), /data-pa="row" aria-expanded="true"/);
  assert.doesNotMatch(open(A), /data-pa="(remove|own)"/); assert.match(open(A), /data-pa="ha" aria-pressed="true"/);
  P.mount(root(), () => h); await P.savePicture(h, A, png()); assert.match(open(A), /data-pa="own" aria-pressed="true"/); assert.match(open(A), /data-pa="remove"/);
});
test("many tracked devices: the first thirty, and a search finds the rest", () => { const h = home(); for (let i = 0; i < 50; i++) h.states["device_tracker.d" + i] = { state: "home", attributes: { friendly_name: "Device " + i } }; const l = Q.lists(h); assert.deepEqual([l.devices.length, l.found, l.all], [30, 51, 51]); assert.deepEqual(Q.lists(h, "device 49").devices, ["device_tracker.d49"]); });
test("a card that builds itself again gets the styles again", () => { const h = home(), css = []; let has = false; globalThis.document = { createElement: () => ({ dataset: {} }) }; const r = { ...root(), querySelector: () => (has ? {} : null), appendChild: (s) => { css.push(s.textContent); has = true; } }; P.mount(r, () => h); P.mount(r, () => h); assert.equal(css.length, 1); has = false; P.mount(r, () => h); assert.equal(css.length, 2); assert.equal(css[1], P.CSS); });
