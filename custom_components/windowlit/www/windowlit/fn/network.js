import { icon, phHtml } from "./icons.js";















import { dateText, hhmm, shortDate, t as say, why, byName } from "./lang.js";
import { groundAt } from "./ground-height.js";
import { esc, THREE, release, kl, character, sprite, cloth, decal } from "../overview.js";
import { alternating } from "./edit.js";
import * as WT from "./wifi-coverage.js";
import { roomAt, storeyNow } from "./room-at.js";
import { arcPoint, linkLine, linkMesh, networkScen, points } from "./network-visual.js";
import { nameSign, RANK, settle, spread } from "./network-signs.js";
import { keepButton, NetworkShow, showHtml } from "./network-show.js";
import { addTraffic, CAN_TURN_ON, figure, flowKey, flowWidth, total } from "./network-traffic.js";
import { frame as houseFrame } from "./house-frame.js";
import { pictureHtml, isTracked, mount } from "./person-picture.js";
const loadPanel = (k) => import("./network-panel.js").then((m) => m.networkPanel(k));
import { clientName, macIndex, meshKinds, rawName } from "./network-adapter-base.js";
import UNIFI from "./network-adapter-unifi.js";
import OMADA from "./network-adapter-omada.js";
import FRITZ from "./network-adapter-fritz.js";
import OPENWRT from "./network-adapter-openwrt.js";
import ASUS from "./network-adapter-asus.js";
import { groundStorey, storeyNames } from "./storey-name.js";
import { only as theRight, validNetworkPlace } from "./saved-parts.js";
const loadMesh = () => import("./network-mesh.js");
const MESH = [["zwave", "Z-Wave"], ["matter", "Matter and Thread"]], isMesh = (id) => MESH.some((m) => m[0] === id);
const WHOLE_THE_NETWORK = `<button type="button" class="alla" data-act="network" data-n="oversikt" data-key="natov">The whole Wi-Fi network</button>`;




const weekday = (h, d) => dateText(h, d, { weekday: "short" });
const nodeCount = (h, n) => say(h, n === 1 ? "{n} node" : "{n} nodes", { n });
const clientCount = (h, n) => say(h, n === 1 ? "{n} client" : "{n} clients", { n });
const small = (h, k) => say(h, k[2]).toLowerCase();   // "weak", inside a sentence
export const wifiHeadline = (todo, history, manual, h) => say(h, todo ? (todo === 1 ? "One item for this network." : "{n} items for this network.") : history ? "No advice for that time." : manual ? "The network is entered by hand – its state is not measured." : "The network looks fine.", { n: todo });
export const zigbeeHeadline = (weak, h) => say(h, weak ? (weak === 1 ? "One weak link in the Zigbee network." : "{n} weak links in the Zigbee network.") : "All Zigbee links are good.", { n: weak });
export const CLS = [[0.99, "bra", "Good", "#9fd3a8", 0.014], [0.5, "average", "Medium", "#efe4d0", 0.02], [0, "svag", "Weak", "#ff7d5c", 0.018]];
export const cls = (q) => CLS.find((k) => q >= k[0]);
const [DOT, DOT_EDGE] = ["#ffffff", "#171512"];
const CABLE = [0, "kabel", "Cable", "#ddd5c8", 0.034];
const POS = "sg_nat_pos", OLD = 5 * 60e3;
const CHOICE = "sg_nat_val";
const saveChoice = (v) => { try { localStorage.setItem(CHOICE, v); } catch (e) {   } };
const latestChoice = () => { try { const v = localStorage.getItem(CHOICE); return v === "wifi" || isMesh(v) ? v : "zigbee"; } catch (e) { return "zigbee"; } };
const macN = (m) => String(m || "").toLowerCase().replace(/-/g, ":");
const clean = (t) => String(t == null ? "" : t).replace(/[\u0000-\u001f\u007f]/g, "").trim();
const number = (v) => (v == null || v === "" || isNaN(Number(v)) ? null : Number(v));
const GENERIC = /^(iot_device_|device_|wlan\d|espressif|esp_|android|phone_|xiaomi$)/i;
const BAND = { band2_4: "2.4 GHz", band5: "5 GHz", band6: "6 GHz", wired: "cable" };


/** How a link is drawn. kb: what goes through it in kB/s, or null when nobody measures it. The width then tells the traffic, and the dashes tell medium from good. */
export function linkStyle(k, kb = null) {
  const weak = k[1] === "svag", medium = k[1] === "average";
  if (kb == null) return { color: k[3], px: k[1] === "bra" ? 2.2 : medium ? 3.2 : 3, base: k[4] * 2, dash: weak ? [0.64, 0.5] : null };
  const px = flowWidth(kb); return { color: k[3], px, base: px * 0.005, dash: weak ? [0.64, 0.5] : medium ? [1.2, 0.75] : null };
}

export function networkChoiceHtml(k, act, now) {
  if (!k._networkLayer || !k._zbNetwork) return "";
  const has = meshKinds(k._hass);
  return `<div class="nband whichnet" role="group" aria-label="Which network">${[["wifi", "Wi-Fi"], ["zigbee", "Zigbee"], ...MESH.filter((m) => has[m[0]])].map(([id, t]) => `<button type="button" data-act="${act}" data-n="till-${id}" data-key="till-${id}" aria-pressed="${id === now}">${t}</button>`).join("")}</div>`;
}
export async function swapNetwork(k, id) {
  saveChoice(id);
  if (id !== "zigbee") await k._networkLayer.pickNet(id);
  else await k._zbNetwork.toggle(true, false, { withoutRetrieval: true });
  k._networkLayer.sync();
}

export function scaleGroup(group, card) {
  if (!group || !card._cam || !card._frame_el) return 1;
  const cam = card._cam, f = card._frame_el.clientWidth < 600 ? 0.8 : 1, K = (card._frame_el.clientHeight || 1) / (2 * Math.tan((cam.fov * Math.PI) / 360)), v = new THREE.Vector3();
  group.traverse((o) => {
    const u = o.userData; if (!u.px) return;
    o.getWorldPosition(v);
    const perM = K / (cam.position.distanceTo(u.middle || v) || 1);
    if (o.isSprite) { const w = (u.px * f) / perM; o.scale.set(w, u.form ? w * u.form : w, 1); }
    else { const r = Math.max(u.base, u.px / 2 / perM); o.scale.x = o.scale.y = r; }
  });
  return f;
}

export function legend(extra = ["", "", ""], cable, weakTo = "", h, flow) {
  const lr = (k, txt) => `<li><span class="nl nl-${k}" aria-hidden="true"></span>${txt}</li>`;
  if (flow) return `<ul class="nleg nfast nflow">${lr("bra", esc(say(h, "Good: green, solid")))}${lr("average", esc(say(h, "Medium: light, long dashes")))}${lr("svag", esc(say(h, "Weak: red, short dashes")))}${lr("kabel", esc(say(h, "Cable: grey, solid")))}</ul><p class="sam">${esc(say(h, "The thicker the line, the more goes through it right now."))}</p>`;
  return `<ul class="nleg nfast">${lr("bra", say(h, "Good{a}: green, thin", { a: extra[0] }))}${lr("average", say(h, "Medium{a}: light, thicker", { a: extra[1] }))}${lr("svag", say(h, "Weak{a}: red, dashed{b}", { a: extra[2], b: weakTo }))}${cable ? lr("kabel", say(h, "Cable: grey, solid")) : ""}</ul>`;
}



export function compress(v, t = Date.now()) {
  const noder = {}, pair = new Map();
  for (const n of v.nodes || []) noder[n.ieeeAddr] = [n.type === "Coordinator" ? "K" : n.type === "Router" ? "R" : "E", n.friendlyName || n.ieeeAddr, (n.failed || []).length ? 1 : 0];
  for (const l of v.links || []) {
    const s = (l.source && l.source.ieeeAddr) || l.sourceIeeeAddr, m = (l.target && l.target.ieeeAddr) || l.targetIeeeAddr;
    if (!s || !m || s === m) continue;
    const [a, b] = s < m ? [s, m] : [m, s], k = a + b, lqi = Number(l.lqi != null ? l.lqi : l.linkquality) || 0;
    const r = l.relationship === 0 ? (s === a ? 1 : 2) : l.relationship === 1 ? (s === a ? 2 : 1) : 0;
    const g = pair.get(k);
    if (!g) pair.set(k, [a, b, lqi, r]); else { g[2] = Math.min(g[2], lqi); if (!g[3]) g[3] = r; }
  }
  return { t, noder, pair: [...pair.values()] };
}

export const lqiQuality = (lqi) => (lqi >= 120 ? 1 : lqi >= 60 ? 0.5 + ((lqi - 60) / 60) * 0.48 : (Math.max(0, lqi) / 60) * 0.49);
export const COORD = "zb_koordinator";
const IEEE = /0x[0-9a-f]+/i;



const SIGNAL = ["no signal", "weak", "medium", "good"];
const DECO_DBM = { 3: -55, 2: -67, 1: -77 };
export const ADAPTERS = {



  tplink_deco(h, including) {
    const st = Object.values((h && h.states) || {}).filter((s) => s.entity_id.startsWith("device_tracker."));
    const decos = st.filter((s) => s.attributes.device_type === "deco");
    if (!decos.length) return null;
    const swap = (m) => macN(m).split(":").map((x) => parseInt(x, 16));

    const near = (a, b) => { const x = swap(a), y = swap(b); return x.length === 6 && y.length === 6 && [1, 2, 3, 4].every((i) => x[i] === y[i]) && Math.abs(x[5] - y[5]) <= 7 ? Math.abs(x[5] - y[5]) : -1; };
    const id = (s) => macN(s.attributes.mac) || s.entity_id;
    const parentEl = (s) => {
      const a = s.attributes;
      if (a.master) return null;
      const bh = [a.backhaul_bssid_band2_4, a.backhaul_bssid_band5].filter(Boolean).map(macN);
      const others = decos.filter((d) => d !== s);
      let f = others.find((d) => bh.includes(macN(d.attributes.bssid_band2_4)) || bh.includes(macN(d.attributes.bssid_band5)));
      if (!f) { let bestOf = 99; for (const d of others) for (const b of bh) { const n = near(d.attributes.mac, b); if (n >= 0 && n < bestOf) { bestOf = n; f = d; } } }
      if (!f && a.deco_mac) f = others.find((d) => macN(d.attributes.mac) === macN(a.deco_mac));
      return f ? id(f) : null;
    };
    let last = 0;
    const noder = decos.map((s) => {
      const a = s.attributes, ct = Array.isArray(a.connection_type) ? a.connection_type : a.connection_type ? [a.connection_type] : [];
      last = Math.max(last, Date.parse(s.last_updated) || 0);
      const n24 = number(a.signal_band2_4), n5 = number(a.signal_band5), wired = ct.includes("wired");
      let link = null;
      if (!a.master) {
        const usr = ct.filter((b) => b === "band2_4" || b === "band5"), niv = { band2_4: n24, band5: n5 };
        const knownOnes = usr.map((b) => niv[b]).filter((v) => v != null);
        const word = (b, card) => { const v = niv[b], i = usr.includes(b); return `${card ? BAND[b].replace(" GHz", "") : BAND[b]}: ${i && v != null ? say(h, SIGNAL[Math.max(0, Math.min(3, v))]) : card ? "–" : say(h, "not used")}`; };
        link = { wired, band: ct, quality: wired ? 1 : knownOnes.length ? ([0, 0.25, 0.75, 1][Math.max(0, Math.min(3, Math.max(...knownOnes)))]) : null,
          measure: wired ? [] : usr.filter((b) => DECO_DBM[niv[b]] != null).map((b) => ({ band: b === "band5" ? 1 : 0, dbm: DECO_DBM[niv[b]] })),
          rad: wired ? say(h, "Cable") : `${word("band2_4")} · ${word("band5")}`, card: wired ? say(h, "Cable") : `${word("band2_4", true)} · ${word("band5", true)}`,
          only24: !wired && usr.length > 0 && !usr.includes("band5") };
      }
      const nameRa = String(a.friendly_name || s.entity_id);
      return { id: id(s), roll: a.master ? "main" : "nod", nameLabel: clean(nameRa) || s.entity_id, rightName: /[\u0000-\u001f]/.test(nameRa), modelRef: a.device_model || null,
        fw: a.sw_version || null, online: s.state !== "unavailable" && s.state !== "not_home" && a.internet_online !== false, ent: s.entity_id, parentEl: parentEl(s), link,
        traffic: null };
    });
    const per = Object.fromEntries(noder.map((n) => [n.id, n]));
    const clients = [];
    let without = 0;
    for (const s of st) {
      const a = s.attributes;
      if (a.device_type !== "client" || s.state !== "home" || (including && !including.has(s.entity_id))) continue;
      const n = per[macN(a.deco_mac)];
      last = Math.max(last, Date.parse(s.last_updated) || 0);
      if (!n) { without++; continue; }
      const downward = number(a.down_kilobytes_per_s), up = number(a.up_kilobytes_per_s);
      clients.push({ nameLabel: clean(a.ui_device_name || a.host_name || a.friendly_name) || "Unknown", nod: n.id, ent: s.entity_id, band: a.connection_type || null, mac: macN(a.mac), downward, up });
    }
    const bin = (end) => { const s = Object.values(h.states).find((x) => x.entity_id.startsWith("binary_sensor.") && x.entity_id.endsWith(end)); return s && s.state !== "unavailable" ? s.state === "on" : null; };
    return { type: "wifi", source: "tplink_deco", last, noder, clients, clientsWithoutNod: without, facts: { guest: bin("_guest_wifi"), iot: bin("_iot_wifi") } };
  },


  zigbee2mqtt(K, h) {
    if (!K) return null;
    const ids = {};
    for (const d of Object.values((h && h.devices) || {})) for (const i of d.identifiers || []) { const m = String(i[1]).match(IEEE); if (m && String(i[1]).includes("zigbee2mqtt")) ids[m[0].toLowerCase()] = d.id; }
    for (const [ieee, n] of Object.entries(K.noder)) if (n[0] === "K") ids[ieee.toLowerCase()] = COORD;
    const id = (ieee) => ids[String(ieee).toLowerCase()] || null;
    const noder = Object.entries(K.noder).map(([ieee, n]) => ({ id: id(ieee), ieee, roll: n[0] === "K" ? "main" : n[0] === "R" ? "router" : "end", nameLabel: n[1], online: n[2] ? false : null, parentEl: null, link: null }));
    const linkList = K.pair.map((p) => ({ a: p[0], b: p[1], ka: id(p[0]), kb: id(p[1]), lqi: p[2], rel: p[3], quality: lqiQuality(p[2]), rad: `LQI ${p[2]}`, card: String(p[2]) }));
    return { type: "zigbee", source: "zigbee2mqtt", last: K.t, noder, linkList, clients: [], facts: {} };
  },

  manual(pos) {
    return ((pos && pos._manual) || []).map((m) => ({ id: m.id, roll: "nod", nameLabel: m.nameLabel, modelRef: null, fw: null, online: null, ent: null, parentEl: null, link: null, manual: true, traffic: null }));
  },
};


