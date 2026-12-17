// Sidopanelen "Windowlit": hela 3D-modellen i HA:s vänstermeny. Ett tunt skal runt windowlit-card (samma kort, samma inställningar).
class WindowlitPanel extends HTMLElement {
  constructor() { super(); this._card = null; this._hass = null; }
  async connectedCallback() {
    if (this._card) return;
    this.style.cssText = "display:block;height:100%;min-height:calc(100vh - var(--header-height, 56px));background:var(--primary-background-color)";
    const make = () => {
      const card = document.createElement("windowlit-card");
      card.style.cssText = "display:block;height:100%";
      card.setConfig({ type: "custom:windowlit-card", quality: "auto" });
      if (this._hass) card.hass = this._hass;
      this._card = card; this.appendChild(card);
    };
    if (this._loading) return;
    this._loading = true;
    const status = document.createElement("div");
    status.setAttribute("role", "status");
    status.textContent = "Laddar Windowlit…";
    this.replaceChildren(status);
    let timer;
    try {
      if (!customElements.get("windowlit-card")) {
        await Promise.race([
          customElements.whenDefined("windowlit-card"),
          new Promise(resolve => { timer = setTimeout(resolve, 3000); })
        ]);
        if (!customElements.get("windowlit-card")) await import("./sg-hus-3d.js");
      }
      if (!this.isConnected) return;
      make();
      status.remove();
    } catch (error) {
      console.error("Windowlit", error);
      status.textContent = "Windowlit kunde inte starta. ";
      const retry = document.createElement("button");
      retry.textContent = "Ladda om sidan";
      retry.style.minHeight = "44px";
      retry.onclick = () => location.reload();
      status.append(retry);
    } finally { clearTimeout(timer); this._loading = false; }
  }
  set hass(h) { this._hass = h; if (this._card) this._card.hass = h; }
  set narrow(_) {}
  set panel(_) {}
  set route(_) {}
}
if (!customElements.get("windowlit-panel")) customElements.define("windowlit-panel", WindowlitPanel);
