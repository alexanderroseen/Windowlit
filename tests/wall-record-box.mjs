/* The home binder with its walls without a browser: the real pages, the real data source and the real rules, on a home that is kept in memory (twin-home.mjs). For wall-record-view.test.mjs. */
import { S, home, copy, at } from "./twin-home.mjs";
export const V = await at("fn/home-binder-view.js"), WV = await at("fn/wall-record-view.js"), R = await at("fn/wall-record.js"), B = await at("fn/planbuild-format.js");
const wall = (id, a, b, t = 0.2, more = {}) => ({ id, a, b, t, storey: 0, ...more });
/** Two rooms of 3 × 4 m in outer walls of 0.2 m: v1 runs along both, v5 is between them. */
export const plan = (walls = [], more = {}) => B.planForm({ use: true, wallList: [wall("v1", [0, 0], [6, 0]), wall("v2", [6, 0], [6, 4]), wall("v3", [6, 4], [0, 4]), wall("v4", [0, 4], [0, 0]), wall("v5", [3, 0], [3, 4], 0.1), ...walls], room: [{ id: "k", nameLabel: "Kitchen", p: [[0, 0], [3, 0], [3, 4], [0, 4]] }, { id: "h", nameLabel: "Hall", p: [[3, 0], [6, 0], [6, 4], [3, 4]] }], openings: [], ...more });
export const PHOTO = "media-source://media_source/local/build/2019/kitchen wall.jpg", rest = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); await new Promise((r) => setTimeout(r, 2)); };
const MEDIA = { "media-source://media_source": [{ title: "My media", media_content_id: "media-source://media_source/local/.", can_expand: true }], "media-source://media_source/local/.": [{ title: "build", media_content_id: "media-source://media_source/local/build", can_expand: true }],
  "media-source://media_source/local/build": [{ title: "kitchen wall.jpg", media_content_id: PHOTO }, { title: "notes.txt", media_content_id: "media-source://media_source/local/build/notes.txt" }, { title: "open", media_content_id: "media-source://tts/x.jpg" }] };
