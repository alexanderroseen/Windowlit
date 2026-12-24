// Settings, "People and devices": which picture each person and tracked device has. Administrators only; the choice holds on every screen.
import { esc } from "./text.js";
import { t, loc } from "./lang.js";
import { icon } from "./icons.js";
import { mount, chosen, shown, pictureHtml, mayChange, savePicture, setUse, removePicture, isTracked } from "./person-picture.js";

export const MAX_PX = 256, MAX_FILE = 40e6, MOST = 30;
const CSS = `
  .ppl ul{list-style:none;margin:0;padding:0 12px;border-radius:16px;background:var(--sg-yta-2)}.ppl li+li{border-top:1px solid var(--sg-harlinje)}
  .ppl li>.pph.pph.pph{width:100%;min-height:3.5rem;display:flex;align-items:center;justify-content:flex-start;gap:12px;min-width:0;box-sizing:border-box;padding:6px 0;border:0;background:none;color:var(--sg-text);font:inherit;text-align:start;cursor:pointer}.ppl .pph>.ppt{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}
  .ppl .pph:hover b{text-decoration:underline;text-underline-offset:.2em}.ppl .pph>svg{flex:none;width:1.125rem;height:1.125rem;color:var(--sg-text-2);transform:rotate(90deg)}.ppl .pph[aria-expanded=true]>svg{transform:rotate(-90deg)}
  .ppl .pph b{display:block;font-weight:600}.ppl .pph small{display:block;font-size:var(--sg-fs-s);color:var(--sg-text-2)}
  .ppl .ppk{display:flex;flex-wrap:wrap;gap:8px;padding:4px 0 12px}.ppl .ppk button{min-height:44px;padding:8px 14px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);white-space:normal}
  .ppl .ppk button[aria-pressed=true]{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}.ppl .ppk button[aria-pressed=true]::before{content:"✓ "}.ppl .ppk button[aria-disabled=true]{opacity:.75;cursor:progress}
  .ppl .ppe{display:flex;flex-wrap:wrap;gap:16px;align-items:center;margin:4px 0 8px}.ppl canvas{position:static!important;inset:auto;width:160px;height:160px!important;flex:none;border-radius:50%;background:var(--sg-kontroll);border:2px solid var(--sg-kant);box-sizing:border-box}
  .ppl .ppe>div{flex:1 1 200px;min-width:0}.ppl label{display:block;font-weight:600}.ppl input[type=range]{display:block;width:100%;min-height:44px;margin:0;accent-color:var(--sg-aktiv)}
  .ppl input[type=search]{width:100%;max-width:360px;box-sizing:border-box;min-height:44px;margin:4px 0 8px;padding:0 10px;font:inherit;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text)}
  .ppl :is(input,button):focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}`;

/** The square that is kept, in the picture's own pixels, and how large it is saved. A small picture is never made larger. */
export function cropOf(w, h, { zoom = 1, x = 0.5, y = 0.5 } = {}) {
  const s = Math.max(1, Math.min(w, h) / Math.min(4, Math.max(1, zoom))), part = (v) => Math.min(1, Math.max(0, v));
  return { x: (w - s) * part(x), y: (h - s) * part(y), s, out: Math.max(1, Math.min(MAX_PX, Math.round(s))) };
}
export function draw(canvas, image, w, h, view) {
  const c = cropOf(w, h, view), g = (canvas.width = canvas.height = c.out, canvas.getContext("2d"));
  g.imageSmoothingQuality = "high"; g.beginPath(); g.arc(c.out / 2, c.out / 2, c.out / 2, 0, Math.PI * 2); g.clip(); g.drawImage(image, c.x, c.y, c.s, c.s, 0, 0, c.out, c.out); return c;
}
/** The chosen file, turned the right way up and at most 2000 px, so that a photo from a phone can be moved about without delay. */
export async function open(file, toJpeg) {
  if (!file || (file.type && !file.type.startsWith("image/"))) throw new Error("the file is not an image");
  if (file.size > MAX_FILE) throw new Error("the image is larger than 40 MB");
  return createImageBitmap((await (toJpeg || (await import("./underlay.js")).toJpeg)(file)).blob);
}
const encode = (canvas) => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("the image could not be encoded"))), "image/webp", 0.85));   // a browser that cannot write webp gives png

