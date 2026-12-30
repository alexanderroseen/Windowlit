/* The way from one field to the next in a panel that is drawn again when a field is changed. The browser is on its way to the next field when the change
   is told, and that field is then taken away with the old panel: without this the focus stays in the field that was just written. */
const WAY = "a,button,input,select,textarea,summary,[tabindex]";

/** Is it in a part that is folded away? The heading of a closed part is seen itself. */
const folded = (e) => !!(e.tagName === "SUMMARY" ? e.parentElement.parentElement : e).closest("details:not([open])");
/** The field before (-1) or after (1) the one with this id, as the Tab key goes. */
export function beside(root, id, by) {
  const L = [...root.querySelectorAll(WAY)].filter((e) => !e.disabled && e.tabIndex >= 0 && e.getClientRects().length && !folded(e)), i = L.findIndex((e) => e.id === id);
  return i < 0 ? null : L[i + by] || null;
}
/** Call it after the panel's own "change" listener: the panel has to be drawn again first. */
export function walk(root) {
  let to = null;
  // The change comes before any timer when Tab is pressed. A way that is kept longer would move the focus when a list is changed with the arrow keys.
  root.addEventListener("keydown", (e) => { to = e.key === "Tab" ? { by: e.shiftKey ? -1 : 1 } : null; if (to) setTimeout(() => { to = null; }); }, true);
  root.addEventListener("pointerdown", (e) => { const f = e.target.closest && e.target.closest("input,select,textarea"); to = f && f.id ? { id: f.id } : null; }, true);
  root.addEventListener("change", (e) => {
    const way = to, old = e.target; to = null; if (!way || old.isConnected) return;
    const f = way.by ? old.id && beside(root, old.id, way.by) : [...root.querySelectorAll("input,select,textarea")].find((x) => x.id === way.id);
    if (!f) return; f.focus(); if (way.by && f.tagName === "INPUT" && /^(text|number|search)$/.test(f.type)) f.select();
  });
}
