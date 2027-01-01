// The satellite picture under the map of the area: fetched once by Home Assistant, kept there, and drawn under the roads and the names.
// Only the pictures that are seen are unpacked: each takes about 10 MB of memory.
import { beside } from "./area-math.js";
import { command } from "./commands.js";

const ENOUGH = 360;       // pixels: a tile narrower than this on the screen leaves the work to the level above it
const KEEP = "windowlit_map_drawn", LIGHT = "windowlit_map_light";
/** What everybody who looks at this screen last chose. */
export const drawnChosen = () => { try { return !!localStorage.getItem(KEEP); } catch (e) { return false; } };
export const chooseDrawn = (on) => { try { if (on) localStorage.setItem(KEEP, "1"); else localStorage.removeItem(KEEP); } catch (e) { /* the choice lasts as long as the page */ } };

/** Somebody who wants to see the picture as in the day also at night, on this screen. */
export const lightChosen = () => { try { return !!localStorage.getItem(LIGHT); } catch (e) { return false; } };
export const chooseLight = (on) => { try { if (on) localStorage.setItem(LIGHT, "1"); else localStorage.removeItem(LIGHT); } catch (e) { /* the choice lasts as long as the page */ } };

/** How the picture is toned. It is taken at noon in summer and is dark: lift makes it lighter, and at night it is blue, but never darker than that roads and houses are still told apart. */
export const toneOf = (night = 0) => ({ lift: 104, over: [156, 174, 212].map((v) => Math.round(255 + (v - 255) * night)) });

/** Lines and names over the picture. It has every colour between snow and deep water, so the names bring their own dark edge. In the dark the roads are what gives light. */
export function photoColours(night = 0) {
  const at = (a, b) => a.map((v, i) => Math.round(v + (b[i] - v) * night)).join(",");
  return { day: false, photo: true, text: "#ffffff", halo: "#0b1118", land: "#1b2a24", sea: "#0e1b2c", shore: "none", border: "rgba(255,255,255,.75)", road: `rgba(${at([255, 244, 214], [255, 190, 104])},${(0.38 + 0.2 * night).toFixed(2)})` };
}

/** The pictures to draw, the coarse ones first: from the finest that has something to show, and out until one fills the window. */
export function picturesIn(list, view, w, h, dpr = 1) {
  const found = [], l = view.x - w / 2 / view.s, r = view.x + w / 2 / view.s, t = view.y - h / 2 / view.s, b = view.y + h / 2 / view.s, levels = [...new Set(list.map((p) => p.z))].sort((p, q) => q - p);
  for (const z of levels) {
    const n = 2 ** z; if (z !== levels.at(-1) && view.s / n * dpr < ENOUGH) continue;
    const here = list.filter((p) => p.z === z), seen = here.filter((p) => (p.x + p.wide) / n > l && p.x / n < r && (p.y + p.high) / n > t && p.y / n < b); found.unshift(...seen);
    const x0 = Math.min(...here.map((p) => p.x)) / n, x1 = Math.max(...here.map((p) => p.x + p.wide)) / n; if (x0 <= l && x1 >= r && here[0].y / n <= t && (here[0].y + here[0].high) / n >= b) break;
  }
  return found;
}

const PAINTED = [24, 44, 77], DEEP = [10, 26, 42];   // open sea that the satellite never photographed is painted in one light blue, and how the sea beside it looks
/** Gives the painted sea the colour of the real one, so that no edge is seen out there. data: red, green, blue and one more for each pixel. */
export function evenSea(data) {
  for (let i = 0; i < data.length; i += 4) {
    const b = data[i + 2]; if (b < 60 || b > 94) continue; const d = Math.abs(data[i] - PAINTED[0]) + Math.abs(data[i + 1] - PAINTED[1]) + Math.abs(b - PAINTED[2]); if (d >= 24) continue;
    const t = d < 9 ? 1 : (24 - d) / 15; for (let c = 0; c < 3; c++) data[i + c] += (DEEP[c] - data[i + c]) * t;
  }
  return data;
}
const SEA = 9, STRIP = 128;   // the finest level where the painted sea is found, and how many rows are done before the fingers get their turn
async function repaired(image) {
  const c = document.createElement("canvas"); c.width = image.width; c.height = image.height; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(image, 0, 0); image.close();
  for (let y = 0; y < c.height; y += STRIP) { const d = g.getImageData(0, y, c.width, Math.min(STRIP, c.height - y)); evenSea(d.data); g.putImageData(d, 0, y); await new Promise((r) => setTimeout(r)); }
  const done = await createImageBitmap(c); c.width = c.height = 0; return done;
}

