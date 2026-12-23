import { phHtml } from "./icons.js";
import { esc } from "../overview.js";
import { cycle, t } from "./lang.js";
import { networkChoiceHtml } from "./network.js";
import zwave from "./network-adapter-zwave.js";
import matter from "./network-adapter-matter.js";

// The panels for Z-Wave and Matter in the network layer. Loaded when one of them is shown.
export const ADAPTERS = { zwave, matter };
const TITLE = { zwave: "The Z-Wave network", matter: "The Matter and Thread network" };
const STRENGTH = [["bra", "Good: green, thin"], ["average", "Medium: light, thicker"], ["svag", "Weak: red, dashed"], ["kabel", "Not measured: grey, solid"]];
const step = (q) => (q == null ? "kabel" : q >= 0.99 ? "bra" : q >= 0.5 ? "average" : "svag");
const ROLE = { leader: "Router that leads the Thread network", router: "Router", reed: "End device that can become a router", end_device: "End device", sleepy_end_device: "End device that sleeps to save battery" };

export const title = (L) => t(L.k._hass, TITLE[L.net]);

/** What went wrong, in words that say what to do. */
export function problem(h, net, e) {
  const code = e && e.code, name = net === "zwave" ? "Z-Wave" : "Matter";
  if (code === "unauthorized") return t(h, "Only an administrator can see this network.");
  if (code === "unknown_command") return net === "matter" ? t(h, "The Matter map needs Home Assistant 2026.9 or later.") : t(h, "The {n} integration is not running in Home Assistant.", { n: name });
  if (code === "not_supported") return t(h, "The Matter server in Home Assistant is too old for the map. Update it and try again.");
  if (code === "not_loaded") return t(h, "The {n} integration is not running in Home Assistant.", { n: name });
  return t(h, "The {n} network could not be read. Try again in a moment.", { n: name });
}

export function status(n) { return n.online === false ? "Not reachable" : n.asleep ? "Asleep – battery devices wake up now and then" : n.online ? "Online" : "Unknown"; }
export function role(n) {
  if (n.nodeId != null) return n.roll === "main" ? "Controller" : n.roll === "router" ? "Passes on for others" : "Does not pass on for others";
  return n.kind === "border_router" ? "Thread border router" : n.kind === "wifi_ap" ? "Wi-Fi access point" : ROLE[n.role] || (n.transport === "wifi" ? "Matter over Wi-Fi" : n.transport === "ethernet" ? "Matter over cable" : "Unknown");
}
const nameOf = (h, N, id) => { const n = id && N.noder.find((q) => q.id === id); return n ? n.nameLabel : t(h, "unknown device"); };
/** The whole way from the controller, for a Z-Wave node. */
export const routeText = (h, N, n) => (n.via && n.link ? [(N.noder.find((q) => q.roll === "main") || {}).nameLabel, ...n.via.map((id) => nameOf(h, N, id)), n.nameLabel].filter(Boolean).join(" → ") : "");

