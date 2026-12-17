// Årstid (PLAN-3D fas 3c): "nu · vår · sommar · höst · vinter". Nu = verklig dag och HA:s snö. En vald årstid styr gräsets färg,
// löv och blommor, solens bana och ljus (sommarnatt ljus i Luleå) och snön på tak och mark – kortet byter bara datum, klockslaget behålls.
// Bara ett visningsval: sparas inte (omladdning = nu). Skylten "Visar sommar (inte nu)" så att ingen tror att det är läget just nu.
const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M17 8C8 10 5.9 16.2 3.8 21.3l1.9.7.9-2.3c.5.2 1 .3 1.4.3C19 20 22 3 22 3c-1 2-8 2.3-13 3.3S2 11.5 2 13.5s1.8 3.8 1.8 3.8C7 8 17 8 17 8"/></svg>';
const CHOICE = [["now", "Nu"], ["var", "Vår"], ["summer", "Sommar"], ["host", "Höst"], ["winter", "Vinter"]];
const DATE = { var: "15 maj", summer: "21 juni", host: "15 september", winter: "21 december" };

export default {
  start(ctx) {
    this.k = ctx.card; this.rad = this.k._ovRow("season");
    this.rad.innerHTML = ICON + '<span class="ovt"></span><span class="ovk" role="group" aria-label="Årstid">'
      + CHOICE.map(([id, n]) => `<button type="button" data-arstid="${id}" aria-pressed="false">${n}</button>`).join("") + "</span>";
    this.txt = this.rad.querySelector(".ovt");
    this.openUp = this.k._ovFold(this.rad, "Välj årstid", this.rad.querySelector(".ovk"));
    this.rad.addEventListener("click", (e) => {
      const b = e.target.closest("[data-arstid]"); if (!b) return;
      this.k._assignSeason(b.dataset.arstid === "now" ? null : b.dataset.arstid);   // ritar om raden
    });
    this.draw();
  },
  draw() {
    const a = this.k._season || "now", nameLabel = (CHOICE.find((v) => v[0] === a) || CHOICE[0])[1].toLowerCase();
    for (const b of this.rad.querySelectorAll("[data-arstid]")) b.setAttribute("aria-pressed", String(b.dataset.arstid === a));
    this.rad.classList.toggle("brattom", a !== "now");
    if (a !== "now") this.openUp(true);
    this.txt.innerHTML = a === "now" ? '<b>Årstid</b> – nu <span class="ovs">· gräs, löv och sol efter dagens datum, snö enligt Home Assistant</span>'
      : `<b>Årstid</b> – visar ${nameLabel} <span class="ovs">(inte nu)</span> <span class="ovs">· ${DATE[a]}${a === "winter" ? ", med snö" : ", utan snö"} – tryck Nu för läget just nu</span>`;
  },
  stop() {
    if (!this.k) return;
    if (this.k._season) this.k._assignSeason(null);
    this.k._ovTakeAway("season");
  },
};
