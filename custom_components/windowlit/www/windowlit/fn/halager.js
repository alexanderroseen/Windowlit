// HX-1: all sg_*-lagring i HA. Med integrationen windowlit: windowlit/las|skriv|folj (behörighet per nyckel), annars system data.
// Nyckel som aldrig skrivits i windowlit läses ur system data; första sparningen flyttar den.
import { translateData } from "./sv2en.js";
const tr = (v) => (v && typeof v === "object" ? translateData(v) : v);   // sparat före EN-e
const hx = new WeakMap();
// Växtkartan och vaxtdata.js använder fortfarande dessa namn.
export { read as "las", write as "skriv", follow as "folj" };
export function hasHx(h) {
  const c = h.connection || h;
  if (!hx.has(c)) hx.set(c, h.callWS({ type: "windowlit/las", key: "sg_version" }).then(() => true, (e) => {
    if (e && typeof e.code === "number") hx.delete(c);   // tappad anslutning
    return false;
  }));
  return hx.get(c);
}
const sd = async (h, key) => { const r = await h.callWS({ type: "frontend/get_system_data", key }); return r && r.value !== undefined ? r.value : null; };
export async function read(h, key) {
  if (await hasHx(h)) { const r = await h.callWS({ type: "windowlit/las", key }); if (r && r.finns) return tr(r.value); }
  return tr(await sd(h, key));
}
export async function write(h, key, value) {
  await h.callWS({ type: (await hasHx(h)) ? "windowlit/skriv" : "frontend/set_system_data", key, value });
}
export function follow(h, key, cb) {
  let of = null, end = false; const put = (v) => cb(tr(v));
  hasHx(h).then((ja) => h.connection.subscribeMessage(
    (e) => (ja && e && e.finns === false ? sd(h, key).then(put, () => cb(null)) : put(e ? e.value : null)),
    { type: ja ? "windowlit/folj" : "frontend/subscribe_system_data", key }))
    .then((u) => { if (end) u(); else of = u; }).catch(() => {});
  return () => { end = true; if (of) of(); };
}
