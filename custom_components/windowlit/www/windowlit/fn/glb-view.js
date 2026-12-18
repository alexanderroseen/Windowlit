

import { THREE } from "../overview.js";
const FKEY = "namn";
const MAX = 8 * 1024 * 1024, URL = "/api/windowlit/fil", persisted = new Map();
const hass = (k) => k._hassLive || k._hass;

const idb = (mode, fn) => new Promise((ok, no) => { try { const q = indexedDB.open("sg-hus-glb", 1); q.onupgradeneeded = () => q.result.createObjectStore("f"); q.onerror = () => no(q.error); q.onsuccess = () => { const r = fn(q.result.transaction("f", mode).objectStore("f")); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }; } catch (e) { no(e); } });

function interpret(buf) {
  return import("../GLTFLoader.js").then(({ GLTFLoader }) => new Promise((ok, error) => new GLTFLoader().parse(buf, "", (g) => ok(g.scene), error)));
}
function retrieve(k, nameLabel) {
  if (!persisted.has(nameLabel)) {
    const h = hass(k), memory = k._glbMemory && k._glbMemory.get(nameLabel);
    const buf = memory ? Promise.resolve(memory) : !(h && h.fetchWithAuth) ? idb("readonly", (o) => o.get(nameLabel)).then((b) => { if (!b) throw new Error("no source"); return b; }) : h && h.fetchWithAuth ? h.fetchWithAuth(`${URL}/${nameLabel}`).then((r) => { if (!r.ok) throw new Error("fil " + r.status); return r.arrayBuffer(); }) : Promise.reject(new Error("no source"));
    persisted.set(nameLabel, buf.then((b) => { if (b.byteLength > MAX) throw new Error("too large"); return interpret(b); }).catch((e) => { persisted.delete(nameLabel); throw e; }));
  }
  return persisted.get(nameLabel);
}

export function show(k) {
  const layer = k._fmStorage || {}, st = k._glbSt || (k._glbSt = {});
  for (const id of Object.keys(st)) if (!(layer[id] && layer[id].glb && (k._meshPerName[id] || [])[0] === st[id].drawer)) { if (st[id].g.parent) st[id].g.parent.remove(st[id].g); delete st[id]; }
  for (const [id, f] of Object.entries(layer)) {
    const drawer = f.glb && (k._meshPerName[id] || [])[0];
    if (!drawer || id in st || (k._glbBusy ||= new Set()).has(id)) continue;
    k._glbBusy.add(id); k.setAttribute("aria-busy", "true");
    retrieve(k, f.glb).then((scen) => {
      if ((k._meshPerName[id] || [])[0] !== drawer || id in st) return;
      const c = new THREE.Box3().setFromObject(drawer).getCenter(new THREE.Vector3()), inner = scen.clone(true), sz = new THREE.Box3().setFromObject(inner), g = new THREE.Group();
      const s = sz.getSize(new THREE.Vector3()), middle = sz.getCenter(new THREE.Vector3()), [b, d, h] = f.m.map((v) => v / 100);
      inner.scale.set(b / (s.x || 1), h / (s.y || 1), d / (s.z || 1)); inner.position.set(-middle.x * inner.scale.x, -middle.y * inner.scale.y, -middle.z * inner.scale.z);
      g.add(inner); g.rotation.y = ((f.aimDir || 0) * Math.PI) / 180; drawer.worldToLocal(c); g.position.copy(c);
      g.traverse((o) => { if (o.isMesh) { o.castShadow = drawer.castShadow; o.receiveShadow = drawer.receiveShadow; } });
      for (const m of k._meshPerName[id]) { m.material = m.material.clone(); m.material.visible = false; }
      drawer.add(g); st[id] = { g, drawer }; k._drawNow();
    }).catch((e) => { console.warn("sg-hus-3d: the 3D model could not be shown, the box is shown instead", id, e); const m = k._fmActive; if (m) m.notify(`3D-modellen i ${f.nameLabel || "the item"} could not be shown. The box is shown instead.`); })
      .finally(() => { k._glbBusy.delete(id); if (!k._glbBusy.size) k.removeAttribute("aria-busy"); });
  }
}

