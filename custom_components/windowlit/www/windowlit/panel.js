
class WindowlitPanel extends HTMLElement {
  constructor() { super(); this._card = null; this._hass = null; this._narrow = false; this._bar = null; }
  // Home Assistant leaves the way back to a custom panel: without this button a phone has no route out.
  _menuBar() {
    if (!this._bar) {
      const bar = this._bar = document.createElement("header");
      bar.style.cssText = "position:sticky;top:0;z-index:4;flex:none;align-items:center;gap:4px;box-sizing:content-box;height:var(--header-height, 56px);padding:var(--safe-area-inset-top, env(safe-area-inset-top, 0px)) 4px 0;background:var(--app-header-background-color, var(--primary-color, #03a9f4));color:var(--app-header-text-color, var(--text-primary-color, #fff));font-size:20px";
      const button = this._menu = document.createElement("button");
      button.type = "button";
      button.style.cssText = "flex:none;width:48px;height:48px;display:grid;place-items:center;border:0;border-radius:50%;background:none;color:inherit;cursor:pointer";
      button.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="currentColor"><path d="M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z"/></svg>';
      button.onclick = () => this.dispatchEvent(new Event("hass-toggle-menu", { bubbles: true, composed: true }));
      const title = document.createElement("span");
      title.textContent = "Windowlit";
      bar.append(button, title);
    }
    const swedish = String(this._hass?.language || "").startsWith("sv");
    const label = swedish ? "Öppna menyn" : "Open menu";
    const display = this._narrow || this._hass?.dockedSidebar === "always_hidden" ? "flex" : "none";
    if (this._menuLabel !== label) {
      this._menu.setAttribute("aria-label", label);
      this._menuLabel = label;
    }
    if (this._menuDisplay !== display) {
      this._bar.style.display = display;
      this._menuDisplay = display;
    }
    return this._bar;
  }
  async connectedCallback() {
    if (this._card) return;
    // Newer Home Assistant leaves room for the status bar of the phone itself: then the bar reaches up over that room, as its own header does.
    const above = this.parentElement && parseFloat(getComputedStyle(this.parentElement).paddingTop) > 0;
    const bar = this._menuBar(); if (bar) bar.style.marginTop = above ? "calc(-1 * var(--safe-area-inset-top, env(safe-area-inset-top, 0px)))" : "0";
    this.style.cssText = "display:flex;flex-direction:column;height:100%;min-height:calc(100vh - var(--header-height, 56px));background:var(--primary-background-color)";
    const make = (settings) => {
      const card = document.createElement("windowlit-card");
      card.style.cssText = "display:block;flex:1;min-height:0";
      const config = { type: "custom:windowlit-card", quality: "auto" };
      const profile = {all: "alla", child: "barn", babysitter: "barnvakt"}[settings?.profile];
      if (profile) config.profile = profile;
      if (settings?.home === "mqtt" && settings.mqtt_url) {
        config.dataSource = "mqtt";
        config.mqtt = {url: settings.mqtt_url, styr: false};
      } else if (["flat-2-rooms", "flat-two-levels", "villa-1-storey", "show-home"].includes(settings?.home)) {
        config.dataSource = "demo";
        config.demo = {house: settings.home};
      }
      card.setConfig(config);
      if (this._hass) card.hass = this._hass;
      this._card = card; this.appendChild(card);
    };
    if (this._loading) return;
    this._loading = true;
    const status = document.createElement("div");
    status.setAttribute("role", "status");
    status.textContent = "Loading Windowlit…";
    this.replaceChildren(this._menuBar(), status);
    let timer;
    try {
      if (!customElements.get("windowlit-card")) {
        await Promise.race([
          customElements.whenDefined("windowlit-card"),
          new Promise(resolve => { timer = setTimeout(resolve, 3000); })
        ]);
        if (!customElements.get("windowlit-card")) await import("./windowlit-card.js");
      }
      if (!this.isConnected) return;
      if (!this._hass) await new Promise(resolve => { this._ready = resolve; });
      const { options } = await import("./fn/lang.js");
      const settings = await options(this._hass);
      if (!this.isConnected) return;
      make(settings);
      status.remove();
    } catch (error) {
      console.error("Windowlit", error);
      status.textContent = "Windowlit could not start. ";
      const retry = document.createElement("button");
      retry.textContent = "Reload page";
      retry.style.minHeight = "44px";
      retry.onclick = () => location.reload();
      status.append(retry);
      // Opened while Home Assistant restarts: fn/loader.js keeps trying, and the panel starts by itself when the card has arrived.
      customElements.whenDefined("windowlit-card").then(() => setTimeout(() => { if (this.isConnected && !this._card) this.connectedCallback(); }, 5000));
    } finally { clearTimeout(timer); this._loading = false; }
  }
  set hass(h) { this._hass = h; if (h && this._ready) { this._ready(); this._ready = null; } if (this._card) this._card.hass = h; if (this._bar) this._menuBar(); }
  set narrow(n) { this._narrow = !!n; if (this._bar) this._menuBar(); }
  set panel(_) {}
  set route(_) {}
}
if (!customElements.get("windowlit-panel")) customElements.define("windowlit-panel", WindowlitPanel);
