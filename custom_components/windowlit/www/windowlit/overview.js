

import { nameOnce, inLine } from "./fn/text.js";
import * as THREE from "./three.module.min.js";
import { t as tr, dateLoc, hhmm } from "./fn/lang.js";

// The worker owns its script once constructed. The temporary URL belongs to the caller.
export function scriptWorker(code) {
  const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
  try { return new Worker(url); }
  finally { URL.revokeObjectURL(url); }
}

/* A sign, a symbol or a glow is whole or not there: the cut through a storey goes by the point it stands on, not by each point of its picture.
   What stands within a quarter of a metre above the cut still counts as below: a camera under the ceiling, the outdoor temperature by the door. */
export const STAND = 0.25;
export const wholeSprites = (shader) => shader.replace("#include <clipping_planes_vertex>", `#if NUM_CLIPPING_PLANES > 0\n\tvClipPosition = - ( modelViewMatrix[ 3 ].xyz - ( viewMatrix * vec4( 0.0, ${STAND}, 0.0, 0.0 ) ).xyz );\n#endif`);
if (THREE.ShaderLib && THREE.ShaderLib.sprite) THREE.ShaderLib.sprite.vertexShader = wholeSprites(THREE.ShaderLib.sprite.vertexShader);


/* The signs in the 3D picture. What is hidden is a list in this browser: a whole sort ("power") or one sign of it ("power:sensor.fridge"). What is not in the list is shown. */
export const SIGNS = [["power", "Power (appliances and rooms)"], ["indoor", "Indoor temperature"], ["outdoor", "Outdoor temperature"], ["work", "Machines at work"], ["robots", "Vacuum cleaners and mowers"], ["pets", "Pets"], ["cameras", "Cameras"], ["bus", "The next bus"], ["sun", "Sunrise and sunset"]];
export const signHidden = () => { try { const l = JSON.parse(localStorage.getItem("sg_skyltar")); return Array.isArray(l) ? l.filter((x) => typeof x === "string") : []; } catch (e) { return []; } };
export const signOn = (sort, one, h = signHidden()) => !h.includes(sort) && !(one && h.includes(`${sort}:${one}`));
/** key: a sort, or sort:one. False when this browser cannot save it. */
export const setSign = (key, on) => { try { localStorage.setItem("sg_skyltar", JSON.stringify([...signHidden().filter((x) => x !== key), ...(on ? [] : [key])])); return true; } catch (e) { return false; } };
/* Every sign that is made, so that they can make room for each other (fn/sign-room.js). One that is thrown away disappears from here by itself. */
const made = new Set();
export const heedSign = (o) => { made.add(new WeakRef(o)); return o; };
export const signsMade = () => { const l = []; for (const r of made) { const o = r.deref(); if (o) l.push(o); else made.delete(r); } return l; };
export const tagSign = (sp, sort, one) => { Object.assign(sp.userData, { sort, one }); heedSign(sp); sp.visible = signOn(sort, one); return sp; };
/** Shows the sign or not, by what is chosen. now: false when there is nothing to say at the moment, whatever is chosen. */
export const lightSign = (sp, now = true, h) => { const u = sp.userData; u.off = !now; sp.visible = now && signOn(u.sort, u.one, h); };
export const showSigns = (scene) => { const h = signHidden(); scene.traverse((o) => { if (o.userData && o.userData.sort) lightSign(o, !o.userData.off, h); }); };
export const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const ovIndoor = () => Object.assign(document.createElement("div"), { className: "ovinne" });
export const ovStatus = (k = "ovstatus") => { const p = Object.assign(document.createElement("p"), { className: k }); p.setAttribute("role", "status"); p.setAttribute("aria-live", "polite"); return p; };
export const character = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
export const sprite = (map, o) => new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, ...o }));
export const styleEl = (css) => Object.assign(document.createElement("style"), { textContent: css });
export const cloth = (s = 128) => Object.assign(document.createElement("canvas"), { width: s, height: s });
export const decal = (geo, map) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 }));
/** A texture from finished colours. A see-through picture drawn on a canvas has its colours divided by how see-through
 *  they are on the way to the 3D view, and Safari on a phone then loses the red, green or blue of single points:
 *  coloured specks in the light on the snow. Finished colours are handed over as they are. */
