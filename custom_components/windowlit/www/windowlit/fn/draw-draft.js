/* A drawing that is not saved yet is kept in this browser, so that a page that is loaded again or a screen that goes dark does not take it. It is gone when the drawing is saved or thrown away.
   A browser that keeps nothing (storage turned off or full) draws and saves as before. */
import { isActive } from "./multi-house.js";
const DAYS = 14, key = () => "windowlit-drawing" + (isActive() ? "-" + isActive() : "");   // each house has its own
export function keep(base, plan, store, now = Date.now()) { try { (store || localStorage).setItem(key(), JSON.stringify({ base, plan, at: now })); return true; } catch (e) { return false; } }
export function drop(store) { try { (store || localStorage).removeItem(key()); } catch (e) {} }
/** What was kept, if it began from the drawing that is saved now: { plan, at }. Another one is thrown away, it would undo what somebody else has saved. */
export function kept(base, store, now = Date.now()) {
  try {
    const d = JSON.parse((store || localStorage).getItem(key())); if (!d) return null;
    if (d.base === base && typeof d.plan === "string" && now - d.at < DAYS * 864e5) return d;
  } catch (e) {}
  drop(store); return null;
}
