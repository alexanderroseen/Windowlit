/* Back in the browser, or the gesture for it on a phone, takes the same step as the arrow in the panel. An open panel has an entry of its own in the history. Closed in another way the entry stays,
   because taking it away would race with whatever the same press opens next: Back goes past it, and the next panel uses it. The entry under it is marked, so that it is known when we come down to it:
   a dialog of Home Assistant writes its own state over the one it opens from. */
const MINE = "windowlitPanel", UNDER = "windowlitUnder", state = () => (typeof history === "undefined" ? null : history.state) || {};

export class StepBack {
  constructor(panel) { this.P = panel; this.at = false; this.busy = false; this.pop = () => this.popped(); this.listen(); }
  listen() { this.at = !!state()[MINE]; this.path = globalThis.location?.pathname; globalThis.addEventListener?.("popstate", this.pop); }
  stop() { globalThis.removeEventListener?.("popstate", this.pop); }
  /** Something can be closed: Back has a step to take before it leaves the page. */
  entry() {
    if (typeof history === "undefined" || typeof history.pushState !== "function" || state().dialog) return;   // inside a dialog of Home Assistant, such as the editor of the card, Back belongs to that
    if (!state()[MINE]) { history.replaceState({ ...state(), [UNDER]: true }, ""); history.pushState({ [MINE]: true }, ""); }
    this.at = true; this.path = globalThis.location?.pathname;
  }
  async popped() {
    const was = this.at, s = state(); this.at = !!s[MINE]; if (this.at || !was) return;
    if (globalThis.location?.pathname !== this.path) return;
    if (s.opensDialog && !s[UNDER]) { history.replaceState({ ...s, [MINE]: true }, ""); this.at = true; return; }   // only the dialog over the panel was closed
    const P = this.P; if (this.busy) return this.entry();   // the question about what is not saved is still there
    if (P.unsaved()) this.entry();
    this.busy = true;
    try { if (!(await P.back(true))) history.back(); else if (P.v || P.inside(true)) this.entry(); } finally { this.busy = false; }
  }
}
