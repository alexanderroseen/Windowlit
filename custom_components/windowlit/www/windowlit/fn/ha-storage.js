

import { asNew, inOrder } from "./old-words.js";
import { lostContact, patiently, type, unknownCommand } from "./commands.js";
const tr = (v) => (v && typeof v === "object" ? asNew(v) : v);
const hx = new WeakMap(), AGAIN_MS = 15e3;

export { read as "las", write as "skriv", follow as "folj" };
/** Windowlit's storage: "new" or "old" command names, "" when the integration is missing. Every other failure throws and is asked about anew: "" would read and save in the wrong place. */
export function hasHx(h) {
  const c = h.connection || h, ask = (old) => h.callWS({ type: type("read", old), key: "sg_version" });
  if (!hx.has(c)) hx.set(c, patiently(h, () => ask().then(() => "new", (e) => (unknownCommand(e) ? ask(true).then(() => "old") : Promise.reject(e)))).catch((e) => {
    if (unknownCommand(e) || h.demo || h.mqtt || (!h.config && !lostContact(e))) return "";   // the example homes and MQTT have a store of their own
    hx.delete(c); throw e;
  }));
  return hx.get(c);
}
const there = (r) => !!r && (r.exists ?? r.finns);
const sd = async (h, key) => { const r = await h.callWS({ type: "frontend/get_system_data", key }); return r && r.value !== undefined ? r.value : null; };
export const read = async (h, key) => (await readVersion(h, key)).value;
/** { value, version }. Give the version to write(), and Windowlit refuses with "conflict" when someone else has saved in between.
 *  There is none when Windowlit is missing or older: then the last one to save wins. */
export async function readVersion(h, key) {
  const hx = await hasHx(h), r = hx ? await h.callWS({ type: type("read", hx === "old"), key }) : null;
  return { value: await tr(there(r) ? r.value : await sd(h, key)), version: r?.version };
}
export const conflict = (e) => e?.code === "conflict";
export async function write(h, key, value, version) {
  const hx = await hasHx(h);
  await h.callWS({ type: hx ? type("write", hx === "old") : "frontend/set_system_data", key, value, ...(hx && version ? { version } : {}) });
}
/** Follows a key until the returned function is called. Subscribes again by itself after a restart: the connection's own way gives up when
 *  Home Assistant answers before Windowlit has started. */
export function follow(h, key, cb) {
  let of, end = false, turn = 0, again;
  const c = h.connection;
  function close() {
    ++turn;
    clearTimeout(again);
    const stop = of;
    of = null;
    if (stop) try { Promise.resolve(stop()).catch(() => {}); } catch {} // the old socket may already be gone
  }
  function open() {
    if (end) return;
    close();
    const mine = turn, current = () => !end && mine === turn;
    let revision = 0;
    const put = inOrder(v => { if (current()) cb(v); });
    function take(ja, event) {
      if (!current()) return;
      const at = ++revision;
      if (!ja || !event || there(event)) return put(event ? event.value : null);
      // A newer change wins over a slow lookup. A failed read is not a deletion: it is asked again, so nobody waits for ever.
      const ask = () => sd(h, key).then(v => { if (current() && at === revision) put(v); }, () => {
        if (!current() || at !== revision) return;
        again = setTimeout(() => { if (current() && at === revision) ask(); }, AGAIN_MS);
        again?.unref?.();
      });
      ask();
    }
    hasHx(h).then(ja => patiently(h, () => {
      if (!current()) return () => {};
      return c.subscribeMessage(e => take(ja, e),
        { type: ja ? type("subscribe", ja === "old") : "frontend/subscribe_system_data", key }, { resubscribe: false });
    })).then(stop => {
      if (!current()) return stop();
      of = stop;
    }).catch(() => {
      if (!current()) return;
      again = setTimeout(open, AGAIN_MS);
      again?.unref?.();
    });
  }
  open();
  c?.addEventListener?.("ready", open);
  return () => { end = true; c?.removeEventListener?.("ready", open); close(); };
}
