/* The layer "Warmth and air": a calm arrow through an opening from the warmer room to the cooler, wider the greater the difference, and where a fan, an air purifier or a heat pump that runs blows. The panel says the same in words.
   It is worked out from the thermometers (fn/air-paths.js), not measured, and the panel says so. The file is fetched when the layer is chosen; it follows the states the card already has, asks for nothing and changes nothing. */
import { esc, ICON, nameOn, number, strypt } from "../overview.js";
import { airNow } from "./air-paths.js";
import { offline } from "./control.js";
import { byName, t as tr } from "./lang.js";
import { linkLine } from "./network-visual.js";
import { deltaHome } from "./system/units.js";
import { EDGE, MOST, tipLines, TrailLayer, Trails } from "./trail-picture.js";

export { MOST };
const WARM = "#f5f2ea", FAN = "#8fdcff";   // not yellow, which is lit, and not coral, which needs you
/** How wide an arrow is on the screen, in px: 3 at one degree, never more than 9, also from a sauna. */
export const widthOf = (x) => (x.kind === "fan" ? 3.5 : Math.min(9, 3 + (x.diff - 1) * 0.9));

// ---------- the picture ----------
class Arrows extends Trails {
  /** The shaft and its tip. A dashed shaft: nobody knows if the way is open. */
  lines(x, edge) {
    const px = widthOf(x) + (edge ? 3.5 : 0), look = { color: edge ? EDGE : x.kind === "fan" ? FAN : WARM, px, halo: false, straight: true };
    return [linkLine(x.from, x.to, { ...look, dash: x.sure ? null : [0.3, 0.6] }), ...tipLines(x.from, x.to, look, Math.min(0.42, x.from.distanceTo(x.to) * 0.3))];
  }
  mark(x) { return super.mark(x) + "," + widthOf(x).toFixed(1); }
}

// ---------- the words ----------
/** What an arrow says: [the sentence, what is known about it]. */
export function wordsOf(h, x) {
  if (x.kind === "fan") {
    const a = nameOn(h, x.ent), v = { a, b: x.room.nameLabel || x.room.id };
    return [x.way === "front" ? tr(h, "{a} blows air into {b}", v) : tr(h, x.way === "up" ? "{a} blows air up in {b}" : "{a} blows air down in {b}", v), x.sure ? "" : tr(h, "it is on, but does not say if it blows now")];
  }
  const a = x.a && (x.a.nameLabel || x.a.id), b = x.b && (x.b.nameLabel || x.b.id), sure = x.sure;
  const text = x.kind === "stairs" ? tr(h, "Warm air goes up from {a} to {b}", { a, b }) : !x.b ? tr(h, "Warm air goes out from {a}", { a }) : !x.a ? tr(h, "Warm air comes in to {b}", { b }) : tr(h, sure ? "Warm air goes from {a} to {b}" : "Warm air may go from {a} to {b}", { a, b });
  const about = x.kind === "stairs" ? "" : x.ents.length && sure ? tr(h, "{a} open", { a: x.ents.map((e) => nameOn(h, e)).sort(byName).join(", ") }) : sure ? tr(h, "no door between them") : tr(h, "not known if the door is open");
  return [text, [tr(h, "{n}° difference", { n: number(deltaHome(h, x.diff)) }), about].filter(Boolean).join(" · ")];
}
const NONE = {
  model: "The house does not say which rooms have an opening between them.",
  thermometers: "No arrow: it takes a thermometer that answers in two rooms with an opening between them.",
  even: "No arrow: the rooms with an opening between them are about as warm.",
};

// ---------- the layer ----------
export default class AirTrails extends TrailLayer {
  start(ctx) { this.begin(ctx, "air-trails", new Arrows(ctx.card, "air")); this.update(this.k._hass, true); }
  update(h, force) {
    if (this.halted || !h || !h.states || !this.k._scen || strypt(this, h, force)) return;
    const k = this.k, r = offline(k._hassLive || h) ? { ways: [], fans: [], why: "thermometers" } : airNow(k, h, k._now ? k._now() : Date.now());
    this.why = r.why; this.list = [...r.ways, ...r.fans]; this.arrows.show(k._q === "low" ? [] : this.list); this.write();
  }
  write() {
    const h = this.k._hass, all = this.list.map((x) => wordsOf(h, x)), low = this.k._q === "low", none = this.why && tr(h, NONE[this.why]), closed = !low && all.length && this.k._displayMode !== 1;
    const html = ICON.thermo + `<span class="ovt"><b>${esc(none || all[0][0])}</b>${none || !all[0][1] ? "" : " · " + esc(all[0][1])}</span>` +
      (closed ? `<span class="ovk"><button type="button" data-act="open">${esc(tr(h, "Show the arrows indoors"))}</button></span>` : "") +
      (all.length ? `<details class="ovlista"${this.unfolded ? " open" : ""}><summary>${esc(tr(h, "Where the air goes ({n})", { n: all.length }))}</summary><ul>${all.map(([a, b], i) => `<li><button type="button" class="ovpost" data-act="fly" data-i="${esc(this.list[i].key)}">${esc(a)}${b ? `<span class="kat">${esc(b)}</span>` : ""}</button></li>`).join("")}</ul>` +
        (low ? `<p class="ovs">${esc(tr(h, "With low picture quality there are only the words."))}</p>` : all.length > MOST ? `<p class="ovs">${esc(tr(h, "The picture shows at most {n} arrows, the greatest differences first.", { n: MOST }))}</p>` : "") + `</details>` : "") +
      `<p class="ovs ovmer">${esc(tr(h, "An estimate from the thermometers, not a measurement."))}</p>`;
    this.paint(html);
  }
  tap(b) {
    if (b.dataset.act === "open") { this.k.show("inomhus"); return; }
    const x = b.dataset.act === "fly" && this.list.find((q) => q.key === b.dataset.i); if (x) this.k._flyTo((x.from.x + x.to.x) / 2, (x.from.z + x.to.z) / 2, 12, Math.min(x.from.y, x.to.y));
  }
}
