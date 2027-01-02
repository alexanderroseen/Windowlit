// widths: what the description of the picture says it was drawn in. Pictures from before 1.0.26 say nothing: then the two that every home has.
export function imageSources(base, stem, widths = null, limit = Infinity) {
  const upright = stem.includes("-portrait-"), list = (upright && Array.isArray(widths) && widths.filter((w) => w > 0 && w <= limit)) || [];
  return (list.length ? list : [960, upright ? 1280 : 1920]).map(size => base(stem + "-" + size + ".webp") + " " + size + "w").join(", ");
}

export const imageSet = (set) => set === "plan" ? "plan" : set === "rooms" ? "rum" : (set === "plot" || set === "including" || set === "tomt") ? "tomt" : "hus";
// where the saved pictures of one view are kept
export const setKey = (set, orient) => "sg_snabbkort_" + imageSet(set) + (orient === "portrait" ? "_portrait" : "");

// The name of a picture without its size: the plan's dusk and night have a name of their own
export const pictureName = (set, orient, mode, snow = false) => { const p = imageSet(set) + (orient === "portrait" ? "-portrait" : "");
  return (imageSet(set) === "plan" && (mode === "skymning" || mode === "natt") ? "dygn-" : "snabbkort-") + p + "-" + mode + (snow ? "-sno" : ""); };
const PIECE = /-t\d+-\d+\.(webp|png)$/;   // a piece of the picture for somebody who zooms in (quick-close.js)
// The saved pictures of one view, lying and standing: { set, room, alt, url }, or null when the home has none.
export async function readSaved(h, set, read, imageUrl, now = Date.now) {
  const ok = (v) => (v && v.format === 1 && v.room && v.filer ? v : null), [lying, standing] = (await Promise.all(["landscape", "portrait"].map((o) => read(h, setKey(set, o)).catch(() => null)))).map(ok);
  if (!lying) return null;
  const alt = standing && standing.modelRef === lying.modelRef ? standing : null;   // never two homes in one card
  const all = [lying, alt].filter(Boolean).flatMap((v) => Object.entries(v.filer)), url = new Map(await Promise.all(all.filter(([n]) => !PIECE.test(n)).map(async ([n, m]) => [n, await imageUrl(h, "sgbild", m, 86400)])));
  const far = new Map(all.filter(([n]) => PIECE.test(n))), piece = (n) => { const m = far.get(n) || far.get(n.replace(/webp$/, "png")); return m ? imageUrl(h, "sgbild", m, 86400) : null; };   // asked for one by one, when somebody zooms in
  return { piece, set: imageSet(set), room: lying.room, alt: alt && alt.room, t: now(), url, stamp: stampOf(lying) + "|" + stampOf(alt) };
}
export const stampOf = (v) => (v && v.filer ? Object.values(v.filer).sort()[0] || "" : "");
// A theme with a look of its own has its own pictures when the home has been drawn with it. The start of their names, or the ordinary one. look: one, or several with the best first (pictureLooks() in themes.js).
export const lookStem = (stem, looks, look) => { const has = Array.isArray(looks) && [look].flat().find((x) => x && looks.includes(x)); return has ? stem + "-" + has : stem; };
export const hasPicture = (sd, stem) => !sd || sd.url.has(stem + "-960.webp") || sd.url.has(stem + "-960.png");

// Home Assistant loads this file on every page. On an administrator's screen an open 3D card is found here and followed by quick-auto.js,
// which draws the pictures again after a change. Nothing else is loaded until then.
export function findCards(root, tag = "windowlit-card", out = []) {
  for (const e of root.querySelectorAll("*")) { if (e.localName === tag) out.push(e); else if (e.shadowRoot) findCards(e.shadowRoot, tag, out); }
  return out;
}
export function lookForCards(doc = document, load = () => import("./quick-auto.js")) {
  const ha = doc.querySelector("home-assistant");
  if (doc.hidden || !ha?.hass?.user?.is_admin || !ha.shadowRoot || !customElements.get("windowlit-card")) return null;
  const cards = findCards(ha.shadowRoot).filter((c) => !c._quickAuto);
  return cards.length ? load().then((m) => cards.forEach((c) => m.watch(c))).catch((e) => console.warn("windowlit: quick-auto.js", e)) : null;
}
if (typeof window !== "undefined" && typeof customElements !== "undefined" && !window.__windowlitQuickAuto) {
  window.__windowlitQuickAuto = setInterval(() => lookForCards(), 60e3);
  window.__windowlitQuickAuto.unref?.();   // only outside a browser: does not keep the process alive
}
