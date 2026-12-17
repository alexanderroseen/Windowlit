import { icon, phHtml } from "./ikoner.js";   // PR3-14: ✕ som ikon
// Nätlagret (PLAN-WIFI): ett gemensamt lager för hemmets nät, med adaptrar. Bara admin, bara läsning – inget skrivs till routern.
// Adaptern lämnar en gemensam datamodell (nedan) och är det enda stället som känner till källans attribut. Ritning, klassning,
// paneler och råd är desamma för alla nät. Wi-Fi via Deco (tplink_deco) är första adaptern, `manuell` (accesspunkter lagda för hand)
// fungerar för alla. Zigbee-nätet (Z2M:s nätverkskarta, adapter zigbee2mqtt) använder samma klassning, länkritning, skalning och legend
// (PLAN-WIFI bygg-ordning 3); dess noder är Zigbee-enheternas egna symboler (kortets Zigbee-lager), platserna kvar i sg_zigbee_pos
// som delas med 2D-kartan. Båda näten nås från knappen "Nät".
//
//   nat = { typ: "wifi", kalla: "tplink_deco" | "manuell", last: ms, fakta: { gast, iot },
//     noder: [{ id: MAC (stabilt), roll: "huvud" | "nod", namn, rattNamn, modell, fw, online, ent, foralder: id | null,
//               lank: { kval: 0..1 | null, rad: råtext, kort: text i 3D, tradad, band: [...],
//                       matt: [{ band: 0 (2,4) | 1 (5), dbm }] – uppmätt länknivå i dBm, valfri; kalibrerar täckningen } | null, trafik: { ner, upp } }],
//     klienter: [{ namn, nod, band, mac, ner, upp }] }   // klientlistan sparas aldrig och exporteras aldrig
//
// Platser: frontend-lagringen sg_nat_pos = { "<id>": [x, y, z], _manuell: [{ id, namn }] } (i HUS_NYCKLAR → följer med tvillingfilen).
// Startplatser per hus: hus.json → nat.start (nyckel = MAC). Annars rummet enheten hör till, annars på rad framför huset.
import { esc, THREE, release, kl, textSign, character, sprite, cloth, decal } from "../oversikt.js";
import { alternating } from "./redigera.js";
import * as WT from "./wifitack.js";
import { networkScen } from "./natvisual.js";
const loadPanel = (k) => import("./natpanel.js").then((m) => m.networkPanel(k));   // NET-4: hämtas först när ett nät visas
import { readableName } from "./natadapter-bas.js";
import UNIFI from "./natadapter-unifi.js";
import OMADA from "./natadapter-omada.js";
import FRITZ from "./natadapter-fritz.js";
import OPENWRT from "./natadapter-openwrt.js";
const WHOLE_THE_NETWORK = `<button type="button" class="alla" data-act="network" data-n="oversikt" data-key="natov">Hela Wi-Fi-nätet</button>`;

// ---------- gemensamt för alla nät ----------
// samma tre klasser och färger som Zigbee-nätet: [gräns (0..1), id, namn, färg, tjocklek i m]
// skylten över en nod (N13-7e: fanns i två kopior)
const signOn = (sign, part) => { sign.renderOrder = 24; sign.center.set(0.5, 1.15); sign.userData.px = 150; sign.userData.form = sign.scale.y / sign.scale.x; part.add(sign); };
/** PRODUKT-I39: läget i en mening överst i nätpanelerna */
export const wifiHeadline = (todo, history, manual) => todo ? `${todo === 1 ? "En sak" : todo + " saker"} att göra i nätet.` : history ? "Inga råd för den tiden." : manual ? "Nätet är inlagt för hand – läget mäts inte." : "Nätet ser bra ut.";
export const zigbeeHeadline = (weak) => weak ? `${weak === 1 ? "En svag länk" : weak + " svaga länkar"} i Zigbee-nätet.` : "Alla Zigbee-länkar är bra.";
export const CLS = [[0.99, "bra", "Bra", "#46d2ff", 0.014], [0.5, "average", "Medel", "#ffd166", 0.02], [0, "svag", "Svag", "#ff5a4a", 0.018]];
export const cls = (q) => CLS.find((k) => q >= k[0]);
const [DOT, DOT_EDGE] = ["#ffffff", "#14171f"];   // klientprickar
const CABLE = [0, "kabel", "Kabel", "#c9d2ea", 0.034];
const POS = "sg_nat_pos", OLD = 5 * 60e3;
const CHOICE = "sg_nat_val";   // senast valda nätet på den här webbläsaren
const saveChoice = (v) => { try { localStorage.setItem(CHOICE, v); } catch (e) { /* privat läge */ } };
const latestChoice = () => { try { return localStorage.getItem(CHOICE) === "wifi" ? "wifi" : "zigbee"; } catch (e) { return "zigbee"; } };
const macN = (m) => String(m || "").toLowerCase().replace(/-/g, ":");
const clean = (t) => String(t == null ? "" : t).replace(/[\u0000-\u001f\u007f]/g, "").trim();
const number = (v) => (v == null || v === "" || isNaN(Number(v)) ? null : Number(v));
const GENERIC = /^(iot_device_|device_|wlan\d|espressif|esp_|android|phone_|xiaomi$)/i;
const BAND = { band2_4: "2,4 GHz", band5: "5 GHz", band6: "6 GHz", wired: "kabel" };

// NET-2: länkarna är bågar (höjden följer längden), så att de skiljs åt i 3D
export function arcPoint(a, b, t) {
  const p = new THREE.Vector3().lerpVectors(a, b, t), h = Math.min(1.8, 0.18 * a.distanceTo(b) + 0.15);
  p.y += 4 * h * t * (1 - t); return p;
}
// en länk mellan a och b i klassen k: heldragen, eller streckad när svag (formen bär klassen, inte bara färgen)
export function linkMat() {
  const mat = {};
  for (const k of CLS.concat([CABLE])) mat[k[1]] = new THREE.MeshBasicMaterial({ color: k[3], transparent: true, opacity: k[1] === "svag" ? 0.95 : 0.85, depthTest: false, depthWrite: false, toneMapped: false });
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true); cyl.translate(0, 0.5, 0); cyl.rotateX(Math.PI / 2);   // längs +z, 0..1
  for (const k of CLS.concat([CABLE])) mat["g-" + k[1]] = new THREE.MeshBasicMaterial({ color: k[3], transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false });
  return { mat, cyl };
}
export function drawLink(g, M, a, b, k, order = 22.5) {
  const band = (p, q) => {
    const m = new THREE.Mesh(M.cyl, M.mat[k[1]]); m.renderOrder = order; m.position.copy(p); m.lookAt(q); m.scale.set(k[4], k[4], p.distanceTo(q));
    m.userData.px = k[1] === "bra" ? 2.2 : k[1] === "average" ? 3.2 : 3; m.userData.middle = new THREE.Vector3().lerpVectors(p, q, 0.5); m.userData.base = k[4]; g.add(m);   // minsta bredd i bildpunkter
    const o = new THREE.Mesh(M.cyl, M.mat["g-" + k[1]]); o.renderOrder = order - 0.05; o.position.copy(p); o.quaternion.copy(m.quaternion); o.scale.set(k[4] * 3.5, k[4] * 3.5, m.scale.z);
    Object.assign(o.userData, { px: m.userData.px * 3.5, middle: m.userData.middle, base: k[4] * 3.5 }); g.add(o);   // sken runt länken
  };
  const d = a.distanceTo(b), weak = k[1] === "svag", n = weak ? Math.max(5, Math.floor(d / 0.32) | 1) : Math.max(6, Math.min(16, Math.ceil(d / 0.5)));
  for (let i = 0; i < n; i += weak ? 2 : 1) band(arcPoint(a, b, i / n), arcPoint(a, b, Math.min(1, (i + 1) / n)));
}
// NET-1: välj nät direkt i nätpanelen (samma val i båda)
export function networkChoiceHtml(k, act, now) {
  if (!k._networkLayer || !k._zbNetwork) return "";
  return `<div class="nband" role="group" aria-label="Vilket nät">${[["wifi", "Wi-Fi"], ["zigbee", "Zigbee"]].map(([id, t]) => `<button type="button" data-act="${act}" data-n="till-${id}" data-key="till-${id}" aria-pressed="${id === now}">${t}</button>`).join("")}</div>`;
}
export async function swapNetwork(k, id) {
  saveChoice(id);
  if (id === "wifi") await k._networkLayer.toggle(true);
  else await k._zbNetwork.toggle(true, false, { withoutRetrieval: true });
  k._networkLayer.sync();
}
// före varje bild: allt med userData.px i fasta bildpunkter (läsbart och träffbart på alla avstånd)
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
// legenden, lika för alla nät; extra = text efter klassnamnet per klass (t.ex. LQI-gränser)
export function legend(extra = ["", "", ""], cable, weakTo = "") {
  const lr = (k, txt) => `<li><span class="nl nl-${k}" aria-hidden="true"></span>${txt}</li>`;
  return `<ul class="nleg nfast">${lr("bra", `Bra${extra[0]}: blå, tunn`)}${lr("average", `Medel${extra[1]}: gul, tjockare`)}${lr("svag", `Svag${extra[2]}: röd, streckad${weakTo}`)}${cable ? lr("kabel", "Kabel: grå, heldragen") : ""}</ul>`;
}

// ---------- Zigbee: Z2M:s råa karta -> det som sparas (sg_zigbee_natt): { t, noder: { ieee: [typ, namn, felade] }, par: [[a, b, lqi, rel]] } ----------
// lqi = lägsta av de två hållen (svagaste riktningen avgör), rel: 1 = a är b:s förälder, 2 = b är a:s förälder, 0 = grannar
export function compress(v, t = Date.now()) {
  const noder = {}, pair = new Map();
  for (const n of v.nodes || []) noder[n.ieeeAddr] = [n.type === "Coordinator" ? "K" : n.type === "Router" ? "R" : "E", n.friendlyName || n.ieeeAddr, (n.failed || []).length ? 1 : 0];
  for (const l of v.links || []) {
    const s = (l.source && l.source.ieeeAddr) || l.sourceIeeeAddr, m = (l.target && l.target.ieeeAddr) || l.targetIeeeAddr;   // m rapporterade s som granne
    if (!s || !m || s === m) continue;
    const [a, b] = s < m ? [s, m] : [m, s], k = a + b, lqi = Number(l.lqi != null ? l.lqi : l.linkquality) || 0;
    const r = l.relationship === 0 ? (s === a ? 1 : 2) : l.relationship === 1 ? (s === a ? 2 : 1) : 0;   // 0: s är m:s förälder, 1: s är m:s barn
    const g = pair.get(k);
    if (!g) pair.set(k, [a, b, lqi, r]); else { g[2] = Math.min(g[2], lqi); if (!g[3]) g[3] = r; }
  }
  return { t, noder, pair: [...pair.values()] };
}
// LQI (0–255) -> 0..1 med Zigbee-gränserna 120 (bra) och 60 (medel), så att den gemensamma klassningen ger samma klasser som förut
export const lqiQuality = (lqi) => (lqi >= 120 ? 1 : lqi >= 60 ? 0.5 + ((lqi - 60) / 60) * 0.48 : (Math.max(0, lqi) / 60) * 0.49);
export const COORD = "zb_koordinator";   // låtsad enhet för koordinatorn (har ingen HA-enhet); platsen sparas i sg_zigbee_pos som andra
const IEEE = /0x[0-9a-f]+/i;