export function choose(furnish) {
  const k = furnish.k, rad = document.createElement("input"); rad.type = "file"; rad.accept = ".glb,model/gltf-binary";
  furnish.notify("Choose a .glb file (max 8 MB). Free models with a free license (CC0) are available from Poly Haven and Kenney; download them as .glb yourself.");
  rad.onchange = async () => {
    const fil = rad.files && rad.files[0]; if (!fil) return;
    if (fil.size > MAX) return furnish.notify("The file is too large (max 8 MB). Nothing has changed.");
    const buf = await fil.arrayBuffer();
    if (new TextDecoder().decode(buf.slice(0, 4)) !== "glTF") return furnish.notify("The file is not a .glb model. No changes were made.");
    let scen; try { scen = await interpret(buf); } catch (e) { return furnish.notify("The model could not be read. Nothing has changed."); }
    const s = new THREE.Box3().setFromObject(scen).getSize(new THREE.Vector3()), m = [s.x, s.z, s.y].map((v) => Math.min(2000, Math.max(1, Math.round(v * 100))));
    if (![s.x, s.y, s.z].every(isFinite)) return furnish.notify("The model has no shape. Nothing has been changed.");
    let nameLabel; const h = hass(k);
    if (h && h.fetchWithAuth) {
      const fd = new FormData(); fd.append("file", new Blob([buf], { type: "model/gltf-binary" }), "modell.glb");
      try { const r = await h.fetchWithAuth(URL, { method: "POST", body: fd }); if (!r.ok) throw new Error(r.status === 403 ? "Only administrators can upload." : (await r.json().catch(() => ({}))).message || "fel " + r.status); nameLabel = (await r.json()).nameLabel; }
      catch (e) { return furnish.notify(`Uppladdningen misslyckades: ${e.message}. Nothing has been changed.`); }
    } else { nameLabel = "glb_" + Math.random().toString(36).slice(2, 10).padEnd(8, "0") + ".glb"; (k._glbMemory ||= new Map()).set(nameLabel, buf); idb("readwrite", (o) => o.put(buf, nameLabel)).catch(() => furnish.notify("The model cannot be saved in the browser and will disappear when you reload the page.")); }
    persisted.set(nameLabel, Promise.resolve(scen));
    const GRAY = "#9aa0a6";
    furnish.fresh({ type: "drawer", nameLabel: fil.name.replace(/\.glb$/i, "").slice(0, 60) || "3D-modell", m, f: [GRAY, GRAY], glb: nameLabel });
  };
  rad.click();
}

export const canTidy = (k) => { const h = hass(k); return !!(h && h.callWS && h.fetchWithAuth && h.user && h.user.is_admin); };
export async function tidy(furnish) {
  const k = furnish.k, h = hass(k);
  try {
    const used = new Set([...Object.values(k._fmStorage || {}), ...Object.values(furnish.catalog || {})].map((x) => x && x.glb).filter(Boolean));
    const { filer } = await h.callWS({ type: "windowlit/fil_lista" }), unused = filer.filter((f) => !used.has(f[FKEY]));
    if (!unused.length) return furnish.notify("No unused 3D models. Nothing was removed.");
    const mb = (unused.reduce((a, f) => a + f.byte, 0) / 1048576).toFixed(1).replace(".", ",");
    if (!confirm(`Remove ${unused.length} unused 3D models (${mb} MB)? This cannot be undone.`)) return furnish.notify("Nothing was removed.");
    let n = 0; for (const f of unused) { const r = await h.callWS({ type: "windowlit/fil_ta_bort", [FKEY]: f[FKEY] }); if (r && r.borttagen) { n++; persisted.delete(f[FKEY]); } }
    furnish.notify(`${n} unused 3D models removed.`);
  } catch (e) { furnish.notify("Cleanup failed: " + ((e && e.message) || "unknown error") + ". Nothing else was removed."); }
}