const readAt = (ms) => new Date(ms).toLocaleString(globalThis.sgLoc || "en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: cycle() });
const row = (h, n, below) => `<li><button type="button" class="ovpost" data-act="network" data-n="nod" data-id="${esc(n.id)}" data-key="mesh-${esc(n.id)}">${esc(n.nameLabel)}<span class="kat">${esc(below)}</span></button></li>`;

export function overview(L) {
  const k = L.k, h = k._hass, N = L.network, S = L.meshState[L.net] || {};
  let out = `${phHtml(esc(title(L)))}${networkChoiceHtml(k, "network", L.net)}`;
  if (S.busy) out += `<p class="sam" role="status">${esc(t(h, "Reading the network …"))}</p>`;
  if (S.error) out += `<p class="varn" role="alert">${esc(problem(h, L.net, S.error))}</p>`;
  if (L.posError) out += `<p class="varn" role="alert">Saved locations could not be read – the start locations are shown, and moves are not saved until the source responds.</p>`;
  if (!N.empty) {
    const gone = N.noder.filter((n) => n.online === false), weak = N.noder.filter((n) => n.online !== false && n.link && step(n.link.quality) === "svag"), loose = N.noder.filter((n) => n.online !== false && n.roll !== "main" && !n.link);
    out += `<p class="sam"><strong>${esc(gone.length ? t(h, gone.length === 1 ? "One device cannot be reached." : "{n} devices cannot be reached.", { n: gone.length }) : N.noder.length ? t(h, "No device is reported as unreachable.") : t(h, "The network has no devices yet."))}</strong></p>`;
    out += `<p class="sam">${esc(t(h, "Read {t} · devices: {a} · weak links: {b}. The map is a snapshot.", { t: readAt(N.last), a: N.noder.length, b: weak.length }))}${h && h.timeTravel != null ? ` ${esc(t(h, "It does not follow the time travel."))}` : ""}</p>`;
    if (N.missing) out += `<p class="varn">${esc(t(h, "One more Z-Wave network did not answer and is not shown."))}</p>`;
    if (N.noder.some((n) => n.link)) out += `<ul class="nleg nfast">${STRENGTH.map(([c, s]) => `<li><span class="nl nl-${c}" aria-hidden="true"></span>${esc(t(h, s))}</li>`).join("")}</ul>
      <p class="sam">${esc(t(h, L.net === "zwave" ? "The lines show the last route that worked. The colours follow the same steps as Home Assistant's own map (−50 and −75 dBm): a weak link can still work well." : "Each device shows its strongest way to a border router or access point. Thread chooses its own way, so the real one can differ."))}</p>`;
    if (gone.length) out += `<h3 class="nh">${esc(t(h, "Not reachable"))}</h3><ul class="nlista">${gone.map((n) => row(h, n, t(h, L.net === "zwave" ? "Check the power or the battery. If it is gone for good, remove it in Home Assistant." : "Check the power or the battery, and that a border router is on."))).join("")}</ul>`;
    if (weak.length) out += `<h3 class="nh">${esc(t(h, "Weak links"))}</h3><ul class="nlista">${weak.map((n) => row(h, n, `${t(h, "via {n}", { n: nameOf(h, N, n.parentEl) })} · ${n.link.rad}`)).join("")}</ul>`;
    if (N.noder.length) out += `<details><summary>${esc(t(h, "All devices"))} (${N.noder.length})</summary><ul class="nlista">${N.noder.slice().sort((a, b) => (b.roll === "main") - (a.roll === "main") || a.nameLabel.localeCompare(b.nameLabel, globalThis.sgLoc || "en-GB")).map((n) => row(h, n, [t(h, role(n)), n.online === false ? t(h, "Not reachable") : "", n.link ? `${t(h, "via {n}", { n: nameOf(h, N, n.parentEl) })} · ${n.link.rad}` : ""].filter(Boolean).join(" · "))).join("")}</ul></details>`;
    if (loose.length) out += `<p class="sam">${esc(t(h, "No route is known yet for: {n}.", { n: loose.map((n) => n.nameLabel).join(", ") }))}</p>`;
    const not = [...L.mesh.values()].filter((m) => m.userData.type === "not").length;
    if (not) out += `<p class="sam">${esc(t(h, "{n} without a place stand in a row in front of the house. Give them an area in Home Assistant, or choose Move nodes and drag them.", { n: not }))}</p>`;
  }
  return out + `<button type="button" class="alla" data-act="network" data-n="meshread" data-key="meshread"${S.busy ? ' aria-busy="true" disabled' : ""}>${esc(t(h, S.busy ? "Reading the network …" : "Read the network again"))}</button>`;
}

export function node(L, n) {
  const k = L.k, h = k._hass, N = L.network, m = L.mesh.get(n.id), dd = (a, b) => (b ? `<dt>${esc(t(h, a))}</dt><dd>${esc(b)}</dd>` : "");
  const place = { saved: "Placed", start: "Start position (approximate)", room: "Middle of the room (approximate)", not: "No position – stands in front of the house" }[m ? m.userData.type : "not"];
  let out = `${phHtml(esc(n.nameLabel))}
    ${L.move ? k._finHtml("network", n.id, "Move the node", 'data-act="network" data-n="step"', "Drag the node to the right place, or use the arrows and the measurements.") : ""}
    <div class="vx"><dl>${dd("Status", t(h, status(n)))}${dd("Role", t(h, role(n)))}${dd("Model", n.modelRef)}${dd("Firmware", n.fw)}${dd("Network", n.networkName)}
    ${n.link ? dd("Goes via", nameOf(h, N, n.parentEl)) + dd("Signal", n.link.rad) : ""}${n.via && n.via.length ? dd("The whole route", routeText(h, N, n)) : ""}${dd("Response time", n.rtt != null ? `${Math.round(n.rtt)} ms` : "")}${dd("Position", t(h, place))}</dl></div>`;
  if (n.link && n.link.failed) out += `<p class="varn">${esc(t(h, "The last attempt on this route failed somewhere along the way."))}</p>`;
  if (n.link && n.link.spare) out += `<p class="sam">${esc(t(h, "This is the reserve route: no working ordinary route is known."))}</p>`;
  const through = N.noder.filter((q) => q.parentEl === n.id), links = (N.linkList || []).filter((l) => l.a === n.id || l.b === n.id).sort((a, b) => (b.quality ?? 0) - (a.quality ?? 0));
  if (links.length) out += `<h3 class="nh">${esc(t(h, "Links"))}</h3><ul class="nleg">${links.slice(0, 8).map((l) => `<li><span class="nl nl-${step(l.quality)}" aria-hidden="true"></span>${esc(nameOf(h, N, l.a === n.id ? l.b : l.a))} <span class="kat">${esc(l.rad)}</span></li>`).join("")}</ul>${links.length > 8 ? `<p class="sam">+ ${links.length - 8}</p>` : ""}`;
  else if (through.length) out += `<h3 class="nh">${esc(t(h, "Goes through this one"))}</h3><ul class="nlista">${through.map((q) => row(h, q, q.link.rad)).join("")}</ul>`;
  if (!L.move) out += `<p class="sam natstatus" aria-live="polite"></p>`;
  return out + `<button type="button" class="alla" data-act="network" data-n="oversikt" data-key="natov">${esc(t(h, "The whole network"))}</button>`;
}
