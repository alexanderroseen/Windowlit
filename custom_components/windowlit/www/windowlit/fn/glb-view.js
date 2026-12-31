

import { THREE } from "../overview.js";
import { command, modelFile } from "./commands.js";
import { say, why } from "./lang.js";
import { placed } from "./two-places.js";
const nameOf = (r) => r && (r.name || r.namn);   // "namn": the name up to 0.2.5
const MAX = 8 * 1024 * 1024, persisted = new Map();
const hass = (k) => k._hass?.demo ? null : k._hassLive || k._hass;

const idb = (mode, fn) => new Promise((ok, no) => { try { const q = indexedDB.open("sg-hus-glb", 1); q.onupgradeneeded = () => q.result.createObjectStore("f"); q.onerror = () => no(q.error); q.onsuccess = () => { const db=q.result; try { const tx=db.transaction("f",mode), r=fn(tx.objectStore("f")); tx.oncomplete=()=>ok(r.result); tx.onabort=()=>no(tx.error); } catch(e) { no(e); } finally { db.close(); } }; } catch (e) { no(e); } });

export function interpret(buf, most = MAX) {
  const view=new DataView(buf);
  if (view.byteLength<20 || view.byteLength>most || view.getUint32(0,true)!==0x46546c67 ||
      view.getUint32(4,true)!==2 || view.getUint32(8,true)!==view.byteLength ||
      view.getUint32(16,true)!==0x4e4f534a) throw new Error("the file is not a valid GLB file");
  const data=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,view.getUint32(12,true))));
  if ([...data.buffers||[],...data.images||[]].some(x=>x.uri && !x.uri.startsWith("data:"))) throw new Error("the model points to files outside itself");
  return import("../GLTFLoader.js").then(({ GLTFLoader }) => new Promise((ok, error) => new GLTFLoader().parse(buf, "", (g) => ok(g.scene), error)));
}
export function sourceBytes(k, nameLabel) {
    const h = hass(k), memory = k._glbMemory && k._glbMemory.get(nameLabel);
    const buf = memory ? Promise.resolve(memory) : !(h && h.fetchWithAuth) ? idb("readonly", (o) => o.get(nameLabel)).then((b) => { if (!b) throw new Error("no source"); return b; }) : h && h.fetchWithAuth ? modelFile(h, "/" + nameLabel).then((r) => { if (!r.ok) throw new Error("file " + r.status); return r.arrayBuffer(); }) : Promise.reject(new Error("no source"));
    return buf;
}
function retrieve(k, nameLabel) {
  if (!persisted.has(nameLabel)) {
    persisted.set(nameLabel, sourceBytes(k, nameLabel).then((b) => { if (b.byteLength > MAX) throw new Error("the file is too large"); return interpret(b); }).catch((e) => { persisted.delete(nameLabel); throw e; }));
  }
  return persisted.get(nameLabel);
}

export function show(k) {
  const layer = {...k._data?.planItems,...k._fmStorage}, st = k._glbSt || (k._glbSt = {});
  for (const id of Object.keys(st)) if (!(layer[id] && layer[id].glb === st[id].file && (k._meshPerName[id] || [])[0] === st[id].drawer)) { const {g,originals}=st[id]; g.removeFromParent();
    for (const [mesh,original,clone] of originals) {
      if (mesh.material===clone) mesh.material=original;
      clone.dispose();
    }
    delete st[id]; }
  for (const [id, f] of Object.entries(layer)) {
    const drawer = f.glb && (k._meshPerName[id] || [])[0];
    if (!drawer || id in st || (k._glbBusy ||= new Set()).has(id)) continue;
    k._glbBusy.add(id); k.setAttribute("aria-busy", "true");
    retrieve(k, f.glb).then((scen) => {
      if ((k._meshPerName[id] || [])[0] !== drawer || id in st) return;
      const bounds = new THREE.Box3();
      for (const mesh of k._meshPerName[id]) bounds.expandByObject(mesh);
      const c = bounds.getCenter(new THREE.Vector3()), inner = scen.clone(true), sz = new THREE.Box3().setFromObject(inner), g = new THREE.Group();
      const s = sz.getSize(new THREE.Vector3()), middle = sz.getCenter(new THREE.Vector3()), [b, d, h] = f.m.map((v) => v / 100);
      if (![s.x,s.y,s.z].every(v=>Number.isFinite(v) && v>0)) throw new Error("the measures are not valid");
      inner.scale.set(b / (s.x || 1), h / (s.y || 1), d / (s.z || 1)); inner.position.set(-middle.x * inner.scale.x, -middle.y * inner.scale.y, -middle.z * inner.scale.z);
      g.add(inner); g.rotation.y = ((placed(k, f).aimDir || 0) * Math.PI) / 180; drawer.worldToLocal(c); g.position.copy(c);
      g.traverse((o) => { if (o.isMesh) { o.castShadow = drawer.castShadow; o.receiveShadow = drawer.receiveShadow; } });
      const originals=k._meshPerName[id].map(mesh=>{
        const original=mesh.material, clone=original.clone();
        clone.visible=false; mesh.material=clone;
        return [mesh,original,clone];
      });
      drawer.add(g); st[id] = { g, drawer, originals, file:f.glb }; k._drawNow();
    }).catch((e) => { console.warn("sg-hus-3d: the 3D model could not be shown, the original shape is shown instead", id, e); const m = k._fmActive; if (m) m.notify(k._hass?.language === "sv" ? "The model could not be read. Nothing has changed." : "Could not load the model. Keeping the original shape."); })
      .finally(() => { k._glbBusy.delete(id); if (!k._glbBusy.size) k.removeAttribute("aria-busy"); });
  }
}

