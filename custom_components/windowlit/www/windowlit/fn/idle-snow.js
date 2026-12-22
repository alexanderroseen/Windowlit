

const COUNT = 56;
const CSS = `.vilo-sno{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.vilo-sno i{position:absolute;top:0;height:100%;width:var(--s);opacity:var(--o);will-change:transform;animation:sg-sno var(--t) linear var(--f) infinite}
.vilo-sno i::after{content:"";position:absolute;left:0;bottom:0;width:var(--s);height:var(--s);border-radius:50%;background:var(--sg-vila-sno,#fff)}
@keyframes sg-sno{from{transform:translate3d(0,-100%,0)}to{transform:translate3d(var(--d),4%,0)}}
@media (prefers-reduced-motion:reduce){.vilo-sno{display:none}}`;

export default function snowLayer(el) {
  const d = document.createElement("div"); d.className = "vilo-sno"; d.setAttribute("aria-hidden", "true");
  const flakes = Array.from({ length: COUNT }, () => {
    const near = Math.random(), t = 17 - 8 * near + 2 * Math.random();
    return `<i style="left:${(Math.random() * 108 - 6).toFixed(1)}%;--s:${(1.6 + 2.4 * near).toFixed(1)}px;--o:${(0.4 + 0.5 * near).toFixed(2)};--t:${t.toFixed(1)}s;--f:${(-t * Math.random()).toFixed(1)}s;--d:${Math.round(20 + 70 * Math.random())}px"></i>`;
  });
  d.innerHTML = `<style>${CSS}</style>${flakes.join("")}`;
  el.prepend(d);
  return d;
}

const RAIN_COUNT = 90;
const RAIN_CSS = `.vilo-regn{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.vilo-regn i{position:absolute;top:0;height:100%;width:var(--s);opacity:var(--o);will-change:transform;animation:sg-regn var(--t) linear var(--f) infinite}
.vilo-regn i::after{content:"";position:absolute;left:0;bottom:0;width:var(--s);height:var(--l);border-radius:1px;background:var(--sg-vila-regn,#b4c6e6)}
@keyframes sg-regn{from{transform:translate3d(0,-100%,0)}to{transform:translate3d(var(--d),4%,0)}}
@media (prefers-reduced-motion:reduce){.vilo-regn{display:none}}`;

export function rainLayer(el) {
  const d = document.createElement("div"); d.className = "vilo-regn"; d.setAttribute("aria-hidden", "true");
  const drops = Array.from({ length: RAIN_COUNT }, () => {
    const near = Math.random(), t = 1.5 - 0.7 * near + 0.2 * Math.random();
    return `<i style="left:${(Math.random() * 108 - 6).toFixed(1)}%;--s:${(1 + 0.8 * near).toFixed(1)}px;--l:${Math.round(10 + 14 * near)}px;--o:${(0.3 + 0.4 * near).toFixed(2)};--t:${t.toFixed(2)}s;--f:${(-t * Math.random()).toFixed(2)}s;--d:${Math.round(12 + 18 * Math.random())}px"></i>`;
  });
  d.innerHTML = `<style>${RAIN_CSS}</style>${drops.join("")}`;
  el.prepend(d);
  return d;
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
}
