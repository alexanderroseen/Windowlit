// Rain and snow in front of the screensaver. The rain is three sheets, one per distance: a sheet is one layer for the graphics chip, however many drops it holds.
// The drops are drawn once in a sheet and the whole sheet scrolls. It holds the same picture twice, the lower one a little to the right, so a full period
// ends exactly where it began, also at a slant. Everything is in shares of the screen: a screen that is turned needs nothing redrawn.
export const SHEETS = 3;
export const OVER = 26;   // px the sheets begin above the screen: more than the longest drop, so what is cut at the edge of a picture is never seen
const KINDS = {
  // count: per sheet, as many on the screen as when every drop was a layer. The times share no beat, so the three never come back in step.
  rain: { name: "vilo-regn", colour: "var(--sg-vila-regn,#b4c6e6)", count: 28, time: [1.48, 1.25, 1.02], drift: [16, 21, 26],
    drop: (near) => ({ w: 1 + 0.8 * near, h: 10 + 14 * near, r: 1, o: 0.3 + 0.4 * near }) },
};
const css = ({ name, colour }) => `.${name}{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.${name} i{position:absolute;top:-${OVER}px;left:calc(-1*var(--d));width:calc(100% + 3*var(--d));height:calc(200% + ${2 * OVER}px);will-change:transform;animation:${name} var(--t) linear var(--f) infinite}
.${name} svg{position:absolute;left:0;top:0;width:calc(100% - var(--d));height:50%;overflow:visible;fill:${colour}}
.${name} svg+svg{left:var(--d);top:50%}
@keyframes ${name}{from{transform:translate3d(calc(-1*var(--d)),-50%,0)}to{transform:translate3d(0,0,0)}}
@media (prefers-reduced-motion:reduce){.${name}{display:none}}`;

/** One picture: the drops of one distance, one in each band of the height, so that no empty stripe comes by once every period. */
function picture({ count, drop }, sheet) {
  const drops = Array.from({ length: count }, (_, i) => {
    const { w, h, r, o } = drop((sheet + Math.random()) / SHEETS);
    return `<rect x="${(100 * Math.random()).toFixed(2)}%" y="${(100 * (i + Math.random()) / count).toFixed(2)}%" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${r.toFixed(1)}" opacity="${o.toFixed(2)}"/>`;
  });
  return `<svg aria-hidden="true">${drops.join("")}</svg>`;
}

function layerOf(kind, el) {
  const d = document.createElement("div"); d.className = kind.name; d.setAttribute("aria-hidden", "true");
  const sheets = kind.time.map((t, i) => `<i style="--t:${t}s;--f:${(-t * Math.random()).toFixed(2)}s;--d:${kind.drift[i]}px">${picture(kind, i).repeat(2)}</i>`);
  d.innerHTML = `<style>${css(kind)}</style>${sheets.join("")}`;
  el.prepend(d);
  return d;
}

// The snow is drawn here, picture by picture. As animations of the browser, first three sheets (1.0.3) and then one per flake (1.0.5 to 1.0.9), it stood still on an iPad
// after a while, and nothing in the page can tell: the browser says that they run. What is drawn moves as long as the page does.
export const FLAKES = 56;
export const LATE = 50;   // ms: a longer wait than this between two pictures is seen
export const PACE = 33;   // ms between two pictures at the least: snow falls slowly
const SNOW = `.vilo-sno{position:absolute;inset:0;overflow:hidden;pointer-events:none;color:var(--sg-vila-sno,#fff)}
.vilo-sno canvas{position:absolute;inset:0;width:100%;height:100%}
@media (prefers-reduced-motion:reduce){.vilo-sno{display:none}}`;

/** A flake: x and drift as it falls, size and strength by how near it is, time for one fall in seconds, and where in the fall it begins. */
export const flake = (rnd = Math.random) => { const near = rnd(); return { x: rnd() * 1.08 - 0.06, d: 20 + 70 * rnd(), s: 1.6 + 2.4 * near, o: 0.4 + 0.5 * near, t: 17 - 8 * near + 2 * rnd(), f: rnd() }; };
/** Where it is after so many seconds, in px on a screen of w x h: it comes in above the edge and leaves below it. */
export const flakeAt = (q, seconds, w, h) => { const p = (q.f + seconds / q.t) % 1; return [q.x * w + q.d * p, p * (h + 2 * q.s) - q.s]; };

/** One picture of the snow. */
export function drawSnow(g, flakes, seconds, w, h, colour) {
  g.clearRect(0, 0, w, h); g.fillStyle = colour;
  for (const q of flakes) { const [x, y] = flakeAt(q, seconds, w, h); g.globalAlpha = q.o; g.beginPath(); g.arc(x, y, q.s / 2, 0, 6.2832); g.fill(); }
}
const sizeOf = (d) => ({ w: d.clientWidth, h: d.clientHeight, r: Math.min(1.5, globalThis.devicePixelRatio || 1), colour: getComputedStyle(d).color || "#fff" });
const fresh = (d) => { d.querySelector("canvas")?.remove(); const c = document.createElement("canvas"); c.setAttribute("aria-hidden", "true"); d.append(c); return c; };

