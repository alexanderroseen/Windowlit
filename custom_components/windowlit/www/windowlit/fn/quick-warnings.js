

import { esc, stateWord } from "./text.js";
import { t } from "./lang.js";
import { sinceTxt } from "./summary.js";
import { NEWS, NEWS_MANY } from "./house-news.js";
import { changedAt } from "./restart-time.js";
import { dom, large } from "./home-status.js";
import { openingName as nameLabel } from "./house-openings.js";
import { icon } from "./icons.js";
import { calm } from "./quick-model.js";

export const CSS = `
  .avvrad .wr{display:flex;align-items:center;gap:4px;min-width:0}.avvrad .wr>.avb:first-of-type,.avvrad .wr>span{flex:0 1 auto;min-width:0}.avvrad .wr .en{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.avvrad .wr .fler{flex:none;white-space:nowrap}.avvrad .wr>.sg-i{flex:none}
  .avvrad.lugn{background:var(--sg-yta-3);color:var(--sg-text)}.avvrad.lugn .sg-i{width:20px;height:20px;vertical-align:middle;color:var(--sg-tand)}
  .avvrad .avb,.sk li .sb{display:inline-flex;align-items:center;min-height:44px;margin:0;padding:0 6px;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;text-decoration:underline}
  .sk li .sb{display:block;flex:1;min-width:0;width:100%;padding:0;text-decoration:none}.avvrad .avb:focus-visible,.sk li .sb:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .ark .wl{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:6px}.ark .wl li{margin:0}.ark .wl button{width:100%;min-height:56px;justify-content:flex-start;text-align:left;gap:10px}
  .ark .wl .rn{display:flex;flex-direction:column;line-height:1.2;flex:1;min-width:0}.ark .wl .rn b{overflow-wrap:anywhere}.ark .wl button.hu{min-height:44px;margin-top:2px;text-decoration:underline;background:none;border:0}.ark .wl button.hu:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-3px}.ark .wl small.hu{display:block;padding:6px 10px}.ark .wl .pr{font-variant-numeric:tabular-nums;font-weight:var(--sg-vikt-halv)}
`;
const silentOnes = (s) => [...(s.told || []), ...(s.hushed || [])];
export const warnable = (s) => ((s.level === "alarm" || s.level === "warning") && !!(s.ents && s.ents.length)) || silentOnes(s).length > 0;
export const warnEnts = (h, s) => [...(s.ents || []), ...silentOnes(s)].filter((e) => h.states[e]);

// One line, however much there is: what matters most first, and the rest behind "+ 2 more". Doors and locks count one by one.
const single = (h, e) => { const v = h.states[e].state; return large(t(h, v === "jammed" ? "{a} jammed" : (dom(e) === "lock" && v !== "open") || h.states[e].attributes.device_class === "lock" ? "{a} unlocked" : "{a} open", { a: nameLabel(h, e) })); };
// Several windows open in the rain are one sentence with their number: it does not say twice that it rains.
const safe = (h, s) => { const all = s.ents.filter((e) => h.states[e]), of = (e) => s.news?.get(e), n = (k) => all.filter((e) => of(e) === k).length;
  return all.filter((e, i) => !of(e) || n(of(e)) < 2 || all.findIndex((x) => of(x) === of(e)) === i).map((e) => (!of(e) ? single(h, e) : n(of(e)) < 2 ? t(h, NEWS[of(e)], { a: nameLabel(h, e) }) : t(h, NEWS_MANY[of(e)], { n: n(of(e)) }))); };
const parts = (h, s) => (s.id === "sakert" && s.level === "warning" ? safe(h, { ...s, ents: s.ents || [] }).map((text) => ({ id: s.id, warn: true, text })) : [s.text, ...(s.also || [])].map((text) => ({ id: s.id, warn: warnable(s), text })));
const weight = (s) => (s.level === "alarm" ? 0 : s.minor ? 2 : 1);
export const ALL = "all";
export const warnings = (bl) => [...bl].sort((a, b) => weight(a) - weight(b));
export function stripHtml(h, bl) {
  const all = warnings(bl).flatMap((s) => parts(h, s)), p = all[0], n = all.length - 1; if (!p) return "";
  const text = `<span class="en">${esc(p.text)}</span>`;
  return `<span class="wr">${calm(bl) ? icon("warning") : ""}${p.warn ? `<button type="button" class="avb" data-warn="${esc(p.id)}">${text}</button>` : text}${n ? `<button type="button" class="avb fler" data-warn="${ALL}">${esc(t(h, "+ {n} more", { n }))}</button>` : ""}</span>`;
}
const stateText = (h, e) => { const S = h.states[e], v = parseFloat(S.state); return S.attributes.device_class === "battery" && Number.isFinite(v) ? `${Math.round(v)} %` : stateWord(h, S); };

/** Everything on the line, in the same order, as one list. */
export const everything = (h, bl) => { const l = warnings(bl), told = l.flatMap((s) => s.told || []), hushed = l.flatMap((s) => s.hushed || []), ents = [...new Set(l.flatMap((s) => s.ents || []))]; return { id: ALL, level: l.some((s) => s.level === "alarm") ? "alarm" : "warning", ents, told, hushed, text: t(h, "{n} things to check", { n: warnEnts(h, { ents, told, hushed }).length }) }; };

export function warnSheet(h, s) {
  const ents = warnEnts(h, s), hushed = new Set(s.hushed), admin = !!(h.user || {}).is_admin;
  // A door or window sensor that does not answer: an administrator can stop the reminder until it answers again. A lock always reminds.
  const hush = (e) => !silentOnes(s).includes(e) || e.startsWith("lock.") ? "" : admin ? `<button type="button" class="hu" data-sheet="${hushed.has(e) ? "remind" : "hush"}" data-e="${esc(e)}" data-hush="${esc(e)}">${t(h, hushed.has(e) ? "Remind again" : "Don't remind until it responds again")}</button>` : hushed.has(e) ? `<small class="hu">${t(h, "Silenced until it responds again")}</small>` : "";
  return `<div class="panel lst"><div class="topp"><h3>${esc(s.text)}</h3><button type="button" class="stang" data-sheet="close">${t(h, "Close")}</button></div>
    <div class="lsc"><ul class="wl">${ents.map((e) => `<li><button type="button" data-sheet="more" data-e="${esc(e)}"><span class="rn"><b>${esc(nameLabel(h, e))}</b><small>${esc(sinceTxt(changedAt(h, e), Date.now(), h))}</small></span><span class="pr">${esc(stateText(h, e))}</span></button>${hush(e)}</li>`).join("")}</ul></div></div>`;
}
