

export function morph(el, html) {
  if (!el) return;
  const tpl = document.createElement("template"); tpl.innerHTML = html; sync(el, tpl.content);
}
function attrs(a, b) {
  for (const n of [...a.attributes].map((x) => x.name)) if (!b.hasAttribute(n)) a.removeAttribute(n);
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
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
