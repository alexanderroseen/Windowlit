// Loaded with Walk around only. Coordinates are the same metres as the walking grid.
import { roomAt } from "./room-at.js";
import { hushed, secret } from "./private-find.js";

/** The rooms with their lamps. In a home that is drawn the card finds the lamps itself, and they are on its own copy of the rooms: those in the data have none. */
export const roomsLit = (k) => k._room || k._data?.room || [];

export function floorMap({rooms,items,places,walls,level,lit,here}) {
  const shape = ({box:[x,z,X,Z],poly},fill) => {
    const points=poly?.length ? poly : [[x,z],[X,z],[X,Z],[x,Z]];
    return '<polygon points="'+points.map(([a,b])=>[+a,+b].join(",")).join(" ")+'" fill="'+fill+'" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/>';
  };
  const out=[];
  for(const p of places) if(p.box) out.push(shape(p,"#35503d"));
  for(const r of rooms) if(r.box && (r.storey||0)===level) out.push(shape(r,r.id===here?"#655b50":lit(r)?"#69531e":"#302e2a"));
  if(walls.length) out.push('<path d="'+walls.map(([x,z,a,b])=>"M"+(+x)+" "+(+z)+"L"+(+a)+" "+(+b)).join("")+'" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/>');
  for(const q of Object.values(items)) {
    if (!q || q.hidden || !["stairs","stairPost","returnStairs"].includes(q.type)) continue;
    const s=q.storey??roomAt(rooms,q.x,q.z,{y:q.y})?.storey??0;
    if(level===s||level===s+1) out.push('<path transform="translate('+ (+q.x)+' '+ (+q.z)+')" d="M-1 .65h.5v-.4H0v-.4h.5v-.4H1" stroke="currentColor" fill="none" stroke-width="2" vector-effect="non-scaling-stroke"/>');
  }
  return out.join("");
}
export function drawFloor(walk) {
  const {mapEl:el,k,p,yaw,s}=walk, {x,z,s:size}=walk.mapWindowPane();
  if (!el.firstElementChild || walk.mapLevel!==s || walk.mapRoom!==walk.roomId || walk.mapLight!==walk.lightSig) {
    const floor=floorMap({rooms:roomsLit(k),items:{...k._data.planItems,...k._fmStorage},
      places:s===walk.network.ground0?walk.places():[],walls:walk.wallL[s]||[],level:s,
      lit:r=>(r.light||[]).some(e=>k._on(e)),here:walk.roomId});
    el.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" aria-hidden="true" style="display:block;color:white;background:#211f1c;border-radius:inherit">'+floor+
      '<g fill="white" stroke="#181512" stroke-width=".08"><path d="M0 -1.15L.48 .48L0 .26L-.48 .48Z"/><circle r=".21"/></g></svg>';
    walk.mapLevel=s;walk.mapRoom=walk.roomId;walk.mapLight=walk.lightSig;
  }
  const svg=el.firstElementChild;
  svg.setAttribute("viewBox",[x-size/2,z-size/2,size,size].join(" "));
  svg.lastElementChild.setAttribute("transform","translate("+p.x+" "+p.z+") rotate("+(-yaw*180/Math.PI)+") scale("+size*.085+")");
}

// The first surface along each ray occludes everything behind it, including other devices.
export function nearestTarget(hits,limit,allows) {
  let nearest=null;
  for (const hit of hits) {
    if (!hit?.entity || hit.distance>limit || hit.distance<0 || !allows(hit.entity)) continue;
    if (!nearest || hit.distance<nearest.distance) nearest=hit;
  }
  return nearest?.entity||null;
}
export function inReach(k,point,limit) {
  const hits=[], why=hushed(k), click=k._data.clickable||{}, lamps=k._data.hooks?.lampObject||{};
  const hit=k._pickUp(point);
  if(hit) hits.push({distance:hit.distance,entity:click[hit.object.name]||lamps[hit.object.name]});
  k._lampInit();
  const visible=k._pickGoal.filter(m=>m.visible && m.parent?.visible!==false);
  for(const [id,L] of [...k._lampM,...k._lampFm,...(k._thingFm||[])]) {
    const mesh=L.meshes[0];
    if(!mesh?.visible || mesh.parent?.visible===false || !L.c0) continue;
    const v=mesh.position.clone().add(L.c0);
    if(v.distanceTo(k._cam.position)>limit) continue;
    const c=v.clone().project(k._cam);
    if(c.z>1 || c.z< -1 || Math.hypot(c.x,c.y)>.18) continue;
    const [front,distance]=k._towards(v,visible);
    if(front && front.distance<distance-.01 && !L.meshes.includes(front.object) && lamps[front.object.name]!==id) continue;
    hits.push({distance,entity:L.base||id});
  }
  return nearestTarget(hits,limit,id=>typeof id==="string" && !id.startsWith("camera.") && !secret(k,id,why) && k.profileAllows(id));
}
