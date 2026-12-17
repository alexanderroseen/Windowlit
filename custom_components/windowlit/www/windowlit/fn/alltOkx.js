// N13-1 (s102): delarna av "Är allt OK?" som bara behövs efter ett tryck – gränsformuläret (admin) och Hus-koll-rundan.
// Laddas lat från fn/alltOk.js (m = modulen), så att startpaketet bara bär listan och kontrollen.
import { esc } from "../oversikt.js";

const LIMITS = [["battery", "Batteri under (%)", 1, 60], ["minutes", "Tänt utan rörelse (min)", 5, 240], ["moisture", "Fukt inne över (%)", 40, 95], ["tmin", "Kallt inne under (°C)", 5, 22], ["tmax", "Varmt inne över (°C)", 22, 35]];

export const formHtml = (m) => `<form class="ovform" aria-label="Gränser för Är allt OK?">${LIMITS.map(([k, t, a, b]) => `<label>${t}<input name="${k}" type="number" inputmode="numeric" min="${a}" max="${b}" step="1" value="${esc(m.g[k])}" required></label>`).join("")}` +
  `<span class="ovk"><button type="submit">Spara</button><button type="button" data-act="standard">Standard</button></span></form>`;

export function standard(m, S) { for (const [k] of LIMITS) { const i = m.rad.querySelector(`.ovform input[name="${k}"]`); if (i) i.value = S[k]; } }

export async function saveLimits(m, f) {
  const fresh = {};
  for (const [k, , a, b] of LIMITS) { const v = Number(f.elements[k].value); if (!Number.isFinite(v) || v < a || v > b) { m.notify(`Ogiltigt värde: ${f.elements[k].labels[0].firstChild.textContent} (${a}–${b}).`); f.elements[k] && m.rad.querySelector(`.ovform input[name="${k}"]`).focus(); return; } fresh[k] = Math.round(v); }
  m.form = false;
  await m.save((v) => Object.assign(v, fresh), "Gränserna är sparade för alla skärmar.");
}

// Hus-koll (NP-5h): en sak i taget, kameran flyger dit. Listan fryses när rundan börjar.
export function times(m, i) {
  if (i === 0) m.timesL = [...m.poster];
  const L = m.timesL || [];
  if (i < 0 || i >= L.length) { m.timesL = null; m.timesI = -1; m.k._highlight("selected", null); m.html = null; m.draw(); m.notify(i < 0 ? "" : "Rundan är klar."); const b = m.rad.querySelector('[data-act="times"]') || m.rad.querySelector("button,summary"); if (b) b.focus({ preventScroll: true }); return; }
  m.timesI = i; m.html = null; m.draw(); if (m.k._entPoint(L[i].ent)) m.k._flyToEnt(L[i].ent);
  const p = m.rad.querySelector(".okgang p"); if (p) p.focus({ preventScroll: true });
}
