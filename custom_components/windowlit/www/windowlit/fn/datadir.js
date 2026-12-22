

const memo = new WeakMap();

export function info(h) {
  const c = h && (h.connection || h);
  if (!c || typeof h.callWS !== "function") return Promise.resolve(null);
  if (!memo.has(c)) memo.set(c, h.callWS({ type: "windowlit/data_info" }).then((r) => (r && r.files ? r : null), () => null));
  return memo.get(c);
}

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
