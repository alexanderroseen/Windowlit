/* What the drawing tool does with a file that another program made ("I already have …"): a home from IFC (plan-import-ifc.js) or Sweet Home 3D (plan-import-sh3d.js), a PDF (plan-import-pdf.js)
   or a house as .obj (plan-import-obj.js). Each reader is fetched when somebody chooses such a file. Nothing in the drawing changes before the person has seen what
   was read and said yes, and a file that cannot be read ends as an error with words that say what to do. */
import { closeDialog, atClose } from "./style.js";
import { swipeAway } from "./sheet-swipe.js";
import { check, told } from "./plan-check.js";
import { CSS, picture } from "./plan-paste.js";
import { say, why } from "./lang.js";
import { storeyNames } from "./storey-name.js";
import { left as guessedIn } from "./opening-source.js";

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const OWN = `
  .ppruta details{margin:0 0 8px}.ppruta summary{font-weight:600}
  .ppruta summary:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}.ppruta .ppbild{margin:0 0 12px}
  .ppruta .ppsida{position:static;display:block;width:auto;height:auto;max-width:100%;max-height:min(420px,50dvh);margin:0 auto 12px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:#fff}.ppruta .ppval{flex-wrap:nowrap;align-items:center;justify-content:center}.ppval output{min-width:5.5rem;text-align:center;font-variant-numeric:tabular-nums}
  .ppruta .ppguess{display:flex;align-items:center;gap:8px;min-height:44px;overflow-wrap:anywhere}
.ppruta .ppguess:focus-within{outline:3px solid var(--sg-fokus);outline-offset:2px}
.ppruta button[aria-disabled=true]{opacity:.55;cursor:default}`;

/** A box over the drawing tool. fill(d, done) puts the listeners in it; done(value) closes it. Resolves to the value, or null when it is closed in any other way. */
function box(root, html, fill) {
  const before = root.getRootNode().activeElement, d = document.createElement("dialog"); let value = null;
  d.className = "ppruta"; d.setAttribute("aria-labelledby", "pp-h"); d.innerHTML = `<style>${CSS}${OWN}</style>${html}`; root.appendChild(d);
  return new Promise((ok) => {
    const done = (v) => { value = v ?? null; closeDialog(d); };
    d.addEventListener("cancel", (e) => { if (e.target !== d) return; e.preventDefault(); done(null); });
    for (const t of ["keydown", "input", "change", "click"]) d.addEventListener(t, (e) => e.stopPropagation());   // the drawing tool under it listens to the same things
    swipeAway(d, { box: () => d, shut: () => done(null), head: "h2" });
    atClose(d, () => { if (!d.isConnected) return; d.remove(); if (before && before.isConnected && before.focus) before.focus({ preventScroll: true }); ok(value); });
    fill(d, done); d.showModal(); d.querySelector("h2").focus();
  });
}