const nameOf = (h, id) => String(h.states[id].attributes.friendly_name || id.split(".")[1].replace(/_/g, " "));
const place = (h, s) => (s.state === "home" ? t(h, "Home") : s.state === "not_home" ? t(h, "Away") : ["unknown", "unavailable"].includes(s.state) ? t(h, "Unknown") : s.state);
const SHOWS = { own: "Own picture", ha: "The picture in Home Assistant", initials: "Initials", icon: "Icon" };

/** One row per person: the choices come when the row is pressed. */
export function rowHtml(h, id, edit, open = !!edit) {
  const s = h.states[id], x = chosen(h)[id] || {}, use = x.use || "ha", n = nameOf(h, id), now = shown(h, id, n), b = (act, word, on) => `<button type="button" data-pa="${act}"${on === undefined ? "" : ` aria-pressed="${on}"`} aria-label="${esc(`${t(h, word)}: ${n}`)}">${esc(t(h, word))}</button>`;
  return `<li data-p="${esc(id)}"><button type="button" class="pph" data-pa="row" aria-expanded="${open}">${pictureHtml(h, id, { name: n, size: 40, beside: true })}<span class="ppt"><b>${esc(n)}</b><small>${esc(place(h, s))} · ${esc(t(h, "Shows: {a}", { a: t(h, SHOWS[now.type]) }))}</small></span>${icon("pil-h")}</button>
    ${edit ? `<div class="ppe"><canvas role="img" aria-label="${esc(t(h, "How the picture will look"))}"></canvas><div>${[["zoom", "Zoom", 1, 4, edit.zoom], ["x", "Sideways", 0, 1, edit.x], ["y", "Up and down", 0, 1, edit.y]].map(([k, w, a, z, v]) => `<label>${esc(t(h, w))}<input type="range" data-pv="${k}" min="${a}" max="${z}" step="0.01" value="${v}"></label>`).join("")}</div></div><div class="ppk">${b("save", "Save picture")}${b("cancel", "Cancel")}</div>`
      : !open ? "" : `<div class="ppk" role="group" aria-label="${esc(t(h, "Picture for {a}", { a: n }))}">${b("ha", "From Home Assistant", use === "ha")}${x.media ? b("own", "Own picture", use === "own") : ""}${b("pick", "Choose picture")}${b("icon", "Icon", use === "icon")}${x.media ? b("remove", "Remove own picture") : ""}</div>`}</li>`;
}

export function lists(h, q = "") {
  const fit = (id) => !q || nameOf(h, id).toLowerCase().includes(q.toLowerCase().trim()), l = (d) => Object.keys(h.states).filter((e) => e.startsWith(d + ".") && isTracked(e)).sort((a, b) => nameOf(h, a).localeCompare(nameOf(h, b), loc(h)));
  const people = l("person"), all = l("device_tracker"), found = all.filter(fit); return { people, devices: found.slice(0, MOST), found: found.length, all: all.length };
}

