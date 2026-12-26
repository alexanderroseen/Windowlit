// What somebody reads first, over the example home: the three promises, in the same words as README.md, and how to begin. Fetched by the card only when the example is
// shown. Whoever closes it has read it: after that the screen gets the one line that says it is an example.
import { say } from "./lang.js";
export const READ = "sg_start_box";
export const PROMISES = [
  ["See your home.", "Lights, doors, warmth and weather, where they are in the house.", "Lights, doors and weather."],
  ["Understand your home.", "Ask a light Why? and see what turned it on. Drag Time travel back to see the house as it was yesterday.", "Why is a light on?"],
  ["Shape your home.", "Draw the rooms, furnish them, and try another wall colour before you buy.", "Draw it and furnish it."],
];
const NARROW = 520;   // on a phone the third text, one line each: the house is seen under the box
const has = () => { try { return !!localStorage.getItem(READ); } catch (e) { return false; } };

/** Adds the promises to the message that is shown now. line: that message, as it was given to the card. */
export function promises(k, line) {
  const box = k._with, text = box?.firstElementChild; if (!text || box.hidden || k._withT !== line || has()) return false;
  const list = document.createElement("ul"); list.style.cssText = "list-style:none;margin:0 0 8px;padding:0;display:grid;gap:4px";
  const narrow = box.getBoundingClientRect?.().width < NARROW;
  for (const [what, long, short] of PROMISES) { const how = narrow ? short : long;
    const li = document.createElement("li"), b = document.createElement("strong"); b.textContent = say(what); li.append(b, " " + say(how)); list.append(li); }
  text.prepend(list);   // the next message replaces all of it
  box.querySelector(".med-x")?.addEventListener("click", () => { if (list.isConnected) try { localStorage.setItem(READ, "1"); } catch (e) {} }, { once: true });
  return true;
}
