/* Is a paper old? The code that stands on it (drawing-code.js) is written here, in the drawing with measures and in the home binder, and the card says whether the drawing is the same now.
   When the drawing on the paper is kept under a name (drawing-names.js) it is also told what has been changed since, in the same picture as everywhere else (plan-diff-picture.js). Nothing is saved. */
import { codeOfCard, compareCodes, readCode } from "./drawing-code.js";
import { dateLoc, say } from "./lang.js";
import { esc } from "../overview.js";

const drawn = (card) => (card._data?.drawn && !card._data.exampleHouse && card._plan?.wallList ? card._plan : null), CSS = `<style>.dpk{margin:0 0 12px}.dpk summary{min-height:44px;display:flex;align-items:center;gap:8px;cursor:pointer}.dpk summary:focus-visible,.dpk :is(input,button):focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}.dpk p{margin:0 0 8px}
.dpkrad{display:flex;flex-wrap:wrap;align-items:end;gap:8px}.dpkrad label{flex:1 1 9em;min-width:0}.dpkrad input{display:block;width:100%;min-height:44px;margin-top:4px;padding:0 10px;box-sizing:border-box;font:inherit;text-transform:uppercase;color:var(--sg-text);background:var(--sg-kontroll);border:1px solid var(--sg-kant);border-radius:var(--sg-r)}.dpkrad button.dpkb{min-height:44px;padding:0 14px;font:inherit;color:inherit;background:var(--sg-kontroll);border:1px solid var(--sg-kant);border-radius:var(--sg-r);cursor:pointer}.dpks{margin:8px 0 0}</style>`;
/** The field, folded together until somebody asks. code: the one of the drawing now, or null: then there is nothing to ask about. */
export const paperHtml = (code) => (code ? `${CSS}<details class="dpk"><summary>${esc(say("Is a paper old?"))}</summary><p>${esc(say("The drawing has the code {a} now. The code stands beside the date on every paper.", { a: code }))}</p><div class="dpkrad"><label>${esc(say("The code on the paper"))}<input data-dp="code" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><button type="button" class="dpkb" data-dp="check">${esc(say("Check"))}</button></div><div class="dpks" data-dp="answer" role="status"></div></details>` : "");

/** What to say about a paper: { how: "wrong" | "same" | "inside" | "other", lines: [text], entry: the drawing with a name that it is, or null }. names: what is kept (listOf), or null when it could not be read. canKeep: this home has a drawing. */
export function aboutPaper(typed, now, names, { canKeep = true, when = (t) => new Date(t).toLocaleDateString() } = {}) {
  const code = readCode(typed); if (!code) return { how: "wrong", entry: null, lines: [say("This is not a code from a paper. Read it once more. It looks like {a}, and never has 0, O, 1, I or L.", { a: now })] };
  const how = compareCodes(code, now), entry = how === "same" ? null : names?.find((x) => x.code === code) || null; if (how === "same") return { how, entry, lines: [say("The paper is right: the drawing is the same now.")] };
  const lines = [how === "inside" ? say("The paper is old, but not its measures. Only the roof, the plot or the colours have been changed since.") : entry ? say("The paper is old. The drawing has been changed since.") : say("The paper does not have the drawing as it is now. It is old, or from another home.")];
  if (entry) lines.push(say("It is the drawing {a}, saved {b}.", { a: entry.name, b: when(entry.at) })); else if (!names) lines.push(say("The drawings with a name could not be read. Try again."));
  else if (canKeep) lines.push(say("What has been changed cannot be told, because that drawing was not saved under a name. Save the drawing under a name when you print it: in the drawing tool, under File."));
  return { how, entry, lines };
}
async function answer(card, box, typed) {
  box.innerHTML = ""; const now = codeOfCard(card), plan = drawn(card), when = (t) => new Date(t).toLocaleDateString(dateLoc(card._hass), { year: "numeric", month: "long", day: "numeric" }); let names = null, N = null;
  if (readCode(typed) && readCode(typed) !== now) { if (!plan) names = []; else try { N = await import("./drawing-names.js"); names = N.listOf((await N.read(await card._source())).value); } catch (e) { console.warn("sg-hus-3d: the drawings with a name", e); } }
  const r = aboutPaper(typed, now, names, { canKeep: !!plan, when }); let html = r.lines.map((t) => `<p>${esc(t)}</p>`).join("");
  if (r.entry) try { const V = await import("./plan-diff-picture.js"), [was, is] = N.pair(plan, r.entry), P = V.changePicture(was, is, { before: say("On the paper"), after: say("Now"), areaOf: (id) => card._hass?.areas?.[id]?.name }); html += P.html + V.numbered(P.parts.map((p) => p.t)); } catch (e) { console.warn("sg-hus-3d: what has been changed since the paper", e); }
  if (box.isConnected !== false) box.innerHTML = html; return r;
}
/** Once for a box: also when what is in it is written anew. */
export function listen(el, card) {
  if (!el.addEventListener) return;
  const go = (from) => { const all = from.closest?.(".dpk"), field = all?.querySelector("[data-dp=code]"); if (field) return answer(card, all.querySelector("[data-dp=answer]"), field.value); };
  el.addEventListener("click", (e) => { if (e.target.closest?.("[data-dp=check]")) go(e.target); }); el.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches?.("[data-dp=code]")) { e.preventDefault(); go(e.target); } });
}
export { answer as _answer };
