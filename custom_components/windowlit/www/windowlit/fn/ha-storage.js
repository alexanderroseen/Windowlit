

import { translateData } from "./field-names.js";
import { type } from "./commands.js";
const tr = (v) => (v && typeof v === "object" ? translateData(v) : v);
const hx = new WeakMap();

export { read as "las", write as "skriv", follow as "folj" };
/** Windowlit's storage: "new" or "old" command names, "" when the integration is missing. */
export function hasHx(h) {
  const c = h.connection || h, ask = (old) => h.callWS({ type: type("read", old), key: "sg_version" });
  if (!hx.has(c)) hx.set(c, ask().then(() => "new", (e) => (e && e.code === "unknown_command" ? ask(true).then(() => "old") : Promise.reject(e))).catch((e) => {
    if (e && typeof e.code === "number") hx.delete(c);
    return "";
  }));
  return hx.get(c);
}
const there = (r) => !!r && (r.exists ?? r.finns);
const sd = async (h, key) => { const r = await h.callWS({ type: "frontend/get_system_data", key }); return r && r.value !== undefined ? r.value : null; };
export async function read(h, key) {
  const hx = await hasHx(h);
  if (hx) { const r = await h.callWS({ type: type("read", hx === "old"), key }); if (there(r)) return tr(r.value); }
  return tr(await sd(h, key));
}
export async function write(h, key, value) {
  const hx = await hasHx(h);
  await h.callWS({ type: hx ? type("write", hx === "old") : "frontend/set_system_data", key, value });
}
export function follow(h, key, cb) {
  let of = null, end = false; const put = (v) => cb(tr(v));
  hasHx(h).then((ja) => h.connection.subscribeMessage(
    (e) => (ja && e && !there(e) ? sd(h, key).then(put, () => cb(null)) : put(e ? e.value : null)),
    { type: ja ? type("subscribe", ja === "old") : "frontend/subscribe_system_data", key }))
    .then((u) => { if (end) u(); else of = u; }).catch(() => {});
  return () => { end = true; if (of) of(); };
}
