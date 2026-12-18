

const memo = new WeakMap();

export function info(h) {
  const c = h && (h.connection || h);
  if (!c || typeof h.callWS !== "function") return Promise.resolve(null);
  if (!memo.has(c)) memo.set(c, h.callWS({ type: "windowlit/data_info" }).then((r) => (r && r.files ? r : null), () => null));
  return memo.get(c);
}

export const fileUrl = (i, name) => (i && i.files && i.files[name] ? new URL(i.url + name + "?v=" + i.files[name], location.href).href : null);

export const imageDir = (i) => (i && i.files && i.files["house.json"] ? new URL(i.url + "bild/", location.href).href : null);

export function notice(k, text) {
  const s = (k._dataNotes ||= new Set());
  if (s.has(text)) return;
  s.add(text);
  if (k._error) k._error(text, null); else console.warn(text);
}
