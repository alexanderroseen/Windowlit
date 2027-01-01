

export function morph(el, html) {
  if (!el) return;
  const tpl = document.createElement("template"); tpl.innerHTML = html; sync(el, tpl.content);
}
/** Pieces with a key each ([key, markup], one element per piece), in order. Only those that are new or different are touched; the others are not even read. */
export function pieces(box, list) {
  const was = box._pieces || new Map(), now = new Map(), make = (html) => { const tpl = document.createElement("template"); tpl.innerHTML = html; return tpl.content.firstElementChild; };
  for (const [k, html] of list) { const x = was.get(k); if (!x) now.set(k, { el: make(html), html }); else { if (x.html !== html) { const y = make(html); attrs(x.el, y); sync(x.el, y); x.html = html; } now.set(k, x); } }
  for (const [k, x] of was) if (!now.has(k)) x.el.remove(); let at = box.firstChild;
  for (const x of now.values()) { if (x.el === at) at = at.nextSibling; else box.insertBefore(x.el, at); }
  box._pieces = now;
}
function attrs(a, b) {
  for (const n of [...a.attributes].map((x) => x.name)) if (!b.hasAttribute(n)) a.removeAttribute(n);
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  if (a.type === "range" && a.className === "daystrip" && a.value !== a.getAttribute("value")) a.value = a.getAttribute("value");   // a slider that has been dragged no longer follows its attribute
}
function sync(a, b) {
  const ac = a.childNodes, bc = b.childNodes;
  for (let i = 0; i < bc.length; i++) {
    const x = ac[i], y = bc[i];
    if (!x) { a.appendChild(y.cloneNode(true)); continue; }
    if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) { a.replaceChild(y.cloneNode(true), x); continue; }
    if (x.nodeType === 3 || x.nodeType === 8) { if (x.data !== y.data) x.data = y.data; continue; }
    if (x.nodeType === 1) { attrs(x, y); sync(x, y); }
  }
  while (ac.length > bc.length) a.removeChild(a.lastChild);
}

// Keyboard focus, shared by every panel, sheet and dialog: where Escape belongs to the field, where focus goes afterwards, and Tab inside a modal sheet.

const PRESSED_ONLY = new Set(["checkbox", "radio", "range", "button", "submit", "reset", "color", "file", "image"]);

/** Fields where Escape means something of its own (undo the text, close the list). A slider or a checkbox is not one of them. */
export function ownsEscape(el) {
  const n = el && el.tagName;
  return n === "SELECT" || n === "TEXTAREA" || (n === "INPUT" && !PRESSED_ONLY.has(String(el.type || "text").toLowerCase()));
}

/** Can the element take focus right now? Works for fixed and SVG elements too, which have no offsetParent. */
export function canFocus(el) {
  return !!(el && el.isConnected && typeof el.focus === "function" && !el.disabled && !(el.closest && el.closest("[hidden],[inert]")) && (!el.getClientRects || el.getClientRects().length));
}

/** Focuses the first element that can take it, normally the button that opened the panel and then something that is always there. */
export function focusBack(...list) {
  const el = list.find(canFocus);
  if (el) el.focus({ preventScroll: true });
  return el || null;
}

const TABBABLE = 'button,a[href],input,select,textarea,summary,[tabindex]';
export const tabStops = (root) => [...root.querySelectorAll(TABBABLE)].filter((e) => e.tabIndex >= 0 && canFocus(e));

/** Keeps Tab inside a modal sheet. Returns true when it moved focus itself. */
export function trapTab(root, ev, active) {
  if (ev.key !== "Tab" || ev.ctrlKey || ev.altKey || ev.metaKey) return false;
  const l = tabStops(root); if (!l.length) return false;
  const i = l.indexOf(active), out = i < 0 || (ev.shiftKey ? i === 0 : i === l.length - 1);
  if (!out) return false;
  ev.preventDefault(); l[ev.shiftKey ? l.length - 1 : 0].focus();
  return true;
}

/** Blocks a button without taking focus from it (a disabled button drops the keyboard user back to the top of the page). The click handler asks blocked(). */
export function block(b, on, busy = false) {
  if (!b) return;
  if (on) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled");
  if (on && busy) b.setAttribute("aria-busy", "true"); else b.removeAttribute("aria-busy");
}
export const blocked = (b) => !!b && (!!b.disabled || b.getAttribute("aria-disabled") === "true");
