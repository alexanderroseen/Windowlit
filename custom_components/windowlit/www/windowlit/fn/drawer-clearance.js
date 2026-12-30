import { roomToMove } from "./room-to-move.js";
import { planMode } from "./planbuild.js";
import { picture } from "./plan-furniture.js";
import { say } from "./lang.js";
import { settle } from "./ground-height.js";
import { bodyIn, storeyAt } from "./storey-heights.js";

export function drawingItems(plan, layer, data, draft) {
  const { dx, dz } = planMode(plan);
  const items = { ...(data?.planItems || plan.items), ...layer };
  if (draft?.type && draft.m) items[draft.id] = draft;
  return Object.entries(items).flatMap(([id, raw]) => {
    if (!raw?.m || raw.hidden) return [];
    const q = data && raw !== draft ? settle(data, raw) : raw;
    return [{ ...q, id, x:q.x-dx, z:q.z-dz, storey:q.storey ?? storeyAt(bodyIn(plan,q), q.y || 0) }];
  });
}

const name = f => f.m ? f.nameLabel || f.name || say("the furniture") : say("the wall");
/** One door is one advice, with everything its leaf hits. */
export function byDoor(hits) {
  const out = [];
  for (const h of hits) {
    const same = h.kind === "swing" && out.find(q => q.door === h.door && q.storey === h.storey);
    if (same) same.items.push(h.item);
    else out.push(h.kind === "swing" ? { ...h, items:[h.item] } : h);
  }
  return out;
}
export function advice(h) {
  const n = Math.round(h.width * 100);
  if (h.kind === "passage") return say("Only {n} cm between {a} and {b}.", { n, a:name(h.between[0]), b:name(h.between[1]) });
  const room = h.room?.nameLabel, item = [...new Set((h.items || [h.item]).map(name))].join(", ");
  return room ? say("The door to {room} hits {item}.", { room,item }) : say("The door hits {item}.", { item });
}
export const fingerprint = h => JSON.stringify([h.kind,h.storey,h.a,h.b,h.u,h.n,h.width,h.items || h.item,h.between,h.door,h.doors]);
const measure = h => say(h.kind === "swing" ? "Door swing · {n} cm" : "Clear passage · {n} cm", { n: Math.round(h.width*100) });
function points(h) {
  if (h.b) return [h.a,h.b];
  const arc = Array.from({length:33}, (_,i) => h.a.map((v,k) => v+h.width*(h.u[k]*Math.cos(i*Math.PI/64)+h.n[k]*Math.sin(i*Math.PI/64))));
  return [h.a,...arc,h.a];
}
export function mark(h, x, toScreen) {
  const p = points(h).map(toScreen), [u,v] = p[0];
  x.save(); x.beginPath(); x.moveTo(u,v);
  for (const q of p.slice(1)) x.lineTo(...q);
  x.strokeStyle = "#fff"; x.lineWidth = 9; x.stroke();
  x.strokeStyle = "#101820"; x.setLineDash([6,4]); x.lineWidth = 5; x.stroke();
  const text = measure(h);
  x.font = "bold 1rem sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
  const width = x.measureText(text).width + 16;
  x.fillStyle = "#101820"; x.fillRect(u-width/2,v-36,width,28);
  x.fillStyle = "#fff"; x.fillText(text,u,v-22); x.restore(); return [u-width/2,v-36,u+width/2,v-8];
}

function detail(h, plan, furniture) {
  const [x,z] = h.a, r = Math.max(2,h.width*1.6);
  const walls = plan.wallList.filter(w => (w.storey || 0) === h.storey).map(w =>
    `<line x1="${w.a[0]}" y1="${w.a[1]}" x2="${w.b[0]}" y2="${w.b[1]}" stroke-width="${w.t || .06}"/>`).join("");
  const path = points(h).join(" ");
  return `<svg aria-hidden="true" viewBox="${x-r} ${z-r} ${2*r} ${2*r}" style="width:100%;background:#fff" stroke="#101820" stroke-width=".025" fill="#ccd6df">
    ${walls}${picture(furniture,h.storey)}<polyline points="${path}" fill="none" stroke="white" stroke-width=".12"/>
    <polyline points="${path}" fill="none" stroke-width=".07" stroke-dasharray=".1 .06"/></svg>`;
}

export function showAdvice(owner, host, plan, furniture, types, onSelect) {
  const hidden = owner.hiddenAdvice ||= new Set();
  const hits = byDoor(roomToMove({...plan,furniture},types)).filter(h => (!onSelect || h.storey === owner.storey) && !hidden.has(fingerprint(h)));
  owner.clearance = hits.find(h => fingerprint(h) === owner.clearanceKey);
  host.replaceChildren(); host.hidden = !hits.length;
  if (!hits.length) return;
  const doc = host.ownerDocument;
  const head = doc.createElement(onSelect ? "legend" : "h3"); head.textContent = say("Room to move"); host.append(head);
  function button(text, fn) {
    const b = doc.createElement("button");
    b.type = "button"; b.textContent = text;
    if (onSelect) b.className = "rtk";   // the button of the drawing tool. The furniture panel has its own look for every button
    b.style.cssText = "max-width:100%;white-space:normal;overflow-wrap:anywhere;text-align:start;padding:6px 12px";
    b.onclick = e => { e.stopPropagation(); fn(); };
    host.append(b); return b;
  }
  for (const [i,h] of hits.entries()) {
    const key = fingerprint(h), current = owner.clearance === h;
    const update = () => {
      showAdvice(owner,host,plan,furniture,types,onSelect);
      onSelect?.(owner.clearance);
      const buttons = host.querySelectorAll("[aria-expanded]");
      (buttons[i] || buttons[i-1] || owner.cv || owner.panel?.querySelector("button"))?.focus();
    };
    const b = button(advice(h), () => { owner.clearanceKey = current ? null : key; update(); });
    b.setAttribute("aria-expanded", String(current));
    if (current) {
      const area = doc.createElement("div");
      area.innerHTML = detail(h,plan,furniture);
      area.append(measure(h)); host.append(area);
      button(say("Hide this advice"), () => { hidden.add(key); owner.clearanceKey = null; update(); });
    }
  }
}

export async function inDrawer(d, host) {
  const kit = await import("./kit.js");
  const layer = kit.normLayer(d.k._fmStorage);
  if (!d.newFurniture && !d.plan.items && !Object.keys(layer).length && !d.k._data?.planItems) return;
  await kit.types();
  if (!host.isConnected || !d.plan) return;
  const items = drawingItems(d.plan,layer,d.k._data).concat(d.newFurniture?.list || []);
  d.markClearance = mark;
  showAdvice(d,host,d.plan,items,kit.TYPES,h => {
    if (h && d.view) { d.view.cx = h.a[0]; d.view.cz = h.a[1]; }
    d.draw();
  });
}

export function furnishing(m, types) {
  const plan = m.k._plan;
  if (!plan?.wallList || m.furnish.drag || !m.turnedOn || (m.draft && !m.draft.type)) return;   // while the catalogue is open nothing is in the way of it
  const host = m.panel.ownerDocument.createElement("div");
  host.style.cssText = "display:grid;gap:8px;justify-items:start;margin-top:12px";
  const add = !m.draft && m.panel.querySelector('[data-fm="fresh"]')?.closest(".fmk");   // above the list of everything in the home, which can be very long
  if (add) add.after(host); else m.panel.append(host);
  showAdvice(m,host,plan,drawingItems(plan,m.layer(),m.k._data,m.draft),types);
}
