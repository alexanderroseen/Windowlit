

import { esc } from "./text.js";
import { t as T, lang } from "./lang.js";

let H;
const itemList = (a) => a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + T(H, " and ") + a[a.length - 1];
const tt = (s, v) => T(H, s, v);
const large = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const ms = (iso) => Date.parse(iso || 0) || 0;

export function sinceTxt(t, now = Date.now(), h) {
  if (!t) return "";
  const d = new Date(t), n = new Date(now), kl = d.toLocaleTimeString(lang(h) === "sv" ? "sv-SE" : (h && h.language) || "en", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === n.toDateString()) return T(h, "since {k}", { k: kl });
  const ig = new Date(now - 864e5); if (d.toDateString() === ig.toDateString()) return T(h, "since yesterday {k}", { k: kl });
  return T(h, "for {n} days", { n: Math.max(2, Math.round((now - t) / 864e5)) });
}

export function litNote(h, stats, watts, now = Date.now()) {
  const since = Math.min(...stats.filter((s) => s && s.last_changed).map((s) => ms(s.last_changed)).filter(Boolean));
  return [Number.isFinite(since) ? sinceTxt(since, now, h) : "", watts >= 1 ? `${watts >= 1000 ? (watts / 1000).toLocaleString(globalThis.sgLoc || "sv-SE", { maximumFractionDigits: 1 }) + " kW" : Math.round(watts) + " W"}` : ""]
    .filter(Boolean).join(" · ");
}

const WORD = {
  read: (n) => tt(n > 1 ? "{n} unlocked locks" : "1 unlocked lock", { n }),
  door: (n) => tt(n > 1 ? "{n} open doors" : "1 open door", { n }),
  port: (n) => tt(n > 1 ? "{n} open gates" : "1 open gate", { n }),
  windowPane: (n) => tt(n > 1 ? "{n} open windows" : "1 open window", { n }),
};
const ONE = { read: "is <em>unlocked</em>", door: "stands <em>open</em>", port: "stands <em>open</em>", windowPane: "stands <em>open</em>" };

export function story({ alarm = [], poster = null, idling = new Set(), hiddenOnes = [], isLit = [], lit = 0, give = null, now = Date.now(), h }) {
  H = h;
  const koll = Array.isArray(poster);
  const openUpAll = koll ? [...poster, ...hiddenOnes].filter((p) => p.type) : [];
  const openUp = koll ? poster.filter((p) => p.type && !idling.has(p.keyName)) : [];
  const batteryCell = koll ? poster.filter((p) => p.order === 5 && !idling.has(p.keyName)) : [];
  const source = give && give.tot ? give.responding < give.tot ? tt("{n} sensors not responding", { n: give.tot - give.responding }) : tt("according to {a} of {b} sensors", { a: give.responding, b: give.tot }) : "";
  const under = (...a) => large(a.filter(Boolean).join(" · "));

  if (alarm.length) {
    const f = alarm[0];
    const sentence = alarm.length === 1 ? `<em>${esc(f.type)}</em>: ${esc(f.nameLabel)}.` : tt("<em>{n} larm</em>: {a}.", { n: alarm.length, a: esc(itemList(alarm.map((x) => x.type.toLowerCase()))) });
    return { level: "alarm", sentence, under: under(sinceTxt(ms(alarm[alarm.length - 1].t), now, h), tt("see the box at the top")) };
  }

  const hasReadDoor = koll && give && (give.read || give.opened);
  const safe = hasReadDoor && !openUpAll.length
    ? tt(give.read && give.opened ? "Everything is locked and closed." : give.read ? "Everything is locked." : "Everything is closed.") : "";
  const safeSince = safe && give.latest ? tt(give.read && give.opened ? "locks and doors untouched {k}" : give.read ? "locks untouched {k}" : "doors untouched {k}", { k: sinceTxt(give.latest, now, h) }) : "";

  const idlingIsOpen = hasReadDoor && openUpAll.length ? tt("{n} open or unlocked hidden or snoozed", { n: openUpAll.length }) : "";
  const turnedOff = !safe ? "" : tt(give.read && give.opened ? "Everything is locked, closed and <em>off</em>." : give.read ? "Everything is locked and <em>off</em>." : "Everything is closed and <em>off</em>.");

  if (openUp.length) {
    let sentence;
    if (openUp.length === 1) { const p = openUp[0]; sentence = `${esc(large(p.nameLabel || ""))} ${tt(ONE[p.type] || "stands <em>open</em>")}.`; }
    else {
      const per = {}; for (const p of openUp) per[p.type] = (per[p.type] || 0) + 1;
      sentence = `<em>${esc(itemList(["read", "port", "door", "windowPane"].filter((t) => per[t]).map((t) => WORD[t](per[t]))))}</em>.`;
    }
    const oldest = Math.min(...openUp.map((p) => ms(p.t)).filter(Boolean));
    const nameLabel = openUp.length <= 1 ? "" : openUp.length <= 3 ? itemList(openUp.map((p) => p.nameLabel)) : tt("{a} and {n} more", { a: openUp.slice(0, 3).map((p) => p.nameLabel).join(", "), n: openUp.length - 3 });
    return { level: "isOpen", sentence, under: under(nameLabel, Number.isFinite(oldest) ? (openUp.length > 1 ? tt("oldest ") : "") + sinceTxt(oldest, now, h) : "", source) };
  }

  if (batteryCell.length) {
    const sentence = `${safe ? esc(safe) + " " : ""}${tt(batteryCell.length === 1 ? "A battery needs <em>bytas</em>." : "{n} batteries need <em>bytas</em>.", { n: batteryCell.length })}`;
    return { level: "battery", sentence, under: under(itemList(batteryCell.slice(0, 2).map((p) => p.text.replace(/^Batteri\s+/, "").replace(/^Lågt batteri:\s*/, ""))) + (batteryCell.length > 2 ? tt(" and {n} more", { n: batteryCell.length - 2 }) : ""), source) };
  }

  if (isLit.length) {
    const nameLabel = isLit.map((x) => esc(x.nameLabel.toLowerCase()));
    const room = nameLabel.length <= 2 ? itemList(nameLabel) : tt("{a}, {b} and {n} more rooms", { a: nameLabel[0], b: nameLabel[1], n: nameLabel.length - 2 });
    return { level: "lamps", sentence: `${safe ? esc(safe) + " " : ""}${tt("The light is <em>lit</em> i {a}.", { a: room })}`,
      under: under(tt(lit === 1 ? "{n} light on" : "{n} lights on", { n: lit }), safeSince || idlingIsOpen, source, !koll && tt("locks and doors show when Is everything OK? is on")) };
  }

  return { level: "lugnt", sentence: turnedOff || tt(idlingIsOpen ? "Nothing needs you right now." : "All is calm."),
    under: under(safe ? safeSince : idlingIsOpen || tt("no lights on"), source, !koll && tt("locks and doors show when Is everything OK? is on")) };
}