/** What the box says about a home that has been read. r: from readHome. o: { file, replaces, own } own = pieces of furniture the home has. */
export function reviewHtml(r, { file = "", replaces = false, own = 0 } = {}) {
  const c = r.count, n = (r.furniture || []).length, unfit = r.unfit.reduce((s, [, k]) => s + k, 0);
  const rows = (title, l, open) => (l.length ? `<details${open ? " open" : ""}><summary>${esc(title)}</summary><ul>${l.map((s) => `<li>${esc(s)}</li>`).join("")}</ul></details>` : "");
  return `<h2 id="pp-h" tabindex="-1">${esc(say("The home in {a}", { a: file }))}</h2>
    <p class="pps">${esc(say("{a} walls, {b} rooms, {c} doors and windows.", { a: c.walls, b: c.rooms, c: c.openings }) + (n ? " " + say("Pieces of furniture: {n}.", { n }) : ""))}</p>
    <div class="ppbild">${picture(r.plan, r.furniture || [], (s) => r.names[s] || storeyNames(r.plan)(s))}</div>
    ${n ? `<label class="ppmed"><input type="checkbox" data-med checked>${esc(say("Place the furniture too"))}</label>${own ? `<p>${esc(say("The home already has furniture ({n}). All of it stays where it is, and a new piece that would stand in it is left out.", { n: own }))}</p>` : ""}` : ""}
    ${r.proposal ? `<label class="ppguess"><input type="checkbox" data-guess aria-describedby="pp-guesses">${esc(say("Use suggested names and furniture"))}</label>
    <p id="pp-guesses">${esc(say("These are guesses based on room names and sizes. Check the positions before saving. Undo restores the previous drawing."))}</p>
    <ol>${r.proposal.rows.map(([n,...words]) => `<li value="${n}">${words.map(esc).join(" · ")}</li>`).join("")}</ol>` : ""}
    ${rows(say("Did not come along ({n})", { n: r.left.length }), told(r.left, say), true)}
    ${rows(say("Furniture that is not in the catalogue ({n})", { n: unfit }), r.unfit.map(([s, k]) => (k > 1 ? `${s} ×${k}` : s)))}
    ${rows(say("Look at this afterwards ({n})", { n: r.wrong.length }), told(r.wrong, say))}
    ${rows(say("Put right by Windowlit ({n})", { n: r.notes.length + r.fixed.length }), told([...r.notes, ...r.fixed], say), r.guessed)}
    <p>${esc(say(r.roof ? "The colours do not come along. Choose them in the drawing tool afterwards, and look at the roof." : "Colours and the roof do not come along. Choose them in the drawing tool afterwards."))}</p>
    ${replaces ? `<p>${esc(say("Your walls, rooms, doors and windows are replaced. You can undo until you close."))}</p>` : ""}
    <div class="pprad ppslut"><button type="button" data-pp="no">${esc(say("Cancel"))}</button><button type="button" class="ppja sg-knapp primar" data-pp="use">${esc(say(replaces ? "Replace the drawing" : "Use the drawing"))}</button></div>`;
}

const format = file => /\.ifc(?:zip|xml)?$/i.test(file.name) ? "ifc" : /\.(glb|usdz)$/i.test(file.name) ? "scan" : "sh3d";
/** A home or scan, checked like a drawing from an assistant. */
/** A round wall in a file from Sweet Home 3D: true when it is one round wall in the drawing, false when it is straight pieces. The drawing tool draws and bends round walls (drawer-round.js), so it is on. */
export const ROUND = true;
export async function readHome(file, home = {}, kinds = null, kind = format(file)) {
  const { read } = kind === "ifc" ? await import("./plan-import-ifc.js") : kind === "scan" ? await import("./plan-import-scan.js") : await import("./plan-import-sh3d.js");
  const h = await read(file, { areas: home.areas, kinds, home, ...(ROUND ? { round: true } : {}) }), r = check(h.drawing, { ...home, kinds });
  if (r.error) throw new Error(say(...r.error)); if (!r.count.walls && !r.count.rooms) throw new Error("the home has no walls and no rooms");
  for (const o of r.plan.openings) if (h.passages.includes(o.id)) o.passage = "wall";   // a door frame without a door
  return { ...r, guessed: !!guessedIn(r.plan), notes: h.notes, left: h.left, unfit: h.unfit, names: h.names, roof: (h.drawing.bodies || []).some((b) => b.roof) };
}

