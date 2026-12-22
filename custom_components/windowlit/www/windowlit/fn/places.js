import { places } from "./house-frame.js";

export default {
  start(ctx) {
    this.ctx = ctx;
    const bar = ctx.rotation.querySelector(".platser"), card = ctx.card;
    bar.replaceChildren(...places(card._data).map((p) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "chip";
      button.style.minHeight = button.style.minWidth = "44px";
      button.textContent = p.nameLabel;
      button.onclick = () => card._flyTo(p.x, p.z, p.distance);
      return button;
    }));
    bar.hidden = false;
  },
  stop() { const bar = this.ctx.rotation.querySelector(".platser"); bar.hidden = true; bar.replaceChildren(); },
};