const ROUTERS = [["tplink_deco", "TP-Link Deco", (h, including) => ADAPTERS.tplink_deco(h, including)], ...[UNIFI, OMADA, FRITZ, OPENWRT, ASUS].map((A) => [A.id, A.nameLabel, (h, including) => A.build(h, including)])];


const UNNAMED = /^deco$/i, READY_MADE = /^(bedroom|garage|garden|living room)$/i;   // the names a router's app suggests: good ones where English is spoken, left as they were anywhere else
const ROW = [
  { id: "offline", weight: 100, f: (N, x) => N.noder.filter((n) => n.online === false).map((n) => ({ nod: n.id, text: x.say("{a} is not responding", { a: n.nameLabel }), action: x.say("Check the power and that it is within range. The clients move to other nodes meanwhile."), building: x.say("node status") })) },
  { id: "ingenNytta", weight: 90, clients: true, f: (N, x) => N.noder.filter((n) => n.online && n.link && !n.link.wired && n.link.quality != null && cls(n.link.quality)[1] !== "bra" && x.count(n.id) === 0)
      .map((n) => ({ nod: n.id, text: x.say("{a} is of no use", { a: n.nameLabel }), action: x.say("No device connects to it and the link is {q}. Run a network cable there, move it closer to {a} or remove it.", { q: small(x.h, cls(n.link.quality)), a: x.nameLabel(n.parentEl) }), building: `${n.link.rad}, ${clientCount(x.h, 0)}` })) },
  { id: "only24", weight: 70, f: (N, x) => N.noder.filter((n) => n.online && n.link && n.link.only24)
      .map((n) => ({ nod: n.id, weight: 70 + Math.min(20, x.count(n.id)), text: x.say("{a} only has a 2.4 GHz link to {b}", { a: n.nameLabel, b: x.nameLabel(n.parentEl) }), action: x.say("Lift it away from metal and radiators (shelf 1–1.5 m) in clear sight of the parent, or run a cable – then the link is fast for all its clients."), building: `${n.link.rad}, ${clientCount(x.h, x.count(n.id))}` })) },
  { id: "kabel", weight: 50, clients: true, f: (N, x) => {
      const not = N.noder.filter((n) => n.roll !== "main" && n.link);
      if (not.length <= 3 || not.some((n) => n.link.wired)) return [];
      const peak = not.slice().sort((a, b) => x.count(b.id) - x.count(a.id)).slice(0, 2);
      return [{ text: x.say("All {n} nodes are wireless", { n: not.length }), action: x.say("Cable to the most loaded ({a}) relieves the network and gives full speed.", { a: peak.map((n) => `${n.nameLabel}, ${clientCount(x.h, x.count(n.id))}`).join(x.say(" and ")) }), building: x.say("the link type for each node") }];
    } },
  { id: "narmare", weight: 40, f: (N, x) => {
      const out = [];
      if (N.withoutAp) return out;
      for (const k of x.placed()) {
        const own = x.place(k.nod); if (!own) continue;
        const d0 = own.distanceTo(k.p);
        let bestOf = null;
        for (const n of N.noder) { const p = n.id !== k.nod && n.online && x.place(n.id); if (p && p.distanceTo(k.p) < d0 - 3 && (!bestOf || p.distanceTo(k.p) < bestOf.d)) bestOf = { n, d: p.distanceTo(k.p) }; }
        if (bestOf) out.push({ nod: k.nod, text: x.say("{a} goes via {b} even though {c} is closer", { a: k.nameLabel, b: x.nameLabel(k.nod), c: bestOf.n.nameLabel }), action: x.say("Check what is blocking between {a} and {b} (walls, metal, privacy screens).", { a: k.nameLabel, b: bestOf.n.nameLabel }), building: x.say("3D positions: {n} m to {a}, {m} m to {b}", { n: Math.round(d0), a: x.nameLabel(k.nod), m: Math.round(bestOf.d), b: bestOf.n.nameLabel }) });
      }
      return out;
    } },
  { id: "nameLabel", weight: 20, clients: true, f: (N, x) => {
      const noder = N.noder.filter((n) => n.rightName || UNNAMED.test(n.nameLabel) || (READY_MADE.test(n.nameLabel) && !/^en/i.test((x.h && x.h.language) || "en"))), kl = N.clients.filter((k) => k.unclear);
      if (!noder.length && kl.length < 3) return [];
      const parts = [noder.length ? `${nodeCount(x.h, noder.length)} (${noder.map((n) => n.nameLabel).join(", ")})` : "", kl.length ? x.say("{a} (e.g. {b})", { a: clientCount(x.h, kl.length), b: [...new Set(kl.map((k) => k.nameLabel))].slice(0, 3).join(", ") }) : ""].filter(Boolean);
      return [{ text: x.say("Unclear location names for {a}", { a: parts.join(x.say(" and ")) }), action: x.say("Rename it in the router's app or in Home Assistant (e.g. after the room). Then the map and lists become understandable."), building: x.say("names in the router") }];
    } },
];

