// The picture over a new start. When Home Assistant has been away for a moment it makes a new card in place of the old one, and the house is built from
// the beginning: seconds of nothing. The new card shows the last picture of the old one until its own is drawn, and stands in the same view.
//   remember(card)     the card goes away: its picture and view are kept for a few seconds
//   carryOn(card)      a new card in the same place: true when it got them
//   stay(card)         the same card builds its house again, after something was saved: the old house is seen until the new one is there
//   firstPicture(card) a page that is opened: the house as it stood in its first view the last time is there at once. It is kept in the browser, one for day and one for night,
//                      without signs, values and what moves about, so nothing in it can be read as how it is now
export const KEEP_MS = 15e3, WIDEST = 1600;
const SEEN = ["sg-hus-syns", "sg-hus-klar"];   // the house itself is drawn, and later everything in the card is there
const place = (card) => (typeof location === "undefined" ? "" : location.pathname) + " " + JSON.stringify(card._config || {});
let last = null;
export const forget = () => { if (last) clearTimeout(last.t); last = null; };

function picture(card, widest = WIDEST) {
  if (!card._scen || !card._renderer || !card._cam || card._glIsLost || card._visible === false) return null;
  const from = card._renderer.domElement, k = Math.min(1, widest / from.width); if (!(from.width > 0 && from.height > 0)) return null;
  if (card._composer) card._composer.render(); else card._renderer.render(card._scen, card._cam);   // what was drawn before is not in the canvas any more
  const cv = document.createElement("canvas"); cv.width = Math.round(from.width * k); cv.height = Math.round(from.height * k); cv.getContext("2d").drawImage(from, 0, 0, cv.width, cv.height);
  return cv;
}

export function remember(card) {
  try {
    const cv = picture(card); if (!cv) return false;
    forget();
    const plain = !card._view2d && !card._gaOn && !card._fmUp;   // walking about, the flat plan and furnishing have a view of their own: those start as usual
    last = { card, cv, place: place(card), mode: card._displayMode, view: plain && card._controls ? [card._cam.position.toArray(), card._controls.target.toArray()] : null, t: setTimeout(forget, KEEP_MS) };
    return true;
  } catch (e) { return false; }   // without a picture it starts as before
}

export function carryOn(card) {
  const l = last; if (!l || l.card === card || l.place !== place(card)) return false;
  forget(); l.card._rest?.leave?.();   // a scene that was parked for the old card will never be asked for again
  const frame = card.shadowRoot && card.shadowRoot.querySelector(".ram"), canvas = card._canvas; if (!frame || !canvas) return false;
  if (l.view) { card._displayMode = l.mode; card._carried = l.view; }
  lay(card, canvas, l.cv);
  return true;
}

export function stay(card) {
  try { const cv = card._canvas && !card.shadowRoot.querySelector(".sglast") && picture(card); if (cv) lay(card, card._canvas, cv); return !!cv; } catch (e) { return false; }
}

