/* "Make the kitchen 30 cm wider": the AI that somebody already has in Home Assistant (AI Task) is asked for a change of the drawing. Comes in with plan-paste.js, which shows the answer, before and after, and waits for a yes.
   What goes out is what plan-home-text.js writes, and the wish. It goes when somebody has pressed the button under the words that say so. What comes back is only data: plan-edit.js reads it, and nothing in it can reach anything but the drawing. */
import { byName, say, why } from "./lang.js";

const DATA = 1, LONGEST = 1000;   // what an AI Task can do (AITaskEntityFeature), and letters in a wish
const ASK_FIRST = "- If I have not said which wall is to move, or it is not clear what I mean, ask me first. Do not change anything I have not asked for.";
const CANNOT_ASK = `- Do not change anything I have not asked for. If I have not said which wall is to move, take the one that leaves the outside of the house where it is, when there is one.
- You cannot talk with me. If it is not clear what I mean, answer { "question": "one short question, in the language I write in" } and nothing else.`;

const WISH = "What I want:", LAST = "Your last answer:";   // headings for the AI, not for the page
/** The AI Tasks that can answer, for an administrator: [{ id, name }]. */
export function thinkers(h) {
  if (!h?.user?.is_admin || !h.callWS) return [];
  return Object.values(h.states || {}).filter((s) => /^ai_task\./.test(s?.entity_id) && s.state !== "unavailable" && (s.attributes?.supported_features || 0) & DATA).map((s) => ({ id: s.entity_id, name: s.attributes.friendly_name || s.entity_id })).sort((a, b) => byName(a.name, b.name));
}
/** What the AI is told. home: the text of plan-home-text.js. again: { answer, reply } when the last answer could not be used. */
export function askText(home, wish, again) {
  if (!home.includes(ASK_FIRST)) throw new Error("the drawing could not be read");
  return [home.replace(ASK_FIRST, () => CANNOT_ASK), WISH, wish.trim().slice(0, LONGEST), ...(again ? [LAST, again.answer.slice(0, 20000), again.reply] : [])].join("\n\n");
}
export async function ask(h, entity, text) {
  const r = await h.callWS({ type: "call_service", domain: "ai_task", service: "generate_data", return_response: true, service_data: { task_name: say("Windowlit: a change of the drawing"), entity_id: entity, instructions: text } });
  const d = r?.response?.data; if (d == null || d === "") throw new Error("the AI gave no answer"); return typeof d === "string" ? d : JSON.stringify(d, null, 1);
}
/** The question in an answer that is only a question, else "". */
export function questionIn(text) {
  const a = text.indexOf("{"), b = text.lastIndexOf("}"); if (a < 0 || b < a) return "";
  try { const o = JSON.parse(text.slice(a, b + 1)); return !o.changes && typeof o.question === "string" ? o.question.trim().slice(0, 300) : ""; } catch { return ""; }
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const html = (list) => (list.length ? `<div class="ppask"><label for="pp-wish">${esc(say("What do you want to change?"))}</label><textarea id="pp-wish" maxlength="${LONGEST}" placeholder="${esc(say("Make the kitchen 30 cm wider"))}" aria-describedby="pp-goes"></textarea><p class="ppas" role="status"></p>
  ${list.length > 1 ? `<label for="pp-who">${esc(say("Who answers"))}</label><select id="pp-who">${list.map((r) => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join("")}</select>` : ""}
  <p id="pp-goes">${esc(say("This is sent to {a}: what you write, and your drawing with the names of the rooms. No lights, locks, sensors or addresses. It can be a service on the internet that you pay for. If the answer cannot be used, it is asked once more.", { a: list.length > 1 ? say("the one you chose") : list[0].name }))}</p>
  <div class="pprad"><button type="button" class="ppja sg-knapp primar" data-pp="ask">${esc(say("Ask the AI"))}</button></div></div>` : "");
export const CSS = `.ppruta .ppask textarea{height:72px;font:inherit;margin:0 0 12px} .ppask select{box-sizing:border-box;width:100%;min-height:44px;margin:0 0 12px;padding:0 8px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);font:inherit} .ppask select:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px} .ppas:empty{display:none} .ppruta .ppas{color:var(--sg-text);scroll-margin-bottom:96px}`;

/** The part of the box where a change is asked for. o: { q (finds in the box), h, list, text () => the home as a text, look (answer) => plan-edit-view.js's look(), reply (edit) => what the AI is told is wrong, got (the answer) } */
export class Asker {
  constructor(o) { this.o = o; this.on = true; }
  say(s) { this.o.q(".ppas").textContent = s; }
  busy(on) { const b = this.o.q('[data-pp="ask"]'); this.working = on; b.setAttribute("aria-busy", String(on)); b.setAttribute("aria-disabled", String(on)); }   // not disabled: the focus stays on it
  async send() {
    const { q, h, list } = this.o, wish = q("#pp-wish").value; if (this.working) return; if (!wish.trim()) { this.say(say("Write what you want to change first.")); q("#pp-wish").focus(); return; }
    const entity = q("#pp-who")?.value || list[0].id; this.busy(true); this.say(say("The AI is thinking. It can take a minute …")); q(".ppas").scrollIntoView?.({ block: "nearest" });
    try {
      const home = await this.o.text(); let answer = await ask(h, entity, askText(home, wish)); if (!this.on) return;
      const first = questionIn(answer) ? null : this.o.look(answer);
      if (!questionIn(answer) && !first?.edit.ok) {
        this.say(say("The answer could not be used. The AI is asked once more …")); answer = await ask(h, entity, askText(home, wish, { answer, reply: first ? this.o.reply(first.edit) : "That is not the JSON object I asked for. Answer with it and nothing else." })); if (!this.on) return;
      }
      const question = questionIn(answer); if (question) { this.say(say("The AI asks: {a} Add the answer to what you wrote, and ask again.", { a: question })); q("#pp-wish").focus(); return; }
      this.say(""); this.o.got(answer);
    } catch (e) { if (this.on) this.say(say("The AI could not be asked: {a}.", { a: why(e) })); }
    finally { if (this.on) this.busy(false); }
  }
  end() { this.on = false; }
}
