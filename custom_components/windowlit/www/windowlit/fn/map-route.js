import { kmAcross } from "./area-math.js";

export const spans = [0.12, 0.6, 4, 30]; // km across the screen

/** Fractional stops: house, neighbourhood, town, region. Reverse by walking the same stops backwards.
 * North is clockwise from screen top. Match the shortest turn to north-up at the map handover. */
export function mapRoute(home, width, height, stop, { north = 0, reduced = false, from = 0, to = 3 } = {}) {
  const part = Math.max(0, Math.min(3, reduced ? (stop >= 0.5 ? to : from) : stop));
  const i = Math.min(2, Math.floor(part)), f = part - i;
  const km = spans[i] * Math.pow(spans[i+1] / spans[i], f);
  const angle = ((north % 360 + 540) % 360 - 180) * Math.max(0, 1-part);
  const s = width * kmAcross(home.y) / km;
  return { x:home.x, y:home.y, s, north:angle, km, heightKm:height*km/width };
}

/** Return to the same pan and zoom if a gesture reverses under the clouds. */
export function mapLeg(home, w, h, start, progress) {
  const near=mapRoute(home,w,h,1);
  const t=Math.max(0,Math.min(1,progress));
  const dx=start.x-home.x;
  return { x:home.x + (dx-Math.round(dx))*t, y:home.y+(start.y-home.y)*t,
    s:near.s*Math.pow(start.s/near.s,t) };
}
