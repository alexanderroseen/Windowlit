

const MAX = 600;
export async function buildItems(d, planIn) {
  const raw = planIn && planIn.items;
  if (!raw || typeof raw !== "object" || !Object.keys(raw).length) return 0;
  const B = await import("./kit.js");
  if (typeof process !== "undefined" && process.versions && process.versions.node) {
    const fs = await import("node:fs"), rd = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url)));
    const [fm, sv] = [await import("./former.js"), await import("./field-names.js")];
    await B.templates();
    const kat = rd("./catalog.json"); Object.assign(kat.typer, fm.giltiga(rd("./katalog-former.json").typer), fm.giltiga(rd("./katalog-yard.json").typer));
    B.setForm(fm.former);
    for (const [t, v] of Object.entries(sv.translateData(kat).types)) if (!B.TYPES[t] || !B.TYPES[t].template) B.TYPES[t] = { ...v, template: v.template || v.mall };
  } else await B.types();
  const layer = {};
  for (const [id, f] of Object.entries(raw).slice(0, MAX)) if (B.FM_ID.test(id) && B.validItems(id, f) === true) layer[id] = f;
  const r = B.layerOn(d, layer);
  Object.assign(d, r.d);
  return r.count;
}
