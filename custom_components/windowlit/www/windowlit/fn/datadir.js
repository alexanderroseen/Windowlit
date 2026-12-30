

import { lostContact, patiently } from "./commands.js";

const memo = new WeakMap(), watched = new WeakSet();
let LISTED = null;   // the last list of files that came
// The first message only says what is already known. Every later one means a new private key or a restart: ask for the address again.
function watchKey(h, c) {
  if (watched.has(c) || typeof c.subscribeMessage !== "function") return;
  watched.add(c);
  let first = true;
  import("./ha-storage.js").then((m) => m.follow(h, "data_area", () => { if (!first) memo.delete(c); first = false; }), () => watched.delete(c));
}

export function info(h) {
  const c = h && (h.connection || h);
  if (!c || typeof h.callWS !== "function") return Promise.resolve(null);
  if (!memo.has(c)) {
    memo.set(c, patiently(h, () => h.callWS({ type: "windowlit/data_info" })).then((r) => (r && r.files ? (LISTED = r) : null), (e) => { if (lostContact(e)) memo.delete(c); return null; }));
    watchKey(h, c);
  }
  return memo.get(c);
}

/** The languages there are texts in, null before the list has come. English is built in, every other one is a file: from Windowlit or put in the
 *  data area by somebody. This is the one place the card asks, so a new file is a new choice and a language without a file is not offered. */
let choices = null, choicesOf = null;   // every text asks for this, thousands of times while a house is built
export const languages = () => (choicesOf === LISTED && LISTED ? choices : (choices = (choicesOf = LISTED) && listed()));
const listed = () => ["en", ...Object.keys(LISTED.files).map((f) => (/^lang\/([a-z]{2,3})\.json$/.exec(f) || [])[1]).filter((c) => c && c !== "en").sort()];

export const fileUrl = (i, name) => (i && i.files && i.files[name] ? new URL(i.url + name + "?v=" + i.files[name], location.href).href : null);

// An address saved before the data area got its private key (/windowlit_data/house.json), or with an earlier key, means the same file today.
export function currentUrl(i, url) {
  if (!i || !i.files || !url) return url;
  const u = new URL(url, location.href), own = new URL(i.url, location.href);
  if (u.origin !== own.origin || !u.pathname.startsWith("/windowlit_data/") || u.pathname.startsWith(own.pathname)) return url;
  const name = u.pathname.slice("/windowlit_data/".length).replace(/^[A-Za-z0-9_-]{32,}\//, "");
  return fileUrl(i, name) || url;
}

export const imageDir = (i) => (i && i.files && i.files["house.json"] ? new URL(i.url + "bild/", location.href).href : null);

export function notice(k, text) {
  const s = (k._dataNotes ||= new Set());
  if (s.has(text)) return;
  s.add(text);
  if (k._error) k._error(text, null); else console.warn(text);
}