export function panel(settings, el) {
  const k = settings.k, live = () => k._hassLive || k._hass, root = k.shadowRoot; let q = "", edit = null, busy = false, opened = null;
  const h0 = live(); if (!h0 || !h0.states) return;
  if (!mayChange(h0)) { el.innerHTML = `<p class="fnom">${esc(t(h0, "Only an admin can change this."))}</p>`; return; }
  el.innerHTML = `<style>${CSS}</style><div class="ppl"><p class="fnom">${esc(t(h0, "The picture is shown on all screens. It stays in Home Assistant and is not included when the house is saved as a file."))}</p><input type="file" accept="image/*" hidden><div class="ppi"></div></div>`;
  const box = el.querySelector(".ppi"), file = el.querySelector("input[type=file]"), row = (id) => [...box.querySelectorAll("li[data-p]")].find((x) => x.dataset.p === id);
  const paint = () => { const c = edit && row(edit.id)?.querySelector("canvas"); if (c) draw(c, edit.image, edit.image.width, edit.image.height, edit); };
  const devices = (h, l) => `${l.devices.length ? `<ul>${l.devices.map((id) => rowHtml(h, id, edit && edit.id === id ? edit : null, opened === id)).join("")}</ul>` : `<p class="fnom">${esc(t(h, "Nothing found."))}</p>`}${l.found > l.devices.length ? `<p class="fnom">${esc(t(h, "{n} more. Search to find them.", { n: l.found - l.devices.length }))}</p>` : ""}`;
  const render = (focus) => {
    const h = live(), l = lists(h, q), one = (id) => rowHtml(h, id, edit && edit.id === id ? edit : null, opened === id);
    box.innerHTML = `<h3>${esc(t(h, "People"))}</h3>${l.people.length ? `<ul>${l.people.map(one).join("")}</ul>` : `<p class="fnom">${esc(t(h, "No people in Home Assistant."))}</p>`}${l.all ? `<h3>${esc(t(h, "Tracked devices"))}</h3>${l.all > 8 ? `<label>${esc(t(h, "Search device"))}<input type="search" value="${esc(q)}" autocomplete="off"></label>` : ""}<div class="ppd">${devices(h, l)}</div>` : ""}`;
    paint(); if (focus) { const r = row(focus[0]), b = r && (r.querySelector(focus[1]) || r.querySelector("button")); b?.focus(); }
  };
  // While the page was being read a picture may have arrived: then only what the rows say changes, so the keyboard keeps its place.
  const told = () => {
    if (!el.isConnected) return; const h = live();
    for (const li of box.querySelectorAll("li[data-p]")) { if (edit && edit.id === li.dataset.p) continue; const id = li.dataset.p; if (!h.states[id]) continue; const n = document.createElement("template"); n.innerHTML = rowHtml(h, id, null, opened === id); const a = li.querySelector("small"), b = n.content.querySelector("small"); if (a.textContent !== b.textContent) a.textContent = b.textContent;
      const now = li.querySelector(".ppk"), next = n.content.querySelector(".ppk"); if (now && next && now.innerHTML !== next.innerHTML) { const at = root.activeElement && now.contains(root.activeElement) ? root.activeElement.dataset.pa : ""; now.replaceWith(next); if (at) (next.querySelector(`[data-pa=${at}]`) || next.querySelector("button")).focus(); } }
  };
  const drop = () => { edit?.image.close?.(); edit = null; };
  const say = (text) => settings.status(text);
  const run = async (id, act, done, job) => {
    if (busy) return; busy = true; const b = row(id)?.querySelectorAll("button") || []; b.forEach((x) => x.setAttribute("aria-disabled", "true")); say(t(live(), "Saving …"));
    try { await job(live()); drop(); if (el.isConnected) { render([id, act]); say(t(live(), done)); } }
    catch (e) { console.error("windowlit: person picture", e); if (el.isConnected) say(`${t(live(), "Could not save. Nothing has been changed.")} ${t(live(), String((e && e.message) || ""))}`.trim()); }
    finally { busy = false; b.forEach((x) => x.removeAttribute("aria-disabled")); }
  };
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-pa]"); if (!b || busy) return; const id = b.closest("li").dataset.p, act = b.dataset.pa;
    if (act === "row") { if (edit) drop(); opened = opened === id ? null : id; render([id, "[data-pa=row]"]); }
    else if (act === "pick") { file.dataset.p = id; file.value = ""; file.click(); }
    else if (act === "cancel") { drop(); render([id, "[data-pa=pick]"]); }
    else if (act === "save") run(id, "[data-pa=own]", "The picture is saved and shown on all screens.", async (h) => savePicture(h, id, await encode(row(id).querySelector("canvas"))));
    else if (act === "remove") run(id, "[data-pa=pick]", "The own picture is removed.", (h) => removePicture(h, id));
    else run(id, `[data-pa=${act}]`, "Saved. Shown on all screens.", (h) => setUse(h, id, act));
  });
  el.addEventListener("input", (e) => {
    const i = e.target; if (i.dataset.pv && edit) { edit[i.dataset.pv] = Number(i.value); paint(); }
    else if (i.type === "search") { q = i.value; const h = live(); box.querySelector(".ppd").innerHTML = devices(h, lists(h, q)); paint(); }
  });
  file.addEventListener("change", async (e) => {
    e.stopPropagation(); const id = file.dataset.p, f = file.files && file.files[0]; if (!f) return; say(t(live(), "Opening the picture …"));
    try { const image = await open(f); drop(); if (!el.isConnected) return image.close?.(); edit = { id, image, zoom: 1, x: 0.5, y: image.height > image.width ? 0.3 : 0.5 }; render([id, "[data-pv=zoom]"]); say(t(live(), "Move the picture so that the face is in the circle, then save.")); }   // a face is most often above the middle of a standing photo
    catch (x) { say(`${t(live(), "The picture could not be opened.")} ${t(live(), String((x && x.message) || ""))}`.trim()); }
  });
  mount(root, live, told); render();
}