export default {
  say(s, v) { return say(this.k._hass, s, v); },
  start(ctx) {
    this.k = ctx.card; this.rotation = ctx.rotation; this.turnedOn = false; this.move = false; this.selected = null; this.overview = false; this.net = "wifi"; this.meshData = {}; this.meshState = {}; this.only = new NetworkShow();
    this.network = null; this.cover = false; this.band = 1; this.test = null; this.coverNr = 0; this.coverCache = new Map(); this.coverRes = null; this.coverGrp = null; this.pos = {}; this.posError = false; this.group = null; this.linkList = null; this.mesh = new Map(); this.point = new Map();
    if (!this.admin()) return;
    this.k._networkLayer = this;
    if (!this.k._zbNetwork) this.k._zbNetwork = zigbeeNetwork(this.k, this.rotation);
    const button = this.rotation.querySelector(".natk"), choice = this.rotation.querySelector(".natval");
    this.el = { button, choice, wifi: choice.querySelector('[data-nat="wifi"]'), zb: choice.querySelector('[data-nat="zigbee"]'), move: choice.querySelector('[data-nat="move"]'), cover: choice.querySelector('[data-nat="cover"]') };
    button.hidden = false;
    this.meshButtons = MESH.map(([id, text]) => {
      const b = document.createElement("button"); b.type = "button"; b.dataset.nat = id; b.dataset.sg = "nat-" + id; b.hidden = true; b.setAttribute("aria-pressed", "false"); b.textContent = say(this.k._hass, text);
      choice.insertBefore(b, this.el.cover); return b;
    });
    this.openUp = () => this.menu(button.getAttribute("aria-expanded") !== "true");
    this.choiceClick = (e) => {
      const b = e.target.closest("button[data-nat]"); if (!b) return;

      const zbn = this.k._zbNetwork;
      if (b.dataset.nat === "wifi" || isMesh(b.dataset.nat)) {
        if (this.turnedOn && this.net === b.dataset.nat) this.toggle(false);
        else { saveChoice(b.dataset.nat); if (zbn && zbn.turnedOn) zbn.toggle(false); this.pickNet(b.dataset.nat); }
      }
      else if (b.dataset.nat === "move") this.moveMode(!this.move);
      else if (b.dataset.nat === "cover") this.coverToggle(!this.cover);
      else if (b.dataset.nat === "zigbee" && this.k._zbNetwork) { if (!this.k._zbNetwork.turnedOn) { saveChoice("zigbee"); if (this.turnedOn) this.toggle(false); } this.k._zbNetwork.toggle(!this.k._zbNetwork.turnedOn).then(() => this.sync()); }
    };
    button.addEventListener("click", this.openUp); choice.addEventListener("click", this.choiceClick);
  },
  stop() {
    if (!this.el) return;
    this.toggle(false);
    if (this.k._zbNetwork && this.k._zbNetwork.turnedOn) this.k._zbNetwork.toggle(false);
    if (!this.k._fn || !this.k._fn.active("zigbee")) this.k._zbNetwork = null;
    this.el.button.removeEventListener("click", this.openUp); this.el.choice.removeEventListener("click", this.choiceClick);
    this.menu(false); this.el.button.hidden = true; for (const b of this.meshButtons) b.remove();
    if (this.k._networkLayer === this) this.k._networkLayer = null;
  },
  admin() { return this.k.isAdmin(); },

  async showDirect() {
    if (!this.el) return;
    const last = latestChoice();
    if (last === "wifi" || (isMesh(last) && meshKinds(this.k._hass)[last])) await this.pickNet(last);
    else if (this.k._zbNetwork) await this.k._zbNetwork.toggle(true, false, { withoutRetrieval: true });
    this.sync();
  },


  menu(open) {
    if (!open) { const P = this.k._networkPanelModule; if (P && P.shows()) this.k._sheet.close(); return; }
    loadPanel(this.k).then((P) => P.openUp());
  },
  sync() {
    const e = this.el; if (!e) return;
    e.wifi.setAttribute("aria-pressed", String(this.turnedOn && this.net === "wifi"));
    const has = meshKinds(this.k._hass);
    for (const b of this.meshButtons) { const id = b.dataset.nat, on = this.turnedOn && this.net === id; b.hidden = !this.admin() || !(has[id] || on); b.setAttribute("aria-pressed", String(on)); b.setAttribute("aria-busy", String(!!(this.meshState[id] && this.meshState[id].busy))); }
    e.zb.hidden = !this.k._zbNetwork || !this.admin(); e.zb.setAttribute("aria-pressed", String(!!(this.k._zbNetwork && this.k._zbNetwork.turnedOn)));
    e.cover.hidden = !this.turnedOn || this.net !== "wifi"; e.cover.setAttribute("aria-pressed", String(this.cover));
    e.move.hidden = !this.turnedOn; e.move.setAttribute("aria-pressed", String(this.move)); e.move.textContent = this.move ? "Done with the nodes" : "Move nodes";
  },

  /** Shows Wi-Fi, Z-Wave or Matter in this same layer. */
  async pickNet(id) {
    if (this.turnedOn && this.net !== id) {
      this.testClear(); this.move = false; this.cover = false; this.test = null; this.coverNr++; this.coverTakeAway(); this.clear();
      this.selected = null; this.client = null; this.overview = false; this.network = null;
    }
    this.net = id; return this.toggle(true);
  },
  /** Reads the mesh once and keeps it: `fresh` is the user asking again. */
  async meshRead(fresh) {
    const id = this.net, S = (this.meshState[id] ||= {});
    if (S.busy || (this.meshData[id] && !fresh)) return;
    S.busy = true; S.error = null; this.sync();
    if (this.overview) this.showOverview();
    try { const m = await loadMesh(); this.meshData[id] = await m.ADAPTERS[id].fetch(this.k._hass, fresh); }
    catch (e) { console.warn("sg-hus-3d: the network layer –", id, e); S.error = e || new Error("unknown"); }
    S.busy = false; this.sync();
    if (!this.turnedOn || this.net !== id) return;
    this.build(); this.draw();
    if (this.selected) this.show(this.selected, true); else if (this.overview) this.showOverview();
  },

  async toggle(turnedOn) {
    if (turnedOn && this.k._mode) this.k._mode.opens("nat-" + this.net);
    this.turnedOn = !!turnedOn && this.admin(); this.since = performance.now();
    if (!this.turnedOn) {
      this.move = false; this.cover = false; this.test = null; this.coverTakeAway(); this.clear();
      if ((this.selected || this.overview || this.client) && this.k._panel && !this.k._panel.hidden) this.k._closePanel(false);
      this.selected = null; this.overview = false; this.client = null; this.sync(); this.k._drawNow(); return;
    }
    this.sync();
    if (this.k._displayMode !== 1 && this.k._assignDisplayMode) this.k._assignDisplayMode(1, !this.k._withoutMotion());
    await loadPanel(this.k);
    this.posError = false;
    try { this.pos = theRight(await this.k._readOut(POS), validNetworkPlace); } catch (e) { this.pos = {}; this.posError = true; }
    const net = this.net;
    if (net !== "wifi") this.meshLib = await loadMesh();
    if (!this.turnedOn || this.net !== net) return;
    this.build(); this.draw(); this.showOverview(true);
    if (net !== "wifi") return this.meshRead();
    const tm = this.timeModule(); if (tm && tm.retrieve && tm.from != null) tm.retrieve();
  },
  timeModule() { return this.k._fn && this.k._fn.activeOnes.get("time"); },
  moveMode(turnedOn) {
    this.move = !!turnedOn && this.turnedOn; this.sync();
    if (this.selected) this.show(this.selected);
    else if (this.move) { this.k._message("Tap a node and drag it, or use the arrows in the panel."); setTimeout(() => this.k._message(""), 3500); }
  },


  update() {
    if (!this.turnedOn) return;
    const h = this.k._hass, tt = h && h.timeTravel != null ? h.timeTravel : null, now = Date.now();
    const timeSwap = tt !== this.laterTime;
    const wait = (timeSwap ? (tt != null && this.laterTime != null ? 300 : 0) : 5000) - (now - (this.latest || 0));
    if (wait > 0) {
      if (timeSwap && !this.updTm) this.updTm = setTimeout(() => { this.updTm = 0; this.update(); }, wait);
      return;
    }
    clearTimeout(this.updTm); this.updTm = 0;
    this.latest = now; this.laterTime = tt;
    const before = this.signatur(), flow = flowKey(this.network); this.build();
    const panel = () => { if (this.selected) this.show(this.selected, true); else if (this.client) this.showClient(this.client, true); else if (this.overview) this.showOverview(); };
    if (this.signatur() !== before) { this.draw(); panel(); }
    else if (timeSwap && (this.selected || this.client || this.overview) && this.k._panel && !this.k._panel.hidden) panel();
    else if (flowKey(this.network) !== flow) { this.drawLinks(); this.k._drawNow(); }
    this.figures();
  },
  /** New figures go straight into the panel that is open: focus, scrolling and opened lists stay as they are. */
  figures() {
    const N = this.network, p = this.k._panel; if (!N || N.mesh || N.time != null || !p || p.hidden) return;
    for (const e of p.querySelectorAll("[data-flow]")) { const v = figure(this.k._hass, N, e.dataset.flow); if (v && e.textContent !== v) e.textContent = v; }
  },
  flowRow(label, key) { const v = figure(this.k._hass, this.network, key); return v ? `<dt>${esc(label)}</dt><dd data-flow="${esc(key)}">${esc(v)}</dd>` : ""; },
  signatur() { const N = this.network; return N ? JSON.stringify([N.noder.map((n) => [n.id, n.online, n.parentEl, n.link && n.link.rad]), N.clients.map((k) => k.mac + k.nod)]) : ""; },

  build() {
    const h = this.k._hass;
    let N = null;
    if (this.net !== "wifi") {
      this.formError = null; this.hasHass = !!(h && h.states);
      try { N = this.meshLib.ADAPTERS[this.net].build(this.meshData[this.net], h); } catch (e) { console.warn("sg-hus-3d: the network layer – unknown shape from " + this.net, e); (this.meshState[this.net] ||= {}).error = e; }
      this.network = N || { type: this.net, mesh: true, source: this.net, sourceName: "", last: 0, noder: [], clients: [], facts: {}, empty: true };
      return;
    }


    const tm = h && h.timeTravel != null ? this.timeModule() : null, including = tm ? new Set(tm.attr ? tm.attr.keys() : []) : null;


    this.formError = null;
    for (const [source, nameLabel, f] of ROUTERS) {
      try { N = f(h, including); } catch (e) { console.warn("sg-hus-3d: the network layer – unknown shape from " + source, e); this.formError = this.formError || nameLabel; N = null; }
      if (N) { N.sourceName = N.sourceName || nameLabel; break; }
    }
    if (!N) N = { type: "wifi", source: "manual", last: 0, noder: [], clients: [], facts: {} };
    if (tm) { N.time = h.timeTravel; N.timeWithout = !N.noder.some((n) => including.has(n.ent)); for (const c of N.clients) c.traffic = c.downward == null ? null : { downward: c.downward, up: c.up || 0 }; }
    else addTraffic(N, h);
    const known = N.clients.length ? macIndex(h) : null;
    for (const c of N.clients) {
      const raw = c.nameLabel === "Unknown" ? "" : c.nameLabel, d = known.get(c.mac);
      c.nameLabel = clientName(raw, c.mac, known, h);
      c.unclear = (rawName(raw) || GENERIC.test(raw)) && !(d && (d.name_by_user || !rawName(d.name)));
    }
    N.noder = N.noder.concat(ADAPTERS.manual(this.pos));
    this.network = N;
    this.hasHass = !!(h && h.states);
  },


  start3d(n, i) {
    const p = this.pos[n.id] || (this.k._data.network && this.k._data.network.start && this.k._data.network.start[n.id]);
    if (p) return { p: new THREE.Vector3(p[0], p[1], p[2]), type: this.pos[n.id] ? "saved" : "start" };
    let e = null; const ents = n.ents || (n.ent ? [n.ent] : []);
    if (this.k._entPoint) for (const id of ents) if ((e = this.k._entPoint(id))) break;
    if (e) return { p: new THREE.Vector3(e.x, this.floorUnder(e, ents.find((id) => this.k._entPoint(id))) + 1, e.z), type: "room" };
    return { p: new THREE.Vector3(1 + i * 0.8, groundAt(this.k._data, 1 + i * 0.8, 11.6) + 0.6, 11.6), type: "not" };
  },
  /** The floor under a thing: that of the room it belongs to when it lies there, else of the room at its height. */
  floorUnder(p, ent) {
    const R = this.k._data.room || [], id = ent && this.k._entRoom && this.k._entRoom(ent), own = id && R.find((q) => q.id === id && q.box && p.x >= q.box[0] && p.x <= q.box[2] && p.z >= q.box[1] && p.z <= q.box[3]), at = own || roomAt(R, p.x, p.z, { y: p.y });
    return (at && at.y) || 0;
  },
  /** One metre over the floor that is shown, where something new is put. */
  standsAt(x, z) { const s = storeyNow(this.k), at = roomAt(this.k._data.room, x, z, { storey: s }); return (at ? at.y || 0 : (WT.storeys(this.k._data).find((q) => q.storey === s) || {}).y || 0) + 1; },
  floorName(storey) { return storeyNames(this.k._data, this.k._hass, (s, o) => this.say(s, o))(storey); },
  /** The name of a room, with its floor in a home that has several. */
  roomName(r) { return WT.storeys(this.k._data).length > 1 ? `${r.nameLabel} · ${this.floorName(r.storey || 0)}` : r.nameLabel; },
  floorChoice(id) {
    const m = this.mesh.get(id), all = WT.storeys(this.k._data); if (!m || m.userData.type === "not" || all.length < 2 || (id !== "test" && this.k._isLast("network", id)) || this.k._multiIds()) return "";
    const now = WT.storeyAt(this.k._data, m.position.y);
    return `<div class="nband" role="group" aria-label="${esc(this.say("Floor the node stands on"))}">${all.map(({ storey }) => `<button type="button" data-act="network" data-n="nodefloor" data-s="${storey}" data-key="nf${storey}" aria-pressed="${storey === now}">${storey === now ? "✓ " : ""}${esc(this.floorName(storey))}</button>`).join("")}</div>`;
  },
  /** Puts the chosen node on another floor, as high over it as before, and shows that floor. */
  async toFloor(storey) {
    const id = this.selected, m = this.mesh.get(id), all = WT.storeys(this.k._data), k = this.k; if (!m || (id !== "test" && k._readStop("network", id))) return;
    const now = WT.storeyAt(k._data, m.position.y), y = (s) => roomAt(k._data.room, m.position.x, m.position.z, { storey: s })?.y ?? all.find((q) => q.storey === s).y; if (now === storey || !all.some((q) => q.storey === storey)) return;
    if (k._undoNote) k._undoNote("network", id, k._undoPos("network", id));
    m.position.y += y(storey) - y(now); m.userData.type = "saved"; this.drawLinks(); this.showFloor(storey); k._drawNow();
    const p = k._panel, group = p && p.querySelector('[data-n="nodefloor"]'); if (group) { group.parentElement.outerHTML = this.floorChoice(id); const b = p.querySelector(`[data-n="nodefloor"][data-s="${storey}"]`); if (b) b.focus({ preventScroll: true }); }
    await this.save(id);
  },
  /** The picture goes to a floor, when it is not there already. */
  showFloor(storey) { const S = this.k._storeys; if (S && S.choose && WT.storeys(this.k._data).length > 1 && (this.k._storey ?? groundStorey(this.k._data)) !== storey) S.choose(storey); },
  toRoom(r) {
    const k = this.k, x = (r.box[0] + r.box[2]) / 2, z = (r.box[1] + r.box[3]) / 2, y = r.y || 0; this.showFloor(r.storey || 0);
    if (!y || !k._fly) return k._flyTo && k._flyTo(x, z, 9, y);
    const goal = new THREE.Vector3(x, y + 0.4, z), way = k._cam.position.clone().sub(k._controls.target).normalize(); way.y = Math.max(way.y, 0.55);   // as _flyTo, which aims at the ground floor
    return k._fly(goal, goal.clone().addScaledVector(way.normalize(), 9));
  },
  place(id) { const m = this.mesh.get(id); return m && m.userData.type !== "not" ? m.position : null; },
  height(id) { const m = this.mesh.get(id); return m ? m.position.y : 0; },


  clear() { if (this.group) { release(this.group); this.group = null; } this.linkList = null; this.mesh = new Map(); this.point = new Map(); },
  draw() {
    this.clear();
    if (!this.turnedOn || !this.network || !this.k._scen) return;
    const g = new THREE.Group(), pictures = {}; g.name = "natet";
    const places = spread(this.network.noder.map((n, i) => ({ id: n.id, ...this.start3d(n, i) })), this.k._data.room);
    this.network.noder.forEach((n, i) => {
      const { p, type } = places[i], part = new THREE.Group(); part.position.copy(p);
      const icon = sprite((pictures[`${n.roll === "main"}|${n.online === false}|${!!n.manual}`] ||= this.icon(n)));   // one picture of each kind
      icon.renderOrder = 24; icon.userData.px = n.roll === "main" ? 46 : 36; part.add(icon);
      part.userData = { nod: n.id, type, icon, radius: 22 };
      g.add(part); this.mesh.set(n.id, part);
      const row2 = n.online === false ? this.say("Offline") : n.roll === "main" && !this.network.mesh ? this.say("Main") : null, off = n.online === false;
      const sign = nameSign(row2 ? [n.nameLabel, row2] : [n.nameLabel], { id: n.id, r: icon.userData.px / 2, must: off, rank: off ? RANK.gone : n.roll === "main" ? RANK.main : n.roll === "end" ? RANK.end : RANK.node }, off ? "#ff7d5c" : "#ffffff");
      part.userData.name = sign; part.add(sign);
    });
    if (this.test) g.add(this.testMesh());
    this.group = g; this.k._scen.add(g); this.k._turnApply();
    this.drawLinks(); this.k._drawNow();
    if (this.cover) this.coverTally();
  },

  drawLinks() {
    if (this.linkList) { this.group.remove(this.linkList); release(this.linkList); }
    const g = new THREE.Group(), lines = []; g.name = "natet_lankar"; this.ver = (this.ver || 0) + 1;
    for (const n of this.network.noder) { const m = this.mesh.get(n.id); if (m) m.userData.icon.userData.px = (n.roll === "main" ? 46 : 36) * (n.id === this.selected ? 1.35 : 1); }   // the chosen one is larger
    for (const n of this.network.noder) {
      const A = this.mesh.get(n.id), B = n.parentEl && this.mesh.get(n.parentEl);
      if (!A || !B || !n.link || n.online === false) continue;
      const a = A.position, b = B.position; if (a.distanceTo(b) < 0.05) continue;
      const k = n.link.wired || (this.network.mesh && n.link.quality == null) ? CABLE : n.link.quality == null ? CLS[1] : cls(n.link.quality);
      lines.push(linkLine(a, b, linkStyle(k, total(n.flow))));

      const mine = n.id === this.selected || n.parentEl === this.selected;
      if (k[1] !== "svag" && !mine) continue;
      const t = nameSign([n.link.card], { id: "link:" + n.id, r: 6, rank: mine ? RANK.gone : RANK.weak, middle: true }, k[3]);
      t.renderOrder = 23; t.position.copy(arcPoint(a, b, 0.5)); g.add(t);
    }

    const ends = [], now = new Map(this.network.clients.map((c) => [c.mac, c.traffic]));
    if (!this.network.withoutAp) for (const k of this.placed()) {
      if (!this.only.sees(k.mac, this.client)) continue;
      const A = this.mesh.get(k.nod); if (!A || A.position.distanceTo(k.p) < 0.05) continue;
      const T = this.network.time == null ? total(now.get(k.mac)) : null;
      lines.push(linkLine(A.position, k.p, { color: "#ffffff", px: T == null ? 1.2 : flowWidth(T) * 0.55, dash: [T == null ? 0.2 : 0.4, 0.6], halo: false, straight: true })); ends.push({ p: k.p, px: 12 });
    }
    const out = this.internetLine(); if (out) { lines.push(out.line); g.add(out.sign); }
    if (lines.length) g.add(linkMesh(lines, 22.5, this.k));
    if (ends.length) g.add(points(this.k, ends, 22.6, true));
    const noder = [], pulses = [];
    for (const n of this.network.noder) {
      const A = this.mesh.get(n.id), B = n.parentEl && this.mesh.get(n.parentEl); if (!A) continue;
      noder.push({ p: A.position, large: n.roll === "main" });
      if (B && n.link && n.online !== false) pulses.push((t) => arcPoint(A.position, B.position, t));
    }
    if (out) pulses.push(out.way);
    networkScen(this.k, g, noder, pulses, this.since);
    this.drawClients(g);
    this.linkList = g; this.group.add(g); this.highlighted = this.groundKey();
  },


  /** The way out of the house, only when the router tells how much goes there. */
  internetLine() {
    const N = this.network, n = N.time == null && N.noder.find((q) => q.internet && q.online !== false), m = n && this.mesh.get(n.id); if (!m || m.userData.type === "not") return null;
    const a = m.position, [x0, z0, x1, z1] = houseFrame(this.k._data), side = [[a.x - x0, -1, 0], [x1 - a.x, 1, 0], [a.z - z0, 0, -1], [z1 - a.z, 0, 1]].sort((p, q) => p[0] - q[0])[0], far = Math.max(0, side[0]) + 3;
    const b = new THREE.Vector3(a.x + side[1] * far, a.y + 0.8, a.z + side[2] * far), sign = nameSign([this.say("Internet")], { id: "internet", r: 4, rank: RANK.main }, CABLE[3]);
    sign.position.copy(b); return { line: linkLine(a, b, linkStyle(CABLE, total(n.internet))), sign, way: (t) => arcPoint(a, b, t) };
  },

  drawClients(g) {
    const placed = new Map(this.placed().map((p) => [p.mac, p])), per = new Map();
    for (const k of this.network.clients) if (!placed.has(k.mac) && this.only.sees(k.mac, this.client)) (per.get(k.nod) || per.set(k.nod, []).get(k.nod)).push(k);
    const nameLabel = (p, txt, r, id = "client", rank = RANK.chosen) => { const t = nameSign([txt], { id, r, must: true, rank, stack: rank !== RANK.chosen }, CLS[1][3]); t.renderOrder = 25; t.position.copy(p); g.add(t); };
    for (const n of this.network.noder) {
      const part = this.mesh.get(n.id); if (!part) continue;
      part.userData.dots = null;
      const itemList = (per.get(n.id) || []).slice().sort((a, b) => byName(a.nameLabel, b.nameLabel));
      const sign = part.userData.name, r = part.userData.icon.userData.px / 2;
      if (sign) sign.userData.sign.r = r;
      if (!itemList.length) continue;
      const modes = [];
      for (let r = (n.roll === "main" ? 23 : 18) + 9, i = 0; i < itemList.length; r += 10) {
        const count = Math.min(itemList.length - i, Math.floor((2 * Math.PI * r) / 10));
        for (let j = 0; j < count; j++, i++) { const v = -Math.PI / 2 + (j / count) * 2 * Math.PI; modes.push({ x: r * Math.cos(v), y: r * Math.sin(v), r, mac: itemList[i].mac, nameLabel: itemList[i].nameLabel }); }
      }
      const out = modes[modes.length - 1].r + 9, c = cloth(out * 4), x = c.getContext("2d");
      x.scale(2, 2); x.translate(out, out);
      for (const d of modes) {
        const selected = d.mac === this.client;
        x.beginPath(); x.arc(d.x, d.y, selected ? 6 : 3.5, 0, Math.PI * 2);
        x.fillStyle = selected ? CLS[1][3] : DOT; x.fill(); x.lineWidth = selected ? 3 : 1.5; x.strokeStyle = DOT_EDGE; x.stroke();
        if (selected) { x.beginPath(); x.arc(d.x, d.y, 8.5, 0, Math.PI * 2); x.lineWidth = 2; x.strokeStyle = DOT; x.stroke(); }
      }
      const sp = sprite(character(c)); sp.position.copy(part.position); sp.renderOrder = 23.5; sp.userData.px = out * 2; sp.name = "klienter_" + n.id; g.add(sp);
      part.userData.dots = { sp, modes, out };
      if (sign) sign.userData.sign.r = out;
      const v = modes.find((d) => d.mac === this.client);
      if (v) nameLabel(part.position, v.nameLabel, out);
      for (const d of modes) if (d !== v && this.only.kept(d.mac)) nameLabel(part.position, d.nameLabel, out, "client:" + d.mac, RANK.gone);
    }
    const p = this.client && placed.get(this.client);
    if (p) nameLabel(p.p, p.nameLabel, 8);
    for (const q of placed.values()) if (q !== p && this.only.kept(q.mac)) nameLabel(q.p, q.nameLabel, 8, "client:" + q.mac, RANK.gone);
  },
  groundKey() { return `${this.selected}|${this.client}|${this.only.version}`; },

  highlight() { if (this.turnedOn && this.group && this.highlighted !== this.groundKey()) this.drawLinks(); },

  dotAt(x, y, r, v) {
    const f = this.k._frame_el && this.k._frame_el.clientWidth < 600 ? 0.8 : 1;
    let bestOf = null, spacing = 9;
    for (const part of this.mesh.values()) {
      const P = part.userData.dots; if (!P) continue;
      v.copy(part.position).project(this.k._cam); if (v.z > 1) continue;
      const cx = ((v.x + 1) / 2) * r.width, cy = ((1 - v.y) / 2) * r.height;
      for (const d of P.modes) { const a = Math.hypot(cx + d.x * f - x, cy + d.y * f - y); if (a < spacing) { spacing = a; bestOf = d.mac; } }
    }
    return bestOf && "klient:" + bestOf;
  },

  placed() {
    const h = this.k._hass; if (!h || !h.devices || !this.network) return [];
    if (this._pl && this._pl.sig === this.signatur() && this._pl.ver === this.k._entMesh) return this._pl.out;
    const place = this.placeForMac(h), out = [];
    for (const k of this.network.clients) { const x = place(k.mac); if (x) out.push(Object.assign(x, k)); }
    this._pl = { sig: this.signatur(), ver: this.k._entMesh, out };
    return out;
  },

  placeForMac(h) {
    const perMac = {}, ent = {};
    for (const d of Object.values(h.devices || {})) for (const c of d.connections || []) if (c[0] === "mac") perMac[macN(c[1])] = d;
    for (const e of Object.values(h.entities || {})) if (e.device_id) (ent[e.device_id] ||= []).push(e.entity_id);
    return (mac) => {
      const d = perMac[mac]; if (!d) return null;
      for (const e of (ent[d.id] || []).filter((x) => !x.startsWith("device_tracker."))) { const p = this.k._entPoint(e); if (p) return { p, device: d.name_by_user || d.name }; }
      return null;
    };
  },




  timeEntities(live) {
    if (!this.turnedOn || !live || !live.states) return null;
    const place = live.devices ? this.placeForMac(live) : () => null, noder = [], clients = [];
    for (const s of Object.values(live.states)) {
      if (!s.entity_id.startsWith("device_tracker.")) continue;
      const a = s.attributes;
      if (a.device_type === "deco") noder.push(s.entity_id);
      else if (a.device_type === "client" && place(macN(a.mac))) clients.push(s.entity_id);
    }
    return noder.length ? { noder, clients } : null;
  },


  timeEvents(tm, live, from, end) {
    if (!tm || !tm.attr || !live || !live.states) return [];
    const S = live.states, ids = [...tm.attr.keys()].filter((id) => S[id] && S[id].attributes);
    const noder = ids.filter((id) => S[id].attributes.device_type === "deco"), kl = ids.filter((id) => S[id].attributes.device_type === "client");
    if (!noder.length) return [];
    const STABLE = 5 * 60e3, out = [], T = (s, v) => say(live, s, v);
    const searchT = (arr, t) => { let lo = 0, hi = arr.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m].t <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
    const image = (t) => { const st = {}; for (const id of noder) { const a = tm.attr.get(id), i = Math.max(0, searchT(a, t)); st[id] = Object.assign({}, S[id], { state: a[i].s, attributes: a[i].a || S[id].attributes }); } return ADAPTERS.tplink_deco(Object.assign({}, live, { states: st })); };
    const times = [...new Set(noder.flatMap((id) => tm.attr.get(id).map((p) => p.t)))].filter((t) => t > from && t <= end).sort((a, b) => a - b);

    const seriesList = new Map(), add = (keyName, t, v, text) => { let s = seriesList.get(keyName); if (!s) seriesList.set(keyName, (s = [])); if (!s.length || s[s.length - 1].v !== v) s.push({ t, v, text }); };
    const first = image(from), nameOf = (N, id) => { const n = N && N.noder.find((q) => q.id === id); return n ? n.nameLabel : T("the main node"); };
    const note = (N, t) => {
      for (const n of N.noder) {
        add(n.id + "|on", t, String(n.online), T(n.online ? "{a} responds again" : "{a} stopped responding", { a: n.nameLabel }));
        if (n.link && !n.link.wired && n.link.quality != null) { const c = cls(n.link.quality); add(n.id + "|kl", t, c[1], T("{a}: the link {q} ({r})", { a: n.nameLabel, q: small(live, c), r: n.link.card })); }
        if (n.roll !== "main") add(n.id + "|f", t, String(n.parentEl), n.link && n.link.wired ? T("{a} now goes via cable", { a: n.nameLabel }) : T("{a} now goes via {b}", { a: n.nameLabel, b: nameOf(N, n.parentEl) }));
      }
    };
    if (first) note(first, from);
    for (const t of times) { const N = image(t); if (N) note(N, t); }
    const known = macIndex(live), nodName = Object.fromEntries(((first && first.noder) || []).map((n) => [n.id, n.nameLabel]));
    for (const id of kl) {
      const nameLabel = clientName(clean(S[id].attributes.ui_device_name || S[id].attributes.host_name || S[id].attributes.friendly_name) || T("A device"), S[id].attributes.mac, known, live);
      for (const p of tm.attr.get(id)) {
        if (p.t > end) break;
        const a = p.a || {}, nod = p.s === "home" ? macN(a.deco_mac) : "gone";
        add(id + "|nod", Math.max(p.t, from), nod, nod === "gone" ? T("{a} left Wi-Fi", { a: nameLabel }) : T("{a} goes via {b}", { a: nameLabel, b: nodName[nod] || T("another node") }));
      }
    }
    for (const s of seriesList.values()) {
      let stable = s[0].v;
      for (let i = 1; i < s.length; i++) {
        const e = s[i], next = s[i + 1];
        if ((next ? next.t : end) - e.t < STABLE || e.v === stable) continue;
        stable = e.v; out.push({ t: e.t, saver: "network", text: e.text });
      }
    }
    return out;
  },


  icon(n) {
    const c = cloth();
    const x = c.getContext("2d"), off = n.online === false, light = off ? "#9aa0ab" : "#ffffff";
    x.beginPath(); x.arc(64, 64, 58, 0, Math.PI * 2); x.fillStyle = off ? "rgba(60,63,72,0.92)" : "rgba(23,21,18,.9)"; x.fill();
    x.lineWidth = n.roll === "main" ? 9 : 5; x.strokeStyle = n.roll === "main" ? "#efe4d0" : light; x.stroke();
    x.fillStyle = light; x.strokeStyle = light; x.lineCap = "round";
    if (n.manual) { x.fillRect(36, 74, 56, 18); }
    else { x.beginPath(); x.roundRect ? x.roundRect(34, 72, 60, 22, 6) : x.rect(34, 72, 60, 22); x.fill(); }
    x.lineWidth = 7;
    for (const r of [14, 26, 38]) { x.beginPath(); x.arc(64, 70, r, Math.PI * 1.22, Math.PI * 1.78); x.stroke(); }
    if (off) { x.strokeStyle = "#1b1b1b"; x.lineWidth = 16; x.beginPath(); x.moveTo(30, 30); x.lineTo(98, 98); x.moveTo(98, 30); x.lineTo(30, 98); x.stroke(); x.strokeStyle = "#ff7d5c"; x.lineWidth = 9; x.stroke(); }
    const t = character(c); return t;
  },
  dot() {
    const c = cloth(32); const x = c.getContext("2d");
    x.beginPath(); x.arc(16, 16, 12, 0, Math.PI * 2); x.fillStyle = DOT; x.fill(); x.lineWidth = 4; x.strokeStyle = DOT_EDGE; x.stroke();
    const t = character(c);
    return new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
  },


  scale() {
    if (!this.group) return;
    const f = scaleGroup(this.group, this.k);
    if (this.coverGrp && this.coverStorey !== (this.k._storey ?? null)) this.coverShow();   // another floor was chosen: what is calculated holds for all of them
    for (const part of this.mesh.values()) part.userData.radius = Math.max(22, (part.userData.icon.userData.px * f) / 2 + 4);
    settle(this.k, this, [this.group], [...this.mesh].map(([id, m]) => ({ id, p: m.position, r: m.userData.icon.userData.px / 2 })), this.selected, this.ver);
  },
  pickUp(e, only) {
    if (!this.turnedOn || !this.mesh.size || !this.k._cam) return null;
    const r = this.k._canvas.getBoundingClientRect(), v = new THREE.Vector3(), x = e.clientX - r.left, y = e.clientY - r.top;
    let bestOf = null, spacing = Infinity;
    if (!only && !this.move && !this.test) { const pr = this.dotAt(x, y, r, v); if (pr) return pr; }
    for (const [id, part] of this.mesh) {
      if (only && id !== only) continue;
      v.copy(part.position).project(this.k._cam); if (v.z > 1) continue;
      const a = Math.hypot(((v.x + 1) / 2) * r.width - x, ((1 - v.y) / 2) * r.height - y);
      if (a <= part.userData.radius && a < spacing) { spacing = a; bestOf = id; }
    }
    return bestOf;
  },


  pull(id, p) { const m = this.mesh.get(id); if (!m) return; m.position.x = p.x; m.position.z = p.z; m.userData.type = "saved"; this.drawLinks(); },
  step(direction) {
    const id = this.selected, m = this.mesh.get(id); if (m && this.k._multiIds()) return this.k._multiStep(direction); if (!m || this.k._readStop("network", id)) return;
    if (this.k._undoStep) this.k._undoStep("network", id);
    m.position.addScaledVector(this.k._finAimDir(direction), this.k._finStep()); this.k._finShow("network", id); m.userData.type = "saved"; this.drawLinks(); this.k._drawNow();
    this.k._saverLater("network", id, () => this.save(id));
  },
  async forget(id) {
    try { this.pos = await this.k._others(POS, (pos) => { delete pos[id]; }); if (this.cover) this.coverTally(); return true; } catch (e) { return false; }
  },
  testClear() { const k = this.k, test = (a) => a.type === "network" && a.id === "test"; if ([...(k._undoList || []), ...(k._doAboutList || [])].some(test)) k._undoClear((a) => !test(a)); },
  async save(id) {
    const m = this.mesh.get(id); if (!m) return;
    if (id === "test") { this.test.p.copy(m.position); return this.coverTally(); }
    const r = (v) => Math.round(v * 100) / 100;
    let txt;
    try {
      const p = [r(m.position.x), r(m.position.y), r(m.position.z)];
      this.pos = await this.k._others(POS, (pos) => { pos[id] = p; }); this.posError = false; txt = "Saved.";
      if (this.cover) this.coverTally();
    } catch (e) { txt = "Could not save the position. Try again."; }
    const saved = txt === "Saved.";
    this.status(saved ? "Saved." : txt);
    return saved;
  },
  status(txt) {
    const p = this.selected && this.k._panel.querySelector(".natstatus, .sam");
    this.laterStatus = txt;
    if (p) p.textContent = txt; else { this.k._message(txt); setTimeout(() => this.k._message(""), 2500); }
  },
  async newNod() {
    const t = this.k._controls.target, id = "manuell:" + Date.now().toString(36);
    try {
      const p = [Math.round(t.x * 100) / 100, Math.round(this.standsAt(t.x, t.z) * 100) / 100, Math.round(t.z * 100) / 100];
      this.pos = await this.k._others(POS, (pos) => { const itemList = pos._manual || []; itemList.push({ id, nameLabel: this.say("Access point {n}", { n: itemList.length + 1 }) }); pos._manual = itemList; pos[id] = p; });
    } catch (e) { return this.status("Could not add – the source is not responding."); }
    this.build(); this.draw(); this.move = true; this.sync(); this.show(id);
  },
  async takeAway(id) {
    if (this.k._readStop("network", id)) return;
    const k = this.k, entry = ((this.pos || {})._manual || []).find((m) => m.id === id), place = (this.pos || {})[id];
    const assign = async (away) => {
      const N = k._networkLayer; if (!N) return false;
      try { N.pos = await k._others(POS, (pos) => { pos._manual = (pos._manual || []).filter((m) => m.id !== id); delete pos[id]; if (!away && entry) { pos._manual.push(entry); if (place) pos[id] = place; } }); } catch (e) { return false; }
      N.build(); N.draw(); k._redSaid(N.say(away ? "{a} is removed." : "{a} is back.", { a: entry ? entry.nameLabel : N.say("The access point") })); return true;
    };
    if (!(await assign(true))) return this.status("Could not remove – the source is not responding.");
    if (entry) k._undoNote("network", id, alternating(this.say("Removed {a}", { a: entry.nameLabel }), () => assign(false), () => assign(true)));
    this.showOverview(true);
  },


  help() {
    const N = this.network, per = {};
    for (const k of N.clients) (per[k.nod] ||= []).push(k);
    return { h: this.k._hass, say: (s, v) => this.say(s, v), count: (id) => (per[id] || []).length, clients: (id) => per[id] || [], nameLabel: (id) => { const n = N.noder.find((q) => q.id === id); return n ? n.nameLabel : this.say("the main node"); },
      place: (id) => this.place(id), placed: () => this.placed() };
  },
  rad() {
    const x = this.help(), out = [];

    for (const r of ROW) { if (r.clients && this.network.time != null) continue; try { for (const a of r.f(this.network, x)) out.push(Object.assign({ weight: r.weight, rule: r.id }, a)); } catch (e) { console.warn("sg-hus-3d: network thread", r.id, e); } }
    return out.sort((a, b) => b.weight - a.weight);
  },
  last() { const t = this.network && this.network.last; return t ? kl(new Date(t)) : null; },
  sourceRow() {
    const N = this.network, t = this.last();
    if (!this.hasHass) return `<p class="varn" role="alert">Home Assistant is not responding. The places are shown, but no data about the network.</p>`;
    if (N.source === "manual") return `<p class="sam">${esc(this.say("No router integration was found in Home Assistant (now supported: {a}). Add access points by hand to see where they are.", { a: ROUTERS.map((r) => r[1]).join(", ") }))}${this.formError ? ` <strong>${esc(this.say("Unknown shape:"))}</strong> ${esc(this.say("the integration {a} returned data in a format that is not recognised.", { a: this.formError }))}` : ""}</p>`;
    if (N.time != null) {
      const when = `${weekday(this.k._hass, N.time)} ${shortDate(this.k._hass, N.time)} ${hhmm(this.k._hass, N.time)}`;
      if (N.timeWithout) return `<p class="sam" aria-live="polite"><strong>${esc(this.say("Time travel {k}:", { k: when }))}</strong> ${esc(this.say("fetching the network's history … The nodes are shown as now until then."))}</p>`;
      return `<p class="sam"><strong>${esc(this.say("Time travel – shows the network {k}", { k: when }))}</strong> · ${nodeCount(this.k._hass, N.noder.filter((n) => !n.manual).length)} · ${esc(this.say(N.clients.length === 1 ? "{n} placed device connected." : "{n} placed devices connected.", { n: N.clients.length }))} ${esc(this.say("Other clients, traffic and the guest/IoT network are not saved in the history and are shown for now only."))}</p>`;
    }
    const old = N.last && Date.now() - N.last > OLD;
    return `<p class="sam">${esc(say(this.k._hass, "Read {time} from {source}", { time: t || "–", source: N.sourceName || N.source }))}${old ? ` – <strong>${esc(this.say("may be outdated"))}</strong>` : ""} · ${nodeCount(this.k._hass, N.noder.filter((n) => !n.manual).length)} · ${esc(say(this.k._hass, "{clients} connected.", { clients: clientCount(this.k._hass, N.clients.length) }))}${this.formError ? " " + esc(this.say("({a} gave data in an unknown shape and was skipped.)", { a: this.formError })) : ""}${N.withoutLink ? " " + esc(this.say("{a} does not report the links between the access points, so no link lines are drawn.", { a: N.sourceName })) : ""}${N.withoutAp ? ` ${esc(say(this.k._hass, "Home Assistant does not say which access point a client uses, or whether it is on cable, so all of them are shown at the router."))}` : ""}${N.withoutTrackers ? ` <strong>${esc(say(this.k._hass, "No clients: turn on the router's device trackers in Home Assistant to see them."))}</strong>` : ""}</p>`;
  },
  prepare(label, testRemaining) {
    const k = this.k;
    if (this.test && !testRemaining) { this.testClear(); this.test = null; this.k._saverForget(["test"], ["network"]); this.draw(); }
    k._selected = null; k._plantSelected = null; k._zbSelected = null; k._lampSelected = null; k._entSelected = null; k._networkPanel = false;
    if (k._floorColor) k._floorColor();
    k._panel.setAttribute("aria-label", label);
  },
  showOverview(focus) {
    if (!this.turnedOn || !this.network) return;
    if (this.network.mesh) return this.meshPanel(this.meshLib.overview(this), this.meshLib.title(this), null, focus);
    const N = this.network, x = this.help(), rad = this.rad(), t = this.last();
    const rowHtml = (a) => `<li><button type="button" class="ovpost" data-act="network" data-n="${a.nod ? "nod" : "-"}" data-id="${esc(a.nod || "")}">${esc(a.text)}<span class="kat">${esc(a.action)}</span><span class="kat">${esc(this.say("Based on: {a}", { a: a.building }))}${t ? ` · ${esc(this.say("read {k}", { k: t }))}` : ""}</span></button></li>`;
    let h = `${phHtml("The Wi-Fi network")}${networkChoiceHtml(this.k, "network", "wifi")}${this.sourceRow()}`;
    h += `<p class="sam"><strong>${esc(wifiHeadline(rad.length, N.time != null, N.source === "manual", this.k._hass))}</strong></p>`;
    if (N.clients.length) h += showHtml(this.only, N.clients, (a, v) => this.say(a, v));
    if (this.cover) h += this.coverSection();
    if (this.posError) h += `<p class="varn" role="alert">Saved locations could not be read – the start locations are shown, and moves are not saved until the source responds.</p>`;
    if (rad.length) h += `<h3 class="nh">To do</h3><ul class="nlista">${rad.slice(0, 3).map(rowHtml).join("")}</ul>${rad.length > 3 ? `<details><summary>${esc(this.say("More tips ({n})", { n: rad.length - 3 }))}</summary><ul class="nlista">${rad.slice(3).map(rowHtml).join("")}</ul></details>` : ""}`;
    else if (N.time != null) h += `<p class="sam">Advice that counts clients is only shown for the present.</p>`;
    const f = N.time != null ? {} : N.facts || {};
    if (f.guest != null || f.iot != null) h += `<p class="sam">${esc([f.guest != null ? this.say(f.guest ? "The guest network is on" : "The guest network is off") : "", f.iot != null ? this.say(f.iot ? "The IoT network is on" : "The IoT network is off") : ""].filter(Boolean).join(this.say(" and ")))}${f.guest === false && f.iot ? esc(this.say(" – good for security.")) : "."}</p>`;
    const net = this.flowRow(this.say("Internet right now"), "internet:"); if (net) h += `<div class="vx"><dl>${net}</dl></div>`;
    if (CAN_TURN_ON[N.source] && !N.measured && N.time == null) h += `<p class="sam">${esc(this.say("How much goes through the network is not shown: the sensors for it in {a} are not turned on in Home Assistant.", { a: N.sourceName }))}</p>`;
    if (N.measured && !(N.lineFlow && N.noder.some((n) => n.link))) h += `<p class="sam">${esc(this.say("The thicker the line, the more goes through it right now."))}</p>`;
    if (N.noder.some((n) => n.link)) h += `${legend(undefined, true, "", this.k._hass, N.lineFlow)}
      <p class="sam">The text on weak links and on the selected node's links tells how strong the signal is on each band, according to the router. Dashed white lines: devices in the house and which node they go through. The dots around a node: connected devices without a place in the house; tap a dot or choose in the list to see the name.</p>`;
    const notL = [...this.mesh.values()].filter((m) => m.userData.type === "not"), not = notL.length;
    if (N.noder.length) h += `<h3 class="nh">Nodes</h3><ul class="nlista">${N.noder.map((n) => `<li><button type="button" class="ovpost" data-act="network" data-n="nod" data-id="${esc(n.id)}">${esc(n.nameLabel)}${n.roll === "main" ? " " + esc(this.say("(main)")) : ""}<span class="kat">${n.online === false ? esc(this.say("Offline")) + " · " : ""}${n.manual ? esc(this.say("added by hand")) : n.roll === "main" ? esc(this.say("internet")) : n.link ? `${esc(this.say("via {a}", { a: x.nameLabel(n.parentEl) }))} · ${esc(n.link.rad)}` : ""}${n.manual ? "" : ` · ${clientCount(this.k._hass, x.count(n.id))}`}</span></button></li>`).join("")}</ul>`;
    if (N.clients.length) h += `<details><summary>${esc(this.say(N.time != null ? "Placed devices ({n})" : "All clients ({n})", { n: N.clients.length }))}</summary>${this.clientList(N.clients, new Set(this.placed().map((p) => p.mac)), true)}</details>`;
    if (not) h += `<p class="sam">${this.say(not === 1 ? "One node: {a}: choose Move nodes and drag them to where they stand." : "{n} nodes: {a}: choose Move nodes and drag them to where they stand.", { n: not, a: this.k._notText ? this.k._notText(notL.map((m) => { const n = N.noder.find((q) => q.id === m.userData.nod); return n && n.ent && this.k._entRegion ? this.k._entRegion(n.ent) : null; })) : this.say("no area in HA and no set position, so they stand in a row in front of the house") })}</p>`;
    h += `<button type="button" class="alla" data-act="network" data-n="fresh" data-key="natny">Add access point by hand</button>`;
    this.prepare("The Wi-Fi network"); this.selected = null; this.overview = true; this.client = null; this.highlight();
    this.k._panel.innerHTML = h; this.k._panel.hidden = false;
    if (focus) this.k._panel.querySelector(".x").focus({ preventScroll: true });
    this.k._drawNow();
  },
  meshPanel(html, label, id, focus) {
    const act = this.k.shadowRoot.activeElement, key = !focus && act && this.k._panel.contains(act) ? act.dataset.key : null;
    this.prepare(label); this.selected = id; this.overview = !id; this.client = null; this.highlight();
    this.k._panel.innerHTML = html; this.k._panel.hidden = false;
    const f = focus ? this.k._panel.querySelector(".x") : key && this.k._panel.querySelector(`[data-key="${CSS.escape(key)}"]`);
    if (f) f.focus({ preventScroll: true });
    this.k._drawNow();
  },
  show(id, silent) {
    if (String(id).startsWith("klient:")) return this.showClient(id.slice(7), silent);
    if (id === "test") return silent ? undefined : this.showTest();
    const N = this.network, n = N && N.noder.find((q) => q.id === id); if (!n) return;
    if (N.mesh) return this.meshPanel(this.meshLib.node(this, n), n.nameLabel, id, !silent);
    const x = this.help(), m = this.mesh.get(id), t = this.last(), kl2 = x.clients(id), pl = new Set(this.placed().filter((p) => p.nod === id).map((p) => p.mac));
    const dd = (k, v) => (v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : "");
    const k = n.link && (n.link.wired ? CABLE : n.link.quality == null ? null : cls(n.link.quality));
    const perBand = {}; for (const c of kl2) perBand[c.band] = (perBand[c.band] || 0) + 1;
    const bandTxt = Object.entries(perBand).map(([b, a]) => `${this.say(BAND[b] || "unknown band")} ${a}`).join(" · ");
    const placeTxt = { saved: "Placed", start: "Start position (approximate)", room: "Middle of the room (approximate)", not: "No position – stands in front of the house" }[m ? m.userData.type : "not"];
    const customRow = this.rad().filter((a) => a.nod === id);
    this.selected = id;
    let h = `${phHtml(esc(n.nameLabel))}
      ${this.move ? this.k._finHtml("network", id, "Move the node", 'data-act="network" data-n="step"', "Drag the node to the right place, or use the arrows and the measurements.") + this.floorChoice(id) : ""}
      <div class="vx"><dl>${dd("Role", n.roll === "main" ? "Main node (internet)" : n.manual ? "Access point (added by hand)" : "Node")}${dd("Status", n.online === false ? "Offline" : n.online ? "Online" : "")}${dd("Model", n.modelRef)}${dd("Firmware", n.fw)}
      ${n.link ? dd(esc(this.say("Link to {a}", { a: x.nameLabel(n.parentEl) })), n.online === false ? this.say("last known: {a}", { a: n.link.rad }) : `${n.link.rad}${k && !n.link.wired ? ` (${small(this.k._hass, k)})` : ""}`) : ""}${n.manual ? "" : dd("Clients", `${kl2.length}${bandTxt ? ` (${bandTxt})` : ""}`)}
      ${this.flowRow(this.say("Current traffic"), "own:" + id)}${total(n.flow) > total(n.traffic) ? this.flowRow(this.say("On the line to {a}", { a: x.nameLabel(n.parentEl) }), "line:" + id) : ""}${this.flowRow(this.say("Internet right now"), "internet:" + id)}${dd("Position", placeTxt)}</dl></div>
      ${n.online === false ? `<p class="varn">The node is not responding.</p>` : ""}`;
    if (customRow.length) h += `<h3 class="nh">Advice</h3><ul class="nleg">${customRow.map((a) => `<li>${esc(a.text)}. ${esc(a.action)} <span class="kat">${esc(this.say("Based on: {a}", { a: a.building }))}${t ? ` · ${esc(this.say("read {k}", { k: t }))}` : ""}</span></li>`).join("")}</ul>`;
    if (kl2.length) h += `<details open><summary>${esc(this.say("Clients ({n})", { n: kl2.length }))}</summary>${this.clientList(kl2, pl)}</details>`;
    if (!this.move) h += `<p class="sam natstatus" aria-live="polite"></p>`;
    if (m && m.userData.type !== "not" && n.online !== false) h += `<button type="button" class="alla" data-act="network" data-n="test" data-id="${esc(id)}">${esc(this.say("Try moving {a}", { a: n.nameLabel }))}</button>`;
    if (n.manual && !this.k._isLast("network", id) && !this.k._multiIds()) h += `<button type="button" class="alla" data-act="network" data-n="away" data-id="${esc(id)}">${esc(this.say("Remove {a}", { a: n.nameLabel }))}</button>`;
    h += WHOLE_THE_NETWORK;
    this.prepare(n.nameLabel); this.selected = id; this.overview = false; this.client = null; this.highlight();
    this.k._panel.innerHTML = h; this.k._panel.hidden = false;
    if (!silent) this.k._panel.querySelector(".x").focus({ preventScroll: true });
    this.k._drawNow();
  },

  coverToggle(turnedOn) {
    this.cover = !!turnedOn && this.turnedOn;
    if (!this.cover) { this.test = null; this.coverNr++; this.coverTakeAway(); this.el.cover.removeAttribute("aria-busy"); this.counts = null; this.draw(); }
    else this.coverTally();
    this.sync();
    if (this.overview || this.selected === "test" || (!this.selected && !this.client)) this.showOverview();
  },
  coverTakeAway() { if (this.coverGrp) { release(this.coverGrp); this.coverGrp = null; this.k._drawNow(); } },
  async coverNod(id, p, nr, fr) {
    const key = `${id}@${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`, c = this.coverCache.get(id);
    if (c && c.key === key) return c;
    const t = await WT.nodCover(this.k, this.coverGrid, p, async (pr) => { fr(pr); await new Promise((r) => setTimeout(r, 0)); return nr === this.coverNr && this.cover; });
    if (!t) return null;
    const out = Object.assign({ id, key }, t); this.coverCache.set(id, out); return out;
  },
  async coverTally() {
    if (!this.cover || !this.network) return;
    const k = this.k;
    if (!this.coverGrid || this.coverGrid.d !== k._data) { this.coverGrid = WT.gridLines(k); if (this.coverGrid) this.coverGrid.d = k._data; this.coverCache.clear(); this.coverRes = null; }
    if (!this.coverGrid) { this.coverNr++; this.coverRes = { error: "The house has no plot measurements – the coverage cannot be calculated." }; return this.coverShow(); }
    const noder = this.network.noder.filter((n) => n.online !== false && this.place(n.id));
    const job = noder.map((n) => [n.id, this.mesh.get(n.id).position.clone()]);
    if (this.test && this.mesh.get("test")) job.push(["test", this.mesh.get("test").position.clone()]);

    const mat = [];
    for (const n of noder) {
      const l = n.link, f = n.parentEl && this.place(n.parentEl) && this.mesh.get(n.parentEl);
      if (!l || l.wired || !f || !Array.isArray(l.measure)) continue;
      for (const m of l.measure) if (Number.isFinite(m.dbm)) mat.push({ p: this.mesh.get(n.id).position.clone(), q: f.position.clone(), band: m.band ? 1 : 0, dbm: m.dbm });
    }
    const cal = () => [...WT.scale(), ...WT.gain()].map((v) => v.toFixed(3)).join(), before = cal(); this.coverCal = WT.calibrate(k, mat);
    if (cal() !== before) this.coverCache.clear();
    const sig = JSON.stringify([cal(), ...job.map(([id, p]) => [id, p.x.toFixed(2), p.y.toFixed(2), p.z.toFixed(2)])]);
    if (this.counts != null && this.coverRun === sig) return;
    if (this.coverRes && this.coverRes.sig === sig) return this.coverShow();
    const nr = ++this.coverNr; this.coverRun = sig;
    if (!job.length) { this.counts = null; this.el.cover.removeAttribute("aria-busy"); this.coverRes = { sig, error: "No Wi-Fi node has a position in 3D yet. Turn on Move and drag the nodes in from the row in front of the house, so the coverage can be calculated." }; return this.coverShow(); }
    this.el.cover.setAttribute("aria-busy", "true"); this.counts = 0; this.coverStatus();
    const per = new Map();
    for (let i = 0; i < job.length; i++) {
      const t = await this.coverNod(job[i][0], job[i][1], nr, (pr) => { this.counts = (i + pr) / job.length; this.coverStatus(); });
      if (nr !== this.coverNr) return;
      if (!t) break;
      per.set(job[i][0], t);
    }
    this.el.cover.removeAttribute("aria-busy"); this.counts = null;
    if (!this.cover) return;
    this.coverRes = { sig, per, noder: noder.map((n) => n.id), away: this.network.noder.filter((n) => !noder.includes(n)).map((n) => n.nameLabel) };
    this.coverShow();
  },

  calText() {
    const K = this.coverCal; if (!K || !K.n) return this.say(", not calibrated (no measured wireless links between placed nodes)");
    const pc = (x) => `${Math.round(x * 100)} %`, db = (g) => this.say(Math.round(g) === 0 ? "transmission as the default" : g > 0 ? "transmission {n} dB stronger" : "transmission {n} dB weaker", { n: Math.abs(Math.round(g)) });
    return this.say(K.n === 1 ? ", calibrated against {n} measured link between the nodes (2.4 GHz: walls {a} of the base value, {b}; 5 GHz: walls {c}, {d}; the model misses the links by an average of {e} dB, {f} dB before calibration)" : ", calibrated against {n} measured links between the nodes (2.4 GHz: walls {a} of the base value, {b}; 5 GHz: walls {c}, {d}; the model misses the links by an average of {e} dB, {f} dB before calibration)", { n: K.n, a: pc(K.scale[0]), b: db(K.gain[0]), c: pc(K.scale[1]), d: db(K.gain[1]), e: Math.round(K.after), f: Math.round(K.before) });
  },
  coverStatus() {
    const el = this.k._panel && this.k._panel.querySelector(".tackpr");
    if (!el) return;
    if (this.counts == null) { el.textContent = ""; return; }
    const sp = el.querySelector("span");
    if (sp) sp.textContent = `${Math.round(this.counts * 100)} %`; else el.innerHTML = `Calculating coverage … <span aria-hidden="true">${Math.round(this.counts * 100)} %</span>`;
  },

  coverShow() {
    const R = this.coverRes; this.coverTakeAway();
    if (this.cover && R && R.per && this.k._scen) {
      const G = this.coverGrid, of = this.test && this.test.of;
      const itemList = (test) => [...R.per].filter(([id]) => (test ? id !== of : id !== "test")).map(([, t]) => t);
      R.now = WT.combine(G, itemList(false), this.band);
      R.including = this.test && R.per.has("test") ? WT.combine(G, itemList(true), this.band) : null;
      const v = R.including || R.now, g = new THREE.Group(), colour = CLS.map((x) => x[3]); g.name = "wifitackning";
      this.coverStorey = this.k._storey ?? null;
      for (const { y, on } of WT.layers(G, this.coverStorey)) {
        const tex = character(WT.canvas(G, v, on, colour)); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
        const geo = new THREE.PlaneGeometry(G.nx * G.step, G.nz * G.step); geo.rotateX(-Math.PI / 2);
        const m = decal(geo, tex);
        m.position.set(G.x0 + (G.nx * G.step) / 2, y, G.z0 + (G.nz * G.step) / 2); m.renderOrder = 6; g.add(m);
      }
      this.coverGrp = g; this.k._scen.add(g); this.k._drawNow();
    }
    const p = this.k._panel; if (!p || p.hidden) return;
    const current = p.getRootNode().activeElement, a = p.querySelector(".tackav"), indoor = a && current && a.contains(current) && current.dataset && current.dataset.n;
    const sel = indoor ? `[data-n="${current.dataset.n}"]` + (current.dataset.b != null ? `[data-b="${current.dataset.b}"]` : "") + (current.dataset.id ? `[data-id="${CSS.escape(current.dataset.id)}"]` : "") : null;
    if (a) a.outerHTML = this.coverSection();
    if (sel) { const nb = p.querySelector(".tackav " + sel) || p.querySelector(`.tackav [data-n="band"][data-b="${this.band}"]`); if (nb) nb.focus({ preventScroll: true }); }
    const b = p.querySelector(".provres"); if (b) { b.innerHTML = this.testResult(); const st = p.querySelector(".natstatus, .sam"); if (st) st.textContent = this.testCard(); }
  },
  coverSection() {
    const R = this.coverRes, G = this.coverGrid, bandT = this.band ? "5 GHz" : "2.4 GHz";
    let h = `<section class="tackav" aria-label="Coverage"><h3 class="nh">Coverage – estimate, not measured</h3>
      <div class="nband" role="group" aria-label="Band">${["2.4 GHz", "5 GHz"].map((t, i) => `<button type="button" data-act="network" data-n="band" data-b="${i}" aria-pressed="${this.band === i}">${this.band === i ? "✓ " : ""}${t}</button>`).join("")}</div>
      <p class="sam tackpr" aria-live="polite">${this.counts != null ? "Calculating coverage …" : ""}</p>`;
    if (R && R.error) h += `<p class="varn">${esc(R.error)}</p>`;
    else if (R && R.now) {
      const many = G.floors.length > 1, S = WT.sumUp(G, R.now), sv = S.room.filter((r) => r.kl > 0).slice(0, 5);
      h += `<p class="sam"><strong>${esc(this.say(G.flat ? "The home at {b}: {n} % good · {m} % medium · {w} % weak." : "The house at {b}: {n} % good · {m} % medium · {w} % weak.", { b: bandT, n: S.indoor[0], m: S.indoor[1], w: S.indoor[2] }))}</strong>${G.flat ? "" : ` ${esc(this.say("The plot: {n} % good · {m} % medium · {w} % weak.", { n: S.outdoor[0], m: S.outdoor[1], w: S.outdoor[2] }))}`}</p>`;
      if (many) h += `<p class="sam">${esc(this.say("The figures count all floors. The picture shows {a}.", { a: this.floorName(this.k._storey ?? G.ground ?? G.floors[0].storey) }))}</p>`;
      h += sv.length ? `<p class="sam">Weakest indoors:</p><ul class="nlista">${sv.map((r) => `<li><button type="button" class="ovpost" data-act="network" data-n="room" data-id="${esc(r.room.id)}">${esc(this.roomName(r.room))}<span class="kat">${esc(this.say("{q} – about {n} dBm", { q: this.say(CLS[r.kl][2]), n: Math.round(r.including) }))}</span></button></li>`).join("")}</ul>` : `<p class="sam">${esc(this.say("All rooms have good coverage at {b}.", { b: bandT }))}</p>`;
      h += `<p class="sam">${esc([this.say("On the floor: dot = good (at least {n} dBm), plain = medium, cross = weak or none (under {m} dBm).", { n: WT.LIMIT[0], m: WT.LIMIT[1] }), this.say(many ? (R.noder.length === 1 ? "Calculated from {n} node position in 3D and what the walls and floors dampen{a}." : "Calculated from {n} node positions in 3D and what the walls and floors dampen{a}.") : R.noder.length === 1 ? "Calculated from {n} node position in 3D and the walls' attenuation{a}." : "Calculated from {n} node positions in 3D and the walls' attenuation{a}.", { n: R.noder.length, a: this.calText() + (R.away.length ? this.say("; not counted (offline or without a location): {a}", { a: R.away.join(", ") }) : "") }), this.say("Furniture, people, interference and antenna direction are not counted, so reality can differ a lot. The advice under To do is based only on measured data.")].join(" "))}</p>`;
    }
    return h + `<button type="button" class="alla" data-act="network" data-n="test">Try a new node here</button></section>`;
  },


  testMesh() {
    const n = this.test.of && this.network.noder.find((q) => q.id === this.test.of), part = new THREE.Group(); part.position.copy(this.test.p);
    const icon = sprite(this.icon(n || { roll: "nod" }), { opacity: 0.6 });
    icon.renderOrder = 24; icon.userData.px = 36; part.add(icon);
    part.add(nameSign([this.say("Test: {a}", { a: this.test.nameLabel })], { id: "test", r: 18, must: true, rank: RANK.chosen }, "#efe4d0"));
    part.userData = { nod: "test", type: "saved", icon, radius: 22 }; this.mesh.set("test", part);
    return part;
  },
  testStart(of) {
    const m = of && this.mesh.get(of), n = of && this.network.noder.find((q) => q.id === of), t = this.k._controls.target;
    const p = m ? m.position.clone().add(new THREE.Vector3(1.5, 0, 0)) : new THREE.Vector3(t.x, this.standsAt(t.x, t.z), t.z);
    this.testClear(); this.test = { of: m ? of : null, nameLabel: n ? n.nameLabel : this.say("New node"), p };
    this.cover = true; this.sync(); this.draw(); this.showTest();
  },
  showTest() {
    const P = this.test; if (!P) return this.showOverview();
    let h = `${phHtml(esc(this.say("Test: {a}", { a: P.nameLabel })))}
      ${this.k._finHtml("network", "test", "Move the test node", 'data-act="network" data-n="step"', "")}${this.floorChoice("test")}
      <div class="vx provres">${this.testResult()}</div>
      <p class="sam">${[this.say("Drag the semi-transparent node labelled \"Test\", or use the arrows. The coverage is recalculated when you release."), P.of ? this.say("The real node stays put until you save.") : "", this.say("Estimate, not measured.")].filter(Boolean).join(" ")}</p>`;
    if (P.of) h += `<button type="button" class="alla" data-act="network" data-n="provspara">I have moved it here – save the place</button>`;
    h += `<button type="button" class="alla" data-act="network" data-n="provslut">End test</button>`;
    this.prepare(this.say("Test: {a}", { a: P.nameLabel }), true); this.selected = "test"; this.overview = false; this.client = null;
    this.k._panel.innerHTML = h; this.k._panel.hidden = false;
    this.k._panel.querySelector(".x").focus({ preventScroll: true });
    this.k._drawNow();
  },
  testResult() {
    const R = this.coverRes, P = this.test; if (!P) return "";
    if (!R || !R.including) return `<p class="sam">Calculating …</p>`;
    const G = this.coverGrid, A = WT.sumUp(G, R.now), B = WT.sumUp(G, R.including), bandT = this.band ? "5 GHz" : "2.4 GHz";
    const nowRoom = new Map(A.room.map((r) => [r.room.id, r])), changeOf = B.room.map((r) => [nowRoom.get(r.room.id), r]).filter(([a, b]) => a && a.kl !== b.kl);
    const n = P.of && this.network.noder.find((q) => q.id === P.of), far = n ? n.parentEl : (this.network.noder.find((q) => q.roll === "main") || {}).id;
    const fm = far && this.mesh.get(far), gm = this.mesh.get("test"), L = fm && gm ? WT.link(this.k, gm.position, fm.position) : null;
    const lk = (v) => this.say("{q} (about {n} dBm)", { q: small(this.k._hass, CLS[WT.clsDbm(v)]), n: Math.round(v) }), change = (a, b) => esc(this.say("now {n} % → with the test {m} %", { n: a, m: b }));
    let h = `<dl><dt>${esc(this.say("Good indoor coverage ({b})", { b: bandT }))}</dt><dd>${change(A.indoor[0], B.indoor[0])}</dd><dt>Weak indoor coverage</dt><dd>${change(A.indoor[2], B.indoor[2])}</dd>${G.flat ? "" : `<dt>Good outdoor coverage</dt><dd>${change(A.outdoor[0], B.outdoor[0])}</dd>`}`;
    if (fm) h += `<dt>${esc(this.say("Link to {a} (estimated)", { a: this.help().nameLabel(far) }))}</dt><dd>${L ? esc(`2.4 GHz ${lk(L[0])} · 5 GHz ${lk(L[1])}`) : esc(this.say("out of range"))}${n && n.link ? ` · ${esc(this.say("measured today: {a}", { a: n.link.rad }))}` : ""}</dd>`;
    h += `</dl>`;
    h += changeOf.length ? `<ul class="nleg">${changeOf.map(([a, b]) => `<li>${esc(this.say(b.kl < a.kl ? "{a}: {b} → {c} (better)" : "{a}: {b} → {c} (worse)", { a: this.roomName(b.room), b: small(this.k._hass, CLS[a.kl]), c: small(this.k._hass, CLS[b.kl]) }))}</li>`).join("")}</ul>` : `<p class="sam">${esc(this.say("No room changes class at {b}.", { b: bandT }))}</p>`;
    return h;
  },
  testCard() { const R = this.coverRes; if (!R || !R.including) return ""; const A = WT.sumUp(this.coverGrid, R.now), B = WT.sumUp(this.coverGrid, R.including); return this.say(this.coverGrid.flat ? "Calculated: the home {n} % good with the test, {m} % now." : "Calculated: the house {n} % good with the test, {m} % now.", { n: B.indoor[0], m: A.indoor[0] }); },
  async testSave() {
    const P = this.test, m = P && P.of && this.mesh.get(P.of), g = this.mesh.get("test"); if (!m || !g) return; if (this.k._isLast("network", P.of)) return this.status("The mode is locked. Unlock to change.");
    const of = P.of, previously = [m.position.x, m.position.y, m.position.z, m.userData.type], before = this.k._undoPos("network", of); this.k._saverForget(["test", of], ["network"]);
    m.position.copy(g.position); m.userData.type = "saved";
    if (!(await this.save(of))) { [m.position.x, m.position.y, m.position.z, m.userData.type] = previously; this.drawLinks(); this.k._drawNow(); return; }
    this.testClear(); this.k._undoNote("network", of, before);
    this.test = null; this.draw(); this.show(of); this.status("Saved.");
  },
  testEnd() { this.testClear(); const of = this.test && this.test.of; this.test = null; this.k._saverForget(["test"], ["network"]); this.draw(); if (of) this.show(of); else this.showOverview(true); },

  panelClick(b) {
    const n = b.dataset.n;
    if (n.startsWith("till-")) return swapNetwork(this.k, n.slice(5));
    if (n === "step") return this.step(b.dataset.d);
    if (n === "band") { this.band = +b.dataset.b; return this.coverShow(); }
    if (n === "room") { const r = (this.k._data.room || []).find((q) => q.id === b.dataset.id); return r && this.toRoom(r); }
    if (n === "nodefloor") return this.toFloor(+b.dataset.s);
    if (n === "test") return this.testStart(b.dataset.id || null);
    if (n === "provspara") return this.testSave();
    if (n === "provslut") return this.testEnd();
    if (n === "fresh") return this.newNod();
    if (n === "away") return this.takeAway(b.dataset.id);
    if (n === "oversikt") return this.showOverview(true);
    if (n === "meshread") return this.meshRead(true);
    if (n === "klient") { const c = this.network && this.network.clients[+b.dataset.i]; return c && this.showClient(c.mac); }
    if (n.startsWith("show-")) { this.only.setNodes(n === "show-nodes"); return this.keepDrawn(b); }
    if (n === "unkeep") { this.only.toggle(b.dataset.id); return this.keepDrawn(b); }
    if (n === "keep") { const c = this.network && this.network.clients[+b.dataset.i]; if (c) { this.only.toggle(c.mac, c.nameLabel); this.keepDrawn(b); } return; }
    if (n === "flygk") { const c = this.placed().find((p) => p.mac === this.client); return c && this.k._flyTo && this.k._flyTo(c.p.x, c.p.z, 7); }
    if (n === "nod" && b.dataset.id) { const m = this.mesh.get(b.dataset.id); if (m && this.k._flyTo) this.k._flyTo(m.position.x, m.position.z, 9); return this.show(b.dataset.id); }
  },
  /** The picture and the panel after a change of what is shown. The place in the panel, what is open in it and the focus stay. */
  keepDrawn(b) {
    const P = this.k._panel, open = () => [...P.querySelectorAll("details")], was = open().map((d) => d.open), key = b.dataset.key, box = P.closest(".sgark-inre") || P, y = box.scrollTop;
    this.highlight();
    if (this.client) this.showClient(this.client, true); else if (this.selected) this.show(this.selected, true); else this.showOverview();
    open().forEach((d, i) => { if (was.length > i) d.open = was[i]; }); box.scrollTop = y;
    const f = P.querySelector(`[data-key="${CSS.escape(key)}"]`) || P.querySelector('[data-key="show-all"]'); if (f) f.focus({ preventScroll: true });
    this.k._drawNow();
  },
  closed() { this.selected = null; this.overview = false; this.client = null; if (this.test) { this.testClear(); this.test = null; this.draw(); } else this.highlight(); },

  clientList(itemList, pl, withNod) {
    const N = this.network, x = this.help(), live = () => this.k._hassLive || this.k._hass, h = live(); if (h && h.states) mount(this.k.shadowRoot, live);
    const face = (c) => (h && h.states && h.states[c.ent] && isTracked(c.ent) ? pictureHtml(h, c.ent, { name: c.nameLabel, size: 28, beside: true }) + " " : "");
    const i = (c) => N.clients.indexOf(c);
    return `<ul class="nlista">${itemList.slice().sort((a, b) => byName(a.nameLabel, b.nameLabel)).map((c) => `<li class="nkeep"><button type="button" class="ovpost" data-act="network" data-n="klient" data-i="${i(c)}">${face(c)}${esc(c.nameLabel)}<span class="kat">${withNod && !N.withoutAp ? `${esc(this.say("via {a}", { a: x.nameLabel(c.nod) }))} · ` : ""}${esc(this.say(BAND[c.band] || "unknown band"))}${pl.has(c.mac) ? " · " + esc(this.say("visible in 3D")) : ""}</span></button>${keepButton(this.only, c, i(c), (a, v) => this.say(a, v))}</li>`).join("")}</ul>`;
  },

  showClient(mac, silent) {
    const N = this.network, c = N && N.clients.find((q) => q.mac === mac);
    if (!c) { if (!silent) return; this.client = null; return this.showOverview(); }
    const x = this.help(), t = this.last(), p = this.placed().find((q) => q.mac === mac), nod = N.noder.find((n) => n.id === c.nod);
    const dd = (k, v) => (v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : "");
    let h = `${phHtml(esc(c.nameLabel))}
      <div class="vx"><dl>${dd("Status", "Online – connected now")}${dd("Goes via", N.withoutAp ? say(this.k._hass, "not reported by the router") : x.nameLabel(c.nod) + (nod && nod.online === false ? " " + this.say("(the node is not responding)") : ""))}${dd("Band", this.say(BAND[c.band] || "unknown band"))}
      ${c.signal ? dd("Signal", `${c.signal}${c.quality != null ? " (" + small(this.k._hass, cls(c.quality)) + ")" : ""}`) : ""}
      ${this.flowRow(this.say("Current traffic"), "client:" + mac)}${dd("Position", p ? this.say("Visible in 3D ({a})", { a: p.device }) : "None – dot at the node (not linked to a placed device in Home Assistant)")}</dl></div>
      <p class="sam">${c.signal ? "" : esc(this.say("Signal strength for this client is not shown: {a} reports none.", { a: N.sourceName || N.source }))}${t ? " " + esc(this.say("Read {k}.", { k: t })) : ""}</p>`;
    if (p) h += `<button type="button" class="alla" data-act="network" data-n="flygk">Show in 3D</button>`;
    h += `<button type="button" class="alla nalways" data-act="network" data-n="keep" data-i="${N.clients.indexOf(c)}" data-key="keep" aria-pressed="${this.only.kept(mac)}">Always show in 3D</button>`;
    if (nod) h += `<button type="button" class="alla" data-act="network" data-n="nod" data-id="${esc(nod.id)}">${esc(this.say("Show {a}", { a: nod.nameLabel }))}</button>`;
    h += WHOLE_THE_NETWORK;
    this.prepare(c.nameLabel); this.selected = null; this.overview = false; this.client = mac; this.highlight();
    this.k._panel.innerHTML = h; this.k._panel.hidden = false;
    if (!silent) this.k._panel.querySelector(".x").focus({ preventScroll: true });
    this.k._drawNow();
  },
};





