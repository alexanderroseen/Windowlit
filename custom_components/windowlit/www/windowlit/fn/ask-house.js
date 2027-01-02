// A question or a wish in plain words to the home's own assistant in Home Assistant, from the search field of the 3D view (SEN-FRAGA).
// Windowlit has no assistant of its own and sends nothing anywhere else: the one that is preferred under Voice assistants in Home Assistant answers, and it decides what it may control.
// The house turns to the room the answer is about, when there is exactly one.
import { offline } from "./contact-state.js";

/** No answer in this time is told. It is never sent again by itself: a wish may have been carried out although the answer was lost. */
export const WAIT = 30000;
const plain = (t) => " " + String(t ?? "").toLowerCase().normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, " ").trim() + " ";

/** Is there an assistant to ask now? Not while there are guests (hushed), not in the time travel, and not in the demo, which has none. */
export const canAsk = (h, why = "") => !why && !!h?.callWS && h.timeTravel == null && !offline(h) && !!h.config?.components?.includes?.("conversation");

/** Which assistant, and in which language: the preferred one. null: Home Assistant chooses. */
export function chosen(list) {
  const p = (list?.pipelines || []).find((x) => x.id === list.preferred_pipeline); if (!p?.conversation_engine) return null;
  const l = p.conversation_language; return { agent_id: p.conversation_engine, ...(l && l !== "*" ? { language: l } : {}) };
}

/** Sends the text once. Gives { text, error, rooms: [area ids], ents: [entity ids], id } or throws "late", or what Home Assistant said. */
export async function ask(h, text, { id = null, wait = WAIT, current = () => true } = {}) {
  let who = null; if (h.config.components.includes("assist_pipeline")) try { who = chosen(await limit(h.callWS({ type: "assist_pipeline/pipeline/list" }), 5000)); } catch { /* an older Home Assistant, or no answer: it chooses itself */ }
  if (!current() || !canAsk(h)) throw new Error("cancelled");
  const r = await limit(h.callWS({ type: "conversation/process", text, ...(h.language ? { language: h.language } : {}), ...who, ...(id ? { conversation_id: id } : {}) }), wait);
  const a = r?.response || {}, done = (a.data?.success || []).filter((x) => x?.id);
  return { text: String(a.speech?.plain?.speech || "").trim(), error: a.response_type === "error" || (!a.response_type && !a.speech?.plain?.speech), id: r?.conversation_id || null,
    rooms: done.filter((x) => x.type === "area").map((x) => x.id), ents: done.filter((x) => x.type === "entity").map((x) => x.id) };
}
function limit(p, ms) { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(Object.assign(new Error(), { code: "late" })), ms); })]).finally(() => clearTimeout(t)); }

/** The rooms that are named in a text, as whole words. A name inside a longer one ("Bath" in "Guest bath") counts only on its own. rooms: [{ id, name }] */
export function named(rooms, text) {
  let t = plain(text); const out = [];
  for (const r of [...rooms].sort((a, b) => plain(b.name).length - plain(a.name).length)) {
    const n = plain(r.name); if (n.trim().length < 2 || !t.includes(n)) continue;
    out.push(r.id); t = t.split(n).join(" | ");
  }
  return out;
}

/** The one room it is about: what was carried out knows best, then the answer, then the question. More than one, or none: null, and the house stays as it is. */
export function roomOf(answer, question, rooms, { ofArea, ofEntity }) {
  const one = (l) => { const s = [...new Set(l.filter(Boolean))]; return s.length === 1 ? s[0] : s.length ? "" : null; };   // "": several
  for (const l of [answer.ents.map(ofEntity), answer.rooms.map(ofArea), named(rooms, answer.text), named(rooms, question)]) { const r = one(l); if (r !== null) return r || null; }
  return null;
}