/** Saves the bytes of a model and gives back its name: in Home Assistant, or in this browser when there is none. house = the larger limit of a whole home. */
export async function store(k, buf, house = false) {
  const h = hass(k);
  if (!(h && h.fetchWithAuth)) { const n = "glb_" + Math.random().toString(36).slice(2, 10).padEnd(8, "0") + ".glb"; (k._glbMemory ||= new Map()).set(n, buf); await idb("readwrite", (o) => o.put(buf, n)); return n; }
  const fd = new FormData(); fd.append("file", new Blob([buf], { type: "model/gltf-binary" }), "house.glb");
  const r = await modelFile(h, house ? "?kind=house" : "", { method: "POST", body: fd }); if (!r.ok) throw new Error(r.status === 403 ? "only administrators can upload" : (await r.json().catch(() => ({}))).message || say("HA answered {n}", { n: r.status }));
  const n = nameOf(await r.json()); if (!n) throw new Error("unexpected response from HA"); return n;
}

export function choose(furnish, target) {
  const k = furnish.k, rad = document.createElement("input"); rad.type = "file"; rad.accept = ".glb,model/gltf-binary";
  furnish.notify("Choose a .glb file (max 8 MB). Free models with a free licence (CC0) are available from Poly Haven and Kenney; download them as .glb yourself.");
  rad.onchange = async () => {
    const fil = rad.files && rad.files[0]; if (!fil) return;
    if (fil.size > MAX) return furnish.notify("The file is too large (max 8 MB). Nothing has changed.");
    const buf = await fil.arrayBuffer();
    if (new TextDecoder().decode(buf.slice(0, 4)) !== "glTF") return furnish.notify("The file is not a .glb model. No changes were made.");
    let scen; try { scen = await interpret(buf); } catch (e) { return furnish.notify("The model could not be read. Nothing has changed."); }
    const s = new THREE.Box3().setFromObject(scen).getSize(new THREE.Vector3()), m = [s.x, s.z, s.y].map((v) => Math.min(2000, Math.max(1, Math.round(v * 100))));
    if (![s.x, s.y, s.z].every(v=>Number.isFinite(v) && v>0)) return furnish.notify("The model has no shape. Nothing has been changed.");
    let nameLabel; const h = hass(k);
    if (h && h.fetchWithAuth) {
      const fd = new FormData(); fd.append("file", new Blob([buf], { type: "model/gltf-binary" }), "modell.glb");
      try { const r = await modelFile(h, "", { method: "POST", body: fd }); if (!r.ok) throw new Error(r.status === 403 ? "only administrators can upload" : (await r.json().catch(() => ({}))).message || say("HA answered {n}", { n: r.status })); const result=await r.json(); nameLabel=nameOf(result) || result.nameLabel; if (!nameLabel) throw new Error("unexpected response from HA"); }
      catch (e) { return furnish.notify(say("The upload failed: {a}. Nothing has been changed.", { a: why(e) })); }
    } else { nameLabel = "glb_" + Math.random().toString(36).slice(2, 10).padEnd(8, "0") + ".glb"; (k._glbMemory ||= new Map()).set(nameLabel, buf); idb("readwrite", (o) => o.put(buf, nameLabel)).catch(() => furnish.notify("The model cannot be saved in the browser and will disappear when you reload the page.")); }
    persisted.set(nameLabel, Promise.resolve(scen));
    if (target) {
      if (target === furnish.draft) { target.glb = nameLabel; furnish.draw(); }
      return;
    }
    const GRAY = "#9aa0a6";
    furnish.fresh({ type: "drawer", nameLabel: fil.name.replace(/\.glb$/i, "").slice(0, 60) || "3D-modell", m, f: [GRAY, GRAY], glb: nameLabel });
  };
  rad.click();
}

