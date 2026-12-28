// A small page for Node: just enough for the dashboard card, its views and morph(). No layout and no styles: sizes are not measured here.
const VOID = new Set(["img", "input", "br", "path", "circle", "rect", "line", "polyline", "polygon", "ellipse"]);
const un = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const camel = (s) => s.replace(/-(\w)/g, (m, c) => c.toUpperCase()), kebab = (s) => s.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
class Node0 { constructor() { this.parentNode = null; } get nextSibling() { const l = this.parentNode ? this.parentNode.childNodes : []; return l[l.indexOf(this) + 1] || null; } get parentElement() { return this.parentNode; } get isConnected() { let n = this; while (n) { if (n === body) return true; n = n.parentNode || n.host; } return false; } getRootNode() { let n = this; while (n.parentNode) n = n.parentNode; return n; } }
class Text0 extends Node0 { constructor(d) { super(); this.nodeType = 3; this.nodeName = "#text"; this.data = d; } get textContent() { return this.data; } set textContent(v) { this.data = String(v); } cloneNode() { return new Text0(this.data); } }
export class El extends Node0 {
  constructor() { super(); this.nodeType = 1; this.tag = "x"; this.childNodes = []; this.at = new Map(); this.on = {}; this.style = { v: {}, setProperty(k, v) { this.v[k] = v; }, getPropertyValue(k) { return this.v[k] ?? ""; } }; this.scrollTop = 0; this.clientWidth = 1024; made.add(new WeakRef(this)); }
  get nodeName() { return this.tag.toUpperCase(); } get tagName() { return this.nodeName; }
  get attributes() { return [...this.at].map(([name, value]) => ({ name, value })); }
  getAttribute(n) { return this.at.has(n) ? this.at.get(n) : null; } setAttribute(n, v) { this.at.set(n, String(v)); } removeAttribute(n) { this.at.delete(n); } hasAttribute(n) { return this.at.has(n); } toggleAttribute(n, on) { if (on) this.at.set(n, ""); else this.at.delete(n); }
  get dataset() { const e = this; return new Proxy({}, { get: (o, k) => (typeof k === "string" && e.at.has("data-" + kebab(k)) ? e.at.get("data-" + kebab(k)) : undefined), set: (o, k, v) => { e.at.set("data-" + kebab(k), String(v)); return true; }, ownKeys: () => [...e.at.keys()].filter((k) => k.startsWith("data-")).map((k) => camel(k.slice(5))), getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }); }
  get className() { return this.at.get("class") || ""; } set className(v) { this.at.set("class", v); }
  get classList() { const e = this, l = () => e.className.split(/\s+/).filter(Boolean); return { contains: (c) => l().includes(c), add: (c) => { if (!l().includes(c)) e.className = [...l(), c].join(" "); }, remove: (c) => { e.className = l().filter((x) => x !== c).join(" "); }, toggle(c, on = !this.contains(c)) { on ? this.add(c) : this.remove(c); return on; } }; }
  get id() { return this.at.get("id") || ""; } set id(v) { this.at.set("id", v); } get hidden() { return this.at.has("hidden"); } set hidden(v) { this.toggleAttribute("hidden", !!v); }
  get type() { return this.at.get("type") || ""; } set type(v) { this.at.set("type", v); } get src() { return this.at.get("src") || ""; } set src(v) { this.at.set("src", v); } get value() { return this._v ?? this.at.get("value") ?? ""; } set value(v) { this._v = String(v); }
  get firstChild() { return this.childNodes[0] || null; } get lastChild() { return this.childNodes.at(-1) || null; }
  get firstElementChild() { return this.childNodes.find((n) => n.nodeType === 1) || null; }
  get textContent() { return this.childNodes.map((c) => c.textContent).join(""); } set textContent(v) { this.replaceChildren(new Text0(String(v))); }
  set innerHTML(v) { this.replaceChildren(...parse(v)); }
  get content() { return this; }
  put(n, i) { if (typeof n === "string") n = new Text0(n); if (n.parentNode) n.parentNode.removeChild(n); n.parentNode = this; this.childNodes.splice(i, 0, n); if (n.isConnected) alive(n, true); return n; }
  appendChild(n) { return this.put(n, this.childNodes.length); } append(...l) { l.forEach((n) => this.appendChild(n)); } prepend(...l) { l.reverse().forEach((n) => this.put(n, 0)); } after(n) { const p = this.parentNode; p.put(n, p.childNodes.indexOf(this) + 1); }
  insertBefore(n, ref) { if (n.parentNode) n.parentNode.removeChild(n); return this.put(n, ref ? this.childNodes.indexOf(ref) : this.childNodes.length); }
  removeChild(n) { const was = n.isConnected; this.childNodes.splice(this.childNodes.indexOf(n), 1); n.parentNode = null; if (was) alive(n, false); return n; } remove() { this.parentNode?.removeChild(this); }
  replaceChild(n, o) { const i = this.childNodes.indexOf(o); this.removeChild(o); this.put(n, i); return o; } replaceChildren(...l) { while (this.childNodes.length) this.removeChild(this.lastChild); this.append(...l); }
  cloneNode(deep) { const e = document.createElement(this.tag); this.at.forEach((v, k) => e.at.set(k, v)); if (deep) this.childNodes.forEach((c) => e.appendChild(c.cloneNode(true))); return e; }
  contains(n) { while (n) { if (n === this) return true; n = n.parentNode; } return false; }
  fits(sel) { return sel.split(",").some((s) => { const parts = s.trim().split(/\s+/); let n = this; if (!one(n, parts.pop())) return false; while (parts.length) { const p = parts.pop(); do n = n.parentNode; while (n && !(n.nodeType === 1 && one(n, p))); if (!n) return false; } return true; }); }
  closest(sel) { let n = this; while (n && n.nodeType === 1) { if (n.fits(sel)) return n; n = n.parentNode; } return null; }
  querySelectorAll(sel) { const out = [], go = (n) => { for (const c of n.childNodes || []) if (c.nodeType === 1) { if (c.fits(sel)) out.push(c); go(c); } }; go(this); return out; } querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  addEventListener(n, f) { (this.on[n] ||= new Set()).add(f); count.on++; } removeEventListener(n, f) { if (this.on[n]?.delete(f)) count.on--; }
  dispatchEvent(ev) { ev.target ||= this; let n = this; while (n) { for (const f of [...(n.on?.[ev.type] || [])]) f(ev); n = n.parentNode || n.host; } return true; }
  click() { this.onclick?.({ target: this }); this.dispatchEvent({ type: "click", target: this, stopPropagation() {}, preventDefault() {} }); }
  focus() { let r = this.getRootNode(); r.activeElement = this; } getBoundingClientRect() { return { top: 0, left: 0, width: 1024, height: 768 }; }
  attachShadow() { const s = new El(); s.tag = "#shadow"; s.nodeType = 11; s.host = this; this.shadowRoot = s; return s; }
  showModal() { this.open = true; } close() { this.open = false; this.dispatchEvent({ type: "close", target: this }); }
}
const alive = (n, on) => { if (on) n.connectedCallback?.(); else n.disconnectedCallback?.(); (n.childNodes || []).forEach((c) => alive(c, on)); if (n.shadowRoot) alive(n.shadowRoot, on); };
function one(e, s) { const not = /:not\(([^)]*)\)/.exec(s); if (not) return one(e, s.replace(not[0], "")) && !one(e, not[1]); const re = /^([\w-]+)|\.([\w-]+)|#([\w-]+)|\[([\w-]+)(?:=["']?([^\]"']*)["']?)?\]/g; let m, end = 0; while ((m = re.exec(s))) { end = re.lastIndex; if (m[1] && m.index === 0 ? e.tag !== m[1] : m[2] ? !e.classList.contains(m[2]) : m[3] ? e.id !== m[3] : m[4] ? !e.at.has(m[4]) || (m[5] !== undefined && e.at.get(m[4]) !== m[5]) : false) return false; } if (end !== s.length) throw new Error("selector not known here: " + s); return true; }
function parse(html) {
  const root = { childNodes: [] }, open = [root], re = /<style>([\s\S]*?)<\/style>|<!--[\s\S]*?-->|<(\/?)([\w-]+)((?:\s+[\w:-]+(?:="[^"]*"|='[^']*')?)*)\s*(\/?)>|([^<]+)/g; let m, end = 0;
  const add = (n) => { const p = open.at(-1); if (p === root) root.childNodes.push(n); else { n.parentNode = p; p.childNodes.push(n); } };
  while ((m = re.exec(html))) {
    if (m.index !== end) throw new Error("markup not understood: " + html.slice(end, end + 80)); end = re.lastIndex;
    if (m[6] !== undefined) { add(new Text0(un(m[6]))); continue; } if (!m[3]) continue;
    if (m[2]) { while (open.length > 1 && open.pop().tag !== m[3]); continue; }
    const e = document.createElement(m[3]); for (const a of m[4].matchAll(/([\w:-]+)(?:="([^"]*)"|='([^']*)')?/g)) e.at.set(a[1], un(a[2] ?? a[3] ?? "")); add(e); if (!m[5] && !VOID.has(m[3])) open.push(e);
  }
  if (end !== String(html).length) throw new Error("markup not understood: " + String(html).slice(end, end + 80));
  return root.childNodes;
}
export const count = { on: 0, images: [] }, made = new Set(), kinds = {};
export const body = Object.assign(Object.create(El.prototype), { nodeType: 1, tag: "body", childNodes: [], at: new Map(), on: {}, parentNode: null });
const win = { on: {} }; for (const k of ["addEventListener", "removeEventListener"]) { win[k] = El.prototype[k]; }
Object.assign(globalThis, { self: globalThis, window: globalThis, HTMLElement: El, innerHeight: 768, innerWidth: 1024, on: win.on, addEventListener: win.addEventListener, removeEventListener: win.removeEventListener, dispatchEvent: (ev) => { for (const f of [...(win.on[ev.type] || [])]) f(ev); return true; },
  requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: () => null, setItem() {} }, location: { href: "http://x/board/home", pathname: "/board/home", search: "", hash: "" },
  history: { state: null, pushState(s, t, url) { if (url === undefined) return; const [p, h] = url.split("#"); location.pathname = p; location.hash = h ? "#" + h : ""; } }, CustomEvent: class { constructor(type, o) { this.type = type; Object.assign(this, o); } }, ResizeObserver: class { observe() {} disconnect() {} },
  // A picture that is never answered until the test says so.
  Image: class { constructor() { count.images.push(this); } },
  customElements: { get: (n) => kinds[n], define: (n, c) => { kinds[n] ||= c; }, whenDefined: async () => {} } });
globalThis.document = { hidden: false, on: {}, body, documentElement: body, head: body, scrollingElement: { scrollTop: 0 }, addEventListener: El.prototype.addEventListener, removeEventListener: El.prototype.removeEventListener, dispatchEvent(ev) { for (const f of [...(this.on[ev.type] || [])]) f(ev); return true; }, fonts: { add() {}, load: async () => [] }, querySelector: () => null, getElementById: () => null, createElement(n) { const e = kinds[n] ? new kinds[n]() : new El(); e.tag = n; return e; } };
globalThis.FontFace ??= class { load() { return Promise.resolve(this); } };

// ---------- a made-up home and the dashboard card on the page ----------
const F = "../custom_components/windowlit/www/windowlit/fn/";
export const AT = new Date(2026, 11, 23, 21, 40).toISOString(), NOW = new Date(2026, 11, 23, 22, 3).getTime();
export const base = { "lock.front": ["locked", { friendly_name: "Front door" }], "binary_sensor.d": ["off", { device_class: "door", friendly_name: "Terrace door" }], "binary_sensor.smoke": ["off", { device_class: "smoke", friendly_name: "Smoke alarm" }] };
export function home(over = {}, more = {}) {
  const all = Object.entries({ ...base, ...over }).filter(([, v]) => v);
  return { connected: true, language: "en", locale: { language: "en", time_format: "24" }, user: {}, entities: {}, devices: {}, areas: {}, calls: [], callService(...a) { this.calls.push(a.slice(0, a[3] ? 4 : 3)); return Promise.resolve(); }, states: Object.fromEntries(all.map(([e, [state, attributes = {}, last_changed = AT]]) => [e, { entity_id: e, state, attributes, last_changed }])), ...more };
}
/** The same home after something has happened: only what changed is a new object, as in Home Assistant. */
export const later = (h, over, more = {}) => { const n = home(over, more), states = { ...h.states }; for (const e of Object.keys(over)) if (over[e]) states[e] = n.states[e]; else delete states[e]; return { ...h, ...more, states }; };
export const ticks = async (n = 20) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
export const ROOMS = [{ id: "kitchen", nameLabel: "Kitchen", lights: ["light.k1", "light.k2"], raw: "0,0 .5,0 .5,.5 0,.5" }, { id: "bath", nameLabel: "Bathroom", lights: ["light.b1"], raw: ".5,0 1,0 1,.5 .5,.5" }];
class House extends El { constructor() { super(); this._L = { room: ROOMS }; } setConfig(c) { this.config = c; } set hass(h) { this._h = h; } get hass() { return this._h; } get rooms() { return this._L.room; } get sheetOpen() { return false; } roomImage() { return null; } roomPicture() { return null; } openRoom() {} _base(f) { return "x/" + f; } }
kinds["windowlit-quick-card"] = House;
/** The whole card on a page, opened on Home or on the tab in hash. */
export async function page(h, config = {}, hash = "") {
  location.pathname = "/board/home"; location.hash = hash; document.hidden = false; await import(F + "dashboard-card.js"); const k = document.createElement("windowlit-dashboard-card"); k.setConfig(config); k.hass = h; body.appendChild(k); for (let i = 0; i < 200 && !(k._views[k.tab] && (k._views[k.tab].house || k.tab === "more")); i++) await ticks(5); await ticks();
  k.$ = (s) => k.shadowRoot.querySelector(s); k.text = (s) => (k.$(s) ? k.$(s).textContent.replace(/\s+/g, " ") : ""); k.next = async (n) => { k._h = n; k.hass = n; clearTimeout(k._t); k._t = 0; k.redraw(false); await ticks(); }; return k;
}
/** Takes every card off the page, with the timers it was waiting for. */
export const clean = () => { for (const k of [...body.childNodes]) { for (const v of Object.values(k._views || {})) { for (const p of v.pending ? v.pending.values() : []) clearTimeout(p.timer); if (v.S && v.S.leave) v.S.leave(); } k.remove(); } document.hidden = false; };