/** A home whose drawing is in it. feet: a home with feet and inches. */
export function drawn(data = {}, { p = plan(), feet = false, admin = true, more = {} } = {}) {
  const H = home({ sg_planritning: B.planToStorage(p), ...copy(data) }), { card, hass } = H, call = hass.callWS; H.calls = [];
  hass.language = "en"; hass.user = { id: "u1", is_admin: admin }; if (feet) hass.config = { unit_system: { length: "mi" } }; hass.hassUrl = (u) => "http://ha.example" + u;
  hass.callWS = async (m) => { H.calls.push(m); if (m.type === "media_source/browse_media") return { children: MEDIA[m.media_content_id] || [] }; if (m.type === "media_source/resolve_media") return { url: "/media/local/x.jpg?authSig=1" }; if (m.type === "windowlit/write" && !hass.user.is_admin) throw Object.assign(new Error("unauthorized"), { code: "unauthorized" }); return call(m); };
  Object.assign(card, { _plan: p, _fmStorage: {}, _itemsName: (n) => n, _roomAt: () => null, displayName: () => "Phone", ...more }); card._data = { drawn: true, nameLabel: "Home", room: p.room.map((r) => ({ id: r.id, nameLabel: r.nameLabel })), roomGroups: p.room.map((r) => ({ id: r.id, nameLabel: r.nameLabel, room: [r.id] })), ...more._data };
  return H;
}
const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"), attrs = (s) => Object.fromEntries([...s.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map((m) => [m[1], unescape(m[2] ?? "")])), camel = (s) => s.replace(/-(\w)/g, (_, c) => c.toUpperCase());
/** A page of the box as elements: only what the pages ask for. */
function elements(html) {
  const out = []; for (const m of html.matchAll(/<(input|button|img|select|svg|textarea)\b((?:"[^"]*"|[^>"])*)>/g)) {
    const a = attrs(m[2]), el = { tagName: m[1].toUpperCase(), a, dataset: Object.fromEntries(Object.entries(a).filter(([k]) => k.startsWith("data-")).map(([k, v]) => [camel(k.slice(5)), v])), value: a.value || "", hidden: "hidden" in a, disabled: "disabled" in a, validity: { badInput: false }, focus() {}, isConnected: true, nextElementSibling: null };
    if (m[1] === "select") { const inner = html.slice(m.index + m[0].length, html.indexOf("</select>", m.index)), o = [...inner.matchAll(/<option value="([^"]*)"( selected)?/g)]; el.options = o.map((x) => unescape(x[1])); el.value = unescape((o.find((x) => x[2]) || o[0] || [])[1] || ""); }
    out.push(el);
  }
  return out;
}
export function open(H) {
  let reply = null; const closers = [], fixed = {}, X = { html: "", pages: [], els: [] }, other = (s) => (fixed[s] ??= { textContent: "", value: "", focus() {}, click() {} });
  const find = (s) => { const m = /^(\w+)?\[data-([\w-]+)(?:="?([^"\]]*)"?)?\]$/.exec(s); return m ? X.els.filter((e) => (!m[1] || e.tagName === m[1].toUpperCase()) && camel(m[2]) in e.dataset && (m[3] === undefined || e.dataset[camel(m[2])] === m[3])) : null; };
  const dlg = { el: { querySelector: (s) => { const l = find(s); return l ? l[0] || (/data-wr-sum|data-hb-next/.test(s) && X.html.includes(s.slice(1, -1)) ? other(s) : null) : other(s); }, querySelectorAll: (s) => find(s) || [], addEventListener() {} }, onClose: (f) => closers.push(f),
    content(html, buttons) { X.html = html; X.pages.push(html); X.els = elements(html); X.buttons = buttons.map(([v]) => v); for (const e of X.els) e.click = () => reply(e.dataset.tv); return new Promise((ok) => { reply = ok; }); } };
  X.box = other; X.say = () => X.html.replace(/<style>[^]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "); X.field = (n) => X.els.find((e) => e.dataset.wr === n || e.dataset.hb === n);
  X.fill = (o) => { for (const [n, v] of Object.entries(o)) { const e = X.field(n); if (!e) throw new Error("no field " + n + " in: " + X.say()); if (e.options && !e.options.includes(v)) throw new Error("no choice " + v + " in " + n); e.value = v; } };
  X.press = async (v) => {
    if (/^open:/.test(v) && !X.els.some((e) => e.dataset.tv === v)) { X.fill({ place: v.slice(5) }); v = "pick"; }   // what nothing is written about is only in the list to choose from
    if (!X.buttons.includes(v) && !X.els.some((e) => e.dataset.tv === v && !e.disabled)) throw new Error("no button " + v + " in: " + X.say()); reply(v); await rest(); };
  X.close = () => closers.forEach((f) => f()); X.done = V.open(H.card, null, () => dlg); X.ready = rest(); return X;
}
/** Writes a whole wall in the way a person does: layers, hidden things, the photo and the rest, without Save. */
export async function write(X, { layers = [], marks = [], photo = "", fields = {} } = {}) {
  for (const [i, l] of layers.entries()) { await X.press("layer-new"); X.fill(Object.fromEntries(Object.entries(l).map(([k, v]) => [`layer.${i}.${k}`, v]))); }
  X.fill(fields);
  for (const m of marks) { await X.press("mark-new:" + m.side); for (const [i, p] of m.p.entries()) { await X.press("place-new"); X.fill({ [`p.${i}.0`]: p[0], [`p.${i}.1`]: p[1] }); } X.fill({ kind: m.kind, how: m.how, text: m.text || "" }); await X.press("read"); }
  if (photo) { await X.press("photo-new"); await X.press("folder:0"); await X.press("folder:0"); await X.press("file:0"); await X.press("photo:0"); X.fill({ text: photo }); await X.press("read"); }
}
export { S, copy, at };
