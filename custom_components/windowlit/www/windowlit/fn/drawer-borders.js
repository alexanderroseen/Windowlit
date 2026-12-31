
import { esc, number } from "../overview.js";
import { DRAWING_COLOR as RF } from "./style.js";
import { surface } from "./planbuild.js";
import { MATERIAL } from "./planbuild-ground.js";
import { num, readLine, text as cornerText, choice } from "./drawer-green.js";
import { BED_PLANTS, BED_MAX, normPlants, plantName } from "./rabattdata.js";
import { say } from "./lang.js";

export const BED_TOOL = ["tbed", "Flowerbed"];
const KINDS = [...BED_PLANTS, ["free", "Own plant"]];

export const bedMethods = {
  bedPanel(v) {
    return v === "tbed" ? `<p class="rthj">Drag from one corner of the bed to the opposite one, or tap the corners and close on the first one. Then add plants in the list: pick a species or type your own name, and a count.</p>` : "";
  },
  bedList(v) {
    const beds = this.plan.beds || [];
    return beds.map((b, i) => {
      const nameLabel = say("Flowerbed {n}", { n: i + 1 }), f = (id, label, ute, val, ex = "") => `<label for="${id}">${label}<input id="${id}" data-ute="${ute}" value="${esc(val)}" autocomplete="off" ${ex}></label>`;
      const plants = b.plants.map((q, k) => `<div class="rtpar" role="group" aria-label="${esc(say("{a}, plant {n}", { a: nameLabel, n: k + 1 }))}">
        <label for="rtbd-s-${i}-${k}">${esc(say("Plant {n}", { n: k + 1 }))}<select id="rtbd-s-${i}-${k}" data-ute="bedsp:${i}.${k}">${choice(KINDS, q.species)}</select></label>
        ${q.species === "free" ? f(`rtbd-nm-${i}-${k}`, "Name", `bednm:${i}.${k}`, q.name || "") : ""}
        ${f(`rtbd-n-${i}-${k}`, "Count", `bedn:${i}.${k}`, String(q.n), 'inputmode="numeric"')}
        <button type="button" class="rtk" data-kr="outdoor:bedrm:${i}.${k}">${esc(say("Remove {a}", { a: say(plantName(q)).toLowerCase() }))}</button></div>`).join("");
      return `<div class="rtpost" role="group" aria-label="${nameLabel}"><p class="rthj">${nameLabel}, ${number(Math.abs(surface(b.p)), 1)} m²</p>
        ${f(`rtbd-nl-${i}`, esc(say("{a}: name", { a: nameLabel })), `bednl:${i}`, b.nameLabel)}
        ${plants}${b.plants.length < BED_MAX.plants ? `<button type="button" class="rtk" data-kr="outdoor:bedplus:${i}">${esc(say("Add plant in {a}", { a: nameLabel.toLowerCase() }))}</button>` : ""}
        <details class="rthorn"${this.fold(`p-${b.id}`)}><summary>Corners</summary><textarea id="rtbd-p-${i}" data-unit="points" aria-label="${esc(say("{a}: corners", { a: nameLabel }))}" data-ute="bedp:${i}" rows="3">${esc(cornerText(b.p))}</textarea></details>
        <button type="button" class="rtk" data-kr="outdoor:bedaway:${i}">${esc(say("Remove {a}", { a: nameLabel.toLowerCase() }))}</button></div>`;
    }).join("");
  },
  bedClick(a, v) {
    const pl = this.plan, beds = pl.beds || [], [i, k] = String(v).split(".").map(Number);
    if (a === "bedplus") { const b = beds[i]; if (!b) return true; this.before(); b.plants = [...b.plants, { species: "hydrangea", n: 3 }]; this.outdoorNewItem(); return true; }
    if (a === "bedrm") { const b = beds[i]; if (!b) return true; this.before(); b.plants = b.plants.filter((_, j) => j !== k); this.outdoorNewItem(); this.notify("Removed. You can undo it."); return true; }
    if (a === "bedaway") { this.before(); pl.beds = beds.filter((_, j) => j !== i); this.outdoorNewItem(); this.notify("Removed. You can undo it."); return true; }
    return false;
  },
  bedOthers(a, id, t) {
    const pl = this.plan, [i, k] = String(id).split(".").map(Number), b = (pl.beds || [])[i], error = (s) => { this.notify(s, true); this.drawSide(); return true; };
    if (!b) return true;
    const q = b.plants[k];
    if (a === "bednl") { this.before(); b.nameLabel = t.value.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 60); }
    else if (a === "bedp") { const p = readLine(t.value, 3); if (!p) return error("Enter at least three corners, one per line, as x; y in metres."); this.before(); b.p = p; }
    else if (!q) return true;
    else if (a === "bedsp") { this.before(); q.species = t.value; if (t.value === "free") q.name = q.name || "Own plant"; else delete q.name; }
    else if (a === "bednm") { this.before(); q.name = t.value.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 60) || "Plant"; }
    else if (a === "bedn") { const n = num(t.value); if (!(Number.isInteger(n) && n >= 1 && n <= BED_MAX.count)) return error(say("The number must be a whole number between 1 and {n}.", { n: BED_MAX.count })); this.before(); q.n = n; }
    else return false;
    b.plants = normPlants(b.plants); this.outdoorNewItem(); return true;
  },
  bedAdd(p) {
    const pl = this.plan, beds = pl.beds || [];
    if (beds.length >= BED_MAX.beds) { this.modeKey(say("At most {n} flower beds.", { n: BED_MAX.beds }), true); return; }
    this.before(); this.roomP = null;
    pl.beds = [...beds, { id: this.newItemId("b", beds), nameLabel: "", p, plants: [{ species: "hydrangea", n: 3 }] }]; this.plotPick = { kind: "beds", id: pl.beds.at(-1).id };
    this.outdoorNewItem(); this.modeKey(say("Flowerbed: {a} m². Add plants to the list.", { a: number(Math.abs(surface(p)), 1) }), true);
  },
  bedDraw(x, label) {
    for (const b of this.plan.beds || []) {
      x.globalAlpha = 0.8; x.fillStyle = MATERIAL.flowerbed.c; x.beginPath(); b.p.forEach((q, i) => { const [a, c] = this.toSk(q); i ? x.lineTo(a, c) : x.moveTo(a, c); }); x.closePath(); x.fill(); x.globalAlpha = 1;
      x.strokeStyle = RF.text; x.lineWidth = 1.5; x.setLineDash([3, 3]); x.stroke(); x.setLineDash([]);
      if (!this.plotChosen(b.id)) label(b.nameLabel || say("Flowerbed ({n} plants)", { n: b.plants.reduce((n, q) => n + q.n, 0) }), b.p.slice(0, 2));
    }
  },
};
