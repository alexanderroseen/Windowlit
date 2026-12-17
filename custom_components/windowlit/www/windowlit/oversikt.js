// Gemensamma delar för översiktens funktioner (PLAN-3D fas 1): Är allt OK?, Hemma/borta, Bussen, Väder, Riktig sol.
// En plats för texthjälp, ikoner, fel-symbolen och animationstakten – så att alla rader ser ut och beter sig likadant.
import * as THREE from "./three.module.min.js";

export const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const ovIndoor = () => Object.assign(document.createElement("div"), { className: "ovinne" });
export const ovStatus = (k = "ovstatus") => { const p = Object.assign(document.createElement("p"), { className: k }); p.setAttribute("role", "status"); p.setAttribute("aria-live", "polite"); return p; };   // statusrad som skärmläsare läser upp
export const character = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };   // canvas → textur i rätt färgrymd
export const sprite = (map, o) => new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, ...o }));   // skylt som alltid syns ovanpå
export const styleEl = (css) => Object.assign(document.createElement("style"), { textContent: css });
export const cloth = (s = 128) => Object.assign(document.createElement("canvas"), { width: s, height: s });   // kvadratisk canvas för texturer
export const decal = (geo, map) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 }));   // N13-7c: textur som ligger på en yta (fanns i tre kopior)
export const glowTex = (stop) => { const c = cloth(), x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [p, f] of stop) g.addColorStop(p, f); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return character(c); };   // N13-7c: rund glöd (fanns i fyra kopior)
export const strypt = (o, h, force, ms = 2000) => {   // högst en omräkning per ms (HA skickar nytt hass vid varje ändring); den sista ändringen kommer alltid med
  o.latestH = h; const now = Date.now(), v = ms - (now - (o.time || 0));
  if (!force && v > 0) { if (!o.tm) o.tm = setTimeout(() => { o.tm = 0; o.update(o.latestH, true); }, v); return true; }
  o.time = now; return false;
};
export const number = (v, d = 1) => Number(v).toFixed(d).replace(".", self.sgD||",").replace(/[,.]0$/, "").replace(/^-/, "−");
/** Knappen som klicket träffade, om den ligger i el (N13-7f). */
/** Geometri ur positioner (+ index) (N13-7f). */
export const geom = (p, i) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); if (i) g.setIndex(i); return g; };
export const button = (e, el) => { const b = e.target.closest("button"); return b && el.contains(b) ? b : null; };
export function notify(t) { clearTimeout(this.stm); this.statusEl.textContent = t || this.error || ""; if (t) this.stm = setTimeout(() => { this.statusEl.textContent = this.error || ""; }, 8000); }   // panelernas statusrad, 8 s
export const kl = (d) => new Date(d).toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
export const nameOn = (h, id) => { const s = h && h.states && h.states[id]; return String((s && s.attributes.friendly_name) || id.split(".")[1].replace(/_/g, " ")).trim(); };
export const data = (card) => (card._data && card._data.surroundings) || {};

// "Varje siffra säger källa och tid" (GENOMGANG #11): en hopfälld rad "Källa och tid" under översiktsraden med
// en post per siffra: vad, vilken sensor (namn + entity_id), när den uppdaterades. Svarar den inte blir posten grå
// och säger det i text. Bara listan byts när värdena ändras – summary står kvar, så fokus och öppet läge behålls.
// poster: [{ vad: "Effekt nu", id: "sensor.x" }] (id får saknas → "ingen sensor").
export const updTime = (s) => {
  const t = s && Date.parse(s.last_reported || s.last_updated || s.last_changed); if (!Number.isFinite(t)) return "";
  const d = new Date(t), now = new Date(), min = (now - d) / 60000;
  const day = d.toDateString() === now.toDateString() ? "" : d.toLocaleDateString(globalThis.sgLoc || "sv-SE", { day: "numeric", month: "short" }) + " ";
  return `uppdaterad ${day}${kl(d)}${min > 60 ? " – gammalt värde" : ""}`;
};
export function coldCell() {
  const el = document.createElement("details"); el.className = "ovlista ovkalla";
  el.innerHTML = `<summary>Källa och tid</summary><ul></ul>`;
  const ul = el.querySelector("ul"); let html = "";
  el.assign = (h, poster) => {
    const fresh = poster.map((p) => {
      const s = p.id && h && h.states && h.states[p.id], dead = !s || s.state === "unavailable" || s.state === "unknown";
      const source = p.id ? `${esc(s ? nameOn(h, p.id) : p.id)} <span class="ovid">${esc(p.id)}</span>` : "ingen sensor";
      const time = !p.id ? "" : !s ? "finns inte i HA" : dead ? `svarar inte${updTime(s) ? " (" + updTime(s).replace("uppdaterad", "senast") + ")" : ""}` : updTime(s);
      return `<li${dead ? ' class="ovgra"' : ""}><span><b>${esc(p.what)}:</b> ${source}${time ? " · " + esc(time) : ""}</span></li>`;
    }).join("");
    el.hidden = !poster.length;
    if (fresh !== html) { ul.innerHTML = fresh; html = fresh; }
  };
  return el;
}

