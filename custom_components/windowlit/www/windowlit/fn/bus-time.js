
import { hhmm, say } from "./lang.js";
export function whenText(min, time, now = new Date()) {
  if (min < 60) return say("in {n} min", { n: min });
  const k = hhmm(null, time);
  return time.toDateString() === now.toDateString() ? say("at {k}", { k }) : say("tomorrow {k}", { k });
}
