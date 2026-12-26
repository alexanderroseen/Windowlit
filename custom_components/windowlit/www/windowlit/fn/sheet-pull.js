/* On a phone the menu lies under the picture. Pull its edge, the row of tabs or the title of a page, and the edge follows the finger and stays where it is let go: the same in every tab.
   The height is that of the picture, as a share of the window, so that it holds when the phone is turned. */
export const LOW = 0.24, HIGH = 0.72, START = 6, PAST = 90;   // the picture at its smallest and largest; px before it is a pull and not a tap; px past the end that closes an open page

/** The share of the window for the picture when the finger has gone dy px from where the picture was h px high. past = how far beyond the largest picture, in px. */
export function pulled(h, dy, high) {
  const raw = h + dy, top = Math.round(high * HIGH), low = Math.max(160, Math.round(high * LOW));
  return { share: Math.min(top, Math.max(low, raw)) / high, past: Math.max(0, raw - top) };
}

/** Which of the three steps of the arrow a height is nearest to. */
export const stepOf = (share) => (share < 0.39 ? "high" : share > 0.58 ? "card" : "half");

/** The angle of the camera follows the height softly: a jump at one height would be seen as a jerk under the finger. */
export const softAngle = (aspect) => 40 - 10 * Math.min(1, Math.max(0, (aspect - 0.95) / 0.4));

export const PULL_CSS = `
  .kort[data-bildh]:not(.sgsida):not(.sgdator):is([data-ark],[data-lage=styr]):not(.sgrp):not(.sgfokus)>.ram.ram{aspect-ratio:auto!important;height:calc(var(--sg-bildh)*100vh)!important;min-height:0;max-height:none!important}
  .kort.sgdrar>.ram{transition:none!important}
  @media (prefers-reduced-motion:no-preference){.kort.sgsteg>.ram.ram{transition:height .24s cubic-bezier(.2,.8,.2,1)}}
  .kort.smal:is([data-ark],[data-lage=styr]):not(.sgfokus)>.sglr{touch-action:none;cursor:grab;padding-top:12px}
  .kort.smal:is([data-ark],[data-lage=styr]):not(.sgfokus)>.sglr::before{content:"";position:absolute;top:5px;left:50%;width:36px;height:5px;margin-left:-18px;border-radius:3px;background:var(--sg-text-3)}
  .kort.smal[data-ark]:not(.sgfokus)>.sglr:not([hidden])~.sgark>.sgark-huv{padding-top:6px}
  .kort.smal[data-ark]:not(.sgfokus)>.sglr:not([hidden])~.sgark>.sgark-huv::before{display:none}
`;

/** The height of 100vh in px. In a browser on a phone it is not that of the window, whose bars come and go. */
export function wholeHeight() {
  const p = document.createElement("div"); p.style.cssText = "position:fixed;top:0;height:100vh;width:0;visibility:hidden"; document.body.appendChild(p); const h = p.offsetHeight; p.remove(); return h || window.innerHeight;
}

/** Lets handle pull the edge. may(e) = is there an edge to pull now; set(share) shows it; end(share, past) when it is let go. A tap on a button in the handle is still a tap. */
export function pullEdge(handle, { may, height, set, end }) {
  let g = null, frame = 0;
  const show = () => { frame = 0; if (g && g.on) set(g.now.share); };
  const move = (e) => {
    if (!g || e.pointerId !== g.id) return;
    const dy = e.clientY - g.y, dx = e.clientX - g.x;
    if (!g.on) {
      if (Math.abs(dy) < START || Math.abs(dy) < Math.abs(dx)) return;
      g.on = true; g.h = height(); g.high = wholeHeight(); g.y = e.clientY; try { handle.setPointerCapture(g.id); } catch (x) {}   // begins here: no jump of the first px
    }
    g.now = pulled(g.h, e.clientY - g.y, g.high); frame ||= requestAnimationFrame(show);
  };
  const stop = (e) => {
    if (!g || e.pointerId !== g.id) return; const q = g; g = null; if (frame) { cancelAnimationFrame(frame); frame = 0; } if (!q.on) return;
    if (q.now) set(q.now.share); end(q.now ? q.now.share : null, e.type === "pointerup" && q.now ? q.now.past : 0);
    if (e.type === "pointerup") { const no = (c) => { c.stopPropagation(); c.preventDefault(); }; handle.addEventListener("click", no, { capture: true, once: true }); setTimeout(() => handle.removeEventListener("click", no, { capture: true }), 60); }   // the finger that let go on a tab did not choose it
  };
  handle.addEventListener("pointerdown", (e) => { if (g || e.button || !e.isPrimary || !may(e)) return; g = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false }; });
  handle.addEventListener("pointermove", move); handle.addEventListener("pointerup", stop); handle.addEventListener("pointercancel", stop);
}