export const pixelTex = (data, w, h) => {
  const t = new THREE.DataTexture(data instanceof Uint8Array ? data : new Uint8Array(data), w, h);
  t.colorSpace = THREE.SRGBColorSpace; t.flipY = true; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
};
const fade = (stop) => {
  const S = stop.map(([p, c]) => [p, c.match(/[\d.]+/g).map(Number)]);
  return (p) => { let i = 1; while (i < S.length - 1 && p > S[i][0]) i++; const [a, A] = S[i - 1], [b, B] = S[i], u = Math.max(0, Math.min(1, (p - a) / (b - a))); return A.map((v, n) => v + (B[n] - v) * u); };
};
const fill = (w, h, at) => { const d = new Uint8Array(w * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = at(i, j); d.set([Math.round(c[0]), Math.round(c[1]), Math.round(c[2]), Math.round(c[3] * 255)], (j * w + i) * 4); } return pixelTex(d, w, h); };
export const glowTex = (stop, s = 128) => { const at = fade(stop); return fill(s, s, (i, j) => at(Math.hypot(i + 0.5 - s / 2, j + 0.5 - s / 2) / (s / 2))); };
export const fallTex = (stop, w, h) => { const at = fade(stop); return fill(w, h, (i, j) => at((j + 0.5) / h)); };
export const strypt = (o, h, force, ms = 2000) => {
  o.latestH = h; const now = Date.now(), v = ms - (now - (o.time || 0));
  if (!force && v > 0) { if (!o.tm) o.tm = setTimeout(() => { o.tm = 0; o.update(o.latestH, true); }, v); return true; }
  o.time = now; return false;
};
export const number = (v, d = 1) => Number(v).toFixed(d).replace(".", self.sgD||",").replace(/[,.]0$/, "").replace(/^-/, "−");


export const geom = (p, i) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); if (i) g.setIndex(i); return g; };
export const button = (e, el) => { const b = e.target.closest("button"); return b && el.contains(b) ? b : null; };
export function notify(t) { clearTimeout(this.stm); this.statusEl.textContent = t || this.error || ""; if (t) this.stm = setTimeout(() => { this.statusEl.textContent = this.error || ""; }, 8000); }
/** For people to read, in their own way of writing the time. Never for Home Assistant or a time field. */
export const kl = (d) => hhmm(null, d);
export const nameOn = (h, id) => { const s = h && h.states && h.states[id]; return nameOnce(String((s && s.attributes.friendly_name) || id.split(".")[1].replace(/_/g, " ")).trim()); };
export const data = (card) => (card._data && card._data.surroundings) || {};





