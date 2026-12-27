// A thing is dragged straight out of the catalogue into the picture. A tap on it still does the same without a drag, and the buttons and the arrow keys move it afterwards.
const START = 6, HOLD = 280, STILL = 8;   // px before a mouse is dragging; ms a finger has to rest, as the list is scrolled with the same finger; px it may tremble meanwhile

/** Is the point over the picture itself, and not over a sheet or a button that lies on it? */
export function overPicture(k, x, y) {
  const r = k._canvas.getBoundingClientRect(); if (x < r.left || x > r.right || y < r.top || y > r.bottom) return false;
  const at = k.shadowRoot.elementFromPoint(x, y); return !at || at === k._canvas || !!at.closest?.(".inr");
}

export class CatalogueDrag {
  constructor(m) {
    this.m = m; this.now = null; const p = m.panel;
    p.addEventListener("pointerdown", (e) => this.press(e));
    p.addEventListener("touchmove", (e) => { if (this.now?.ghost || m.furnish.drag?.fresh) e.preventDefault(); }, { passive: false });
    p.addEventListener("contextmenu", (e) => { if (this.now && e.pointerType !== "mouse" && this.now.type !== "mouse") e.preventDefault(); });
    p.addEventListener("dragstart", (e) => { if (this.now) e.preventDefault(); });
  }
  press(e) {
    const b = e.target.closest?.('[data-fm="type"],[data-fm="cat"]'), m = this.m;
    if (!b || this.now || e.isPrimary === false || e.pointerType === "mouse" && e.button || m.busy() || !m.draft || m.draft.type) return;
    const ac = new AbortController(), o = { signal: ac.signal, capture: true }, d = this.now = { b, ac, id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY, ghost: null };
    if (e.pointerType !== "mouse") d.t = setTimeout(() => this.lift(), HOLD);
    const mine = (f) => (ev) => { if (ev.pointerId === d.id) f(ev); };
    document.addEventListener("pointermove", mine((ev) => this.move(ev)), o);
    document.addEventListener("pointerup", mine(() => this.end()), o);
    document.addEventListener("pointercancel", mine(() => this.end()), o);
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && d.ghost) { ev.stopImmediatePropagation(); ev.preventDefault(); this.end(); } }, o);
  }
  /** The thing comes loose from the list: its picture follows the pointer until it is over the house. */
  lift() {
    const d = this.now; if (!d || d.ghost) return; clearTimeout(d.t);
    const g = d.ghost = document.createElement("div"), pic = d.b.querySelector("svg,img"); g.className = "fmghost"; g.setAttribute("aria-hidden", "true"); if (pic) { const c = pic.cloneNode(true); c.style.cssText = "display:block;width:72px;height:60px"; g.append(c); } else g.textContent = d.b.textContent;
    g.style.cssText = "position:fixed;left:0;top:0;z-index:99;pointer-events:none;max-width:9em;padding:6px;border-radius:var(--sg-r);background:var(--sg-yta);color:var(--sg-text);border:2px solid var(--sg-aktiv)";
    this.m.k.shadowRoot.append(g); this.follow(); this.m.furnish.giveRoom(true);
  }
  follow() { const d = this.now, r = d.ghost.getBoundingClientRect(); d.ghost.style.transform = `translate(${d.x - r.width / 2}px,${d.y - r.height - (d.type === "mouse" ? 4 : 24)}px)`; }   // above the finger, which would hide it
  move(e) {
    const d = this.now, far = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (!d.ghost) {
      if (d.type !== "mouse") { if (far > STILL) this.end(); return; }   // the list is being scrolled
      if (far < START) return; this.lift();
    }
    e.preventDefault(); d.x = e.clientX; d.y = e.clientY; this.follow();
    if (overPicture(this.m.k, d.x, d.y)) this.into(e);
  }
  /** Over the house it becomes the thing itself, and the drag goes on as when a thing that is there already is moved. */
  into(e) {
    const m = this.m, { fm, v } = this.now.b.dataset; this.end(true);
    if (fm === "cat") m.fromCatalog(v); else m.chooseType(v);
    if (m.draft?.type) m.furnish.takeIn(e);   // the list stays until it is let go: a finger whose button is taken away says nothing more
  }
  end(goesOn) {
    const d = this.now; if (!d) return; this.now = null; clearTimeout(d.t); d.ac.abort(); if (!d.ghost) return; d.ghost.remove();
    d.b.addEventListener("click", (e) => { e.stopPropagation(); e.preventDefault(); }, { capture: true, once: true, signal: AbortSignal.timeout(60) });   // let go over its own button: no tap
    if (!goesOn) this.m.furnish.giveRoom(false);
  }
}
