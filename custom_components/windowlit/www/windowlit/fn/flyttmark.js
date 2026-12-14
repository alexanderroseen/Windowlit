// NAV-N4e: i Flyttläget får växter och möbler en liten markering (ring med prick) ovanpå, så att man ser vad som går att flytta.
// Lampor (fn/lampmark.js), Zigbee och symboler syns redan som egna tecken. Styrs av fn/flyttlage.js (sync → visa({ vaxter, mobler })).
// WCAG: formen bär betydelsen (ring + prick, inte bara färg); vit ring med mörk kant ger ≥ 3:1 mot både ljus och mörk bakgrund.
// Lika stor på alla avstånd (sizeAttenuation av), ingen rörelse. Positionerna läses om var 0,6 s medan markeringen syns (man drar ju saker)
// och bilden ritas bara om när något faktiskt flyttat sig.
// UX-N4e1: bara ringarna i rummet man tittar på (rummet under vridpunkten; ute = allt som står utomhus), inte alla i huset.
// Dubbeltryck i ett annat rum flyttar vridpunkten dit och ringarna följer med.
// UX-N4e2: rumsväljaren "Ringar i" (fn/flyttlage.js) listar rummen som har ringar, med antal, och flyger dit (platser/ga).
// UX-N4e3: i översikten står vridpunkten ute, så trädgårdens ringar visas – väljaren säger det och byter rum med ett tryck.
import { geom, THREE, duk, tecken } from "../oversikt.js";
import { FM_ID, kanFlyttas, mobelMatt, normLager } from "./byggsats.js";

let tex = null;
function bild() {
  if (tex) return tex;
  const c = duk(64), x = c.getContext("2d");
  for (const [b, f] of [[12, "#1a1408"], [5, "#fff"]]) { x.beginPath(); x.arc(32, 32, 22, 0, Math.PI * 2); x.lineWidth = b; x.strokeStyle = f; x.stroke(); }
  for (const [r, f] of [[10, "#1a1408"], [6, "#fff"]]) { x.beginPath(); x.arc(32, 32, r, 0, Math.PI * 2); x.fillStyle = f; x.fill(); }
  return (tex = tecken(c));
}

