// Several masks as one picture. Every lit room and every lamp outside was a layer of its own over the whole house, 26 MB each on a phone with a sharp screen: with 18 of them the phone ran out of memory and closed the page.
//   join(list, done)   list: [[address, strength 0–1, parts]], parts: from maskCss() when only some of the lamps in the room are lit. { url } with one mask that has the light of them all, { failed } when it cannot be made, or null while it is made: done() is called when it is there.
const KEEP = 12, WIDE = 1280, made = new Map();   // key → { url } | { failed } | { wait: [done] }
const drop = () => { for (const [k, v] of made) { if (made.size <= KEEP) return; if (v.wait) continue; if (v.url) URL.revokeObjectURL(v.url); made.delete(k); } };

/** The pools of the lit lamps of one room, cut out by its mask p. */
async function pools(c, parts, p) {
  const g = c.getContext("2d"), { width: w, height: h } = c, clip = parts.find((x) => x.clip)?.clip; g.clearRect(0, 0, w, h); g.save();
  if (clip) { g.beginPath(); clip.forEach(([x, y], i) => (i ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h))); g.closePath(); g.clip(); }
  for (const { round, strong, svg, flat } of parts) {
    if (flat) { g.fillStyle = `rgba(0,0,0,${flat.toFixed(2)})`; g.fillRect(0, 0, w, h); }
    if (svg) { const i = new Image(); i.src = svg; await i.decode(); g.drawImage(i, 0, 0, w, h); }
    if (round) { const [x, y, a, b] = round, k = g.createRadialGradient(0, 0, 0, 0, 0, 1); k.addColorStop(0.25, `rgba(0,0,0,${strong.toFixed(2)})`); k.addColorStop(1, "rgba(0,0,0,0)"); g.save(); g.translate(x * w, y * h); g.scale(a * w, b * h); g.fillStyle = k; g.fillRect(-1, -1, 2, 2); g.restore(); }
  }
  g.globalCompositeOperation = "destination-in"; g.drawImage(p, 0, 0, w, h); g.restore(); return c;
}
async function make(list) {
  const c = document.createElement("canvas"), g = c.getContext("2d"); let first = true, one = null;
  try {
    for (const [u, strength, parts] of list) {   // one at a time, so that no more than one is unpacked
      const r = await fetch(u); if (!r.ok) throw Error(`${r.status} ${u}`); const p = await createImageBitmap(await r.blob());
      if (first) { c.width = WIDE; c.height = Math.round(WIDE * p.height / p.width); first = false; } if (parts && !one) { one = document.createElement("canvas"); one.width = c.width; one.height = c.height; }
      g.globalAlpha = strength; g.drawImage(parts ? await pools(one, parts, p) : p, 0, 0, c.width, c.height); p.close();
    }
    const b = await new Promise((ok) => c.toBlob(ok, "image/png")); if (!b) throw Error("no picture"); return URL.createObjectURL(b);
  } finally { c.width = c.height = 0; if (one) one.width = one.height = 0; }   // gives the memory back at once
}
export function join(list, done) {
  const key = JSON.stringify(list), had = made.get(key); if (had) { made.delete(key); made.set(key, had); if (!had.wait) return had; if (!had.wait.includes(done)) had.wait.push(done); return null; }
  const v = { wait: [done] }; made.set(key, v);
  make(list).then((url) => ({ url }), (e) => { console.warn("Windowlit: the masks could not be joined", e); return { failed: true }; }).then((r) => { made.set(key, r); drop(); for (const f of v.wait) f(); });
  return null;
}
