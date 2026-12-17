// PREST-1: snöfallet i skärmsläckaren. Varje flinga är en smal remsa som webbläsaren flyttar själv (bara transform), så snön faller mjukt
// även när 3D-bilden tar lång tid att rita. Remsan är lika hög som skärmen med flingan längst ned: translateY(-100 %) = överkanten.
const COUNT = 56;
const CSS = `.vilo-sno{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.vilo-sno i{position:absolute;top:0;height:100%;width:var(--s);opacity:var(--o);will-change:transform;animation:sg-sno var(--t) linear var(--f) infinite}
.vilo-sno i::after{content:"";position:absolute;left:0;bottom:0;width:var(--s);height:var(--s);border-radius:50%;background:var(--sg-vila-sno,#fff)}
@keyframes sg-sno{from{transform:translate3d(0,-100%,0)}to{transform:translate3d(var(--d),4%,0)}}
@media (prefers-reduced-motion:reduce){.vilo-sno{display:none}}`;

export default function snowLayer(el) {
  const d = document.createElement("div"); d.className = "vilo-sno"; d.setAttribute("aria-hidden", "true");
  const flakes = Array.from({ length: COUNT }, () => {
    const near = Math.random(), t = 17 - 8 * near + 2 * Math.random();   // nära = större och snabbare
    return `<i style="left:${(Math.random() * 108 - 6).toFixed(1)}%;--s:${(1.6 + 2.4 * near).toFixed(1)}px;--o:${(0.4 + 0.5 * near).toFixed(2)};--t:${t.toFixed(1)}s;--f:${(-t * Math.random()).toFixed(1)}s;--d:${Math.round(20 + 70 * Math.random())}px"></i>`;
  });
  d.innerHTML = `<style>${CSS}</style>${flakes.join("")}`;
  el.prepend(d);   // under dämpningen och texten
  return d;
}