const ZB_MAP = "sg_zigbee_natt";
export function zigbeeNetwork(card, rotation) {
  return {
    say(s, v) { return say(this.k._hass, s, v); },
    k: card, rotation, turnedOn: false, mapData: null, network: null, group: null,
    admin() { return this.k.isAdmin(); },
    button() { return this.rotation.querySelector('.natval [data-nat="zigbee"]'); },
    sync() { if (this.k._networkLayer) this.k._networkLayer.sync(); },
    stop() { this.toggle(false, true); },

    extra() { return this.turnedOn && this.admin() ? [{ id: COORD, nameLabel: "Coordinator (Zigbee adapter)", ent: null, area: (this.k._sourceObj && this.k._sourceObj.coordinatorArea) || null, of: false, modelRef: null, boat: null, coord: true }] : []; },

    zigbeeMode(turnedOn) { if (!turnedOn && this.turnedOn) this.toggle(false, true); else this.sync(); },

    async toggle(turnedOn, silent, o = {}) {
      if (turnedOn && !this.admin()) return;
      if (turnedOn) await loadPanel(this.k);
      if (turnedOn && this.k._mode) this.k._mode.opens("nat-zigbee");
      if (turnedOn && !this.turnedOn) this.since = performance.now();
      this.turnedOn = !!turnedOn; this.sync();
      if (!this.turnedOn) {
        if (this.group) { release(this.group); this.group = null; }
        if (this.k._networkPanel && this.k._panel) this.k._closePanel(false);
        if (this.k._zbOn && this.k._fn && !this.k._fn.active("zigbee")) await this.k._zigbee(false);
        else if (!silent && this.k._zbOn) await this.k._zigbee(true);
        this.k._networkPanel = false; this.k._drawNow(); return;
      }
      if (this.k._displayMode !== 1 && this.k._assignDisplayMode) this.k._assignDisplayMode(1, !this.k._withoutMotion());
      if (!this.k._zbOn) await this.k._zigbee(true);
      try { if (!this.mapData) this.mapData = await this.k._readOut(ZB_MAP); this.errorText = ""; } catch (e) { console.warn("sg-hus-3d: saved network map", e); this.errorText = "The saved network map could not be read."; }
      if (!this.turnedOn) return;
      await this.k._zigbee(true);
      this.draw(); this.showPanel();
      if (!this.mapData && !o.withoutRetrieval) this.retrieve();
    },


    async retrieve() {
      if (this.retrieving || !this.admin()) return;
      const b = this.button();
      this.retrieving = true; this.errorText = ""; if (b) b.setAttribute("aria-busy", "true"); this.showPanel();
      try {
        const source = await this.k._source();
        if (!source.networkMap) throw new Error("The source has no network map");
        this.mapData = compress(await source.networkMap());
        try { await this.k._writeTo(ZB_MAP, this.mapData); } catch (e) { console.warn("sg-hus-3d: could not save the network map", e); }
      } catch (e) {
        console.warn("sg-hus-3d: the network map", e);
        this.errorText = /tid/i.test(e.message) ? "Zigbee2MQTT did not answer within 3 minutes." : this.say("Could not fetch the map from Zigbee2MQTT ({a}).", { a: why(e) });
      }
      this.retrieving = false; if (b) b.setAttribute("aria-busy", "false");
      if (this.turnedOn) { this.draw(); this.showPanel(); }
    },

    build() { this.network = ADAPTERS.zigbee2mqtt(this.mapData, this.k._hass); return this.network; },
    nameLabel(l, side) { const id = side ? l.kb : l.ka, d = id && this.k._zbData && this.k._zbData[id]; return d ? d.nameLabel : ((this.mapData.noder[side ? l.b : l.a] || [, side ? l.b : l.a])[1]); },


    subset() {
      const N = this.network, mesh = this.k._zbMesh || new Map(), per = {}, type = {};
      for (const n of N.noder) type[n.ieee] = n.roll;
      for (const l of N.linkList) for (const [x, y] of [[l.a, l.b], [l.b, l.a]]) (per[x] ||= []).push({ l, neighbour: y });
      const chosen = new Set(), router = (g) => type[g] && type[g] !== "end";

      const selected = this.focusId && N.noder.find((n) => n.id === this.focusId);
      if (selected) for (const x of per[selected.ieee] || []) chosen.add(x.l);
      const rotation = N.noder.find((n) => n.roll === "main"); this.direction = new Map();
      if (!selected && !this.allLinks && rotation) {
        const bestOf = { [rotation.ieee]: [Infinity, 0, null] }, done = new Set();
        for (;;) {
          let u = null; for (const i in bestOf) if (!done.has(i) && (u === null || bestOf[i][0] > bestOf[u][0] || (bestOf[i][0] === bestOf[u][0] && bestOf[i][1] < bestOf[u][1]))) u = i;
          if (u === null) break;
          done.add(u); if (bestOf[u][2]) { const l = bestOf[u][2]; chosen.add(l); this.direction.set(l, l.a === u ? l.a : l.b); }
          if (type[u] === "end") continue;
          for (const x of per[u] || []) {
            if (done.has(x.neighbour) || !type[x.neighbour]) continue;
            const q = Math.min(bestOf[u][0], x.l.lqi), h = bestOf[u][1] + 1, g = bestOf[x.neighbour];
            if (!g || q > g[0] || (q === g[0] && h < g[1])) bestOf[x.neighbour] = [q, h, x.l];
          }
        }
        for (const [ieee, ls] of Object.entries(per)) if (type[ieee] && !done.has(ieee) && ls.length) chosen.add(ls.slice().sort((a, b) => b.l.lqi - a.l.lqi)[0].l);
      } else if (!selected) for (const [ieee, ls] of Object.entries(per)) {
        if (!type[ieee]) continue;
        let v;
        if (type[ieee] === "end") { const f = ls.find((x) => (x.l.rel === 1 && x.l.b === ieee) || (x.l.rel === 2 && x.l.a === ieee)); v = f ? [f] : ls.filter((x) => router(x.neighbour)).sort((a, b) => b.l.lqi - a.l.lqi).slice(0, 1); }
        else v = ls.filter((x) => router(x.neighbour)).sort((a, b) => b.l.lqi - a.l.lqi).slice(0, 2);
        for (const x of v) chosen.add(x.l);
      }
      const out = []; let without = 0;
      for (const l of chosen) { const a = mesh.get(l.ka), b = mesh.get(l.kb); if (a && b) out.push({ l, a, b }); else without++; }
      return { out, without };
    },

    draw() {
      if (this.group) { release(this.group); this.group = null; }
      this.focusId = this.k._zbSelected || null;
      if (!this.turnedOn || !this.mapData || !this.k._scen || !this.k._zbMesh) { this.k._drawNow(); return; }
      this.build();
      const g = new THREE.Group(), lines = []; g.name = "zigbee_natt"; this.ver = (this.ver || 0) + 1;
      const { out, without } = this.subset();
      this.weakOnes = [];
      for (const x of out) {
        const A = x.a.position, B = x.b.position, k = cls(x.l.quality);
        if (A.distanceTo(B) < 0.05) continue;
        lines.push(linkLine(A, B, linkStyle(k)));
        if (k[1] !== "svag") continue;
        const middle = arcPoint(A, B, 0.5), sp = nameSign([`LQI ${x.l.card}`], { id: "link:" + x.l.a + x.l.b, r: 6, rank: RANK.weak, middle: true }, k[3]); sp.renderOrder = 23; sp.position.copy(middle); g.add(sp);
        this.weakOnes.push({ x, middle });
      }
      if (lines.length) g.add(linkMesh(lines, 19.6, this.k));
      for (const [id, part] of this.k._zbMesh) {   // the same names as in the other networks: the adapter, the chosen one and the ones that do not respond
        const d = this.k._zbData[id], off = !!d.of, main = id === COORD; if (!off && !main && id !== this.focusId) continue;
        const sign = nameSign(off ? [d.nameLabel, this.say("Offline")] : [d.nameLabel], { id, r: 18, must: off, rank: off ? RANK.gone : RANK.main }, off ? "#ff7d5c" : "#ffffff");
        sign.position.copy(part.position); g.add(sign);
      }
      const networkNoder = [], pulses = [], sett = new Set();
      for (const x of out) {
        for (const [m, id] of [[x.a, x.l.ka], [x.b, x.l.kb]]) if (!sett.has(id)) { sett.add(id); networkNoder.push({ p: m.position, large: id === COORD }); }
        const [from, to] = this.direction.get(x.l) === x.l.b ? [x.b, x.a] : [x.a, x.b];
        if (this.direction.has(x.l)) pulses.push((t) => arcPoint(from.position, to.position, t));
      }
      networkScen(this.k, g, networkNoder, pulses, this.since);
      this.count = { drawn: out.length, without, weakOnes: this.weakOnes.length, alla: this.network.linkList.length };
      this.group = g; this.k._scen.add(g); this.k._drawNow();
    },

    scale() { if (this.turnedOn && this.group && this.focusId !== (this.k._zbSelected || null)) this.draw(); scaleGroup(this.group, this.k);
      if (this.group) settle(this.k, this, [this.group], [...this.k._zbMesh].map(([id, m]) => ({ id, p: m.position, r: 13 })), this.focusId, this.ver); },
    redraw() { if (this.turnedOn) this.draw(); },
    time() { const t = this.mapData && new Date(this.mapData.t); return t ? `${weekday(this.k._hass, t)} ${hhmm(this.k._hass, t)}` : ""; },


    showPanel() {
      const k = this.k;
      if (!this.turnedOn || (k._zbSelected && !k._networkPanel)) return;
      const a = this.count, weakOnes = (this.weakOnes || []).slice().sort((p, q) => p.x.l.lqi - q.x.l.lqi);
      let h = `${phHtml("The Zigbee network")}${networkChoiceHtml(k, "znat", "zigbee")}`;
      if (this.mapData && a) h += `<p class="sam"><strong>${zigbeeHeadline(a.weakOnes, k._hass)}</strong></p>`;
      if (this.retrieving) h += `<p class="sam" role="status">${esc(this.say("Fetching the network map from Zigbee2MQTT – it takes about a minute."))}${this.mapData ? " " + esc(this.say("The previous one is shown until then.")) : ""}</p>`;
      if (this.errorText) h += `<p class="varn" role="alert">${esc(this.errorText)}</p>`;
      if (this.mapData && a) {
        h += `<p class="sam">${esc(this.say("Map from {k}", { k: this.time() }))} · ${esc(this.say(a.drawn === 1 ? "{n} link shown" : "{n} links shown", { n: a.drawn }))} · <strong>${esc(this.say("{n} weak", { n: a.weakOnes }))}</strong>${a.without ? ` · ${esc(this.say(a.without === 1 ? "{n} link hidden because devices have no location" : "{n} links hidden because devices have no location", { n: a.without }))}` : ""}.</p>
        ${legend([" (LQI 120+)", " (60–119)", this.say(" (under 60)")], false, this.say(", with number"), k._hass)}
        <p class="sam">${esc(this.say(this.allLinks ? "Each device shows its parent; routers show their two strongest links." : "Each device shows its strongest route to the coordinator."))} ${esc(this.say("Tap a device to see only its links. LQI is a snapshot."))}</p>
        <button type="button" class="alla" data-act="znat" data-n="alla" data-key="znalla" aria-pressed="${!!this.allLinks}">Show more links</button>`;
        if (weakOnes.length) h += `<h3 class="nh">Weak links</h3><ul class="nlista">${weakOnes.slice(0, 12).map((s, i) => `<li><button type="button" class="ovpost" data-act="znat" data-n="${i}">${esc(this.nameLabel(s.x.l, 0))} – ${esc(this.nameLabel(s.x.l, 1))}<span class="kat">${esc(this.say("LQI {n}", { n: s.x.l.lqi }))}</span></button></li>`).join("")}</ul>`;
        this.weakList = weakOnes;
      } else if (!this.retrieving && !this.errorText) h += `<p class="sam">No network map fetched yet.</p>`;
      h += `<button type="button" class="alla" data-act="znat" data-n="retrieve" data-key="znh"${this.retrieving ? ' aria-busy="true" disabled' : ""}>${this.retrieving ? "Fetching …" : "Fetch new map (≈ 1 min)"}</button>`;
      const focus = k.shadowRoot.activeElement && k._panel.contains(k.shadowRoot.activeElement) ? k.shadowRoot.activeElement.dataset.key : null;
      k._selected = null; k._plantSelected = null; k._zbSelected = null; k._lampSelected = null; k._networkPanel = true;
      if (k._networkLayer) k._networkLayer.closed();
      k._panel.setAttribute("aria-label", "The Zigbee network"); k._panel.innerHTML = h; k._panel.hidden = false;
      const f = focus && k._panel.querySelector(`[data-key="${focus}"]`);
      if (f && !f.disabled) f.focus({ preventScroll: true });
      k._drawNow();
    },
    panelClick(b) {
      if (b.dataset.n === "retrieve") return this.retrieve();
      if (b.dataset.n === "alla") { this.allLinks = !this.allLinks; this.draw(); return this.showPanel(); }
      if (b.dataset.n.startsWith("till-")) return swapNetwork(this.k, b.dataset.n.slice(5));
      const s = this.weakList && this.weakList[+b.dataset.n];
      if (s) this.k._flyTo(s.middle.x, s.middle.z, 9);
    },


    panelRows(id) {
      if (!this.turnedOn || !this.mapData) return "";
      const N = this.network || this.build(), nod = N.noder.find((n) => n.id === id);
      if (!nod) return `<p class="sam">${esc(this.say("The device is not in the network map from {k}.", { k: this.time() }))}</p>`;
      const l = N.linkList.filter((p) => p.a === nod.ieee || p.b === nod.ieee).sort((p, q) => q.lqi - p.lqi);
      if (!l.length) return `<p class="sam">${esc(this.say(nod.online === false ? "No links in the map from {k} – the device did not respond to the scan." : "No links in the map from {k}.", { k: this.time() }))}</p>`;
      const isIt = (p) => p.a === nod.ieee, roll = (p) => (p.rel === 1 && !isIt(p)) || (p.rel === 2 && isIt(p)) ? "parent" : (p.rel === 1 && isIt(p)) || (p.rel === 2 && !isIt(p)) ? "child" : "neighbour";
      const rows = l.slice(0, 8).map((p) => { const k = cls(p.quality); return `<li><span class="nl nl-${k[1]}" aria-hidden="true"></span>${esc(this.nameLabel(p, isIt(p) ? 1 : 0))} <span class="kat">${esc(this.say("{a} · LQI {n} ({b})", { a: this.say(roll(p)), n: p.lqi, b: small(this.k._hass, k) }))}</span></li>`; }).join("");
      return `<h3 class="nh">${esc(this.say("Links (map from {k})", { k: this.time() }))}</h3><ul class="nleg">${rows}</ul>${l.length > 8 ? `<p class="sam">${esc(this.say("+ {n} more.", { n: l.length - 8 }))}</p>` : ""}`;
    },
  };
}
