// Reads snapshots only. What is meant to be without a device is kept in the drawing: link-edits.js.
import { drawingItems } from "./drawing-items.js";
import { byName } from "./lang.js";
import { areaOf } from "./area-of.js";
import { without } from "./link-edits.js";
import { inside } from "./planbuild.js";
import { storeyAt, bodyIn } from "./storey-heights.js";
import { arcOf, pointAt } from "./wall-arc.js";

const words = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ß/g,"ss").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const aliases = {
  shade:"curtain opencurtain slidingpanel blind shade awning",
  lamp:"light lamp lights lampor lampa licht lampe verlichting lighting pendel pendant",
  door:"door slidingdoor dorr tur deur", window:"windowpane window glazing free fonster fenster raam",
  garage:"garagedoor garage garageport garagentor garagedeur",
  washer:"washer washingmachine tvattmaskin waschmaschine wasmachine",
  dryer:"dryer torktumlare trockner wasdroger", dishwasher:"dishwasher diskmaskin geschirrspuler vaatwasser",
  fridge:"fridge refrigerator kylskap kuhlschrank koelkast", freezer:"freezer freezerchest frys gefrierschrank vriezer",
  oven:"oven ugn backofen", stove:"stove hob spis herd kookplaat",
  heater:"heater radiator element heizkorper verwarming thermostat climate",
  camera:"camera kamera", vacuum:"vacuum robotdammsugare staubsaugerroboter robotstofzuiger",
  mower:"mower lawnmower robotgrasklippare mahroboter robotmaaier",
  left:"left vanster links", right:"right hoger rechts", ceiling:"ceiling tak decke plafond"
};
const dictionary = new Map(Object.entries(aliases).flatMap(([k,s])=>s.split(" ").map(w=>[w,k])));
const tokens = s => words(s).map(w=>dictionary.get(w)||w);
const allowed = {shade:["cover"],lamp:["light","switch"],door:["binary_sensor"],window:["binary_sensor"],garage:["cover","binary_sensor"],
  heater:["climate","switch"],camera:["camera"],vacuum:["vacuum"],mower:["lawn_mower"]};
const appliance = ["washer","dryer","dishwasher","fridge","freezer","oven","stove"];
const kindOf = s => tokens(s).find(t=>Object.hasOwn(allowed,t)||appliance.includes(t));
const link = q => q.ent || q.entity;
function position(p,q) {
  const w = q.wall && p.wallList?.find(w=>w.id===q.wall);
  let {x,z,storey,body} = q;
  if (w) {
    const dx=w.b[0]-w.a[0], dz=w.b[1]-w.a[1], t=q.pos/Math.hypot(dx,dz);
    [x,z]=arcOf(w)?pointAt(w,q.pos).p:[w.a[0]+t*dx,w.a[1]+t*dz]; body=w.body; storey=w.storey||0;
  }
  storey ??= storeyAt(bodyIn(p,q),q.y||0);
  const rooms = (p.room||[]).filter(r=>(r.storey||0)===storey && (!body || (r.body||"k1")===body) &&
    (r.id===q.room || (!q.room && [[0,0],...(w?[[.15,0],[-.15,0],[0,.15],[0,-.15]]:[])].some(([a,b])=>inside([x+a,z+b],r.p)))));
  const room = rooms.length===1 ? rooms[0] : null;
  return {x,z,storey,body:body||room?.body||"k1",room:room?.id,area:room?.area_id||q.area_id};
}
function targets(p) {
  return ["items","openings","lamps","cameras","robots","appliances","radiators","lines","furniture"].flatMap(group=>
    Object.entries(p[group]||{}).filter(([,q])=>q && typeof q==="object").map(([index,q])=>{
      const id=q.id??index;
      return {id,key:group+"/"+id,group,index,q};
    }));
}
function candidates(h,used) {
  return Object.entries(h.states||{}).flatMap(([id,state])=>{
    if (used.has(id)||!state||["unknown","unavailable"].includes(state.state)||h.entities?.[id]?.disabled_by||h.entities?.[id]?.hidden_by) return [];
    const domain=id.split(".")[0], a=state.attributes||{}, label=a.friendly_name||id, dc=a.device_class;
    const kind = domain==="binary_sensor" ? ({door:"door",window:"window",garage_door:"garage"})[dc] :
      domain==="cover" ? (/^(garage|gate|door)$/.test(dc)?"garage":/^(blind|curtain|shade|shutter|awning)$/.test(dc)?"shade":null) :
      kindOf(domain)||kindOf(label)||kindOf(id);
    return [{id,label,domain,kind,dc,area:areaOf(h,id)||state.area_id,name:tokens(label),device:h.devices?.[h.entities?.[id]?.device_id]?.name_by_user}];
  });
}
export function unlinked(plan,h,options={}) {
  const all=targets({...plan,items:drawingItems(plan)}), ignored=new Set(without(plan)), used=new Set(options.used||[]);
  for (const {q} of all) for(const id of [q.ent,q.entity,q.entity_id,q.lamps].flat()) if(id) used.add(id);
  const pool=candidates(h,used), rows=[], count=new Map();
  for(const {q,id,key,group,index} of all) {
    const current=link(q)||q.entity_id;
    if ((group==="lines" && q.sort!=="lightString") || q.passage || ignored.has(key) || (current && h.states?.[current])) continue;
    const domains=group==="items" ? options.links?.(q.type) : null;
    const kind=kindOf(q.type) || kindOf(String(q.type||"").replace(/([a-z])([A-Z])/g,"$1 $2"))||({lamps:"lamp",cameras:"camera",robots:"vacuum",radiators:"heater"})[group]||
      (/lamp|light/i.test(q.type||q.sort)?"lamp":null) || (domains?.length ? kindOf(domains[0])||q.type : null);
    if (typeof kind!=="string" || !kind || (domains && !domains.length && group==="items")) continue;
    const place=position(plan,q), label=q.nameLabel||q.name||q.type||kind, name=new Set(tokens(label));
    const valid=domains?.length ? domains : allowed[kind] || ["sensor","switch","binary_sensor"];
    const suggestions=[];
    for (const e of pool) {
      if (!valid.includes(e.domain) || (e.kind && e.kind!==kind)) continue;
      const same=!!place.area && place.area===e.area, exact=e.kind===kind;
      const room=plan.room?.find(r=>r.id===place.room);
      const parts=new Set([...e.name,...tokens(e.device)]);
      const shared=[...name].filter(w=>parts.has(w)&&w!==kind).length;
      const named=tokens(room?.nameLabel), inName=named.length && named.every(w=>parts.has(w));
      if(kind==="shade" && !exact) continue;
      if (!exact && !shared && !(e.dc==="opening" && ["door","window"].includes(kind))) continue;
      const score=(same?100:0)+(exact?50:0)+Math.min(20,shared*2)+(inName?1:0);
      const reason=same && exact ? "Same room and type" : exact ? "Same type" : "Check the type";
      suggestions.push({id:e.id,label:e.label,reason,score,eligible:!!(exact && !current && (same || ((!place.area || !e.area) && inName && shared)))});
    }
    suggestions.sort((a,b)=>b.score-a.score||byName(a.label,b.label)||byName(a.id,b.id));
    const top=suggestions[0], tied=top && suggestions[1]?.score===top.score;
    for(const s of suggestions) if (s.score===top.score) count.set(s.id,(count.get(s.id)||0)+1);
    rows.push({id,key,group,index,kind,label,place,missing:current||null,suggestions:suggestions.slice(0,3),
      safe:top?.eligible && !tied ? top.id : null});
  }
  for(const row of rows) if(count.get(row.safe)>1) row.safe=null;
  return rows;
}

