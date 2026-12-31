// The comparison belongs to the open editor only. No pixels or alignment data
// go into the drawing, its undo history, the media store or the AI instructions.
import { underlayMethods as ul } from "./underlay.js";
import { noteParts, told } from "./plan-check.js";
import { say } from "./lang.js";
import { arcOf, pieces } from "./wall-arc.js";

const centre = (p,b,h) => [p[0]-b/2,p[1]-h/2];
const distance = (a,b) => Math.hypot(b[0]-a[0], b[1]-a[1]);
const direction = (a,b) => Math.atan2(b[1]-a[1],b[0]-a[0]);
export function align(b,h,[a,z],[start,end]) {
  if (!(b>0 && h>0 && distance(a,z)>0 && distance(start,end)>0) ||
      ![start,end].every(([x,y])=> x>=0 && x<=b && y>=0 && y<=h)) return null;
  const u = { b,h,x:0,z:0, mpp:distance(a,z)/distance(start,end), rotation:(direction(a,z)-direction(start,end))*180/Math.PI };
  const [x,y] = ul.ulToV(u,centre(start,b,h));
  return { ...u, x:a[0]-x, z:a[1]-y };
}
export function imagePoints(u,part) {
  return (part.p || [part.a,part.b]).map(p => {
    const [x,y] = ul.ulToL(u,p);
    return [x+u.b/2,y+u.h/2];
  });
}
const calibrated = u => u && [u.x,u.z,u.rotation,u.mpp,u.b,u.h].every(Number.isFinite) && u.mpp>0 && u.b>0 && u.h>0;

