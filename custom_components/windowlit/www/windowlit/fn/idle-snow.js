// Rain and snow in front of the screensaver. Three sheets each, one per distance: a sheet is one layer for the graphics chip, however many drops it holds.
// The drops are drawn once in a sheet and the whole sheet scrolls. It holds the same picture twice, the lower one a little to the right, so a full period
// ends exactly where it began, also at a slant. Everything is in shares of the screen: a screen that is turned needs nothing redrawn.
export const SHEETS = 3;
export const OVER = 26;   // px the sheets begin above the screen: more than the longest drop, so what is cut at the edge of a picture is never seen
const KINDS = {
  // count: per sheet, as many on the screen as when every drop was a layer. The times share no beat, so the three never come back in step.
  rain: { name: "vilo-regn", colour: "var(--sg-vila-regn,#b4c6e6)", count: 28, time: [1.48, 1.25, 1.02], drift: [16, 21, 26],
    drop: (near) => ({ w: 1 + 0.8 * near, h: 10 + 14 * near, r: 1, o: 0.3 + 0.4 * near }) },
  snow: { name: "vilo-sno", colour: "var(--sg-vila-sno,#fff)", count: 18, time: [16.7, 14, 11.3], drift: [40, 55, 70],
    drop: (near) => { const s = 1.6 + 2.4 * near; return { w: s, h: s, r: s / 2, o: 0.4 + 0.5 * near }; } },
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
export default function snowLayer(el) { return layerOf(KINDS.snow, el); }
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
    if (!mesh || !mesh.visible) continue;
    const layer = create(host);
    (board.weatherLayers ??= new Map()).set(name, {host, mesh, layer, visible:mesh.visible});
    mesh.visible = false;
  }
  followPage(board);
}
