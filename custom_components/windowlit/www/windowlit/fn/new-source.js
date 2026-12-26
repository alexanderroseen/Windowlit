import { asNew, inOrder } from "./old-words.js";

const SEEN = new WeakMap();
/** A data source whose saved data always has the names of now. */
export const adaptSource = (s) => {
  if (!s || typeof s !== "object") return s;
  if (SEEN.has(s)) return SEEN.get(s);
  const p = new Proxy(s, { get(t, k) {
    if (k === "readOut") return async (...a) => asNew(await t.readOut(...a));
    if (k === "follow") return (n, cb, ...r) => {
      let end = false; const of = t.follow(n, inOrder((x) => { if (!end) return cb(x); }), ...r);
      return typeof of === "function" ? () => { end = true; return of(); } : of;
    };
    return Reflect.get(t, k);
  } });
  SEEN.set(s, p); return p;
};
