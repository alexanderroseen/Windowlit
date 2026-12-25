


import { say } from "./lang.js";
import { south } from "./home-units.js";
const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M17 8C8 10 5.9 16.2 3.8 21.3l1.9.7.9-2.3c.5.2 1 .3 1.4.3C19 20 22 3 22 3c-1 2-8 2.3-13 3.3S2 11.5 2 13.5s1.8 3.8 1.8 3.8C7 8 17 8 17 8"/></svg>';
const CHOICE = [["now", "Now"], ["var", "Spring"], ["summer", "Summer"], ["host", "Autumn"], ["winter", "Winter"]];
const SOUTH = { var: [10, 15], summer: [11, 21], host: [2, 15], winter: [5, 21] };   // half a year later, and written by the calendar of the language
const DATE = { var: "15 May", summer: "21 June", host: "15 September", winter: "21 December" };

const dateOf = (k, a) => (south(k._hass, k._data) ? new Date(2026, ...SOUTH[a]).toLocaleDateString(globalThis.sgLoc || "en-GB", { day: "numeric", month: "long" }) : say(DATE[a]));

export default {
  start(ctx) {
    this.k = ctx.card; this.rad = this.k._ovRow("season");
    this.rad.innerHTML = ICON + '<span class="ovt"></span><span class="ovk" role="group" aria-label="Season">'
      + CHOICE.map(([id, n]) => `<button type="button" data-arstid="${id}" aria-pressed="false">${n}</button>`).join("") + "</span>";
    this.txt = this.rad.querySelector(".ovt");
    this.openUp = this.k._ovFold(this.rad, "Choose season", this.rad.querySelector(".ovk"));
    this.rad.addEventListener("click", (e) => {
      const b = e.target.closest("[data-arstid]"); if (!b) return;
      this.k._assignSeason(b.dataset.arstid === "now" ? null : b.dataset.arstid);
    });
    this.draw();
  },
  draw() {
    const a = this.k._season || "now", nameLabel = say((CHOICE.find((v) => v[0] === a) || CHOICE[0])[1]).toLowerCase();
    for (const b of this.rad.querySelectorAll("[data-arstid]")) b.setAttribute("aria-pressed", String(b.dataset.arstid === a));
    this.rad.classList.toggle("brattom", a !== "now");
    if (a !== "now") this.openUp(true);
    this.txt.innerHTML = a === "now" ? `<b>${say("Season")}</b> – ${say("now")} <span class="ovs">· ${say("grass, leaves and sun by today's date, snow from Home Assistant")}</span>`
      : `<b>${say("Season")}</b> – ${say("showing {a}", { a: nameLabel })} <span class="ovs">(${say("not now")})</span> <span class="ovs">· ${dateOf(this.k, a)}, ${say(a === "winter" ? "with snow" : "without snow")} – ${say("tap Now for the current state")}</span>`;
  },
  stop() {
    if (!this.k) return;
    if (this.k._season) this.k._assignSeason(null);
    this.k._ovTakeAway("season");
  },
};
