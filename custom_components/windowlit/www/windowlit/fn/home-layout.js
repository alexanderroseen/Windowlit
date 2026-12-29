// How Home is laid out: "overview" (the house beside its cards) or "picture" (the house over the whole page, with the cards on top of it).
// home_layout in the settings of the dashboard is for every screen; a screen can choose for itself under More, Settings.
const KEY = "windowlit-layout", CARDS = "windowlit-cards", held = {};   // held: what this browser could not save lasts as long as the page
const read = (k) => { if (k in held) return held[k]; try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } };
const write = (k, v) => { delete held[k]; try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { held[k] = v; } return !(k in held); };
export const LAYOUTS = [["overview", "Overview"], ["picture", "Full picture"]];
const known = (v) => (LAYOUTS.some(([id]) => id === v) ? v : "");
/** Chosen for this screen: "" as the home has it. */
export const layoutChoice = () => known(read(KEY));
export const setLayout = (v) => write(KEY, known(v));
export const homeLayout = (c) => known(c && c.home_layout) || "overview";
export const layoutOf = (c) => layoutChoice() || homeLayout(c);
/** Whether the cards lie on top of the picture on this screen. */
export const cardsShown = () => read(CARDS) !== "no";
export const showCards = (on) => write(CARDS, on ? "" : "no");