export function comparison(d,host) {
  const state = d.comparing, floor = d.storey, here = x => (x.storey || 0) === floor;
  if (!state || !host || !d.plan) return;
  const saved = state.floors[floor] ||= { opacity:50 };
  const walls = d.plan.wallList.filter(here), rooms = d.plan.room.filter(here);
  host.hidden = !(walls.length || rooms.length);
  if (host.hidden) return;
  const u = d.ul() || state.previous?.find(here), cached = u && d.ulC?.get(u.media);
  if (!saved.src && cached?.ok) {
    saved.src = cached.img.src; saved.width = u.b; saved.height = u.h;
    if (calibrated(u) && !d.unscaledPictures?.has(u.media)) saved.transform = {...u};
  }
  const doc = host.ownerDocument;
  host.replaceChildren();
  const el = (tag,parent,text) => {
    const e = doc.createElement(tag);
    if (text) e.textContent = text;
    if (tag === "button") { e.className = "rtk"; e.style.cssText = "white-space:normal;overflow-wrap:anywhere;text-align:start;padding:6px 12px"; }
    parent.append(e); return e;
  };
  const button = (parent,text,fn) => {
    const b = el("button",parent,text); b.type="button";
    b.onclick = e => { e.stopPropagation(); fn(); }; return b;
  };
  el("legend",host,say("Compare with the original"));
  const file = el("input",el("label",host,say("Choose a picture for this check only. It stays on this device.")));
  file.type="file"; file.style.paddingBlock="8px"; file.accept="image/png,image/jpeg,image/webp";
  const status = el("p",host); status.setAttribute("role","status");
  file.onchange = async () => {
    const f = file.files[0]; if (!f) return;
    try {
      if (!file.accept.split(",").includes(f.type)) throw Error();
      const src = await new Promise((ok,no) => {
        const r = new FileReader(); r.onload=()=>ok(r.result); r.onerror=no; r.readAsDataURL(f);
      });
      const test = new Image(); test.src=src; await test.decode();
      if (state !== d.comparing || floor !== d.storey) return;
      Object.assign(saved,{src,transform:null,points:[],width:test.naturalWidth,height:test.naturalHeight});
      comparison(d,host); host.querySelector("select")?.focus();
    } catch { status.textContent=say("The picture could not be opened."); }
  };
  if (!saved.src) { if (u && !cached) d.ulImage(u); return; }
  const frame = el("div",host); frame.style.position="relative";
  const img = el("img",frame); img.alt=say("Original floor plan"); img.src=saved.src;
  img.style.cssText="display:block;width:100%;height:auto";
  const svg = doc.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  svg.setAttribute("aria-hidden","true"); frame.append(svg);
  const b = saved.width || u?.b || saved.transform?.b, h = saved.height || u?.h || saved.transform?.h;
  svg.setAttribute("viewBox",`0 0 ${b} ${h}`);
  const draw = selected => {
    svg.replaceChildren();
    for (const part of [...rooms,...walls].sort((a,b) => Number(selected.includes(a))-Number(selected.includes(b)))) {
      const active = selected.includes(part);
      const points = (arcOf(part) ? [part.a, ...pieces(part).map(q => q.b)].flatMap((q,i,l) => i ? imagePoints(saved.transform,{...part,a:l[i-1],b:q}).slice(1) : imagePoints(saved.transform,{...part,a:q,b:l[1]}).slice(0,1)) : imagePoints(saved.transform,part)).join(" ");
      for (const [stroke,width] of [["white",active?10:5],["#101820",active?6:2]]) {
        const shape = doc.createElementNS(svg.namespaceURI,part.p?"polygon":"polyline");
        shape.setAttribute("points",points); shape.setAttribute("fill","none");
        shape.setAttribute("vector-effect","non-scaling-stroke");
        shape.setAttribute("stroke",stroke); shape.setAttribute("stroke-width",width);
        if (active && stroke !== "white") shape.setAttribute("stroke-dasharray","9 5");
        svg.append(shape);
      }
    }
  };
  if (saved.transform) {
    const slider = el("input",el("label",host,say("Drawing opacity")));
    slider.type="range"; slider.min=0; slider.max=100; slider.value=saved.opacity;
    slider.oninput = () => { saved.opacity=+slider.value; svg.style.opacity=saved.opacity/100; };
    slider.oninput();
    button(host,say("Set two points"),()=>{
      Object.assign(saved,{transform:null,points:[],width:b,height:h});
      comparison(d,host); host.querySelector("select").focus();
    });
    const notes = state.notes.map(note => ({note,parts:noteParts(d.plan,note).filter(here)})).filter(q=>q.parts.length);
    const all = notes.flatMap(q=>q.parts);
    draw(all);
    if (notes.length) {
      const buttons = [];
      for (const {note,parts} of [{parts:all},...notes]) {
        const text = note ? told([note],say)[0] : say("Show the whole drawing");
        const btn = button(host,text,()=>{
          for (const v of buttons) v.setAttribute("aria-pressed",String(v===btn));
          draw(parts);
        });
        btn.setAttribute("aria-pressed",String(!note)); buttons.push(btn);
      }
    }
    return;
  }
  el("p",host,say("Choose a wall. Mark its start and end on the picture in that order, or enter pixel coordinates from the top left."));
  const select = el("select",el("label",host,say("Reference wall")));
  const refs = walls.length ? walls : rooms.flatMap(r=>r.p.map((a,i)=>({id:r.nameLabel||r.id,a,b:r.p[(i+1)%r.p.length]})));
  for (const ref of refs) el("option",select,walls.length && d.wallText ? d.wallText(ref,d.plan.wallList.indexOf(ref)) : ref.id);
  select.selectedIndex = Math.min(saved.index || 0,refs.length-1);
  // The wall that is asked for is marked in the drawing: a number alone says nothing.
  const show = () => { if (walls.length && d.draw) { d.selected = { type:"wall", id:refs[select.selectedIndex].id }; d.draw(); } };
  show();
  select.onchange = () => { saved.index=select.selectedIndex; saved.points=[]; comparison(d,host); host.querySelector("select").focus(); };
  const inputs = [0,1,2,3].map(i=>{
    const v = el("input",el("label",host,say("Point {n}, {axis} (px)",{n:1+(i>>1),axis:i%2?"y":"x"})));
    v.type="number"; v.min=0; v.max=i%2?h:b; v.step="any";
    v.value=saved.points?.[i>>1]?.[i%2] ?? ""; return v;
  });
  const apply = () => {
    const v=inputs.map(i=>i.valueAsNumber), w=refs[select.selectedIndex];
    const transform=w && align(b,h,[w.a,w.b],[v.slice(0,2),v.slice(2)]);
    if (!transform) { status.textContent=say("Choose two different points within the picture."); return; }
    saved.transform=transform;
    comparison(d,host); host.querySelector("[role=status]").textContent=say("Drawing aligned. Check the dashed outline.");
    host.querySelector("input[type=range]").focus();
  };
  button(host,say("Align drawing"),apply);
  img.style.cursor="crosshair";
  img.onclick = e => {
    const rect=img.getBoundingClientRect(), x=(e.clientX-rect.left)*b/rect.width, y=(e.clientY-rect.top)*h/rect.height;
    const second = saved.points?.length===1;
    if (!second) { saved.points=[]; svg.replaceChildren(); }
    saved.points.push([x,y]);
    inputs[second?2:0].value=x; inputs[second?3:1].value=y;
    if (second) return apply();
    const dot=doc.createElementNS(svg.namespaceURI,"circle");
    for (const [k,v] of Object.entries({cx:x,cy:y,r:6*b/rect.width,fill:"black",stroke:"white","stroke-width":3*b/rect.width})) dot.setAttribute(k,v);
    svg.append(dot); status.textContent=say("Point 1 set. Mark the end.");
  };
}
