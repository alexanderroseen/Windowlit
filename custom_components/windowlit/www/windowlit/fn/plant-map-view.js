// The plant map inside the menu of the 3D card: the same element as the dashboard card, in the colours of the menu.
import "../plants/windowlit-plant-map.js";

const COLOURS = { "--primary-text-color": "--sg-text", "--secondary-text-color": "--sg-text-2", "--card-background-color": "--sg-yta-rad", "--divider-color": "--sg-kant", "--gron": "--sg-aktiv", "--gron-text": "--sg-aktiv-text" };

export class PlantMapView {
  constructor(k) { this.k = k; }
  mount(goal) {
    if (!this.el) {
      this.el = document.createElement("windowlit-plant-map"); this.el.homeCard = this.k; this.el._inMenu = true; this.el.style.padding = "0"; this.el.style.setProperty("--karta-topp", "60px");   // the head of the menu
      for (const [to, from] of Object.entries(COLOURS)) this.el.style.setProperty(to, `var(${from})`);
      this.el.setConfig({});
    }
    goal.append(this.el); this.update(); this.timer ||= setInterval(() => this.update(), 3000);   // plants and places come by themselves; this is the weather and the connection
  }
  /** Home Assistant as it is now: the map saves, and saving belongs to today also during Time travel. */
  update() { const h = this.k._hassLive || this.k._hass; if (this.el && h && h !== this.h) { this.h = h; this.el.hass = h; } }
  stop() { clearInterval(this.timer); this.timer = null; if (this.el) this.el.remove(); this.el = this.h = null; }
}