// When a value was read. Whole sentences, so that each language can put the time where it belongs.
export const updTime = (h, s, dead) => {
  const t = s && Date.parse(s.last_reported || s.last_updated || s.last_changed); if (!Number.isFinite(t)) return dead ? tr(h, "not responding") : "";
  const d = new Date(t), now = new Date(), min = (now - d) / 60000;
  const day = d.toDateString() === now.toDateString() ? "" : d.toLocaleDateString(dateLoc(null), { day: "numeric", month: "short" }) + " ";
  return tr(h, dead ? "not responding (latest {k})" : min > 60 ? "updated {k} – old value" : "updated {k}", { k: day + kl(d) });
};
export function coldCell() {
  const el = document.createElement("details"); el.className = "ovlista ovkalla";
  el.innerHTML = `<summary>Source and time</summary><ul></ul>`;
  const ul = el.querySelector("ul"); let html = "";
  el.assign = (h, poster) => {
    const fresh = poster.map((p) => {
      const s = p.id && h && h.states && h.states[p.id], dead = !s || s.state === "unavailable" || s.state === "unknown";
      const source = p.id ? `${esc(s ? nameOn(h, p.id) : p.id)} <span class="ovid">${esc(p.id)}</span>` : tr(h, "no sensor");
      const time = !p.id ? "" : !s ? tr(h, "does not exist in HA") : updTime(h, s, dead);
      return `<li${dead ? ' class="ovgra"' : ""}><span><b>${esc(tr(h, p.what))}:</b> ${source}${time ? " · " + esc(time) : ""}</span></li>`;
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
  info: svg("M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m1 15h-2v-6h2zm0-8h-2V7h2z"),
  home: svg("M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"),
  bus: svg("M4 16c0 .9.4 1.7 1 2.2V20a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1h8v1a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1.8c.6-.5 1-1.3 1-2.2V6c0-3.5-3.6-4-8-4S4 2.5 4 6zm3.5 1a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3m9 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3M18 11H6V6h12z"),
  thermo: svg("M15 13V5a3 3 0 0 0-6 0v8a5 5 0 1 0 6 0m-3-9a1 1 0 0 1 1 1v3h-2V5a1 1 0 0 1 1-1"),
  lightning: svg("M7 2v11h3v9l7-12h-4l4-8z"),
  cloud: svg("M19.4 10A7 7 0 0 0 6.3 8 5.5 5.5 0 0 0 6.5 19h12.5a4.5 4.5 0 0 0 .4-9"),
};


export function errorSprite() {
  const c = cloth();
  const x = c.getContext("2d");
  x.beginPath(); x.arc(64, 64, 54, 0, Math.PI * 2); x.fillStyle = "rgba(23,21,18,.92)"; x.fill();
  x.lineWidth = 10; x.strokeStyle = "#ff7d5c"; x.stroke();
  x.fillStyle = "#ffffff"; x.font = "bold 76px system-ui,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("!", 64, 68);
  const tex = character(c);
  const sp = sprite(tex);
  sp.renderOrder = 25; sp.scale.set(1.1, 1.1, 1);
  return heedSign(sp);
}


// A sign is as wide as its text needs: width is the least. It grows and never shrinks, so a sign that counts does not jump.
const SIGN_MAX = 1200;
// A sign close to the eye would fill the picture: it takes at most a share of the height, and less when one stands in the house (on).
export const NEAR_SIGN = { on: false, most: 0.055, above: 0.07 };
export const signShare = (sp) => NEAR_SIGN.on || sp.userData.small ? NEAR_SIGN.most : NEAR_SIGN.above;
export function nearSign(sp, cam) {
  if (!cam || !cam.isPerspectiveCamera) return 1;
  const e = sp.matrixWorld.elements, p = cam.matrixWorld.elements, height = Math.hypot(e[4], e[5], e[6]);
  const seen = Math.hypot(e[12] - p[12], e[13] - p[13], e[14] - p[14]) * 2 * Math.tan(cam.fov * Math.PI / 360), f = Math.min(1, seen * signShare(sp) / (height || 1));
  if (f < 1) for (const i of [0, 1, 2, 4, 5, 6, 8, 9, 10]) e[i] *= f;
  return f;
}
/* What stands on a sign is drawn, so the page cannot translate it afterwards. A sign that was drawn before the language had come is drawn again: its rows are given as a function. */
const spoken = new Set();
export function signsAgain() { for (const ref of spoken) { const s = ref.deref(); if (s) s.userData.again(); else spoken.delete(ref); } }
export function textSign(rows, { width = 512, height = 160, scale = 3, frame = "#ffffff", dense = false } = {}) {
  const c = document.createElement("canvas"); c.width = width; c.height = height;
  const tex = character(c);
  const sp = sprite(tex);
  sp.renderOrder = 22; sp.scale.set(scale, scale * height / width, 1);
  sp.onBeforeRender = (r, s, cam) => { nearSign(sp, cam); };
  let wrote = null, kept = false;
  sp.userData.again = () => { if (wrote) sp.userData.draw(...wrote); };
  sp.userData.draw = (r, opt = {}) => {
    wrote = typeof r === "function" ? [r, opt] : null; if (wrote) { r = r(); if (!kept) { kept = true; spoken.add(new WeakRef(sp)); } }
    const x = c.getContext("2d"), n = r.length, h = (height - 20) / n, font = (i) => `${i === 0 ? "bold " : ""}${Math.round(h * (i === 0 ? 0.72 : 0.56))}px system-ui,sans-serif`;
    const need = Math.max(0, ...r.map((t, i) => { x.font = font(i); return Math.ceil((x.measureText(t) || {}).width || 0) + 44; })), wide = Math.min(SIGN_MAX, need);
    if (wide > width) { sp.scale.x *= wide / width; width = c.width = wide; tex.dispose(); }   // the picture has a new size: the old one on the graphics card is let go
    x.clearRect(0, 0, width, height);
    const rr = 26; x.beginPath(); x.moveTo(rr, 4); x.arcTo(width - 4, 4, width - 4, height - 4, rr); x.arcTo(width - 4, height - 4, 4, height - 4, rr); x.arcTo(4, height - 4, 4, 4, rr); x.arcTo(4, 4, width - 4, 4, rr); x.closePath();
    x.fillStyle = dense ? "#171512" : "rgba(23,21,18,.9)"; x.fill(); x.lineWidth = 6; x.strokeStyle = opt.frame || frame; x.stroke();
    x.fillStyle = "#ffffff"; x.textAlign = "center"; x.textBaseline = "middle"; x.direction = "ltr";
    r.forEach((t, i) => {
      x.font = font(i);
      x.fillText(inLine(t), width / 2, 10 + h * (i + 0.5), width - 40);
      if (opt.crossOut === i) { const w = x.measureText(t).width; x.lineWidth = 7; x.strokeStyle = "#ff7d5c"; x.beginPath(); x.moveTo(width / 2 - w / 2, 10 + h * (i + 0.5)); x.lineTo(width / 2 + w / 2, 10 + h * (i + 0.5)); x.stroke(); }
    });
    tex.needsUpdate = true;
  };
  sp.userData.draw(rows);
  return sp;
}


/** The next picture of what moves by itself: weather, pets and the bus. At most 30 a second in every quality, whatever the screen can show. Whoever turns the house gets every picture the screen can (_drawNow).
 *  28 ms after the last one: the picture then waits for the screen's own beat, and with 33 it would miss every second one at 60 Hz. The time that is due keeps a faster screen from getting ahead. */
export function nextCell(card) {
  if (!card._scen || card._withoutMotion() || card._ovTm) return;
  card._ovDue = Math.max((card._ovDue || 0) + 1000 / 30, card._latest + 28);
  card._ovTm = setTimeout(() => { card._ovTm = 0; card._drawNow(); }, card._ovDue - performance.now());
}


export function axes(card) {
  const n = (data(card).geo && data(card).geo.north) || [0, -1];
  return { N: n, O: [-n[1], n[0]] };
}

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