const DB = "windowlit-first-picture", SMALLER = 1280, MOST = 8, SETTLED_MS = 5e3, MAX_DAYS = 30, DAY = 864e5;
const NOT_IN = /skylt|sign|^robot|^kamera|^narvaro|^markering|^sensor_|^car_drive|^ak_robot|^buss/;
const pictures = (mode, fn) => new Promise((ok, no) => {
  const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore("p"); q.onerror = () => no(q.error);
  q.onsuccess = () => { const db = q.result; try { const tx = db.transaction("p", mode), r = fn(tx.objectStore("p")); tx.oncomplete = () => { db.close(); ok(r && r.result); }; tx.onabort = () => { db.close(); no(tx.error); }; } catch (e) { db.close(); no(e); } };
});
const alwaysNight = () => { try { return localStorage.getItem("sg_time_of_day") === "night"; } catch (e) { return false; } };
/** One picture for each person, card and shape of the screen, by day and by night. */
export function slot(card) {
  const h = card._hassLive || card._hass, w = globalThis.innerWidth, high = globalThis.innerHeight; if (!h || h.demo || !(w > 0 && high > 0)) return null;   // the window: the card itself gets its shape a moment after it is there
  const sun = h.states && h.states["sun.sun"], night = alwaysNight() || !!sun && sun.state === "below_horizon";
  return [place(card), h.user && h.user.id || "", Math.round(Math.log2(w / high) * 2), night ? "night" : "day"].join(" ");
}
const pose = (card) => [...card._cam.position.toArray(), ...card._controls.target.toArray(), card._displayMode];
const plainView = (card) => !!(card._scen && card._controls && !card._view2d && !card._plan2d && !card._gaOn && !card._fmUp && !card._data?.exampleHouse);
const linked = () => /[#&?]\w/.test(location.hash || "") || /[?&]flyg=/.test(location.search || "");   // a link opens another view than the first

async function save(card, was) {
  const now = pose(card); if (!plainView(card) || card._anim || card._cctv || now.some((v, i) => Math.abs(v - was[i]) > 0.01)) return false;   // somebody has moved the view
  const key = slot(card), hidden = []; if (!key) return false;
  let cv; card._scen.traverse((o) => { if (o.visible && (o.isSprite || NOT_IN.test(o.name || ""))) { o.visible = false; hidden.push(o); } });
  try { cv = picture(card, SMALLER); } finally { for (const o of hidden) o.visible = true; card._drawNow(); }   // drawn again before anything is shown
  const blob = cv && await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.82)); if (!blob) return false;
  await pictures("readwrite", (o) => {
    o.put({ blob, at: Date.now(), size: [card._canvas.clientWidth, card._canvas.clientHeight], window: [innerWidth, innerHeight] }, key); const old = [], q = o.openCursor();
    q.onsuccess = () => { const c = q.result; if (c) { old.push([c.key, c.value.at]); c.continue(); } else old.sort((a, b) => b[1] - a[1]).forEach(([k, at], i) => { if (i >= MOST || Date.now() - at > MAX_DAYS * DAY) o.delete(k); }); };
  });
  return true;
}

export async function firstPicture(card) {
  if (typeof indexedDB === "undefined" || linked()) return false;
  const carried = !!card._carried || !!card.shadowRoot.querySelector(".sglast"); let done = false;
  const ready = () => {
    done = true; card.removeEventListener("sg-hus-klar", ready); if (carried || !plainView(card)) return;   // it stands in the view of the card before it, not in the first one
    const was = pose(card), scen = card._scen; setTimeout(() => { if (card._scen === scen && card.isConnected) save(card, was).catch(() => {}); }, SETTLED_MS);
  };
  card.addEventListener("sg-hus-klar", ready); card.addEventListener("sg-hus-syns", () => { done = true; }, { once: true }); if (carried) return false;
  try {
    let key = slot(card); for (let i = 0; !key && i < 40 && !done && card.isConnected; i++) { await new Promise((r) => requestAnimationFrame(r)); key = slot(card); }   // the page is laid out, and the home comes, a moment after the card
    const p = key && await pictures("readonly", (o) => o.get(key)); if (!p || Date.now() - p.at > MAX_DAYS * DAY) return false;
    const im = await createImageBitmap(p.blob), cv = document.createElement("canvas"); cv.width = im.width; cv.height = im.height; cv.getContext("2d").drawImage(im, 0, 0); im.close?.();
    if (done || !card.isConnected || card.shadowRoot.querySelector(".sglast")) return false;
    lay(card, card._canvas, cv, p.size && p.window && p.window[0] === innerWidth && p.window[1] === innerHeight && p.size[0] > 0 && p.size[1] > 0 ? p.size : null); card._touch6?.takeAway?.(); return true;   // in place of the drawing that says it is loading
  } catch (e) { return false; }   // without a picture it starts as before
}

/** size: how large the view was in this window. The card is lower and wider until its panel is there, and the house would jump. */
function lay(card, canvas, cv, size) {
  Object.assign(cv.style, { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", pointerEvents: "none", zIndex: "0" });
  cv.className = "sglast"; cv.setAttribute("aria-hidden", "true"); canvas.after(cv);
  const frame = size && card._frame_el; if (frame) { Object.assign(cv.style, { inset: "0 auto auto 0", width: size[0] + "px", height: size[1] + "px" }); frame.style.minHeight = size[1] + "px"; }
  const away = () => { clearTimeout(t); if (frame) frame.style.minHeight = ""; for (const e of SEEN) card.removeEventListener(e, ready); cv.remove(); }, t = setTimeout(away, 4 * KEEP_MS);   // a house that cannot be loaded says so, without an old picture for ever
  const ready = () => { requestAnimationFrame(() => requestAnimationFrame(away)); };
  for (const e of SEEN) card.addEventListener(e, ready);
}
