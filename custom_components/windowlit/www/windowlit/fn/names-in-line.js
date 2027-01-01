// Names in Hebrew, Arabic, Persian and Urdu in a card whose own words go from the left. One pair of eyes on the card, as in feet.js: what is written there gets the signs of inLine() around every such name, so that
// the number after it stays with it and the value does not. The card fetches this file only in a home that has such names (keepNames in text.js), so nothing changes anywhere else.
// What is written in a field is somebody's own and is left alone, and so is everything the code keeps or saves: only the page is changed.
import { inLine } from "./text.js";

const SKIP = /^(SCRIPT|STYLE|TEXTAREA)$/i, OURS = new WeakSet(), LATIN = /\p{Script=Latin}/u;
/** A name alone in a place that cuts what is too long: it is cut at its end, which is to the left, and stands where it stood. */
function cut(n, s) {
  const e = n.parentNode; if (!e || !e.style || typeof getComputedStyle !== "function") return;
  if (OURS.has(e)) { OURS.delete(e); e.style.direction = e.style.textAlign = ""; }
  if (!s.trim().startsWith("\u2068") || !s.trim().endsWith("\u2069") || LATIN.test(s) || s.split("\u2068").length > 2 || e.childNodes.length !== 1) return;
  const c = getComputedStyle(e); if (c.textOverflow !== "ellipsis") return;
  const at = c.textAlign; e.style.direction = "rtl"; if (!at || at === "start") e.style.textAlign = "left"; OURS.add(e);
}
function text(n) {
  const e = n.parentNode; if (e && (SKIP.test(e.nodeName) || e.isContentEditable)) return;
  const s = n.data, r = inLine(s); if (r !== s) n.data = r; if (r !== s || (e && OURS.has(e))) cut(n, r);
}
const title = (e) => { const s = e.getAttribute("title"), r = s && inLine(s); if (r && r !== s) e.setAttribute("title", r); };
function each(n) {
  if (n.nodeType === 3) return text(n); if (n.nodeType !== 1 && n.nodeType !== 11) return; if (SKIP.test(n.nodeName)) return;
  if (n.nodeType === 1) title(n); for (const c of n.childNodes) each(c);
}
/** From now on, for as long as root is there. */
export function watch(root) {
  const eyes = new MutationObserver((l) => {
    for (const m of l) if (m.type === "characterData") text(m.target); else if (m.type === "attributes") title(m.target); else for (const n of m.addedNodes) each(n);
    eyes.takeRecords();   // what was written just now is our own
  });
  each(root); eyes.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["title"] }); return eyes;
}