// Recompute at commit time. A single previous snapshot undoes the whole batch.
export function changeLinks(plan,h,action,options={}) {
  const next={...plan}, changed=[], rows=unlinked(plan,h,options);
  for (const row of rows) {
    const {key,group,index}=row;
    if (action.key && key!==action.key) continue;
    if (action.selected && (!row.safe || action.selected.get(key)!==row.safe)) continue;
    if (action.key && action.ignore) {
      next.withoutDevice=[...without(plan),key]; changed.push(key); continue;
    }
    const id=action.key ? action.entity : row.safe;
    if (!id || !row.suggestions.some(s=>s.id===id)) continue;
    const q=plan[group][index];
    const value=group==="openings" && options.opening ? options.opening(q,id) : {...q,[q.entity?"entity":q.entity_id?"entity_id":"ent"]:id};
    if (!value) continue;
    if (next[group]===plan[group]) next[group]=Array.isArray(plan[group])?[...plan[group]]:{...plan[group]};
    next[group][index]=value; changed.push(key);
  }
  return {plan:changed.length?next:plan,changed,undo:()=>plan};
}

export function markUsed(plan,rows,current,word) {
  const used=new Map();
  for(const key of ["tree","lines","mark","beds","deck","openings","items"]) for(const q of Object.values(plan?.[key]||{})) {
    if(!q) continue;
    for(const id of [q.ent,...(Array.isArray(q.lamps)?q.lamps:[])]) if(id && id!==current) used.set(id,q.nameLabel||q.name||q.id||q.type);
  }
  return rows.map(([id,text])=>[id,used.has(id)?[text,word("already in: {a}",{a:used.get(id)})].join(" · "):text]).sort(([a],[b])=>Number(used.has(a))-Number(used.has(b)));
}

// An area is the existing room link. Never move a device in Home Assistant.
export function roomMatches(plan,h) {
  const used=new Set(plan.room.map(r=>r.area_id)), rows=[];
  const equal=(a,b)=>a && b && tokens(a).length && tokens(a).join(" ")===tokens(b).join(" ");
  for(const r of plan.room) {
    if(r.area_id || r.noArea || plan.room.some(q=>q!==r && equal(q.nameLabel,r.nameLabel))) continue;
    const matches=Object.entries(h.areas||{}).filter(([id,a])=>!used.has(id) && equal(a.name,r.nameLabel));
    if(matches.length!==1) continue;
    const [area]=matches[0], ids=Object.keys(h.states||{}).filter(id=>areaOf(h,id)===area && id.startsWith("sensor.") &&
      h.states[id].attributes?.device_class==="temperature" && !["unknown","unavailable"].includes(h.states[id].state) && !h.entities?.[id]?.disabled_by);
    if(ids.length===1) rows.push({room:r,area,id:ids[0],label:h.states[ids[0]].attributes.friendly_name||ids[0]});
  }
  return rows;
}