/** Sweet Home 3D: read, shown, and given back when the person says yes, else null. o: { root, home, replaces, own }. */
export async function askHome(file, { root, home = {}, replaces = false, own = 0, kind = format(file) }) {
  const kinds = kind === "scan" ? null : await import("./kit.js").then(async (K) => ({ types: await K.types(), shelves: K.SHELVES })).catch(() => null), r = await readHome(file, home, kinds, kind);
  if (!kinds && kind !== "scan") r.left.push(["The furniture was not read: the furniture catalogue could not be loaded."]);
  if (!own && !replaces && !r.furniture?.length && !r.unfit.length && r.plan.wallList.length && r.plan.room.length) {
    try {
      const { propose } = await import("./furnish-suggestions.js"), { typesHere } = await import("./land-sizes.js");
      const types = kinds?.types || (kind === "scan" && await import("./kit.js").then(K => K.types()));
      if (types) {
        const proposal = propose(r.plan, typesHere(home, types));
        if (proposal.rows.length) r.proposal = proposal;
      }
    } catch (error) { console.warn("Windowlit: room suggestions", error); }
  }
  const said = await box(root, reviewHtml(r, { file: file.name, replaces, own }), (d, done) => {
    const choice = r.proposal && d.querySelector("[data-guess]");
    choice?.addEventListener?.("change", () => {
      const v = choice.checked ? r.proposal : r;
      d.querySelector(".ppbild").innerHTML = picture(v.plan, v.furniture || [], s => r.names[s] || storeyNames(v.plan)(s));
    });
    d.addEventListener("click", (e) => { const b = e.target.closest("button[data-pp]"); if (!b) return; const f = d.querySelector("[data-med]"); done(b.dataset.pp === "use" ? { furniture: !f || f.checked, suggested: choice?.checked } : null); });
  });
  return selectedHome(r, said);
}

export function selectedHome({ proposal, ...home }, said) {
  if (!said) return null;
  if (said.suggested && proposal) return { ...home, plan: proposal.plan, furniture: proposal.furniture };
  return said.furniture ? home : { ...home, furniture: undefined };
}

/** A PDF -> its page as a picture file, or null. With several pages the person looks through them and chooses one. reads: an AI is to read it, after a yes. */
export async function askPage(file, { root, reads = false }) {
  const P = await import("./plan-import-pdf.js"), pdf = await P.open(file);
  try {
    let page = 1;
    if (pdf.pages > 1) page = await box(root, `<h2 id="pp-h" tabindex="-1">${esc(say("Which page is the floor plan?"))}</h2>
      <p>${esc(say(reads ? "The page becomes the picture that the AI reads. Nothing is sent yet." : "The page becomes the picture you draw on."))}</p><canvas class="ppsida" role="img" aria-label="${esc(say("Page {a} of {b}", { a: 1, b: pdf.pages }))}" width="1" height="1"></canvas>
      <div class="pprad ppval"><button type="button" data-pp="-1">${esc(say("Previous page"))}</button><output aria-live="polite"></output><button type="button" data-pp="1">${esc(say("Next page"))}</button></div><p class="pps" role="status"></p>
      <div class="pprad ppslut"><button type="button" data-pp="no">${esc(say("Cancel"))}</button><button type="button" class="ppja sg-knapp primar" data-pp="use">${esc(say("Use this page"))}</button></div>`, (d, done) => {
      let n = 1, drawn = Promise.resolve(); const q = (s) => d.querySelector(s), canvas = q("canvas"), status = q(".pps");
      const show = () => {
        const label = say("Page {a} of {b}", { a: n, b: pdf.pages }), at = n; q("output").textContent = label; canvas.setAttribute("aria-label", label); status.textContent = "";
        q('[data-pp="-1"]').setAttribute("aria-disabled", String(n === 1)); q('[data-pp="1"]').setAttribute("aria-disabled", String(n === pdf.pages));
        drawn = drawn.then(() => (at === n && d.isConnected ? pdf.picture(at, 1000, canvas) : null)).catch((e) => { if (at === n) status.textContent = say("Could not show the page: {a}.", { a: why(e) }); });   // one at a time: the last one asked for is the one that is seen
      };
      d.addEventListener("click", (e) => { const b = e.target.closest("button[data-pp]"); if (!b) return; const a = b.dataset.pp; if (a === "use") done(n); else if (a === "no") done(null); else { const to = n + Number(a); if (to >= 1 && to <= pdf.pages) { n = to; show(); } } });
      show();
    });
    return page && (await P.pageFile(pdf, page, file.name));
  } finally { pdf.close(); }
}
