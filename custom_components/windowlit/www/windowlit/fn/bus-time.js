
import { hhmm, say } from "./lang.js";
import { sameDay } from "./night-hours.js";
export function whenText(min, time, now = new Date()) {
  if (min < 60) return say("in {n} min", { n: min });
  const k = hhmm(null, time);
  return sameDay(time, now) ? say("at {k}", { k }) : say("tomorrow {k}", { k });
}