// ---------- adaptrar: hass -> nat (eller null om källan inte finns) ----------
// Deco-nivå -> ungefärlig dBm (mitt i klassen, se fn/wifitack.js GRANS). Används bara för kalibreringen av täckningen.
const DECO_DBM = { 3: -55, 2: -67, 1: -77 };
export const ADAPTERS = {
  // TP-Link Deco via HACS-integrationen tplink_deco. Föräldern läses ur backhaul-BSSID (deco_device säger alltid huvudenheten).
  // Deco-nivåer 0–3. Appen visar bästa bandet (bekräftat 2026-12-06: Garage nivå 2 / 1 = "Medel"): 3 bra, 2 medel, 1 svag, 0 ingen.
  // med (valfri): bara klienter vars entitet finns i mängden (Tidsresan: bara de som har historik hämtad)
  tplink_deco(h, including) {
    const st = Object.values((h && h.states) || {}).filter((s) => s.entity_id.startsWith("device_tracker."));
    const decos = st.filter((s) => s.attributes.device_type === "deco");
    if (!decos.length) return null;
    const swap = (m) => macN(m).split(":").map((x) => parseInt(x, 16));
    // samma enhet: oktett 2–5 lika och sista inom ±7 (BSSID:erna är MAC + 1..3, huvudenheten har lokal-biten satt)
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
        const word = (b, card) => { const v = niv[b], i = usr.includes(b); return `${card ? BAND[b].replace(" GHz", "") : BAND[b]}: ${i && v != null ? ["ingen signal", "svag", "medel", "bra"][Math.max(0, Math.min(3, v))] : card ? "–" : "används inte"}`; };
        link = { wired, band: ct, quality: wired ? 1 : knownOnes.length ? ([0, 0.25, 0.75, 1][Math.max(0, Math.min(3, Math.max(...knownOnes)))]) : null,
          measure: wired ? [] : usr.filter((b) => DECO_DBM[niv[b]] != null).map((b) => ({ band: b === "band5" ? 1 : 0, dbm: DECO_DBM[niv[b]] })),
          rad: wired ? "Kabel" : `${word("band2_4")} · ${word("band5")}`, card: wired ? "Kabel" : `${word("band2_4", true)} · ${word("band5", true)}`,
          only24: !wired && usr.length > 0 && !usr.includes("band5") };
      }
      const nameRa = String(a.friendly_name || s.entity_id);
      return { id: id(s), roll: a.master ? "main" : "nod", nameLabel: clean(nameRa) || s.entity_id, rightName: /[\u0000-\u001f]/.test(nameRa), modelRef: a.device_model || null,
        fw: a.sw_version || null, online: s.state !== "unavailable" && s.state !== "not_home" && a.internet_online !== false, ent: s.entity_id, parentEl: parentEl(s), link,
        traffic: { downward: 0, up: 0 } };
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
      const downward = number(a.down_kilobytes_per_s) || 0, up = number(a.up_kilobytes_per_s) || 0;
      n.traffic.downward += downward; n.traffic.up += up;
      clients.push({ nameLabel: clean(a.ui_device_name || a.host_name || a.friendly_name) || "Okänd", nod: n.id, ent: s.entity_id, band: a.connection_type || null, mac: macN(a.mac), downward, up });
    }
    const bin = (end) => { const s = Object.values(h.states).find((x) => x.entity_id.startsWith("binary_sensor.") && x.entity_id.endsWith(end)); return s && s.state !== "unavailable" ? s.state === "on" : null; };
    return { type: "wifi", source: "tplink_deco", last, noder, clients, clientsWithoutNod: without, facts: { guest: bin("_guest_wifi"), iot: bin("_iot_wifi") } };
  },
  // Zigbee2MQTT: sparad nätverkskarta + HA:s enheter -> gemensam form. Noderna är Zigbee-enheter (id = HA:s enhets-id, KOORD för
  // koordinatorn), länkarna är ett nät (inte bara föräldrar): lankar = [{ a, b, kval, rad, kort, lqi, rel }].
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
  // accesspunkter lagda för hand: bara plats och namn, inga länkar. Gör lagret användbart med vilken router som helst.
  manual(pos) {
    return ((pos && pos._manual) || []).map((m) => ({ id: m.id, roll: "nod", nameLabel: m.nameLabel, modelRef: null, fw: null, online: null, ent: null, parentEl: null, link: null, manual: true, traffic: null }));
  },
};

// routeradaptrar i den ordning de prövas: [kalla, namn för panelen, (hass, med) -> nat | null]. Nya adaptrar: fn/natadapter-*.js.
const ROUTERS = [["tplink_deco", "TP-Link Deco", (h, including) => ADAPTERS.tplink_deco(h, including)], ...[UNIFI, OMADA, FRITZ, OPENWRT].map((A) => [A.id, A.nameLabel, (h, including) => A.build(h, including)])];

// ---------- råd: regler som data. Varje regel ger 0..n råd { text, atgard, bygger, nod, vikt }. Kan något inte avgöras visas inget. ----------
const ROW = [
  { id: "offline", weight: 100, f: (N) => N.noder.filter((n) => n.online === false).map((n) => ({ nod: n.id, text: `${n.nameLabel} svarar inte`, action: "Kontrollera ström och att den står inom räckhåll. Klienterna hamnar på andra noder så länge.", building: "nodens status" })) },
  { id: "ingenNytta", weight: 90, clients: true, f: (N, x) => N.noder.filter((n) => n.online && n.link && !n.link.wired && n.link.quality != null && cls(n.link.quality)[1] !== "bra" && x.count(n.id) === 0)
      .map((n) => ({ nod: n.id, text: `${n.nameLabel} gör ingen nytta`, action: `Ingen enhet ansluter till den och länken är ${cls(n.link.quality)[2].toLowerCase()}. Dra en nätverkskabel dit, flytta den närmare ${x.nameLabel(n.parentEl)} eller ta bort den.`, building: `${n.link.rad}, 0 klienter` })) },
  { id: "only24", weight: 70, f: (N, x) => N.noder.filter((n) => n.online && n.link && n.link.only24)
      .map((n) => ({ nod: n.id, weight: 70 + Math.min(20, x.count(n.id)), text: `${n.nameLabel} har bara 2,4 GHz-länk till ${x.nameLabel(n.parentEl)}`, action: "Lyft den från metall och element (hylla 1–1,5 m) i fri sikt mot föräldern, eller dra kabel – då blir länken snabb för alla dess klienter.", building: `${n.link.rad}, ${x.count(n.id)} klienter` })) },
  { id: "kabel", weight: 50, clients: true, f: (N, x) => {
      const not = N.noder.filter((n) => n.roll !== "main" && n.link);
      if (not.length <= 3 || not.some((n) => n.link.wired)) return [];
      const peak = not.slice().sort((a, b) => x.count(b.id) - x.count(a.id)).slice(0, 2);
      return [{ text: `Alla ${not.length} noder går trådlöst`, action: `Kabel till de mest belastade (${peak.map((n) => `${n.nameLabel}, ${x.count(n.id)} klienter`).join(" och ")}) avlastar nätet och ger full fart.`, building: "länktypen för varje nod" }];
    } },
  { id: "narmare", weight: 40, f: (N, x) => {
      const out = [];
      for (const k of x.placed()) {
        const own = x.place(k.nod); if (!own) continue;
        const d0 = own.distanceTo(k.p);
        let bestOf = null;
        for (const n of N.noder) { const p = n.id !== k.nod && n.online && x.place(n.id); if (p && p.distanceTo(k.p) < d0 - 3 && (!bestOf || p.distanceTo(k.p) < bestOf.d)) bestOf = { n, d: p.distanceTo(k.p) }; }
        if (bestOf) out.push({ nod: k.nod, text: `${k.nameLabel} går via ${x.nameLabel(k.nod)} fast ${bestOf.n.nameLabel} står närmare`, action: `Kontrollera vad som skymmer mellan ${k.nameLabel} och ${bestOf.n.nameLabel} (väggar, metall, insynsskydd).`, building: `platserna i 3D: ${Math.round(d0)} m till ${x.nameLabel(k.nod)}, ${Math.round(bestOf.d)} m till ${bestOf.n.nameLabel}` });
      }
      return out;
    } },
  { id: "nameLabel", weight: 20, clients: true, f: (N) => {
      const noder = N.noder.filter((n) => n.rightName || /^(deco|bedroom|garage|garden|living room)$/i.test(n.nameLabel)), kl = N.clients.filter((k) => GENERIC.test(k.nameLabel));
      if (!noder.length && kl.length < 3) return [];
      const parts = [noder.length ? `${noder.length} noder (${noder.map((n) => n.nameLabel).join(", ")})` : "", kl.length ? `${kl.length} klienter (t.ex. ${[...new Set(kl.map((k) => k.nameLabel))].slice(0, 3).join(", ")})` : ""].filter(Boolean);
      return [{ text: `${parts.join(" och ")} har namn som inte säger var de är`, action: "Byt namn i routerns app (t.ex. efter rummet). Då blir kartan och listorna begripliga.", building: "namnen i routern" }];
    } },
];