/** In the thread of the page: each picture of the house holds the flakes up. Only where the other way does not work. */
function snowHere(d, c) {
  const g = c?.getContext("2d"); if (!g) return;
  const flakes = Array.from({ length: FLAKES }, () => flake()); let last = 0, looked = -1e9, s = { w: 0, h: 0 }, n = 0, late = 0;
  const step = (now) => {
    if (!d.isConnected) return;   // taken away: nothing goes on
    requestAnimationFrame(step); if (now - last < PACE) return; if (last) { n++; late += Math.max(0, now - last - LATE); } last = now;
    if (now - looked > 1000) {
      if (n) d.told?.("page", { n, ms: now - looked, late }); n = late = 0;   // the size and the colour of the theme, once a second
      looked = now; s = sizeOf(d); const W = Math.round(s.w * s.r), H = Math.round(s.h * s.r);
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; g.setTransform(s.r, 0, 0, s.r, 0, 0); }
    }
    if (s.w && s.h) drawSnow(g, flakes, now / 1000, s.w, s.h, s.colour);
  };
  requestAnimationFrame(step);
}
const SILENT = 5000;   // ms without a word from the worker while the page is seen: it does not draw

/** In a thread of its own, so that the snow falls evenly however long a picture of the house takes. false: the browser cannot. */
function snowApart(d, c) {
  if (!c?.transferControlToOffscreen || typeof Worker !== "function") return false;
  let worker, timer, heard = performance.now(), last = heard;
  const stop = () => { clearInterval(timer); worker.terminate(); };
  const back = () => { stop(); if (d.isConnected) snowHere(d, fresh(d)); };   // a canvas that was given away cannot be taken back
  try { worker = new Worker(new URL("./snow-worker.js", import.meta.url), { type: "module" }); } catch (e) { return false; }
  worker.onerror = back; worker.onmessage = ({ data }) => { heard = performance.now(); d.told?.("apart", data); };
  const off = c.transferControlToOffscreen(); worker.postMessage({ canvas: off, ...sizeOf(d) }, [off]);
  timer = setInterval(() => {
    if (!d.isConnected) return stop();
    const now = performance.now();
    if (document.hidden || now - last > 2000) heard = now;   // the page slept or was busy itself
    last = now;
    if (now - heard > SILENT) return back();
    worker.postMessage(sizeOf(d));
  }, 1000);
  return true;
}

export default function snowLayer(el) {
  const d = document.createElement("div"); d.className = "vilo-sno"; d.setAttribute("aria-hidden", "true"); d.innerHTML = `<style>${SNOW}</style><canvas aria-hidden="true"></canvas>`;
  el.prepend(d);
  const c = d.querySelector?.("canvas"); if (!snowApart(d, c)) snowHere(d, c);
  return d;
}
export function rainLayer(el) { return layerOf(KINDS.rain, el); }

/** A page nobody sees has no sheets on the graphics chip. Listens only while there is weather to hide. */
function followPage(board) {
  const layers = board.weatherLayers, look = () => { for (const { layer } of layers.values()) layer.style.display = document.hidden ? "none" : ""; };
  if (layers?.size && !board.weatherSeen) document.addEventListener("visibilitychange", board.weatherSeen = look);
  else if (!layers?.size && board.weatherSeen) { document.removeEventListener("visibilitychange", board.weatherSeen); board.weatherSeen = null; }
  if (layers?.size) look();
}

export function updateIdleWeather(board, active = true) {
  const host = active && board.k._rest?.el;
  for (const [name, create] of [["vader_sno", snowLayer], ["vader_regn", rainLayer]]) {
    const mesh = host && board.k._scen?.getObjectByName(name);
    const previous = board.weatherLayers?.get(name);
    if (previous && previous.mesh === mesh && previous.host === host) {
      mesh.visible = false;
      continue;
    }
    if (previous) {
      previous.mesh.visible = previous.visible;
      previous.layer.remove();
      board.weatherLayers.delete(name);
    }
    if (!mesh || !(mesh.visible || mesh.userData?.still)) continue;   // still: put aside by the still picture (idle-still.js), it snows all the same
    const layer = create(host); layer.told = (thread, x) => board.k._meter?.flakes(thread, x);   // how evenly it falls, when the screens are measured (screen-measure.js)
    (board.weatherLayers ??= new Map()).set(name, {host, mesh, layer, visible:true});
    mesh.visible = false;
  }
  followPage(board);
}