const svg = (d) => `<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const ICON = {
  ok: svg("M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m-1.5 14.6-4.3-4.3 1.4-1.4 2.9 2.9 6.3-6.3 1.4 1.4z"),
  warn: svg("M12 2 1 21h22zm1 15h-2v-2h2zm0-4h-2V9h2z"),
  info: svg("M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m1 15h-2v-6h2zm0-8h-2V7h2z"),   // P1: inte kopplat / vet inte (varken ok eller varning)
  home: svg("M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"),
  bus: svg("M4 16c0 .9.4 1.7 1 2.2V20a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1h8v1a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1.8c.6-.5 1-1.3 1-2.2V6c0-3.5-3.6-4-8-4S4 2.5 4 6zm3.5 1a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3m9 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3M18 11H6V6h12z"),
  thermo: svg("M15 13V5a3 3 0 0 0-6 0v8a5 5 0 1 0 6 0m-3-9a1 1 0 0 1 1 1v3h-2V5a1 1 0 0 1 1-1"),
  lightning: svg("M7 2v11h3v9l7-12h-4l4-8z"),
  cloud: svg("M19.4 10A7 7 0 0 0 6.3 8 5.5 5.5 0 0 0 6.5 19h12.5a4.5 4.5 0 0 0 .4-9"),
};

// fel-symbolen: samma utseende som "svarar inte/fel" i lagret Visa: (mörk skiva, gul ring, "!") – inte bara färg
export function errorSprite() {
  const c = cloth();
  const x = c.getContext("2d");
  x.beginPath(); x.arc(64, 64, 54, 0, Math.PI * 2); x.fillStyle = "rgba(20,26,46,0.92)"; x.fill();
  x.lineWidth = 10; x.strokeStyle = "#ffb020"; x.stroke();
  x.fillStyle = "#ffffff"; x.font = "bold 76px system-ui,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("!", 64, 68);
  const tex = character(c);
  const sp = sprite(tex);
  sp.renderOrder = 25; sp.scale.set(1.1, 1.1, 1);
  return sp;
}

// skylt med text (temperaturen på fasaden, bussens skylt): mörk rundad platta, vit text
export function textSign(rows, { width = 512, height = 160, scale = 3, frame = "#ffffff", dense = false } = {}) {   // tat: helt täckande platta (ljust golv bakom lyser annars igenom)
  const c = document.createElement("canvas"); c.width = width; c.height = height;
  const tex = character(c);
  const sp = sprite(tex);
  sp.renderOrder = 22; sp.scale.set(scale, scale * height / width, 1);
  sp.userData.draw = (r, opt = {}) => {
    const x = c.getContext("2d"); x.clearRect(0, 0, width, height);
    const rr = 26; x.beginPath(); x.moveTo(rr, 4); x.arcTo(width - 4, 4, width - 4, height - 4, rr); x.arcTo(width - 4, height - 4, 4, height - 4, rr); x.arcTo(4, height - 4, 4, 4, rr); x.arcTo(4, 4, width - 4, 4, rr); x.closePath();
    x.fillStyle = dense ? "#0e1322" : "rgba(14,19,34,0.9)"; x.fill(); x.lineWidth = 6; x.strokeStyle = opt.frame || frame; x.stroke();
    x.fillStyle = "#ffffff"; x.textAlign = "center"; x.textBaseline = "middle";
    const n = r.length, h = (height - 20) / n;
    r.forEach((t, i) => {
      x.font = `${i === 0 ? "bold " : ""}${Math.round(h * (i === 0 ? 0.72 : 0.56))}px system-ui,sans-serif`;
      x.fillText(t, width / 2, 10 + h * (i + 0.5));
      if (opt.crossOut === i) { const w = x.measureText(t).width; x.lineWidth = 7; x.strokeStyle = "#ffb020"; x.beginPath(); x.moveTo(width / 2 - w / 2, 10 + h * (i + 0.5)); x.lineTo(width / 2 + w / 2, 10 + h * (i + 0.5)); x.stroke(); }
    });
    tex.needsUpdate = true;
  };
  sp.userData.draw(rows);
  return sp;
}

// animationstakt: nästa bild direkt på kvalitet hög, annars högst ~30 bilder/s. Ingen animation vid reducerad rörelse.
export function nextCell(card) {
  if (!card._scen || card._withoutMotion()) return;
  if (card._q === "high") { card._drawNow(); return; }
  if (card._ovTm) return;
  card._ovTm = setTimeout(() => { card._ovTm = 0; card._drawNow(); }, 28 - performance.now() + card._latest);   // räknat från förra bildens start: jämn takt
}

// verklig norr/öster i modellens x/z (huset är vridet), för vind och väderstreck
export function axes(card) {
  const n = (data(card).geo && data(card).geo.north) || [0, -1];
  return { N: n, O: [-n[1], n[0]] };
}
// kompassriktning (grader medurs från norr) -> enhetsvektor i x/z
export function direction(card, degrees) {
  const { N, O } = axes(card), a = degrees * Math.PI / 180;
  return [Math.sin(a) * O[0] + Math.cos(a) * N[0], Math.sin(a) * O[1] + Math.cos(a) * N[1]];
}

export function release(obj) {
  if (!obj) return;
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    for (const m of [].concat(o.material || [])) { if (m.map) m.map.dispose(); m.dispose(); }
  });
  if (obj.parent) obj.parent.remove(obj);
}
export { THREE };
