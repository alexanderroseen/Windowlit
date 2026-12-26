/* Whoever makes a choice in a long list keeps it under the finger. What the choice changes above it, at once or when a part of the page comes later, is taken up by the scroll:
   the control stays where it was on the screen until the person scrolls. */
const CHOICE = "input[type=checkbox],input[type=radio],input[type=range],select,button[aria-pressed],button[aria-checked],[role=radio],[role=switch]";
const OWN = ["wheel", "touchmove", "pointerdown", "keydown"], LONG = 1600;   // ms: the parts that are fetched have come by then

/** The same control after the list has been written anew: known by what it is, not by which element it was. */
export const markOf = (e) => [e.tagName, e.id, e.name || "", JSON.stringify({ ...e.dataset }), e.type === "radio" || e.tagName === "BUTTON" ? `${e.value || ""}|${(e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 60)}` : ""].join("|");

/** root = what is written anew; roll(px) scrolls it; still() = is it the same page as when the choice was made. */
export function stayPut(root, { roll, page, now = () => performance.now() }) {
  let g = null, seen = null;
  const find = () => { if (g.el.isConnected && root.contains(g.el)) return g.el; const l = [...root.querySelectorAll(g.el.tagName)].filter((e) => markOf(e) === g.mark); return l.length === 1 ? (g.el = l[0]) : l[g.nr] || null; };
  const right = () => {
    if (!g) return; if (page() !== g.page) return stop();
    const e = find(), b = e && e.getBoundingClientRect(); if (!b || !(b.width || b.height)) return;
    const d = b.top - g.top; if (Math.abs(d) >= 1) roll(d);
  };
  const tick = () => { if (!g) return; right(); if (g && now() < g.until) g.raf = requestAnimationFrame(tick); else stop(); };
  const own = (e) => { if (e.type !== "keydown" || /^(Arrow|Page|Home|End|Tab| )/.test(e.key)) stop(); };
  function stop() {
    if (!g) return; const q = g; g = null; cancelAnimationFrame(q.raf); seen?.disconnect(); for (const n of OWN) window.removeEventListener(n, own, { capture: true });
    const e = q.el, t = e.isConnected ? e.getBoundingClientRect().top : null, high = root.style.minHeight; root.style.minHeight = q.high;   // a list that got shorter keeps its room when the control would fall otherwise
    if (t !== null && Math.abs(e.getBoundingClientRect().top - t) >= 1) root.style.minHeight = high;
  }
  const start = (e) => {
    const el = e.target.closest?.(CHOICE) || e.target.closest?.("label")?.querySelector(CHOICE); if (!el || !root.contains(el) || el.closest("[role=tablist]")) return;
    const mark = markOf(el); if (g && g.mark === mark) { g.until = now() + LONG; return; }   // the click and the change of the same tap
    if (g) stop();
    g = { el, mark, nr: [...root.querySelectorAll(el.tagName)].filter((x) => markOf(x) === mark).indexOf(el), page: page(), top: el.getBoundingClientRect().top, until: now() + LONG, high: root.style.minHeight, raf: 0 };
    if (g.top === 0 && !el.offsetHeight) { g = null; return; }
    root.style.minHeight = root.offsetHeight + "px"; for (const n of OWN) window.addEventListener(n, own, { capture: true, passive: true });
    if (globalThis.MutationObserver) { seen ||= new MutationObserver(right); seen.observe(root, { childList: true, subtree: true }); }   // before the picture is shown, so that nothing is seen to jump
    g.raf = requestAnimationFrame(tick);
  };
  root.addEventListener("click", start, { capture: true }); root.addEventListener("change", start, { capture: true });
  return { get active() { return !!g; }, stop };
}