export class AreaPhoto {
  /** redraw is called when a picture has come. */
  constructor(k, home, redraw) { this.k = k; this.home = home; this.redraw = redraw; this.list = []; this.open = new Map(); this.source = ""; }
  get there() { return this.list.length > 0; }
  async read() {
    const r = await command(this.k._hass, "area_photo"); if (!r?.exists) return false;
    this.list = r.pictures.map((p) => { const q = beside({ ...p, x: p.x + (p.wide - 1) / 2 }, this.home.x); return { ...p, x: q.x - (p.wide - 1) / 2 }; }); this.source = r.source; return true;
  }
  async fetch() { await command(this.k._hass, "fetch_area_photo"); return this.read(); }
  load(p) {
    const o = { image: null }; this.open.set(p.name, o);
    command(this.k._hass, "area_photo", { name: p.name }).then(async (r) => {
      if (!r?.picture) { o.lost = true; return; } const raw = atob(r.picture), b = new Uint8Array(raw.length); for (let i = 0; i < b.length; i++) b[i] = raw.charCodeAt(i);
      let image = await createImageBitmap(new Blob([b], { type: "image/jpeg" })); if (p.z <= SEA && image.width) image = await repaired(image); if (this.open.get(p.name) !== o) { image.close(); return; } o.image = image; this.redraw();
    }).catch(() => { o.lost = true; });   // the level above it, or the drawn map, is there instead
  }
  /** Draws what has come, and asks for the rest. True when the picture fills the window. */
  draw(ctx, view, w, h, dpr, night) {
    const want = picturesIn(this.list, view, w, h, dpr), names = new Set(want.map((p) => p.name)); let full = false; ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const [name, o] of this.open) if (!names.has(name) && o.image && want.every((p) => this.open.get(p.name)?.image)) { o.image.close(); this.open.delete(name); }   // kept until the new ones are there
    const old = [...this.open].filter(([name, o]) => o.image && !names.has(name)).map(([name]) => this.list.find((p) => p.name === name)).sort((a, b) => a.z - b.z);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    for (const p of [...old, ...want]) {
      const o = this.open.get(p.name); if (!o) { this.load(p); continue; } if (!o.image) continue;
      const n = 2 ** p.z, at = (v, c, half) => Math.round(((v / n - c) * view.s + half) * dpr), x0 = at(p.x, view.x, w / 2), x1 = at(p.x + p.wide, view.x, w / 2), y0 = at(p.y, view.y, h / 2), y1 = at(p.y + p.high, view.y, h / 2);
      ctx.drawImage(o.image, x0, y0, x1 - x0, y1 - y0); full ||= x0 <= 0 && y0 <= 0 && x1 >= w * dpr && y1 >= h * dpr;
    }
    const tone = (way, c) => { ctx.globalCompositeOperation = way; ctx.fillStyle = c; ctx.fillRect(0, 0, w * dpr, h * dpr); };
    const { lift, over } = toneOf(night); tone("color-dodge", `rgb(${lift},${lift},${lift})`); if (night > 0) tone("multiply", `rgb(${over.join(",")})`);
    ctx.globalCompositeOperation = "source-over"; return full;
  }
  /** Gives the memory back. */
  close() { for (const o of this.open.values()) o.image?.close(); this.open.clear(); }
}
