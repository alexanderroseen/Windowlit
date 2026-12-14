// N13-1 (s102): delarna av "Är allt OK?" som bara behövs efter ett tryck – gränsformuläret (admin) och Hus-koll-rundan.
// Laddas lat från fn/alltOk.js (m = modulen), så att startpaketet bara bär listan och kontrollen.
import { esc } from "../oversikt.js";

const GRANSER = [["batteri", "Batteri under (%)", 1, 60], ["minuter", "Tänt utan rörelse (min)", 5, 240], ["fukt", "Fukt inne över (%)", 40, 95], ["tmin", "Kallt inne under (°C)", 5, 22], ["tmax", "Varmt inne över (°C)", 22, 35]];

export const formHtml = (m) => `<form class="ovform" aria-label="Gränser för Är allt OK?">${GRANSER.map(([k, t, a, b]) => `<label>${t}<input name="${k}" type="number" inputmode="numeric" min="${a}" max="${b}" step="1" value="${esc(m.g[k])}" required></label>`).join("")}` +
  `<span class="ovk"><button type="submit">Spara</button><button type="button" data-act="standard">Standard</button></span></form>`;

export function standard(m, S) { for (const [k] of GRANSER) { const i = m.rad.querySelector(`.ovform input[name="${k}"]`); if (i) i.value = S[k]; } }

export async function sparaGranser(m, f) {
  const ny = {};
  for (const [k, , a, b] of GRANSER) { const v = Number(f.elements[k].value); if (!Number.isFinite(v) || v < a || v > b) { m.meddela(`Ogiltigt värde: ${f.elements[k].labels[0].firstChild.textContent} (${a}–${b}).`); f.elements[k] && m.rad.querySelector(`.ovform input[name="${k}"]`).focus(); return; } ny[k] = Math.round(v); }
  m.form = false;
  await m.spara((v) => Object.assign(v, ny), "Gränserna är sparade för alla skärmar.");
}

// Hus-koll (NP-5h): en sak i taget, kameran flyger dit. Listan fryses när rundan börjar.
export function gang(m, i) {
  if (i === 0) m.gangL = [...m.poster];
  const L = m.gangL || [];
  if (i < 0 || i >= L.length) { m.gangL = null; m.gangI = -1; m.k._markera("vald", null); m.html = null; m.rita(); m.meddela(i < 0 ? "" : "Rundan är klar."); const b = m.rad.querySelector('[data-act="gang"]') || m.rad.querySelector("button,summary"); if (b) b.focus({ preventScroll: true }); return; }
  m.gangI = i; m.html = null; m.rita(); if (m.k._entPunkt(L[i].ent)) m.k._flygTillEnt(L[i].ent);
  const p = m.rad.querySelector(".okgang p"); if (p) p.focus({ preventScroll: true });
}
