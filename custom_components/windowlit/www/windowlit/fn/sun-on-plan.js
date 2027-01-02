// Where the sun stands right now, on the drawing: whoever looks out of a window sees at once whether north is right. A wrong north puts the sun in the wrong rooms, and nothing else says so.
import { sunGeo, sunMode } from "./sun-position.js";
import { compassPoint } from "./sun.js";
import { say } from "./lang.js";

const SIDES = ["at the top", "at the top right", "on the right", "at the bottom right", "at the bottom", "at the bottom left", "on the left", "at the top left"];
/** A direction on the drawing as a step from the middle, [right, down]. deg: clockwise from the top of the page. */
export const pageStep = (deg) => [Math.sin(deg * Math.PI / 180), -Math.cos(deg * Math.PI / 180)];
/** { az, elev, page } or null when nobody knows where the home is. page: clockwise from the top of the drawing. north: as in the plan. */
export function sunOnPlan(data, h, north, now = new Date()) {
  const g = sunGeo(data, h); if (!g) return null; const { az, elev } = sunMode(now, g.lat, g.lon); return { az, elev, page: (((az + (north || 0)) % 360) + 360) % 360 };
}
/** The same in words, "" when nobody knows. */
export function sunWords(s) {
  if (!s) return ""; if (s.elev < 1) return say("When the sun is up you see here where it stands on the drawing, and can check that north is right.");
  return say("Right now the sun is in the {a}, {b} of the drawing. If it comes from another side at your home, change north.", { a: say(compassPoint(s.az)), b: say(SIDES[Math.round(s.page / 45) % 8]) });
}
/** On the compass of the drawing: north, and a small sun where it stands. at: the middle, [x, y]. write(text, x, y): a text with an edge. */
export function compass(x, at, north, sun, write) {
  const [a, b] = at, [u, v] = pageStep(north);
  x.fillStyle = "rgba(15,13,11,.8)"; x.beginPath(); x.arc(a, b, 27, 0, 7); x.fill();
  x.save(); x.translate(a, b); x.rotate(north * Math.PI / 180); x.fillStyle = "#fff"; x.beginPath(); x.moveTo(0, -16); x.lineTo(7, 8); x.lineTo(0, 3); x.lineTo(-7, 8); x.closePath(); x.fill(); x.restore();
  if (sun && sun.elev >= 1) { const [p, q] = pageStep(sun.page); x.fillStyle = "#ffc45c"; x.strokeStyle = "rgba(15,13,11,.9)"; x.lineWidth = 2; x.beginPath(); x.arc(a + p * 21, b + q * 21, 5, 0, 7); x.fill(); x.stroke(); }
  x.textAlign = "center"; write("N", a + u * 26, b + v * 26);
}
