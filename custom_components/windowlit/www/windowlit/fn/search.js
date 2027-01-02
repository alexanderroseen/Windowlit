export class SearchPanel {
  constructor(k) { this.k = k; this.button = null; this.field = null; this.lan = []; }
  get open() { const v = this.k._sheet && this.k._sheet.v; return !!v && v.id === "search"; }

  mount(rotation) {
    const b = (this.button = rotation.querySelector(".sgk")); if (!b) return;
    const st = (this.style = document.createElement("style")); st.textContent = `
      .sgsok-plats{display:flex;flex-direction:column;gap:6px}
      .sgsok-plats h3{margin:4px 0 0;font-size:var(--sg-fs-s);font-weight:600;color:var(--sg-text-2)}
      .sgsok-plats>.chips.platser{display:flex!important;flex-wrap:wrap;gap:0 16px;margin:0;padding:0 12px;overflow:hidden;border-radius:16px;background:var(--sg-yta-2)}
      .sgsok-plats>.chips.platser>.chip.chip.chip{flex:1 1 9.5em;min-width:min-content;max-width:22em;overflow-wrap:break-word;min-height:3.5rem;justify-content:flex-start;padding:6px 0;text-align:left;white-space:normal;background:none;border:0;border-top:1px solid var(--sg-harlinje);border-radius:0;position:relative;top:-1px;color:var(--sg-text)}
      .sgsok-plats>.chips.platser>.chip.chip.chip:hover{text-decoration:underline;text-underline-offset:.2em}`;
    rotation.appendChild(st);
    b.addEventListener("click", () => (this.open ? this.k._sheet.close() : this.openUp()));
    b.setAttribute("aria-keyshortcuts", "/");

    rotation.addEventListener("keydown", (e) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || b.hidden || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.isContentEditable) return;
      e.preventDefault(); if (this.open) { if (this.field) this.field.inp.focus(); } else this.openUp();
    });
    this.sync();
  }
  sync() {
    const b = this.button, F = this.k._fn; if (!b) return;
    const hide = !F || !F.active("find");
    if (hide && this.open) this.k._sheet.close();
    if (b.hidden !== hide) b.hidden = hide;
    b.setAttribute("aria-expanded", String(this.open));
  }
  /** The search field (find.js) comes with the feature "find", which also shows the button: it is normally here already. */
  async openUp() {
    if (!this.k._sheet) return;
    if (!this.lib) {
      const m = await import("./find.js").catch((e) => { console.error("sg-hus-3d: find.js", e); return null; });
      if (!m || this.lib || this.open) return;
      this.lib = m; this.style.textContent = m.FIND_CSS + this.style.textContent;
    }
    const y = this.k._sheet.el; if (y && this.button) { if (!y.id) y.id = "sgark-panel"; this.button.setAttribute("aria-controls", y.id); }
    this.k._sheet.openUp({ id: "search", title: "Search", draw: (el) => this.draw(el),
      close: () => { this.restore(); if (this.field) this.field.stop(); this.field = null; this.button && this.button.setAttribute("aria-expanded", "false"); } })
      .then((ok) => { if (this.button) this.button.setAttribute("aria-expanded", String(this.open)); if (ok && this.field) this.field.inp.focus({ preventScroll: true }); });
  }
  draw(el) {
    this.restore(); el.replaceChildren();
    const f = document.createElement("div"); el.appendChild(f);
    this.field = new this.lib.FindField(this.k, f, { id: "sg-sok", label: "Search the view", example: this.lib.mayAsk(this.k) ? "Room, object, light or a question" : "Room, object, light or sensor", groups: true, suggestion: true });

    this.field.inp.addEventListener("keydown", (e) => { if (e.key === "Escape" && !this.field.inp.value) { e.preventDefault(); e.stopPropagation(); this.k._sheet.back(); } });
    const pl = this.k.shadowRoot.querySelector(".chips.platser");
    if (pl && !pl.hidden && pl.children.length) {
      const s = document.createElement("section"); s.className = "sgsok-plats"; s.innerHTML = `<h3>Shortcuts to places</h3>`; el.appendChild(s);
      this.lan.push({ x: pl, p: pl.parentNode, n: pl.nextSibling }); s.appendChild(pl);
    }
  }
  restore() {
    for (const l of this.lan.reverse()) { if (l.p && l.p.isConnected) l.p.insertBefore(l.x, l.n && l.n.parentNode === l.p ? l.n : null); }
    this.lan = [];
  }
}
