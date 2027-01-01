import { deviceRows, emptyMessage } from "./fn/zigbee-rows.js";
import { t } from "./fn/lang.js";
import { keepNames } from "./fn/text.js";
import { HOME_THEMES, wearHome } from "./fn/themes.js";

class WindowlitZigbeeMap extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode: "open"});
  }
  getCardSize() { return 7; }
  setConfig(config) {
    this.config = config;
    this.signature = null;
    this.render();
  }
  set hass(value) {
    if (value?.user?.id !== this.home?.user?.id || value?.connected !== this.home?.connected) {
      this.dataUrl = this.selected = this.signature = null;
    }
    this.home = value; keepNames(value, this.shadowRoot);
    this.render();
  }
  _lookChanged() { this.render(); }
  render() {
    if (!this.config) return;
    wearHome(this, this.home, this.config);
    const rows = deviceRows(this.home);
    const themes = this.home?.themes;
    const message = rows.length ? "Select a device for link quality." : emptyMessage(this.home), language = this.home?.language;
    if (this.signature && rows.length && rows === this.rows && themes?.darkMode === this.dark && language === this.language) return;   // nothing it shows has changed
    this.rows = rows; this.dark = themes?.darkMode; this.language = language;
    const signature = JSON.stringify([rows.map(([area, name, id]) => [area, name, id]), themes?.darkMode, message]);
    this.signals = new Map(rows.map(row => [row[2], row[3]]));
    if (signature === this.signature) {
      this.showSignal?.();
      return;
    }
    this.showSignal = null;
    this.signature = signature;
    const root = this.shadowRoot, dark = themes?.darkMode;
    const focus = root.activeElement?.dataset.device;
    root.innerHTML = `<style>
      :host{--paper:${dark ? "#161b22" : "#ffffff"};--ink:${dark ? "#ffffff" : "#161b22"};display:block;direction:ltr;background:var(--paper);color:var(--ink);padding:12px;overflow-wrap:anywhere}
      section{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(min(15rem,100%),1fr))}
      article{border:2px solid;padding:8px;border-radius:8px;min-width:0}
      h2,h3{margin:.5em 0}button{font:inherit;background:var(--paper);color:inherit;
        border:2px solid;min-height:44px;min-width:44px;width:100%;margin:5px 0;overflow-wrap:anywhere}
      button[aria-pressed=true]{background:var(--ink);color:var(--paper);font-weight:bold;text-decoration:underline}
      button:focus-visible{outline:3px solid var(--ink);outline-offset:2px}
      figure{position:relative;margin:0}img{display:block;width:100%}
      span{position:absolute;transform:translate(-50%,-50%);background:#fff;color:#111;
        border:3px solid;border-radius:50%;padding:4px;font-weight:bold}
      ${HOME_THEMES}
    </style><h2>Zigbee devices</h2><figure hidden><img alt="Floor plan"></figure>
    <p role="status"></p><section></section>`;
    const figure = root.querySelector("figure");
    const image = figure.querySelector("img");
    if (rows.length && this.home?.callWS && /^[\w-]+\.(png|jpe?g|webp)$/i.test(this.config.image)) {
      image.onload = () => { figure.hidden = false; };
      this.dataUrl ||= Promise.resolve().then(() => this.home.callWS({ type: "windowlit/data_info" })).then(r => r?.url).catch(() => null);
      this.dataUrl.then(url => { if (!url) this.dataUrl = null; else if (root.contains(image)) image.src = url + "bild/" + this.config.image; });
    }
    const status = root.querySelector("p");
    status.textContent = message;
    let group, previous;
    rows.forEach(([area, name, id], index) => {
      if (area !== previous) {
        group = document.createElement("article");
        const title = document.createElement("h3");
        title.textContent = previous = area;
        group.append(title);
        root.querySelector("section").append(group);
      }
      const point = this.config.positions?.[id];
      const number = index + 1;
      if (Array.isArray(point) && point.length === 2 && point.every(v => Number.isFinite(v) && v >= 0 && v <= 100)) {
        const marker = document.createElement("span");
        marker.style.left = point[0] + "%";
        marker.style.top = point[1] + "%";
        marker.textContent = number;
        marker.title = name;
        marker.setAttribute("aria-hidden", "true");
        figure.append(marker);
      }
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.device = id;
      button.setAttribute("aria-label", number + ". " + name + ", " + area);
      button.textContent = number + ". " + name;
      button.setAttribute("aria-pressed", "false");
      const select = () => {
        this.selected = id;
        for (const item of root.querySelectorAll("button"))
          item.setAttribute("aria-pressed", String(item === button));
        this.showSignal = () => {
          const label = t(this.home, "{a} · {b} · Link quality: {n}", { a: area, b: name, n: this.signals.get(id) });
          if (status.textContent !== label) status.textContent = label;
        };
        this.showSignal();
      };
      group.append(button);
      button.onclick = select;
      if (id === this.selected) select();
      if (id === focus) button.focus({preventScroll:true});
    });
  }
}
if (!customElements.get("windowlit-zigbee-map"))
  customElements.define("windowlit-zigbee-map", WindowlitZigbeeMap);