export default {
  start(ctx) {
    this.k = ctx.card; this.rotation = ctx.rotation; this.turnedOn = false; this.move = false; this.selected = null; this.overview = false;
    this.network = null; this.cover = false; this.band = 1; this.test = null; this.coverNr = 0; this.coverCache = new Map(); this.coverRes = null; this.coverGrp = null; this.pos = {}; this.posError = false; this.group = null; this.linkList = null; this.mesh = new Map(); this.point = new Map();
    if (!this.admin()) return;
    this.k._networkLayer = this;
    if (!this.k._zbNetwork) this.k._zbNetwork = zigbeeNetwork(this.k, this.rotation);   // nätet visar Zigbee även utan lagret Zigbee-enheter
    const button = this.rotation.querySelector(".natk"), choice = this.rotation.querySelector(".natval");
    this.el = { button, choice, wifi: choice.querySelector('[data-nat="wifi"]'), zb: choice.querySelector('[data-nat="zigbee"]'), move: choice.querySelector('[data-nat="move"]'), cover: choice.querySelector('[data-nat="cover"]') };
    button.hidden = false;
    this.openUp = () => this.menu(button.getAttribute("aria-expanded") !== "true");
    this.choiceClick = (e) => {
      const b = e.target.closest("button[data-nat]"); if (!b) return;
      if (b.dataset.nat === "wifi") { if (!this.turnedOn) saveChoice("wifi"); this.toggle(!this.turnedOn); }
      else if (b.dataset.nat === "move") this.moveMode(!this.move);
      else if (b.dataset.nat === "cover") this.coverToggle(!this.cover);
      else if (b.dataset.nat === "zigbee" && this.k._zbNetwork) { if (!this.k._zbNetwork.turnedOn) saveChoice("zigbee"); this.k._zbNetwork.toggle(!this.k._zbNetwork.turnedOn).then(() => this.sync()); }
    };
    button.addEventListener("click", this.openUp); choice.addEventListener("click", this.choiceClick);
  },
  stop() {
    if (!this.el) return;
    this.toggle(false);
    if (this.k._zbNetwork && this.k._zbNetwork.turnedOn) this.k._zbNetwork.toggle(false);
    if (!this.k._fn || !this.k._fn.active("zigbee")) this.k._zbNetwork = null;
    this.el.button.removeEventListener("click", this.openUp); this.el.choice.removeEventListener("click", this.choiceClick);
    this.menu(false); this.el.button.hidden = true;
    if (this.k._networkLayer === this) this.k._networkLayer = null;
  },
  admin() { return this.k.isAdmin(); },
  // lagret slogs på i Lager: visa senast valda nätet direkt (standard Zigbee-meshen ur den sparade kartan, ingen skanning)
  async showDirect() {
    if (!this.el) return;
    if (latestChoice() === "wifi") await this.toggle(true);
    else if (this.k._zbNetwork) await this.k._zbNetwork.toggle(true, false, { withoutRetrieval: true });
    this.sync();
  },

  // MENY-5: valen ligger i sidopanelen (arket på telefon) som Lager och Inställningar, inte som utfällning i bilden
  menu(open) {
    if (!open) { const P = this.k._networkPanelModule; if (P && P.shows()) this.k._sheet.close(); return; }
    loadPanel(this.k).then((P) => P.openUp());
  },
  sync() {   // knapparnas lägen (Zigbee kan ha slagits på/av via sin egen knapp)
    const e = this.el; if (!e) return;
    e.wifi.setAttribute("aria-pressed", String(this.turnedOn));
    e.zb.hidden = !this.k._zbNetwork || !this.admin(); e.zb.setAttribute("aria-pressed", String(!!(this.k._zbNetwork && this.k._zbNetwork.turnedOn)));
    e.cover.hidden = !this.turnedOn; e.cover.setAttribute("aria-pressed", String(this.cover));
    e.move.hidden = !this.turnedOn; e.move.setAttribute("aria-pressed", String(this.move)); e.move.textContent = this.move ? "Klar med noderna" : "Flytta noder";
  },

  async toggle(turnedOn) {
    if (turnedOn && this.k._mode) this.k._mode.opens("nat-wifi");   // U6a: ett verktyg i taget
    this.turnedOn = !!turnedOn && this.admin();
    if (!this.turnedOn) {
      this.move = false; this.cover = false; this.test = null; this.coverTakeAway(); this.clear();
      if ((this.selected || this.overview || this.client) && this.k._panel && !this.k._panel.hidden) this.k._closePanel(false);
      this.selected = null; this.overview = false; this.client = null; this.sync(); this.k._drawNow(); return;
    }
    this.sync();
    if (this.k._displayMode !== 1 && this.k._assignDisplayMode) this.k._assignDisplayMode(1, !this.k._withoutMotion());   // noderna står inne: lyft taket
    await loadPanel(this.k);
    this.posError = false;
    try { this.pos = (await this.k._readOut(POS)) || {}; } catch (e) { this.pos = {}; this.posError = true; }
    if (!this.turnedOn) return;
    this.build(); this.draw(); this.showOverview(true);
    const tm = this.timeModule(); if (tm && tm.retrieve && tm.from != null) tm.retrieve();   // Tidsresan är på: hämta om med nätets historik (och dess spår)
  },
  timeModule() { return this.k._fn && this.k._fn.activeOnes.get("time"); },
  moveMode(turnedOn) {
    this.move = !!turnedOn && this.turnedOn; this.sync();
    if (this.selected) this.show(this.selected);
    else if (this.move) { this.k._message("Tryck på en nod och dra den, eller använd pilarna i panelen."); setTimeout(() => this.k._message(""), 3500); }
  },

  // HA har ändrats: läs om (högst var 5:e sekund) och rita bara om något som syns har ändrats
  update() {
    if (!this.turnedOn) return;
    const h = this.k._hass, tt = h && h.timeTravel != null ? h.timeTravel : null, now = Date.now();
    const timeSwap = tt !== this.laterTime;   // in i/ut ur Tidsresan eller ny tid: direkt (dragning högst ~3 ggr/s), annars högst var 5:e sekund
    const wait = (timeSwap ? (tt != null && this.laterTime != null ? 300 : 0) : 5000) - (now - (this.latest || 0));
    if (wait > 0) {   // ett tidsbyte som kom för tätt tappas inte: det körs när vänttiden gått (sista läget vinner)
      if (timeSwap && !this.updTm) this.updTm = setTimeout(() => { this.updTm = 0; this.update(); }, wait);
      return;
    }
    clearTimeout(this.updTm); this.updTm = 0;
    this.latest = now; this.laterTime = tt;
    const before = this.signatur(); this.build();
    const panel = () => { if (this.selected) this.show(this.selected, true); else if (this.client) this.showClient(this.client, true); else if (this.overview) this.showOverview(); };
    if (this.signatur() !== before) { this.draw(); panel(); }
    else if (timeSwap && (this.selected || this.client || this.overview) && this.k._panel && !this.k._panel.hidden) panel();   // panelens "Visar …"-rad följer tiden
  },
  signatur() { const N = this.network; return N ? JSON.stringify([N.noder.map((n) => [n.id, n.online, n.parentEl, n.link && n.link.rad]), N.clients.map((k) => k.mac + k.nod)]) : ""; },

  build() {
    const h = this.k._hass;
    let N = null;
    // Tidsresan: noderna och de placerade enheterna har historik (fn/tid.js hämtar dem via tidEntiteter); övriga klienter och trafiken
    // sparas inte på ett rimligt sätt (5 MB/dygn) och visas därför inte – hellre tomt än nuvarande läge märkt som då.
    const tm = h && h.timeTravel != null ? this.timeModule() : null, including = tm ? new Set(tm.attr ? tm.attr.keys() : []) : null;
    // routeradaptrarna i tur och ordning (rikast topologi först); den första källa som finns i HA vinner. Okänd form -> nästa,
    // och panelen säger vilken källa som inte kändes igen.
    this.formError = null;
    for (const [source, nameLabel, f] of ROUTERS) {
      try { N = f(h, including); } catch (e) { console.warn("sg-hus-3d: nätlagret – okänd form från " + source, e); this.formError = this.formError || nameLabel; N = null; }
      if (N) { N.sourceName = N.sourceName || nameLabel; break; }
    }
    if (!N) N = { type: "wifi", source: "manual", last: 0, noder: [], clients: [], facts: {} };
    if (tm) { N.time = h.timeTravel; N.timeWithout = !N.noder.some((n) => including.has(n.ent)); for (const n of N.noder) n.traffic = null; }
    N.noder = N.noder.concat(ADAPTERS.manual(this.pos));
    this.network = N;
    this.hasHass = !!(h && h.states);
  },

  // ---------- platser ----------
  start3d(n, i) {   // [x, y, z]: sparad > husets startplats > rummet enheten hör till > rad framför huset
    const p = this.pos[n.id] || (this.k._data.network && this.k._data.network.start && this.k._data.network.start[n.id]);
    if (p) return { p: new THREE.Vector3(p[0], p[1], p[2]), type: this.pos[n.id] ? "saved" : "start" };
    const e = n.ent && this.k._entPoint && this.k._entPoint(n.ent);
    if (e) return { p: new THREE.Vector3(e.x, 1, e.z), type: "room" };
    const g0 = (this.k._data.mark && this.k._data.mark.level) || 0;
    return { p: new THREE.Vector3(1 + i * 0.8, g0 + 0.6, 11.6), type: "not" };
  },
  place(id) { const m = this.mesh.get(id); return m && m.userData.type !== "not" ? m.position : null; },
  height(id) { const m = this.mesh.get(id); return m ? m.position.y : 0; },

  // ---------- 3D ----------
  clear() { if (this.group) { release(this.group); this.group = null; } this.linkList = null; this.mesh = new Map(); this.point = new Map(); },
  draw() {
    this.clear();
    if (!this.turnedOn || !this.network || !this.k._scen) return;
    const g = new THREE.Group(); g.name = "natet";
    this.network.noder.forEach((n, i) => {
      const { p, type } = this.start3d(n, i), part = new THREE.Group(); part.position.copy(p);
      const icon = sprite(this.icon(n));
      icon.renderOrder = 24; icon.userData.px = n.roll === "main" ? 46 : 36; part.add(icon);
      const row2 = n.online === false ? "Offline" : n.roll === "main" ? "Huvud" : null;
      const sign = textSign(row2 ? [n.nameLabel, row2] : [n.nameLabel], { width: 512, height: row2 ? 150 : 92, frame: n.online === false ? "#ffb020" : "#ffffff" });
      signOn(sign, part);
      part.userData = { nod: n.id, type, icon, radius: 22 };
      g.add(part); this.mesh.set(n.id, part);
    });
    if (this.test) g.add(this.testMesh());
    this.group = g; this.k._scen.add(g); this.k._turnApply();
    this.drawLinks(); this.k._drawNow();
    if (this.cover) this.coverTally();
  },
  // länkar till föräldern och klientlinjer (ritas om när en nod dras)
  drawLinks() {
    if (this.linkList) { this.group.remove(this.linkList); release(this.linkList); }
    const g = new THREE.Group(); g.name = "natet_lankar";
    const M = linkMat();
    for (const n of this.network.noder) {
      const A = this.mesh.get(n.id), B = n.parentEl && this.mesh.get(n.parentEl);
      if (!A || !B || !n.link || n.online === false) continue;   // offline: ingen aktuell länk att visa
      const a = A.position, b = B.position; if (a.distanceTo(b) < 0.05) continue;
      const k = n.link.wired ? CABLE : n.link.quality == null ? CLS[1] : cls(n.link.quality);
      drawLink(g, M, a, b, k);
      // NET-6: text bara på svaga länkar och den valda nodens länkar (klassen syns annars i färg, bredd och streckning)
      if (k[1] !== "svag" && n.id !== this.selected && n.parentEl !== this.selected) continue;
      const t = textSign([n.link.card], { width: 512, height: 84, frame: k[3] });   // texten bär klassen, inte bara färgen
      t.position.copy(arcPoint(a, b, 0.5)); t.renderOrder = 23; t.userData.px = 150; t.userData.form = t.scale.y / t.scale.x; g.add(t);
    }
    // klienter som är placerade HA-enheter: tunn neutral linje till sin nod
    const pts = [];
    for (const k of this.placed()) { const A = this.mesh.get(k.nod); if (A) pts.push(A.position.clone(), k.p.clone()); }
    if (pts.length) {
      const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: "#ffffff", dashSize: 0.12, gapSize: 0.08, transparent: true, opacity: 0.8, depthTest: false, toneMapped: false }));
      l.computeLineDistances(); l.renderOrder = 22; g.add(l);
      const dot = this.dot();
      for (let i = 1; i < pts.length; i += 2) { const s = new THREE.Sprite(dot); s.position.copy(pts[i]); s.renderOrder = 22.6; s.userData.px = 12; s.userData.shared = true; g.add(s); }
    }
    const noder = [], pulses = [];
    for (const n of this.network.noder) {
      const A = this.mesh.get(n.id), B = n.parentEl && this.mesh.get(n.parentEl); if (!A) continue;
      noder.push({ p: A.position, large: n.roll === "main" });
      if (B && n.link && n.online !== false) pulses.push((t) => arcPoint(A.position, B.position, t));
    }
    networkScen(this.k, g, noder, pulses);
    this.drawClients(g);
    this.linkList = g; this.group.add(g); this.highlighted = this.groundKey();
  },
  // NET-7: anslutna klienter utan plats i 3D ritas som prickar i ringar runt sin nod (fasta bildpunkter, flera ringar vid behov).
  // Vald klient: stor gul prick med mörk ring och namnet ovanför. Nodens namnskylt flyttas ned under ringen.
  drawClients(g) {
    const placed = new Map(this.placed().map((p) => [p.mac, p])), per = new Map();
    for (const k of this.network.clients) if (!placed.has(k.mac)) (per.get(k.nod) || per.set(k.nod, []).get(k.nod)).push(k);
    const nameLabel = (p, txt, up) => {
      const t = textSign([txt], { width: 512, height: 84, frame: CLS[1][3] });
      t.position.copy(p); t.renderOrder = 25; t.userData.px = 170; t.userData.form = t.scale.y / t.scale.x;
      t.center.set(0.5, 0.5 - up / (170 * t.userData.form)); g.add(t);
    };
    for (const n of this.network.noder) {
      const part = this.mesh.get(n.id); if (!part) continue;
      part.userData.dots = null;
      const itemList = (per.get(n.id) || []).slice().sort((a, b) => a.nameLabel.localeCompare(b.nameLabel, "sv"));
      const sign = part.children.find((o) => o.userData.px === 150);
      if (sign) sign.center.y = 1.15;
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
      if (sign) sign.center.y = 1 + (out + 2) / (sign.userData.px * sign.userData.form);
      const v = modes.find((d) => d.mac === this.client);
      if (v) nameLabel(part.position, v.nameLabel, out + 16);
    }
    const p = this.client && placed.get(this.client);
    if (p) nameLabel(p.p, p.nameLabel, 20);
  },
  groundKey() { return `${this.selected}|${this.client}`; },
  // valet har ändrats: länktexter och prickar ritas om
  highlight() { if (this.turnedOn && this.group && this.highlighted !== this.groundKey()) this.drawLinks(); },
  // prick under pekaren (mus eller finger): namnet visas och klientens panel öppnas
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
  // klienter med plats i 3D: klientens MAC -> HA-enhetens connections -> enhetens entiteter -> kortets _entPunkt
  placed() {
    const h = this.k._hass; if (!h || !h.devices || !this.network) return [];
    if (this._pl && this._pl.sig === this.signatur() && this._pl.ver === this.k._entMesh) return this._pl.out;
    const place = this.placeForMac(h), out = [];
    for (const k of this.network.clients) { const x = place(k.mac); if (x) out.push(Object.assign(x, k)); }
    this._pl = { sig: this.signatur(), ver: this.k._entMesh, out };
    return out;
  },
  // mac -> { p, enhet } för klienter som är en HA-enhet med en placerad entitet i 3D (annars null)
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

  // ---------- Tidsresan (fn/tid.js) ----------
  // vilka entiteter Tidsresan ska hämta med attribut: Deco-noderna (få poster) + klienter som är placerade enheter (oavsett om de är
  // hemma nu). Alla klienter skulle bli ~5 MB per dygn (trafiken ändras var 30:e s). Bara när lagret är på (admin).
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
  // händelser för spåret Wi-Fi: nod slutar/börjar svara, länkens klass, ny förälder, placerad enhet byter nod. Bara ändringar som
  // höll i minst 5 min (Deco-nivåerna fladdrar). tm = tid-modulen (attr: id -> [{ t, s, a }]), live = riktiga HA.
  timeEvents(tm, live, from, end) {
    if (!tm || !tm.attr || !live || !live.states) return [];
    const S = live.states, ids = [...tm.attr.keys()].filter((id) => S[id] && S[id].attributes);
    const noder = ids.filter((id) => S[id].attributes.device_type === "deco"), kl = ids.filter((id) => S[id].attributes.device_type === "client");
    if (!noder.length) return [];
    const STABLE = 5 * 60e3, out = [];
    const searchT = (arr, t) => { let lo = 0, hi = arr.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m].t <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
    const image = (t) => { const st = {}; for (const id of noder) { const a = tm.attr.get(id), i = Math.max(0, searchT(a, t)); st[id] = Object.assign({}, S[id], { state: a[i].s, attributes: a[i].a || S[id].attributes }); } return ADAPTERS.tplink_deco({ states: st }); };
    const times = [...new Set(noder.flatMap((id) => tm.attr.get(id).map((p) => p.t)))].filter((t) => t > from && t <= end).sort((a, b) => a - b);
    // värdet per nyckel över tiden -> bara byten som stod sig STABIL (eller till slutet)
    const seriesList = new Map(), add = (keyName, t, v, text) => { let s = seriesList.get(keyName); if (!s) seriesList.set(keyName, (s = [])); if (!s.length || s[s.length - 1].v !== v) s.push({ t, v, text }); };
    const first = image(from), nameOf = (N, id) => { const n = N && N.noder.find((q) => q.id === id); return n ? n.nameLabel : "huvudenheten"; };
    const note = (N, t) => {
      for (const n of N.noder) {
        add(n.id + "|on", t, String(n.online), n.online ? `${n.nameLabel} svarar igen` : `${n.nameLabel} slutade svara`);
        if (n.link && !n.link.wired && n.link.quality != null) { const c = cls(n.link.quality); add(n.id + "|kl", t, c[1], `${n.nameLabel}: länken ${c[2].toLowerCase()} (${n.link.card})`); }
        if (n.roll !== "main") add(n.id + "|f", t, String(n.parentEl), n.link && n.link.wired ? `${n.nameLabel} går nu via kabel` : `${n.nameLabel} går nu via ${nameOf(N, n.parentEl)}`);
      }
    };
    if (first) note(first, from);
    for (const t of times) { const N = image(t); if (N) note(N, t); }
    const nodName = Object.fromEntries(((first && first.noder) || []).map((n) => [n.id, n.nameLabel]));
    for (const id of kl) {
      const nameLabel = clean(S[id].attributes.ui_device_name || S[id].attributes.host_name || S[id].attributes.friendly_name) || "En enhet";
      for (const p of tm.attr.get(id)) {
        if (p.t > end) break;
        const a = p.a || {}, nod = p.s === "home" ? macN(a.deco_mac) : "gone";
        add(id + "|nod", Math.max(p.t, from), nod, nod === "gone" ? `${nameLabel} lämnade Wi-Fi` : `${nameLabel} går via ${nodName[nod] || "en annan nod"}`);
      }
    }
    for (const s of seriesList.values()) {
      let stable = s[0].v;   // index 0 = läget vid fönstrets början (ingen ändring); en kort avstickare som går tillbaka syns inte alls
      for (let i = 1; i < s.length; i++) {
        const e = s[i], next = s[i + 1];
        if ((next ? next.t : end) - e.t < STABLE || e.v === stable) continue;
        stable = e.v; out.push({ t: e.t, saver: "network", text: e.text });
      }
    }
    return out;
  },

  // router-ikon på mörk platta; huvudenheten med gul ring; offline grå och överkryssad (form + text, inte bara färg)
  icon(n) {
    const c = cloth();
    const x = c.getContext("2d"), off = n.online === false, light = off ? "#9aa0ab" : "#ffffff";
    x.beginPath(); x.arc(64, 64, 58, 0, Math.PI * 2); x.fillStyle = off ? "rgba(60,63,72,0.92)" : "rgba(20,26,46,0.9)"; x.fill();
    x.lineWidth = n.roll === "main" ? 9 : 5; x.strokeStyle = n.roll === "main" ? "#ffd27a" : light; x.stroke();
    x.fillStyle = light; x.strokeStyle = light; x.lineCap = "round";
    if (n.manual) { x.fillRect(36, 74, 56, 18); }
    else { x.beginPath(); x.roundRect ? x.roundRect(34, 72, 60, 22, 6) : x.rect(34, 72, 60, 22); x.fill(); }
    x.lineWidth = 7;
    for (const r of [14, 26, 38]) { x.beginPath(); x.arc(64, 70, r, Math.PI * 1.22, Math.PI * 1.78); x.stroke(); }
    if (off) { x.strokeStyle = "#1b1b1b"; x.lineWidth = 16; x.beginPath(); x.moveTo(30, 30); x.lineTo(98, 98); x.moveTo(98, 30); x.lineTo(30, 98); x.stroke(); x.strokeStyle = "#ffb020"; x.lineWidth = 9; x.stroke(); }
    const t = character(c); return t;
  },
  dot() {
    const c = cloth(32); const x = c.getContext("2d");
    x.beginPath(); x.arc(16, 16, 12, 0, Math.PI * 2); x.fillStyle = DOT; x.fill(); x.lineWidth = 4; x.strokeStyle = DOT_EDGE; x.stroke();
    const t = character(c);
    return new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
  },

  // före varje bild: allt i fasta bildpunkter så att det går att läsa och träffa på alla avstånd (träffyta ≥ 44 × 44)
  scale() {
    if (!this.group) return;
    const f = scaleGroup(this.group, this.k);
    for (const part of this.mesh.values()) part.userData.radius = Math.max(22, (part.userData.icon.userData.px * f) / 2 + 4);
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

  // ---------- flytta ----------
  pull(id, p) { const m = this.mesh.get(id); if (!m) return; m.position.x = p.x; m.position.z = p.z; m.userData.type = "saved"; this.drawLinks(); },
  step(direction) {
    const id = this.selected, m = this.mesh.get(id); if (m && this.k._multiIds()) return this.k._multiStep(direction); if (!m || this.k._readStop("network", id)) return;
    if (this.k._undoStep) this.k._undoStep("network", id);   // Ångra flytt (GENOMGANG #13)
    m.position.addScaledVector(this.k._finAimDir(direction), this.k._finStep()); this.k._finShow("network", id); m.userData.type = "saved"; this.drawLinks(); this.k._drawNow();
    this.k._saverLater("network", id, () => this.save(id));
  },
  async forget(id) {   // Ångra av första placeringen: platsen blir ungefärlig igen (fn/redigera.js)
    try { this.pos = await this.k._others(POS, (pos) => { delete pos[id]; }); if (this.cover) this.coverTally(); return true; } catch (e) { return false; }
  },
  testClear() { const k = this.k, test = (a) => a.type === "network" && a.id === "test"; if ([...(k._undoList || []), ...(k._doAboutList || [])].some(test)) k._undoClear((a) => !test(a)); },   // provets steg hör bara till det provet
  async save(id) {
    const m = this.mesh.get(id); if (!m) return;
    if (id === "test") { this.test.p.copy(m.position); return this.coverTally(); }
    const r = (v) => Math.round(v * 100) / 100;
    let txt;
    try {
      const p = [r(m.position.x), r(m.position.y), r(m.position.z)];
      this.pos = await this.k._others(POS, (pos) => { pos[id] = p; }); this.posError = false; txt = "Sparat.";
      if (this.cover) this.coverTally();
    } catch (e) { txt = "Kunde inte spara platsen. Försök igen."; }
    this.status(txt);
    return txt === "Sparat.";
  },
  status(txt) {
    const p = this.selected && this.k._panel.querySelector(".natstatus, .sam");
    this.laterStatus = txt;
    if (p) p.textContent = txt; else { this.k._message(txt); setTimeout(() => this.k._message(""), 2500); }
  },
  async newNod() {
    const t = this.k._controls.target, id = "manuell:" + Date.now().toString(36);
    try {
      const p = [Math.round(t.x * 100) / 100, 1, Math.round(t.z * 100) / 100];
      this.pos = await this.k._others(POS, (pos) => { const itemList = pos._manual || []; itemList.push({ id, nameLabel: "Accesspunkt " + (itemList.length + 1) }); pos._manual = itemList; pos[id] = p; });
    } catch (e) { return this.status("Kunde inte lägga till – källan svarar inte."); }
    this.build(); this.draw(); this.move = true; this.sync(); this.show(id);
  },
  async takeAway(id) {
    if (this.k._readStop("network", id)) return;
    const k = this.k, entry = ((this.pos || {})._manual || []).find((m) => m.id === id), place = (this.pos || {})[id];
    const assign = async (away) => {   // svarar om det gick; bort = false lägger tillbaka (Ångra)
      const N = k._networkLayer; if (!N) return false;
      try { N.pos = await k._others(POS, (pos) => { pos._manual = (pos._manual || []).filter((m) => m.id !== id); delete pos[id]; if (!away && entry) { pos._manual.push(entry); if (place) pos[id] = place; } }); } catch (e) { return false; }
      N.build(); N.draw(); k._redSaid(`${entry ? entry.nameLabel : "Accesspunkten"} är ${away ? "borttagen" : "tillbaka"}.`); return true;
    };
    if (!(await assign(true))) return this.status("Kunde inte ta bort – källan svarar inte.");
    if (entry) k._undoNote("network", id, alternating(`Tog bort ${entry.nameLabel}`, () => assign(false), () => assign(true)));
    this.showOverview(true);
  },

  // ---------- paneler ----------
  help() {
    const N = this.network, per = {};
    for (const k of N.clients) (per[k.nod] ||= []).push(k);
    return { count: (id) => (per[id] || []).length, clients: (id) => per[id] || [], nameLabel: (id) => { const n = N.noder.find((q) => q.id === id); return n ? n.nameLabel : "huvudenheten"; },
      place: (id) => this.place(id), placed: () => this.placed() };
  },
  rad() {
    const x = this.help(), out = [];
    // Tidsresan: klientlistan är inte komplett – regler som räknar klienter gissar inte
    for (const r of ROW) { if (r.clients && this.network.time != null) continue; try { for (const a of r.f(this.network, x)) out.push(Object.assign({ weight: r.weight, rule: r.id }, a)); } catch (e) { console.warn("sg-hus-3d: nätråd", r.id, e); } }
    return out.sort((a, b) => b.weight - a.weight);
  },
  last() { const t = this.network && this.network.last; return t ? kl(new Date(t)) : null; },
  sourceRow() {
    const N = this.network, t = this.last();
    if (!this.hasHass) return `<p class="varn" role="alert">Home Assistant svarar inte. Platserna visas, men inga data om nätet.</p>`;
    if (N.source === "manual") return `<p class="sam">Ingen routerintegration hittades i Home Assistant (stöds nu: ${ROUTERS.map((r) => r[1]).join(", ")}). Lägg till accesspunkter för hand för att se var de står.${this.formError ? ` <strong>Okänd form:</strong> integrationen ${esc(this.formError)} gav data i en form som inte känns igen.` : ""}</p>`;
    if (N.time != null) {
      const when = new Date(N.time).toLocaleString(globalThis.sgLoc || "sv-SE", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
      if (N.timeWithout) return `<p class="sam" aria-live="polite"><strong>Tidsresa ${esc(when)}:</strong> hämtar nätets historik … Noderna visas som nu så länge.</p>`;
      return `<p class="sam"><strong>Tidsresa – visar nätet ${esc(when)}</strong> · ${N.noder.filter((n) => !n.manual).length} noder · ${N.clients.length} placerade enheter anslutna. Övriga klienter, trafiken och gäst-/IoT-nätet sparas inte i historiken och visas bara för nu.</p>`;
    }
    const old = N.last && Date.now() - N.last > OLD;
    return `<p class="sam">Läst ${esc(t || "–")} från ${esc(N.sourceName || N.source)}${old ? " – <strong>kan vara inaktuellt</strong>" : ""} · ${N.noder.filter((n) => !n.manual).length} noder · ${N.clients.length} klienter anslutna.${this.formError ? ` (${esc(this.formError)} gav data i okänd form och hoppades över.)` : ""}${N.withoutLink ? ` ${esc(N.sourceName)} rapporterar inte länkarna mellan accesspunkterna, så inga länklinjer ritas.` : ""}</p>`;
  },
  prepare(label, testRemaining) {
    const k = this.k;
    if (this.test && !testRemaining) { this.testClear(); this.test = null; this.k._saverForget(["test"], ["network"]); this.draw(); }   // provet hör till provpanelen – golv och siffror ska inte visa olika lägen
    k._selected = null; k._plantSelected = null; k._zbSelected = null; k._lampSelected = null; k._entSelected = null; k._networkPanel = false;
    if (k._floorColor) k._floorColor();
    k._panel.setAttribute("aria-label", label);
  },
  showOverview(focus) {
    if (!this.turnedOn || !this.network) return;
    const N = this.network, x = this.help(), rad = this.rad(), t = this.last();
    const rowHtml = (a) => `<li><button type="button" class="ovpost" data-act="network" data-n="${a.nod ? "nod" : "-"}" data-id="${esc(a.nod || "")}">${esc(a.text)}<span class="kat">${esc(a.action)}</span><span class="kat">Bygger på: ${esc(a.building)}${t ? ` · läst ${esc(t)}` : ""}</span></button></li>`;
    let h = `${phHtml("Wi-Fi-nätet")}${networkChoiceHtml(this.k, "network", "wifi")}${this.sourceRow()}`;
    h += `<p class="sam"><strong>${esc(wifiHeadline(rad.length, N.time != null, N.source === "manual"))}</strong></p>`;
    if (this.cover) h += this.coverSection();
    if (this.posError) h += `<p class="varn" role="alert">Sparade platser kunde inte läsas – startplatserna visas, och flyttar sparas inte förrän källan svarar.</p>`;
    if (rad.length) h += `<h3 class="nh">Att göra</h3><ul class="nlista">${rad.slice(0, 3).map(rowHtml).join("")}</ul>${rad.length > 3 ? `<details><summary>Fler råd (${rad.length - 3})</summary><ul class="nlista">${rad.slice(3).map(rowHtml).join("")}</ul></details>` : ""}`;
    else if (N.time != null) h += `<p class="sam">Råd som räknar klienter visas bara för nu.</p>`;
    const f = N.time != null ? {} : N.facts || {};   // gäst-/IoT-nätet har ingen historik här – visas bara för nu
    if (f.guest != null || f.iot != null) h += `<p class="sam">${f.guest === false ? "Gästnätet är av" : f.guest ? "Gästnätet är på" : ""}${f.guest != null && f.iot != null ? " och " : ""}${f.iot ? "IoT-nätet är på" : f.iot === false ? "IoT-nätet är av" : ""}${f.guest === false && f.iot ? " – bra för säkerheten." : "."}</p>`;
    if (N.noder.some((n) => n.link)) h += `${legend(undefined, true)}
      <p class="sam">Texten på svaga länkar och på den valda nodens länkar säger hur stark signalen är på varje band, enligt routern. Streckade vita linjer: enheter i huset och vilken nod de går via. Prickarna runt en nod: anslutna enheter utan plats i huset; tryck på en prick eller välj i listan för att se namnet.</p>`;
    const notL = [...this.mesh.values()].filter((m) => m.userData.type === "not"), not = notL.length;
    if (N.noder.length) h += `<h3 class="nh">Noder</h3><ul class="nlista">${N.noder.map((n) => `<li><button type="button" class="ovpost" data-act="network" data-n="nod" data-id="${esc(n.id)}">${esc(n.nameLabel)}${n.roll === "main" ? " (huvud)" : ""}<span class="kat">${n.online === false ? "Offline · " : ""}${n.manual ? "lagd för hand" : n.roll === "main" ? "internet" : n.link ? `via ${esc(x.nameLabel(n.parentEl))} · ${esc(n.link.rad)}` : ""}${n.manual ? "" : ` · ${x.count(n.id)} klienter`}</span></button></li>`).join("")}</ul>`;
    if (N.clients.length) h += `<details><summary>${N.time != null ? "Placerade enheter" : "Alla klienter"} (${N.clients.length})</summary>${this.clientList(N.clients, new Set(this.placed().map((p) => p.mac)), true)}</details>`;
    if (not) h += `<p class="sam">${not === 1 ? "En nod" : not + " noder"}: ${this.k._notText ? this.k._notText(notL.map((m) => { const n = N.noder.find((q) => q.id === m.userData.nod); return n && n.ent && this.k._entRegion ? this.k._entRegion(n.ent) : null; })) : "inget område i HA och ingen utsatt plats, så de står på rad framför huset"}: välj Flytta noder och dra dem dit de står.</p>`;
    h += `<button type="button" class="alla" data-act="network" data-n="fresh" data-key="natny">Lägg till accesspunkt för hand</button>`;
    this.prepare("Wi-Fi-nätet"); this.selected = null; this.overview = true; this.client = null; this.highlight();
    this.k._panel.innerHTML = h; this.k._panel.hidden = false;
    if (focus) this.k._panel.querySelector(".x").focus({ preventScroll: true });
    this.k._drawNow();
  },
  show(id, silent) {
    if (String(id).startsWith("klient:")) return this.showClient(id.slice(7), silent);
    if (id === "test") return silent ? undefined : this.showTest();   // provpanelen ritas inte om av HA-uppdateringar (fokus på pilarna)
    const N = this.network, n = N && N.noder.find((q) => q.id === id); if (!n) return;
    const x = this.help(), m = this.mesh.get(id), t = this.last(), kl2 = x.clients(id), pl = new Set(this.placed().filter((p) => p.nod === id).map((p) => p.mac));
    const dd = (k, v) => (v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : "");
    const k = n.link && (n.link.wired ? CABLE : n.link.quality == null ? null : cls(n.link.quality));
    const perBand = {}; for (const c of kl2) perBand[c.band] = (perBand[c.band] || 0) + 1;
    const bandTxt = Object.entries(perBand).map(([b, a]) => `${BAND[b] || "okänt band"} ${a}`).join(" · ");
    const placeTxt = { saved: "Utsatt", start: "Startplats (ungefärlig)", room: "Mitt i rummet (ungefärlig)", not: "Saknar plats – står framför huset" }[m ? m.userData.type : "not"];
    const customRow = this.rad().filter((a) => a.nod === id);
    this.selected = id;
    let h = `${phHtml(esc(n.nameLabel))}
      ${this.move ? this.k._finHtml("network", id, "Flytta noden", 'data-act="network" data-n="step"', "Dra noden till rätt plats, eller använd pilarna och måtten.") : ""}
      <div class="vx"><dl>${dd("Roll", n.roll === "main" ? "Huvudenhet (internet)" : n.manual ? "Accesspunkt (lagd för hand)" : "Nod")}${dd("Status", n.online === false ? "Offline" : n.online ? "Online" : "")}${dd("Modell", n.modelRef)}${dd("Programvara", n.fw)}
      ${n.link ? dd("Länk till " + x.nameLabel(n.parentEl), n.online === false ? `senast känd: ${n.link.rad}` : `${n.link.rad}${k && !n.link.wired ? ` (${k[2].toLowerCase()})` : ""}`) : ""}${n.manual ? "" : dd("Klienter", `${kl2.length}${bandTxt ? ` (${bandTxt})` : ""}`)}
      ${n.traffic ? dd("Trafik nu", `ner ${Math.round(n.traffic.downward)} kB/s · upp ${Math.round(n.traffic.up)} kB/s`) : ""}${dd("Plats", placeTxt)}</dl></div>
      ${n.online === false ? `<p class="varn">Noden svarar inte.</p>` : ""}`;
    if (customRow.length) h += `<h3 class="nh">Råd</h3><ul class="nleg">${customRow.map((a) => `<li>${esc(a.text)}. ${esc(a.action)} <span class="kat">Bygger på: ${esc(a.building)}${t ? ` · läst ${esc(t)}` : ""}</span></li>`).join("")}</ul>`;
    if (kl2.length) h += `<details open><summary>Klienter (${kl2.length})</summary>${this.clientList(kl2, pl)}</details>`;
    if (!this.move) h += `<p class="sam natstatus" aria-live="polite"></p>`;
    if (m && m.userData.type !== "not" && n.online !== false) h += `<button type="button" class="alla" data-act="network" data-n="test" data-id="${esc(id)}">Prova att flytta ${esc(n.nameLabel)}</button>`;
    if (n.manual && !this.k._isLast("network", id) && !this.k._multiIds()) h += `<button type="button" class="alla" data-act="network" data-n="away" data-id="${esc(id)}">Ta bort ${esc(n.nameLabel)}</button>`;
    h += WHOLE_THE_NETWORK;
    this.prepare(n.nameLabel); this.selected = id; this.overview = false; this.client = null; this.highlight();
    this.k._panel.innerHTML = h; this.k._panel.hidden = false;
    if (!silent) this.k._panel.querySelector(".x").focus({ preventScroll: true });
    this.k._drawNow();
  },
  // ---------- täckning (PLAN-WIFI steg 4): uppskattning ur nodernas platser och modellens väggar (fn/wifitack.js) ----------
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
    if (!this.coverGrid) { this.coverNr++; this.coverRes = { error: "Huset saknar tomtens mått – täckningen kan inte räknas." }; return this.coverShow(); }
    const noder = this.network.noder.filter((n) => n.online !== false && this.place(n.id));
    const job = noder.map((n) => [n.id, this.mesh.get(n.id).position.clone()]);
    if (this.test && this.mesh.get("test")) job.push(["test", this.mesh.get("test").position.clone()]);
    // kalibrera väggdämpningen mot de uppmätta länkarna nod -> förälder (båda placerade, trådlöst, nivå 1–3 på ett använt band)
    const mat = [];
    for (const n of noder) {
      const l = n.link, f = n.parentEl && this.place(n.parentEl) && this.mesh.get(n.parentEl);
      if (!l || l.wired || !f || !Array.isArray(l.measure)) continue;
      for (const m of l.measure) if (Number.isFinite(m.dbm)) mat.push({ p: this.mesh.get(n.id).position.clone(), q: f.position.clone(), band: m.band ? 1 : 0, dbm: m.dbm });
    }
    const cal = () => [...WT.scale(), ...WT.gain()].map((v) => v.toFixed(3)).join(), before = cal(); this.coverCal = WT.calibrate(k, mat);
    if (cal() !== before) this.coverCache.clear();
    const sig = JSON.stringify([cal(), ...job.map(([id, p]) => [id, p.x.toFixed(2), p.z.toFixed(2)])]);
    if (this.counts != null && this.coverRun === sig) return;                 // samma räkning pågår redan (t.ex. klient bytte nod)
    if (this.coverRes && this.coverRes.sig === sig) return this.coverShow();      // inget som påverkar täckningen har ändrats
    const nr = ++this.coverNr; this.coverRun = sig;
    if (!job.length) { this.counts = null; this.el.cover.removeAttribute("aria-busy"); this.coverRes = { sig, error: "Ingen Wi-Fi-nod har en plats i 3D ännu. Slå på Flytta och dra in noderna från raden framför huset, så kan täckningen räknas." }; return this.coverShow(); }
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
  // en mening om kalibreringen (väggfaktor per band och hur väl modellen träffar de uppmätta länkarna)
  calText() {
    const K = this.coverCal; if (!K || !K.n) return ", inte kalibrerad (inga uppmätta trådlösa länkar mellan placerade noder)";
    const pc = (x) => `${Math.round(x * 100)} %`, db = (g) => (Math.round(g) === 0 ? "sändning som grundvärdet" : `sändning ${Math.abs(Math.round(g))} dB ${g > 0 ? "starkare" : "svagare"}`);
    return `, kalibrerad mot ${K.n} uppmätta länkar mellan noderna (2,4 GHz: väggar ${pc(K.scale[0])} av grundvärdet, ${db(K.gain[0])}; 5 GHz: väggar ${pc(K.scale[1])}, ${db(K.gain[1])}; modellen missar länkarna med i snitt ${Math.round(K.after)} dB, ${Math.round(K.before)} dB före kalibreringen)`;
  },
  coverStatus() {
    const el = this.k._panel && this.k._panel.querySelector(".tackpr");
    if (!el) return;
    if (this.counts == null) { el.textContent = ""; return; }
    const sp = el.querySelector("span");   // bara texten "Räknar täckningen …" läses upp, procenten är för ögat
    if (sp) sp.textContent = `${Math.round(this.counts * 100)} %`; else el.innerHTML = `Räknar täckningen … <span aria-hidden="true">${Math.round(this.counts * 100)} %</span>`;
  },
  // golvskiktet (inne på golvet, ute på marken) + panelernas resultat
  coverShow() {
    const R = this.coverRes; this.coverTakeAway();
    if (this.cover && R && R.per && this.k._scen) {
      const G = this.coverGrid, of = this.test && this.test.of;
      const itemList = (test) => [...R.per].filter(([id]) => (test ? id !== of : id !== "test")).map(([, t]) => t);
      R.now = WT.combine(G, itemList(false), this.band);
      R.including = this.test && R.per.has("test") ? WT.combine(G, itemList(true), this.band) : null;
      const v = R.including || R.now, g = new THREE.Group(), colour = CLS.map((x) => x[3]); g.name = "wifitackning";
      for (const indoor of [true, false]) {
        const tex = character(WT.canvas(G, v, indoor, colour)); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
        const geo = new THREE.PlaneGeometry(G.nx * G.step, G.nz * G.step); geo.rotateX(-Math.PI / 2);
        const m = decal(geo, tex);
        m.position.set(G.x0 + (G.nx * G.step) / 2, indoor ? 0.06 : G.level + 0.04, G.z0 + (G.nz * G.step) / 2); m.renderOrder = 6; g.add(m);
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
    const R = this.coverRes, G = this.coverGrid, bandT = this.band ? "5 GHz" : "2,4 GHz";
    let h = `<section class="tackav" aria-label="Täckning"><h3 class="nh">Täckning – uppskattning, inte mätt</h3>
      <div class="nband" role="group" aria-label="Band">${["2,4 GHz", "5 GHz"].map((t, i) => `<button type="button" data-act="network" data-n="band" data-b="${i}" aria-pressed="${this.band === i}">${this.band === i ? "✓ " : ""}${t}</button>`).join("")}</div>
      <p class="sam tackpr" aria-live="polite">${this.counts != null ? "Räknar täckningen …" : ""}</p>`;
    if (R && R.error) h += `<p class="varn">${esc(R.error)}</p>`;
    else if (R && R.now) {
      const S = WT.sumUp(G, R.now), sv = S.room.filter((r) => r.kl > 0).slice(0, 5);
      h += `<p class="sam"><strong>Huset på ${bandT}: ${S.indoor[0]} % bra · ${S.indoor[1]} % medel · ${S.indoor[2]} % svag.</strong> Tomten: ${S.outdoor[0]} % bra · ${S.outdoor[1]} % medel · ${S.outdoor[2]} % svag.</p>`;
      h += sv.length ? `<p class="sam">Svagast inne:</p><ul class="nlista">${sv.map((r) => `<li><button type="button" class="ovpost" data-act="network" data-n="room" data-id="${esc(r.room.id)}">${esc(r.room.nameLabel)}<span class="kat">${CLS[r.kl][2]} – ungefär ${Math.round(r.including)} dBm</span></button></li>`).join("")}</ul>` : `<p class="sam">Alla rum har bra täckning på ${bandT}.</p>`;
      h += `<p class="sam">I golvet: prick = bra (minst ${WT.LIMIT[0]} dBm), slät = medel, kryss = svag eller ingen (under ${WT.LIMIT[1]} dBm). Räknat från ${R.noder.length} noders platser i 3D och väggarnas dämpning${this.calText()}${R.away.length ? `; räknas inte (offline eller utan plats): ${esc(R.away.join(", "))}` : ""}. Möbler, människor, störningar och antennernas riktning räknas inte, så verkligheten kan skilja mycket. Råden under Att göra bygger bara på uppmätta data.</p>`;
    }
    return h + `<button type="button" class="alla" data-act="network" data-n="test">Prova en ny nod här</button></section>`;
  },

  // ---------- prova en flytt: en spöknod (id "prov") som dras; dess täckning ersätter den riktiga nodens ----------
  testMesh() {
    const n = this.test.of && this.network.noder.find((q) => q.id === this.test.of), part = new THREE.Group(); part.position.copy(this.test.p);
    const icon = sprite(this.icon(n || { roll: "nod" }), { opacity: 0.6 });
    icon.renderOrder = 24; icon.userData.px = 36; part.add(icon);
    const sign = textSign(["Prov: " + this.test.nameLabel], { width: 512, height: 92, frame: "#4fd1ff" });
    signOn(sign, part);
    part.userData = { nod: "test", type: "saved", icon, radius: 22 }; this.mesh.set("test", part);
    return part;
  },
  testStart(of) {
    const m = of && this.mesh.get(of), n = of && this.network.noder.find((q) => q.id === of), t = this.k._controls.target;
    const p = m ? m.position.clone().add(new THREE.Vector3(1.5, 0, 0)) : new THREE.Vector3(t.x, 1, t.z);
    this.testClear(); this.test = { of: m ? of : null, nameLabel: n ? n.nameLabel : "Ny nod", p };
    this.cover = true; this.sync(); this.draw(); this.showTest();
  },
  showTest() {
    const P = this.test; if (!P) return this.showOverview();
    let h = `${phHtml(`Prov: ${esc(P.nameLabel)}`)}
      ${this.k._finHtml("network", "test", "Flytta provnoden", 'data-act="network" data-n="step"', "")}
      <div class="vx provres">${this.testResult()}</div>
      <p class="sam">Dra den halvgenomskinliga noden märkt "Prov", eller använd pilarna. Täckningen räknas om när du släpper.${P.of ? " Den riktiga noden står kvar tills du sparar." : ""} Uppskattning, inte mätt.</p>`;
    if (P.of) h += `<button type="button" class="alla" data-act="network" data-n="provspara">Jag har flyttat den hit – spara platsen</button>`;
    h += `<button type="button" class="alla" data-act="network" data-n="provslut">Avsluta provet</button>`;
    this.prepare("Prov: " + P.nameLabel, true); this.selected = "test"; this.overview = false; this.client = null;
    this.k._panel.innerHTML = h; this.k._panel.hidden = false;
    this.k._panel.querySelector(".x").focus({ preventScroll: true });
    this.k._drawNow();
  },
  testResult() {
    const R = this.coverRes, P = this.test; if (!P) return "";
    if (!R || !R.including) return `<p class="sam">Räknar …</p>`;
    const G = this.coverGrid, A = WT.sumUp(G, R.now), B = WT.sumUp(G, R.including), bandT = this.band ? "5 GHz" : "2,4 GHz";
    const nowRoom = new Map(A.room.map((r) => [r.room.id, r])), changeOf = B.room.map((r) => [nowRoom.get(r.room.id), r]).filter(([a, b]) => a && a.kl !== b.kl);
    const n = P.of && this.network.noder.find((q) => q.id === P.of), far = n ? n.parentEl : (this.network.noder.find((q) => q.roll === "main") || {}).id;
    const fm = far && this.mesh.get(far), gm = this.mesh.get("test"), L = fm && gm ? WT.link(this.k, gm.position, fm.position) : null;
    const lk = (v) => `${CLS[WT.clsDbm(v)][2].toLowerCase()} (ungefär ${Math.round(v)} dBm)`;
    let h = `<dl><dt>Huset bra (${bandT})</dt><dd>nu ${A.indoor[0]} % → med provet ${B.indoor[0]} %</dd><dt>Huset svag</dt><dd>nu ${A.indoor[2]} % → med provet ${B.indoor[2]} %</dd><dt>Tomten bra</dt><dd>nu ${A.outdoor[0]} % → med provet ${B.outdoor[0]} %</dd>`;
    if (fm) h += `<dt>Länk till ${esc(this.help().nameLabel(far))} (uppskattad)</dt><dd>${L ? `2,4 GHz ${lk(L[0])} · 5 GHz ${lk(L[1])}` : "utom räckvidd"}${n && n.link ? ` · i dag uppmätt: ${esc(n.link.rad)}` : ""}</dd>`;
    h += `</dl>`;
    h += changeOf.length ? `<ul class="nleg">${changeOf.map(([a, b]) => `<li>${esc(b.room.nameLabel)}: ${CLS[a.kl][2].toLowerCase()} → ${CLS[b.kl][2].toLowerCase()} (${b.kl < a.kl ? "bättre" : "sämre"})</li>`).join("")}</ul>` : `<p class="sam">Inget rum byter klass på ${bandT}.</p>`;
    return h;
  },
  testCard() { const R = this.coverRes; if (!R || !R.including) return ""; const A = WT.sumUp(this.coverGrid, R.now), B = WT.sumUp(this.coverGrid, R.including); return `Räknat: huset ${B.indoor[0]} % bra med provet, ${A.indoor[0]} % nu.`; },
  async testSave() {
    const P = this.test, m = P && P.of && this.mesh.get(P.of), g = this.mesh.get("test"); if (!m || !g) return; if (this.k._isLast("network", P.of)) return this.status("Läget är låst. Lås upp för att ändra.");
    const of = P.of, previously = [m.position.x, m.position.z, m.userData.type], before = this.k._undoPos("network", of); this.k._saverForget(["test", of], ["network"]);
    m.position.x = g.position.x; m.position.z = g.position.z; m.userData.type = "saved";
    if (!(await this.save(of))) { [m.position.x, m.position.z, m.userData.type] = previously; this.drawLinks(); this.k._drawNow(); return; }   // provet ligger kvar, statusraden säger att det inte gick
    this.testClear(); this.k._undoNote("network", of, before);
    this.test = null; this.draw(); this.show(of); this.status("Sparat.");
  },
  testEnd() { this.testClear(); const of = this.test && this.test.of; this.test = null; this.k._saverForget(["test"], ["network"]); this.draw(); if (of) this.show(of); else this.showOverview(true); },

  panelClick(b) {
    const n = b.dataset.n;
    if (n.startsWith("till-")) return swapNetwork(this.k, n.slice(5));
    if (n === "step") return this.step(b.dataset.d);
    if (n === "band") { this.band = +b.dataset.b; return this.coverShow(); }
    if (n === "room") { const r = (this.k._data.room || []).find((q) => q.id === b.dataset.id); return r && this.k._flyTo && this.k._flyTo((r.box[0] + r.box[2]) / 2, (r.box[1] + r.box[3]) / 2, 9); }
    if (n === "test") return this.testStart(b.dataset.id || null);
    if (n === "provspara") return this.testSave();
    if (n === "provslut") return this.testEnd();
    if (n === "fresh") return this.newNod();
    if (n === "away") return this.takeAway(b.dataset.id);
    if (n === "oversikt") return this.showOverview(true);
    if (n === "klient") { const c = this.network && this.network.clients[+b.dataset.i]; return c && this.showClient(c.mac); }
    if (n === "flygk") { const c = this.placed().find((p) => p.mac === this.client); return c && this.k._flyTo && this.k._flyTo(c.p.x, c.p.z, 7); }
    if (n === "nod" && b.dataset.id) { const m = this.mesh.get(b.dataset.id); if (m && this.k._flyTo) this.k._flyTo(m.position.x, m.position.z, 9); return this.show(b.dataset.id); }
  },
  closed() { this.selected = null; this.overview = false; this.client = null; if (this.test) { this.testClear(); this.test = null; this.draw(); } else this.highlight(); },
  // klienter som knappar (bara admin ser lagret). Index i nat.klienter, MAC syns aldrig i gränssnittet.
  clientList(itemList, pl, withNod) {
    const N = this.network, x = this.help();
    return `<ul class="nlista">${itemList.slice().sort((a, b) => a.nameLabel.localeCompare(b.nameLabel, "sv")).map((c) => `<li><button type="button" class="ovpost" data-act="network" data-n="klient" data-i="${N.clients.indexOf(c)}">${esc(readableName(c.nameLabel))}<span class="kat">${withNod ? `via ${esc(x.nameLabel(c.nod))} · ` : ""}${esc(BAND[c.band] || "okänt band")}${pl.has(c.mac) ? " · syns i 3D" : ""}</span></button></li>`).join("")}</ul>`;
  },
  // en klients panel: nod, band, trafik, status och plats. tplink_deco ger ingen signalstyrka per klient.
  showClient(mac, silent) {
    const N = this.network, c = N && N.clients.find((q) => q.mac === mac);
    if (!c) { if (!silent) return; this.client = null; return this.showOverview(); }
    const x = this.help(), t = this.last(), p = this.placed().find((q) => q.mac === mac), nod = N.noder.find((n) => n.id === c.nod);
    const dd = (k, v) => (v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : "");
    let h = `${phHtml(esc(readableName(c.nameLabel)))}
      <div class="vx"><dl>${dd("Status", "Online – ansluten nu")}${dd("Går via", x.nameLabel(c.nod) + (nod && nod.online === false ? " (noden svarar inte)" : ""))}${dd("Band", BAND[c.band] || "okänt band")}
      ${c.signal ? dd("Signal", `${c.signal}${c.quality != null ? " (" + cls(c.quality)[2].toLowerCase() + ")" : ""}`) : ""}
      ${c.downward != null ? dd("Trafik nu", `ner ${Math.round(c.downward)} kB/s · upp ${Math.round(c.up)} kB/s`) : ""}${dd("Plats", p ? `Syns i 3D (${p.device})` : "Ingen – prick vid noden (inte kopplad till en placerad enhet i Home Assistant)")}</dl></div>
      <p class="sam">${c.signal ? "" : `Signalstyrka för den här klienten visas inte: ${esc(N.sourceName || N.source)} rapporterar ingen.`}${t ? ` Läst ${esc(t)}.` : ""}</p>`;
    if (p) h += `<button type="button" class="alla" data-act="network" data-n="flygk">Visa i 3D</button>`;
    if (nod) h += `<button type="button" class="alla" data-act="network" data-n="nod" data-id="${esc(nod.id)}">Visa ${esc(nod.nameLabel)}</button>`;
    h += WHOLE_THE_NETWORK;
    this.prepare(c.nameLabel); this.selected = null; this.overview = false; this.client = mac; this.highlight();
    this.k._panel.innerHTML = h; this.k._panel.hidden = false;
    if (!silent) this.k._panel.querySelector(".x").focus({ preventScroll: true });
    this.k._drawNow();
  },
};

// ---------- Zigbee-nätet (PLAN-3D fas 4c, flyttat hit i PLAN-WIFI steg 3) ----------
// Länkarna ur Z2M:s nätverkskarta ritas mellan Zigbee-enheternas egna symboler (kortets _zbMesh). Kartan hämtas via datakällan
// (kalla.natkarta(): MQTT genom HA:s websocket, ~1 min skanning) bara när admin trycker, och sparas komprimerad i sg_zigbee_natt
// så att den visas direkt nästa gång. Aldrig i export eller tvillingfil. fn/zigbee.js skapar styrningen och kopplar den till kortet.
const ZB_MAP = "sg_zigbee_natt";
export function zigbeeNetwork(card, rotation) {
  return {
    k: card, rotation, turnedOn: false, mapData: null, network: null, group: null,
    admin() { return this.k.isAdmin(); },
    button() { return this.rotation.querySelector('.natval [data-nat="zigbee"]'); },
    sync() { if (this.k._networkLayer) this.k._networkLayer.sync(); },
    stop() { this.toggle(false, true); },
    // kortet frågar: ska koordinatorn stå med bland enheterna (bara när nätet visas)
    extra() { return this.turnedOn && this.admin() ? [{ id: COORD, nameLabel: "Koordinator (Zigbee-adaptern)", ent: null, area: null, of: false, modelRef: null, boat: null, coord: true }] : []; },
    // kortet säger till när Zigbee-lagret slås på/av: nätet följer med av
    zigbeeMode(turnedOn) { if (!turnedOn && this.turnedOn) this.toggle(false, true); else this.sync(); },

    async toggle(turnedOn, silent, o = {}) {
      if (turnedOn && !this.admin()) return;
      if (turnedOn) await loadPanel(this.k);
      if (turnedOn && this.k._mode) this.k._mode.opens("nat-zigbee");   // U6a: ett verktyg i taget
      this.turnedOn = !!turnedOn; this.sync();
      if (!this.turnedOn) {
        if (this.group) { release(this.group); this.group = null; }
        if (this.k._networkPanel && this.k._panel) this.k._closePanel(false);
        if (this.k._zbOn && this.k._fn && !this.k._fn.active("zigbee")) await this.k._zigbee(false);   // enheterna visades bara för nätet
        else if (!silent && this.k._zbOn) await this.k._zigbee(true);   // koordinatorn försvinner
        this.k._networkPanel = false; this.k._drawNow(); return;
      }
      if (this.k._displayMode !== 1 && this.k._assignDisplayMode) this.k._assignDisplayMode(1, !this.k._withoutMotion());   // meshen går inne i huset: lyft taket
      if (!this.k._zbOn) await this.k._zigbee(true);
      try { if (!this.mapData) this.mapData = await this.k._readOut(ZB_MAP); this.errorText = ""; } catch (e) { console.warn("sg-hus-3d: sparad nätverkskarta", e); this.errorText = "Den sparade nätverkskartan kunde inte läsas."; }
      if (!this.turnedOn) return;
      await this.k._zigbee(true);   // ritar om enheterna med koordinatorn
      this.draw(); this.showPanel();
      if (!this.mapData && !o.withoutRetrieval) this.retrieve();
    },

    // ~1 minut: Z2M skannar nätet. En hämtning åt gången.
    async retrieve() {
      if (this.retrieving || !this.admin()) return;
      const b = this.button();
      this.retrieving = true; this.errorText = ""; if (b) b.setAttribute("aria-busy", "true"); this.showPanel();
      try {
        const source = await this.k._source();
        if (!source.networkMap) throw new Error("Källan saknar nätverkskarta");
        this.mapData = compress(await source.networkMap());
        try { await this.k._writeTo(ZB_MAP, this.mapData); } catch (e) { console.warn("sg-hus-3d: kunde inte spara nätverkskartan", e); }
      } catch (e) {
        console.warn("sg-hus-3d: nätverkskartan", e);
        this.errorText = /tid/i.test(e.message) ? "Zigbee2MQTT svarade inte inom 3 minuter." : "Kunde inte hämta kartan från Zigbee2MQTT (" + e.message + ").";
      }
      this.retrieving = false; if (b) b.setAttribute("aria-busy", "false");
      if (this.turnedOn) { this.draw(); this.showPanel(); }
    },

    build() { this.network = ADAPTERS.zigbee2mqtt(this.mapData, this.k._hass); return this.network; },
    nameLabel(l, side) { const id = side ? l.kb : l.ka, d = id && this.k._zbData && this.k._zbData[id]; return d ? d.nameLabel : ((this.mapData.noder[side ? l.b : l.a] || [, side ? l.b : l.a])[1]); },

    // vilka länkar som ritas: slutenhetens förälder (annars starkaste), routerns/koordinatorns två starkaste routerlänkar
    subset() {
      const N = this.network, mesh = this.k._zbMesh || new Map(), per = {}, type = {};
      for (const n of N.noder) type[n.ieee] = n.roll;
      for (const l of N.linkList) for (const [x, y] of [[l.a, l.b], [l.b, l.a]]) (per[x] ||= []).push({ l, neighbour: y });
      const chosen = new Set(), router = (g) => type[g] && type[g] !== "end";
      // NET-2: vald enhet → bara dess länkar; standard → varje enhets väg mot koordinatorn (starkaste vägen); "alla" = som förut
      const selected = this.focusId && N.noder.find((n) => n.id === this.focusId);
      if (selected) for (const x of per[selected.ieee] || []) chosen.add(x.l);
      const rotation = N.noder.find((n) => n.roll === "main"); this.direction = new Map();   // länk -> ieee för den sida som pulsen går från
      if (!selected && !this.allLinks && rotation) {
        const bestOf = { [rotation.ieee]: [Infinity, 0, null] }, done = new Set();   // [svagaste länken på vägen, antal hopp, länken in]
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
      const g = new THREE.Group(), M = linkMat(); g.name = "zigbee_natt";
      const { out, without } = this.subset();
      this.weakOnes = [];
      for (const x of out) {
        const A = x.a.position, B = x.b.position, k = cls(x.l.quality);
        if (A.distanceTo(B) < 0.05) continue;
        drawLink(g, M, A, B, k, 19.6);
        if (k[1] !== "svag") continue;
        const middle = arcPoint(A, B, 0.5), sp = this.digit(x.l.card); sp.position.copy(middle); g.add(sp);
        this.weakOnes.push({ x, middle });
      }
      const networkNoder = [], pulses = [], sett = new Set();
      for (const x of out) {
        for (const [m, id] of [[x.a, x.l.ka], [x.b, x.l.kb]]) if (!sett.has(id)) { sett.add(id); networkNoder.push({ p: m.position, large: id === COORD }); }
        const [from, to] = this.direction.get(x.l) === x.l.b ? [x.b, x.a] : [x.a, x.b];
        if (pulses.length < 60 && this.direction.has(x.l)) pulses.push((t) => arcPoint(from.position, to.position, t));
      }
      networkScen(this.k, g, networkNoder, pulses);
      this.count = { drawn: out.length, without, weakOnes: this.weakOnes.length, alla: this.network.linkList.length };
      this.group = g; this.k._scen.add(g); this.k._drawNow();
    },
    // siffran på en svag länk: röd ruta med mörk kant och vit text (kontrast > 4,5:1), ~26 px hög
    digit(txt) {
      const c = document.createElement("canvas"); c.width = 96; c.height = 56;
      const x = c.getContext("2d");
      x.fillStyle = "#1b1b1b"; x.fillRect(0, 0, 96, 56); x.fillStyle = "#b3261e"; x.fillRect(5, 5, 86, 46);
      x.fillStyle = "#fff"; x.font = "bold 34px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(txt, 48, 30);
      const t = character(c);
      const sp = sprite(t);
      sp.renderOrder = 22; sp.userData.px = 26 * 96 / 56; sp.userData.form = 56 / 96; return sp;
    },
    scale() { if (this.turnedOn && this.group && this.focusId !== (this.k._zbSelected || null)) this.draw(); scaleGroup(this.group, this.k); },   // från kortets _zbSkala
    redraw() { if (this.turnedOn) this.draw(); },        // kortet har ritat om enheterna (ny plats, flytt): länkarna följer med
    time() { const t = this.mapData && new Date(this.mapData.t); return t ? t.toLocaleString(globalThis.sgLoc || "sv-SE", { weekday: "short", hour: "2-digit", minute: "2-digit" }) : ""; },

    // översiktspanelen: summa, förklaring, svaga länkar (flyger dit) och knappen Hämta ny karta
    showPanel() {
      const k = this.k;
      if (!this.turnedOn || (k._zbSelected && !k._networkPanel)) return;
      const a = this.count, weakOnes = (this.weakOnes || []).slice().sort((p, q) => p.x.l.lqi - q.x.l.lqi);
      let h = `${phHtml("Zigbee-nätet")}${networkChoiceHtml(k, "znat", "zigbee")}`;
      if (this.mapData && a) h += `<p class="sam"><strong>${zigbeeHeadline(a.weakOnes)}</strong></p>`;
      if (this.retrieving) h += `<p class="sam" role="status">Hämtar nätverkskartan från Zigbee2MQTT – det tar ungefär en minut.${this.mapData ? " Den förra visas så länge." : ""}</p>`;
      if (this.errorText) h += `<p class="varn" role="alert">${esc(this.errorText)}</p>`;
      if (this.mapData && a) {
        h += `<p class="sam">Karta från ${esc(this.time())} · ${a.drawn} länkar visas · <strong>${a.weakOnes} svaga</strong>${a.without ? ` · ${a.without} till enheter utan plats visas inte` : ""}.</p>
        ${legend([" (LQI 120+)", " (60–119)", " (under 60)"], false, ", med siffra")}
        <p class="sam">${this.allLinks ? "Varje enhet visar sin förälder, routrar sina två starkaste länkar." : "Varje enhet visar sin starkaste väg till koordinatorn."} Tryck på en enhet för att bara se dess länkar. LQI är en ögonblicksbild.</p>
        <button type="button" class="alla" data-act="znat" data-n="alla" data-key="znalla" aria-pressed="${!!this.allLinks}">Visa fler länkar</button>`;
        if (weakOnes.length) h += `<h3 class="nh">Svaga länkar</h3><ul class="nlista">${weakOnes.slice(0, 12).map((s, i) => `<li><button type="button" class="ovpost" data-act="znat" data-n="${i}">${esc(this.nameLabel(s.x.l, 0))} – ${esc(this.nameLabel(s.x.l, 1))}<span class="kat">LQI ${s.x.l.lqi}</span></button></li>`).join("")}</ul>`;
        this.weakList = weakOnes;
      } else if (!this.retrieving && !this.errorText) h += `<p class="sam">Ingen nätverkskarta hämtad ännu.</p>`;
      h += `<button type="button" class="alla" data-act="znat" data-n="retrieve" data-key="znh"${this.retrieving ? ' aria-busy="true" disabled' : ""}>${this.retrieving ? "Hämtar …" : "Hämta ny karta (≈ 1 min)"}</button>`;
      const focus = k.shadowRoot.activeElement && k._panel.contains(k.shadowRoot.activeElement) ? k.shadowRoot.activeElement.dataset.key : null;
      k._selected = null; k._plantSelected = null; k._zbSelected = null; k._lampSelected = null; k._networkPanel = true;
      if (k._networkLayer) k._networkLayer.closed();   // Wi-Fi-panelen ersätts
      k._panel.setAttribute("aria-label", "Zigbee-nätet"); k._panel.innerHTML = h; k._panel.hidden = false;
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

    // rader i enhetens panel: alla grannar ur kartan, starkast först
    panelRows(id) {
      if (!this.turnedOn || !this.mapData) return "";
      const N = this.network || this.build(), nod = N.noder.find((n) => n.id === id);
      if (!nod) return `<p class="sam">Enheten finns inte i nätverkskartan från ${esc(this.time())}.</p>`;
      const l = N.linkList.filter((p) => p.a === nod.ieee || p.b === nod.ieee).sort((p, q) => q.lqi - p.lqi);
      if (!l.length) return `<p class="sam">Inga länkar i kartan från ${esc(this.time())}${nod.online === false ? " – enheten svarade inte på skanningen" : ""}.</p>`;
      const isIt = (p) => p.a === nod.ieee, roll = (p) => (p.rel === 1 && !isIt(p)) || (p.rel === 2 && isIt(p)) ? "förälder" : (p.rel === 1 && isIt(p)) || (p.rel === 2 && !isIt(p)) ? "barn" : "neighbour";
      const rows = l.slice(0, 8).map((p) => { const k = cls(p.quality); return `<li><span class="nl nl-${k[1]}" aria-hidden="true"></span>${esc(this.nameLabel(p, isIt(p) ? 1 : 0))} <span class="kat">${roll(p)} · LQI ${p.lqi} (${k[2].toLowerCase()})</span></li>`; }).join("");
      return `<h3 class="nh">Länkar (karta från ${esc(this.time())})</h3><ul class="nleg">${rows}</ul>${l.length > 8 ? `<p class="sam">+ ${l.length - 8} till.</p>` : ""}`;
    },
  };
}
