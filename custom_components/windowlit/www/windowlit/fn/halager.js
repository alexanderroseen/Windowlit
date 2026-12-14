// HX-1: all sg_*-lagring i HA. Med integrationen windowlit: windowlit/las|skriv|folj (behörighet per nyckel), annars system data.
// Nyckel som aldrig skrivits i windowlit läses ur system data; första sparningen flyttar den.
const hx = new WeakMap();
export function harHx(h) {
  const c = h.connection || h;
  if (!hx.has(c)) hx.set(c, h.callWS({ type: "windowlit/las", key: "sg_version" }).then(() => true, (e) => {
    if (e && typeof e.code === "number") hx.delete(c);   // tappad anslutning
    return false;
  }));
  return hx.get(c);
}
const sd = async (h, key) => { const r = await h.callWS({ type: "frontend/get_system_data", key }); return r && r.value !== undefined ? r.value : null; };
export async function las(h, key) {
  if (await harHx(h)) { const r = await h.callWS({ type: "windowlit/las", key }); if (r && r.finns) return r.value; }
  return sd(h, key);
}
export async function skriv(h, key, value) {
  await h.callWS({ type: (await harHx(h)) ? "windowlit/skriv" : "frontend/set_system_data", key, value });
}
export function folj(h, key, cb) {
  let av = null, slut = false;
  harHx(h).then((ja) => h.connection.subscribeMessage(
    (e) => (ja && e && e.finns === false ? sd(h, key).then(cb, () => cb(null)) : cb(e ? e.value : null)),
    { type: ja ? "windowlit/folj" : "frontend/subscribe_system_data", key }))
    .then((u) => { if (slut) u(); else av = u; }).catch(() => {});
  return () => { slut = true; if (av) av(); };
}
