// P4d: egna 3D-modeller (.glb). Lat-laddas av Inred (knappen "Egen 3D-modell") och av fn/rorligt.js när ett föremål har glb.
// En katalogpost/föremål med glb är en låda (typ "lada") + filnamnet; här byts lådan mot modellen, skalad till lådans mått.
// Filen ligger i integrationen (/api/windowlit/fil, bara admin skriver); i demon hålls den i minnet (k._glbMinne).
import { THREE } from "../oversikt.js";
const MAX = 8 * 1024 * 1024, URL = "/api/windowlit/fil", persisted = new Map();
const hass = (k) => k._hassLive || k._hass;

function interpret(buf) {
  return import("../GLTFLoader.js").then(({ GLTFLoader }) => new Promise((ok, error) => new GLTFLoader().parse(buf, "", (g) => ok(g.scene), error)));
}
function retrieve(k, nameLabel) {
  if (!persisted.has(nameLabel)) {
    const h = hass(k), memory = k._glbMemory && k._glbMemory.get(nameLabel);
    const buf = memory ? Promise.resolve(memory) : h && h.fetchWithAuth ? h.fetchWithAuth(`${URL}/${nameLabel}`).then((r) => { if (!r.ok) throw new Error("fil " + r.status); return r.arrayBuffer(); }) : Promise.reject(new Error("ingen källa"));
    persisted.set(nameLabel, buf.then((b) => { if (b.byteLength > MAX) throw new Error("för stor"); return interpret(b); }).catch((e) => { persisted.delete(nameLabel); throw e; }));
  }
  return persisted.get(nameLabel);
}

// byter lådan mot modellen (anropas vid varje uppdatering; gör inget om allt redan är på plats)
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
      for (const m of k._meshPerName[id]) { m.material = m.material.clone(); m.material.visible = false; }   // lådan syns inte, men följer föremålets synlighet (modellen är dess barn)
      drawer.add(g); st[id] = { g, drawer }; k._drawNow();
    }).catch((e) => { console.warn("sg-hus-3d: 3D-modellen kunde inte visas, lådan visas i stället", id, e); const m = k._fmActive; if (m) m.notify(`3D-modellen i ${f.nameLabel || "föremålet"} kunde inte visas. Lådan visas i stället.`); })
      .finally(() => { k._glbBusy.delete(id); if (!k._glbBusy.size) k.removeAttribute("aria-busy"); });
  }
}

// Inred: välj fil -> kontrollera -> ladda upp -> nytt föremål med lådans mått = modellens mått
export function choose(furnish) {
  const k = furnish.k, rad = document.createElement("input"); rad.type = "file"; rad.accept = ".glb,model/gltf-binary";
  furnish.notify("Välj en .glb-fil (högst 8 MB). Gratis modeller med fri licens (CC0) finns hos Poly Haven och Kenney; ladda ner dem som .glb själv.");
  rad.onchange = async () => {
    const fil = rad.files && rad.files[0]; if (!fil) return;
    if (fil.size > MAX) return furnish.notify("Filen är för stor (högst 8 MB). Inget har ändrats.");
    const buf = await fil.arrayBuffer();
    if (new TextDecoder().decode(buf.slice(0, 4)) !== "glTF") return furnish.notify("Filen är ingen .glb-modell. Inget har ändrats.");
    let scen; try { scen = await interpret(buf); } catch (e) { return furnish.notify("Modellen kunde inte läsas. Inget har ändrats."); }
    const s = new THREE.Box3().setFromObject(scen).getSize(new THREE.Vector3()), m = [s.x, s.z, s.y].map((v) => Math.min(2000, Math.max(1, Math.round(v * 100))));
    if (![s.x, s.y, s.z].every(isFinite)) return furnish.notify("Modellen saknar form. Inget har ändrats.");
    let nameLabel; const h = hass(k);
    if (h && h.fetchWithAuth) {
      const fd = new FormData(); fd.append("file", new Blob([buf], { type: "model/gltf-binary" }), "modell.glb");
      try { const r = await h.fetchWithAuth(URL, { method: "POST", body: fd }); if (!r.ok) throw new Error(r.status === 403 ? "Bara administratörer kan ladda upp." : (await r.json().catch(() => ({}))).message || "fel " + r.status); nameLabel = (await r.json()).nameLabel; }
      catch (e) { return furnish.notify(`Uppladdningen misslyckades: ${e.message}. Inget har ändrats.`); }
    } else { nameLabel = "glb_" + Math.random().toString(36).slice(2, 10).padEnd(8, "0") + ".glb"; (k._glbMemory ||= new Map()).set(nameLabel, buf); }   // demo: filen hålls i minnet
    persisted.set(nameLabel, Promise.resolve(scen));
    const GRAY = "#9aa0a6";
    furnish.fresh({ type: "drawer", nameLabel: fil.name.replace(/\.glb$/i, "").slice(0, 60) || "3D-modell", m, f: [GRAY, GRAY], glb: nameLabel });
  };
  rad.click();
}