export function flyttmark(kort, vidRita) {
  let obj = null, sig = "", t = 0, vill = { vaxter: false, mobler: false }, bas = null;
  const box = new THREE.Box3();

  function mobelBas(d) {   // modellens flyttbara möbler, en gång per husdata (kanFlyttas går igenom alla objekt)
    if (bas && bas.d === d) return bas.l;
    const l = [];
    for (const g of Object.keys((d && d.mobler) || {})) { if (!kanFlyttas(d, g)) continue; const m = mobelMatt(d, g); if (m) l.push([g, m]); }
    bas = { d, l }; return l;
  }

  const rv = (x, z) => (kort._data && kort._rumVid ? kort._rumVid(x, z) : null), mitt = () => kort._controls && kort._controls.target;
  function alla() {
    const ut = [];
    if (vill.vaxter && kort._vaxtPa && kort._vaxtMesh) {
      for (const del of kort._vaxtMesh.values()) {
        box.setFromObject(del); if (box.isEmpty()) continue;
        ut.push([(box.min.x + box.max.x) / 2, box.max.y + 0.15, (box.min.z + box.max.z) / 2]);
      }
    }
    if (vill.mobler && kort._data) {
      const lager = normLager(kort._fmLagring);
      for (const [g, m] of mobelBas(kort._data)) {
        const f = lager[g]; if (f && f.dold) continue;
        const p = f && "rikt" in f ? f : m;
        ut.push([p.x, p.y + m.h + 0.12, p.z]);
      }
      for (const [id, f] of Object.entries(lager)) {
        if (!FM_ID.test(id) || f.dold) continue;
        const mesh = kort._meshPerNamn && kort._meshPerNamn[id];
        if (mesh) { box.makeEmpty(); for (const x of [].concat(mesh)) box.expandByObject(x);   // I48: listan med nät (var setFromObject på listan → fel)
           if (!box.isEmpty()) { ut.push([(box.min.x + box.max.x) / 2, box.max.y + 0.12, (box.min.z + box.max.z) / 2]); continue; } }
        if (Number.isFinite(f.x) && Number.isFinite(f.z)) ut.push([f.x, (f.y || 0) + 0.6, f.z]);
      }
    }
    return ut;
  }
  function punkter() { const c = mitt(), har = c ? rv(c.x, c.z) : null; return alla().filter((q) => !c || rv(q[0], q[2]) === har); }
  const rumId = () => { const c = mitt(), r = c && rv(c.x, c.z); return r ? r.id : ""; };
  // UX-N4e2: rummen med ringar (trädgården "" först), plus rummet man står i även utan ringar
  function platser() {
    const m = new Map(), lagg = (r) => { const id = r ? r.id : ""; return m.get(id) || m.set(id, { id, namn: r ? r.namn || "Rummet" : "Trädgården", n: 0, r }).get(id); };
    for (const q of alla()) lagg(rv(q[0], q[2])).n++;
    const c = mitt(); if (c) lagg(rv(c.x, c.z));
    const l = [...m.values()].sort((a, b) => (a.id ? 1 : 0) - (b.id ? 1 : 0) || a.namn.localeCompare(b.namn, "sv")), nr = {};
    for (const p of l) { nr[p.namn] = (nr[p.namn] || 0) + 1; if (nr[p.namn] > 1) p.namn += " " + nr[p.namn]; }   // två rum med samma namn
    return l;
  }
  function ga(id) {   // flyg till rummet (eller ut till ringen närmast trädgårdsringarnas mitt) så att vridpunkten hamnar där
    const r = id && ((kort._data && kort._data.rum) || []).find((q) => q.id === id);
    if (r && r.box) {
      const b = r.box;
      if (kort._visning !== 1 && kort._sattVisning) kort._sattVisning(1, !kort._utanRorelse());
      kort._flygTill((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Math.max(8, Math.max(b[2] - b[0], b[3] - b[1]) * 2.4));
      return;
    }
    const u = alla().filter((q) => !rv(q[0], q[2])); if (!u.length) return;
    const mx = u.reduce((a, q) => a + q[0], 0) / u.length, mz = u.reduce((a, q) => a + q[2], 0) / u.length;
    const n = u.reduce((a, q) => (Math.hypot(q[0] - mx, q[2] - mz) < Math.hypot(a[0] - mx, a[2] - mz) ? q : a));
    let sp = 0; for (const q of u) sp = Math.max(sp, Math.hypot(q[0] - n[0], q[2] - n[2]));
    kort._flygTill(n[0], n[2], Math.max(14, Math.min(40, sp * 1.3)));
  }

  function slapp() {
    if (!obj) return;
    if (obj.parent) obj.parent.remove(obj);
    obj.geometry.dispose(); obj.material.dispose(); obj = null;   // texturen delas och behålls
  }

  function rita() {
    if (!kort._scen) return;
    if (vidRita) vidRita();
    const p = punkter(), s = p.map((q) => q.map((v) => v.toFixed(2)).join(",")).join(";");
    if (s === sig && obj && obj.parent === kort._scen) return;
    sig = s; slapp();
    if (p.length) {
      const geo = geom(p.flat());
      obj = new THREE.Points(geo, new THREE.PointsMaterial({ map: bild(), size: 16, sizeAttenuation: false, transparent: true, depthWrite: false, toneMapped: false }));
      obj.name = "flyttmark"; obj.frustumCulled = false; obj.renderOrder = 30; obj.raycast = () => {};
      kort._scen.add(obj);
    }
    if (kort._ritaNu) kort._ritaNu();
  }

  return {
    visa(v) {   // v = { vaxter, mobler }: vilka sorter som är på i Flyttläget just nu
      vill = { vaxter: !!v.vaxter, mobler: !!v.mobler };
      if (vill.vaxter || vill.mobler) { rita(); if (!t) t = setInterval(rita, 600); }
      else { clearInterval(t); t = 0; sig = ""; if (obj) { slapp(); if (kort._ritaNu) kort._ritaNu(); } }
    },
    platser, ga, rumId,
    rum: () => { const c = mitt(), r = c && rv(c.x, c.z); return r ? r.namn || "rummet" : "ute"; },   // där ringarna visas (rummets namn eller "ute")
    antal: () => (obj ? obj.geometry.getAttribute("position").count : 0),   // för prov
  };
}
