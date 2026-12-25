import { esc } from "../overview.js";
import { icon } from "./icons.js";

// What the Wi-Fi layer draws around the nodes: every device, or only the nodes. A device can be kept: it then has its name in the picture in both cases, until it is taken away.
// The choice belongs to this screen, like the choice of network.
export const SHOW = "sg_nat_visa";
const mac = (m) => String(m || "").toLowerCase();

/** What was saved, whatever it looks like: {nodes: only the nodes, keep: [[mac, name]]}. */
export function parse(text) {
  let v = null; try { v = JSON.parse(text); } catch (e) {   }
  const seen = new Set(), keep = [];
  for (const p of v && Array.isArray(v.keep) ? v.keep : []) { const m = Array.isArray(p) && mac(p[0]); if (m && !seen.has(m)) { seen.add(m); keep.push([m, String(p[1] || p[0])]); } }
  return { nodes: !!(v && v.nodes === true), keep };
}

export class NetworkShow {
  constructor() { let t = null; try { t = localStorage.getItem(SHOW); } catch (e) {   } Object.assign(this, parse(t)); this.version = 0; }
  save() { this.version++; try { localStorage.setItem(SHOW, JSON.stringify({ nodes: this.nodes, keep: this.keep })); } catch (e) {   } }
  setNodes(on) { this.nodes = !!on; this.save(); }
  kept(m) { m = mac(m); return this.keep.some((p) => p[0] === m); }
  toggle(m, name) { m = mac(m); if (this.kept(m)) this.keep = this.keep.filter((p) => p[0] !== m); else this.keep.push([m, String(name || m)]); this.save(); return this.kept(m); }
  /** Is this device drawn? The one that is asked for right now always is. */
  sees(m, asked) { return !this.nodes || m === asked || this.kept(m); }
}

/** The choice at the top of the Wi-Fi panel and the devices that are kept. say: the words of the layer, clients: the ones that are connected now. */
export function showHtml(S, clients, say) {
  const b = (id, text, on) => `<button type="button" data-act="network" data-n="show-${id}" data-key="show-${id}" aria-pressed="${on}">${esc(say(text))}</button>`;
  const now = new Map(clients.map((c, i) => [mac(c.mac), [c, i]]));
  const row = ([m, name]) => {
    const [c, i] = now.get(m) || [], label = c ? c.nameLabel : name;
    return `<li class="nkeep">${c ? `<button type="button" class="ovpost" data-act="network" data-n="klient" data-i="${i}">${esc(label)}</button>` : `<span class="ngone">${esc(label)}<span class="kat">${esc(say("Not connected now"))}</span></span>`}<button type="button" class="npin" data-act="network" data-n="unkeep" data-id="${esc(m)}" data-key="unkeep-${esc(m)}" aria-label="${esc(say("Stop keeping {a} in 3D", { a: label }))}">${icon("x")}</button></li>`;
  };
  return `<h3 class="nh" id="nshow">${esc(say("Shown in 3D"))}</h3><div class="nband" role="group" aria-labelledby="nshow">${b("all", "All devices", !S.nodes)}${b("nodes", "Only the nodes", S.nodes)}</div>`
    + (S.keep.length ? `<p class="sam">${esc(say("Always shown with their name:"))}</p><ul class="nlista">${S.keep.map(row).join("")}</ul>`
      : `<p class="sam">${esc(say("To always see a device, for example your phone, tap the eye beside it under All clients."))}</p>`);
}

/** The eye beside a device in a list. */
export const keepButton = (S, c, i, say) => `<button type="button" class="npin" data-act="network" data-n="keep" data-i="${i}" data-key="keep-${esc(mac(c.mac))}" aria-pressed="${S.kept(c.mac)}" aria-label="${esc(say("Always show {a} in 3D", { a: c.nameLabel }))}">${icon("eye")}</button>`;
