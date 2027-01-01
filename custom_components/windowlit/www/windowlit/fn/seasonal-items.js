// Plants and greenhouses placed from the catalogue follow the month and the snow. The season is never saved with the item: the shape is drawn again when it changes.
import { THREE, release } from "../overview.js";
import { buildObject, TYPES } from "./kit.js";
import { itemState, lidChoice } from "./item-state.js";

export const seasonKey = (season) => `${season.month}|${season.snow ? 1 : 0}`;

export function geometry(part) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(part.p.map((v) => v / 100), 3)); g.setIndex(part.i);
  const flat = g.toNonIndexed(); g.dispose(); flat.computeVertexNormals(); return flat;
}

/** Draws every placed plant and greenhouse for this season. material(name) gives the card's own material. Returns how many were drawn again. */
export function updateSeasonalItems(card, season, material) {
  const key = seasonKey(season); let n = 0;
  if (card._itemsSeason === key) return 0;
  card._itemsSeason = key;
  for (const [id, item] of Object.entries(card._fmStorage || {})) {
    const old = card._meshPerName?.[id];
    if (!TYPES[item?.type]?.seasons || !old?.length) continue;
    const built = buildObject(id, item, card._data.ceilHeight || 2.5, null, season), group = old[0].parent, { visible, castShadow, receiveShadow } = old[0], gone = new Set(old);
    // not enumerable: the colours of a season are not part of the house, or drawing its pictures would make it a changed one (signature in quick-auto.js)
    for (const name in built.material) if (!card._data.material[name]) Object.defineProperty(card._data.material, name, { value: built.material[name], writable: true, configurable: true });
    const fresh = built.o.d.map((part) => { const mesh = new THREE.Mesh(geometry(part), material(part.m)); mesh.name = id; Object.assign(mesh, { visible, castShadow: castShadow && !mesh.material.transparent, receiveShadow }); return mesh; });
    for (const mesh of old) { group.remove(mesh); release(mesh); }
    group.add(...fresh); card._meshPerName[id] = fresh;
    card._pickGoal = card._pickGoal.filter((mesh) => !gone.has(mesh)).concat(fresh); n++;
  }
  for (const [id, item] of Object.entries({ ...card._data?.planItems, ...card._fmStorage })) {   // a lid that is on while snow lies. In between movable-thing.js sees to it
    if (item?.open !== "snow") continue;
    const meshes = card._meshPerName?.[id] || [], { v } = itemState(item.type, card._stat?.(item.ent), { open: lidChoice(item, season.snow) });
    for (const mesh of meshes) { if (mesh.userData.r === "q1" && mesh.visible !== !!v) { mesh.visible = !!v; n++; } mesh.userData.v = v; }
  }
  return n;
}
