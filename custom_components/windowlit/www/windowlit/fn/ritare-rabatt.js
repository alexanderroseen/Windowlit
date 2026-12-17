// HB-3: verktyget Rabatt i Husritarens Tomten. Blandas in av ritare-ute.js. Data: plan.beds (se rabattdata.js).
import { esc, number } from "../oversikt.js";
import { DRAWING_COLOR as RF } from "./stil.js";
import { surface } from "./planbygge.js";
import { MATERIAL } from "./planbygge-mark.js";
import { num, readLine, text as cornerText, choice } from "./ritare-gront.js";
import { BED_PLANTS, BED_MAX, normPlants, plantName } from "./rabattdata.js";

export const BED_TOOL = ["tbed", "Rabatt"];
const KINDS = [...BED_PLANTS, ["free", "Egen växt"]];

export const bedMethods = {
  bedPanel(v) {
    return v === "tbed" ? `<p class="rthj">Rita rabattens hörn och stäng på det första. Lägg sedan till växter i listan: välj art eller skriv eget namn, och antal.</p>` : "";
  },
  bedCount() { return `${(this.plan.beds || []).length} rabatter`; },
  bedList(v) {
    const beds = this.plan.beds || [];
    return beds.map((b, i) => {
      const nameLabel = `Rabatt ${i + 1}`, f = (id, label, ute, val, ex = "") => `<label for="${id}">${label}<input id="${id}" data-ute="${ute}" value="${esc(val)}" autocomplete="off" ${ex}></label>`;
      const plants = b.plants.map((q, k) => `<div class="rtpar" role="group" aria-label="${esc(`${nameLabel}, växt ${k + 1}`)}">
        <label for="rtbd-s-${i}-${k}">Växt ${k + 1}<select id="rtbd-s-${i}-${k}" data-ute="bedsp:${i}.${k}">${choice(KINDS, q.species)}</select></label>
        ${q.species === "free" ? f(`rtbd-nm-${i}-${k}`, "Namn", `bednm:${i}.${k}`, q.name || "") : ""}
        ${f(`rtbd-n-${i}-${k}`, "Antal", `bedn:${i}.${k}`, String(q.n), 'inputmode="numeric"')}
        <button type="button" class="rtk" data-kr="outdoor:bedrm:${i}.${k}">Ta bort ${esc(plantName(q).toLowerCase())}</button></div>`).join("");
      return `<div role="group" aria-label="${nameLabel}"><p class="rthj">${nameLabel}, ${number(Math.abs(surface(b.p)), 1)} m²</p>
        ${f(`rtbd-nl-${i}`, `${nameLabel}: namn`, `bednl:${i}`, b.nameLabel)}
        ${plants}${b.plants.length < BED_MAX.plants ? `<button type="button" class="rtk" data-kr="outdoor:bedplus:${i}">Lägg till växt i ${nameLabel.toLowerCase()}</button>` : ""}
        <label for="rtbd-p-${i}">Hörn<textarea id="rtbd-p-${i}" data-ute="bedp:${i}" rows="3">${esc(cornerText(b.p))}</textarea></label>
        <button type="button" class="rtk" data-kr="outdoor:bedaway:${i}">Ta bort ${nameLabel.toLowerCase()}</button></div>`;
    }).join("");
  },
  bedClick(a, v) {
    const pl = this.plan, beds = pl.beds || [], [i, k] = String(v).split(".").map(Number);
    if (a === "bedplus") { const b = beds[i]; if (!b) return true; this.before(); b.plants = [...b.plants, { species: "hydrangea", n: 3 }]; this.outdoorNewItem(); return true; }
    if (a === "bedrm") { const b = beds[i]; if (!b) return true; this.before(); b.plants = b.plants.filter((_, j) => j !== k); this.outdoorNewItem(); this.notify("Borttagen. Det går att ångra."); return true; }
    if (a === "bedaway") { this.before(); pl.beds = beds.filter((_, j) => j !== i); this.outdoorNewItem(); this.notify("Borttagen. Det går att ångra."); return true; }
    return false;
  },
  bedOthers(a, id, t) {
    const pl = this.plan, [i, k] = String(id).split(".").map(Number), b = (pl.beds || [])[i], error = (s) => { this.notify(s, true); this.drawSide(); return true; };
    if (!b) return true;
    const q = b.plants[k];
    if (a === "bednl") { this.before(); b.nameLabel = t.value.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 60); }
    else if (a === "bedp") { const p = readLine(t.value, 3); if (!p) return error("Skriv minst tre hörn, ett per rad, som x; y i meter."); this.before(); b.p = p; }
    else if (!q) return true;
    else if (a === "bedsp") { this.before(); q.species = t.value; if (t.value === "free") q.name = q.name || "Egen växt"; else delete q.name; }
    else if (a === "bednm") { this.before(); q.name = t.value.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 60) || "Växt"; }
    else if (a === "bedn") { const n = num(t.value); if (!(Number.isInteger(n) && n >= 1 && n <= BED_MAX.count)) return error(`Antalet ska vara ett heltal mellan 1 och ${BED_MAX.count}.`); this.before(); q.n = n; }
    else return false;
    b.plants = normPlants(b.plants); this.outdoorNewItem(); return true;
  },
  bedAdd(p) {
    const pl = this.plan, beds = pl.beds || [];
    if (beds.length >= BED_MAX.beds) { this.modeKey(`Högst ${BED_MAX.beds} rabatter.`, true); return; }
    this.before(); this.roomP = null;
    pl.beds = [...beds, { id: this.newItemId("b", beds), nameLabel: "", p, plants: [{ species: "hydrangea", n: 3 }] }];
    this.outdoorNewItem(); this.modeKey(`Rabatt: ${number(Math.abs(surface(p)), 1)} m². Lägg till växter i listan.`, true);
  },
  bedDraw(x, label) {
    for (const b of this.plan.beds || []) {
      x.globalAlpha = 0.8; x.fillStyle = MATERIAL.flowerbed.c; x.beginPath(); b.p.forEach((q, i) => { const [a, c] = this.toSk(q); i ? x.lineTo(a, c) : x.moveTo(a, c); }); x.closePath(); x.fill(); x.globalAlpha = 1;
      x.strokeStyle = RF.text; x.lineWidth = 1.5; x.setLineDash([3, 3]); x.stroke(); x.setLineDash([]);
      label(b.nameLabel || `Rabatt (${b.plants.reduce((n, q) => n + q.n, 0)} växter)`, b.p.slice(0, 2));
    }
  },
};