export const canTidy = (k) => { const h = hass(k); return !!(h && h.callWS && h.fetchWithAuth && h.user && h.user.is_admin); };
export async function tidy(furnish) {
  const k = furnish.k, h = hass(k);
  try {
    if (k._planUnread) throw new Error("the drawing could not be read");
    const used = new Set([k._plan && k._plan.shell && { glb: k._plan.shell.file }, ...Object.values(k._fmStorage || {}), ...Object.values(k._data?.planItems || {}), ...Object.values(furnish.catalog || {}), ...Object.values((await k._readOut?.("sg_drawing_names")) || {}).map((x) => x?.plan?.shell && { glb: x.plan.shell.file }), ...Object.values((await k._readOut?.("sg_house_proposals")) || {}).flatMap((x) => [...[x?.plan, x?.was?.plan].map((p) => p?.shell && { glb: p.shell.file }), ...Object.values({ ...x?.was?.things }), ...Object.values({ ...x?.things })])].map((x) => x && x.glb).filter(Boolean));
    const r = await command(h, "list_files"), unused = (r.files || r.filer).filter((f) => !used.has(nameOf(f)));
    if (!unused.length) return furnish.notify("No unused 3D models. Nothing was removed.");
    const mb = (unused.reduce((a, f) => a + (f.size ?? f.byte), 0) / 1048576).toFixed(1).replace(".", globalThis.sgD || ",");
    if (!confirm(say("Remove unused 3D models: {n} ({a} MB)? This cannot be undone.", { n: unused.length, a: mb }))) return furnish.notify("Nothing was removed.");
    let n = 0; for (const f of unused) { const x = nameOf(f), r = await command(h, "delete_file", f.name ? { name: x } : { namn: x }); if (r && (r.deleted ?? r.borttagen)) { n++; persisted.delete(x); } }
    furnish.notify(say("Unused 3D models removed: {n}.", { n }));
  } catch (e) { furnish.notify(say("Cleanup failed: {a}. Nothing else was removed.", { a: why(e) })); }
}

export async function furnitureBytes(k, item) {
  if (item.glb) {
    if (!/^glb_[a-z0-9]{6,24}\.glb$/.test(item.glb)) throw new Error("the file name is not valid");
    const bytes = await sourceBytes(k, item.glb);
    await interpret(bytes);
    return bytes;
  }
  const { buildObject } = await import("./kit.js");
  const { GLTFExporter } = await import("../GLTFExporter.js");
  const local = {...item, x:0, y:0, z:0, aimDir:0, ent:undefined};
  const { o, material } = buildObject("furniture", local);
  const scene = new THREE.Scene();
  try {
    for (const part of o.d) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(part.p.map(v => v / 100), 3));
      geometry.setIndex(part.i);
      geometry.computeVertexNormals();
      const { c, o:opacity = 1 } = material[part.m];
      scene.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({color:c, opacity, transparent:opacity < 1})));
    }
    const bytes = await new GLTFExporter().parseAsync(scene, {binary:true});
    if (bytes.byteLength > MAX) throw new Error("the file is too large");
    return bytes;
  } finally {
    for (const mesh of scene.children) { mesh.geometry.dispose(); mesh.material.dispose(); }
  }
}

export async function downloadFurniture(editor) {
  try {
    const bytes = await furnitureBytes(editor.k, editor.draft);
    const link = document.createElement("a");
    link.download = "furniture.glb";
    link.href = globalThis.URL.createObjectURL(new Blob([bytes], {type:"model/gltf-binary"}));
    try { link.click(); }
    finally { setTimeout(() => globalThis.URL.revokeObjectURL(link.href), 30000); }
  } catch {
    editor.notify("Could not export this model. Check the source file and the 8 MB size limit.");
  }
}
