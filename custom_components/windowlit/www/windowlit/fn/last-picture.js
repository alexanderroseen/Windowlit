// The picture over a new start. When Home Assistant has been away for a moment it makes a new card in place of the old one, and the house is built from
// the beginning: seconds of nothing. The new card shows the last picture of the old one until its own is drawn, and stands in the same view.
//   remember(card)     the card goes away: its picture and view are kept for a few seconds
//   carryOn(card)      a new card in the same place: true when it got them
//   stay(card)         the same card builds its house again, after something was saved: the old house is seen until the new one is there
export const KEEP_MS = 15e3, WIDEST = 1600;
const place = (card) => (typeof location === "undefined" ? "" : location.pathname) + " " + JSON.stringify(card._config || {});
let last = null;
export const forget = () => { if (last) clearTimeout(last.t); last = null; };

function picture(card) {
  if (!card._scen || !card._renderer || !card._cam || card._glIsLost || card._visible === false) return null;
  const from = card._renderer.domElement, k = Math.min(1, WIDEST / from.width); if (!(from.width > 0 && from.height > 0)) return null;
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

function lay(card, canvas, cv) {
  Object.assign(cv.style, { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", pointerEvents: "none", zIndex: "0" });
  cv.className = "sglast"; cv.setAttribute("aria-hidden", "true"); canvas.after(cv);
  const away = () => { clearTimeout(t); card.removeEventListener("sg-hus-klar", ready); cv.remove(); }, t = setTimeout(away, 4 * KEEP_MS);   // a house that cannot be loaded says so, without an old picture for ever
  const ready = () => { requestAnimationFrame(() => requestAnimationFrame(away)); };
  card.addEventListener("sg-hus-klar", ready);
}
