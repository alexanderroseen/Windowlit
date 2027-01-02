// Built only when Find is opened. Positions are in drawing coordinates.
import { makeFinder, plainWord, stems, oneOff } from "./catalogue-search.js";
import { loadWords, withWords } from "./catalogue-words.js";
import { pointAt } from "./wall-arc.js";
import { say } from "./lang.js";
import { inside } from "./planbuild.js";
import { pieces, piecesOf, nameOf } from "./proposal-things.js";
import { itemsOf } from "./drawer-stays.js";

const words = s => String(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(plainWord);
const names = { windowPane:"Window", free:"Window", glazing:"Window", door:"Door", slidingDoor:"Sliding door", garageDoor:"Garage door" };
const extra = { Window:["fönster","fenster","raam"], Door:["dörr","tür","deur"], Chair:["stol","stuhl","stoel"] };
export function indexDrawing(plan, things, types={}, translate=say) {
  const rows=[], walls=new Map(plan.wallList.map(w=>[w.id,w])), groups=new Map(), dictionary={};
  function put(type,id,name,x,z,storey=0,r=null,kind="",term="") {
    if(![x,z].every(Number.isFinite)) return;
    r ||= plan.room.find(q=>(q.storey||0)===storey && inside([x,z],q.p));
    const room=r?.nameLabel||"", group=[storey,r?.id].join("/"), label=translate(name||term||kind);
    const key=kind||term, known=types[kind];
    const tags=[name,label,term,translate(term),known?.nameLabel,...(extra[term]||[])].filter(Boolean);
    if(key) dictionary[key]={shelf:"drawing",nameLabel:known?.nameLabel||term||name,search:[...(known?.search||[]),...(extra[term]||[])]};
    const tokens=new Set([room,...tags].flatMap(words));
    for(const text of tags) tokens.add(plainWord(text));
    if(room && type==="opening") for(const t of tags) for(const q of new Set([plainWord(room),...stems(plainWord(room))])) {
      tokens.add(q+plainWord(t)); tokens.add(q+"s"+plainWord(t));
    }
    const row={type,id,label,room,group,storey,x,z,key,tokens:[...tokens]};
    const k=group+"|"+label; if(!groups.has(k)) groups.set(k,[]); groups.get(k).push(row); rows.push(row);
  }
  for(const r of plan.room) {
    const mid=i=>r.p.reduce((s,p)=>s+p[i],0)/r.p.length;
    put("room",r.id,r.nameLabel||"Room",mid(0),mid(1),r.storey,r,"","Room");
  }
  for(const o of plan.openings||[]) {
    const w=walls.get(o.wall); if(!w) continue;
    const {p,n}=pointAt(w,o.pos), t=o.passage?"Passage":names[o.type]||"Door";
    const room=plan.room.find(r=>(r.storey||0)===(w.storey||0) && [1,-1].some(d=>inside(p.map((v,i)=>v+n[i]*d*((w.t||.15)/2+.12)),r.p)));
    put("opening",o.id,o.nameLabel||o.name||t,...p,w.storey,room,"",t);
  }
  for(const q of things) {
    const kind=q.f?.type||q.type||"", term=/chair/i.test(kind)?"Chair":q.lamp?"Lamp":kind.replace(/([a-z])([A-Z])/g,"$1 $2");
    put("thing",q.id,q.name||q.nameLabel||term,q.x,q.z,q.storey,null,kind,term);
  }
  for(const list of groups.values()) if(list.length>1) list.forEach((r,i)=>{ r.ordinal=[i+1,list.length]; });
  rows.sort((a,b)=>a.storey-b.storey||a.group.localeCompare(b.group));
  const find=withWords(makeFinder(dictionary,{},translate));
  return text=>{
    const tokens=words(text); if(!tokens.length) return [];
    const result=find(text), keys=new Set(result.near?[]:result.hits);
    const tests=tokens.map(w=>{
      const forms=stems(w), cache=new Map();
      return s=>{
        if(!cache.has(s)) cache.set(s,s.startsWith(w)||forms.some(x=>x.length>=3&&stems(s).includes(x))||(w.length>=4&&s[0]===w[0]&&oneOff(w,s)));
        return cache.get(s);
      };
    });
    return rows.filter(r=>keys.has(r.key)||tests.every(test=>r.tokens.some(test)));
  };
}

export function locate(rt,row) {
  const busy=rt.finishKind();
  if(busy) return rt.notify(busy);
  rt.swapStorey(row.storey);
  if(rt.storey!==row.storey) return rt.notify("Nothing here.");
  rt.many=null; rt.tools="choose";
  rt.selected=row.type==="thing" && !rt.proposal ? {type:"located",id:row.id,row} : {type:row.type,id:row.id};
  Object.assign(rt.view,{cx:row.x,cz:row.z});
  rt.updTools(); rt.drawSide(); rt.draw(); rt.cv?.focus();
  rt.notify(say("{a} selected.",{a:row.label}));
}

export async function openFind(rt,b) {
  const user=rt.k._hass?.user?.id;
  const current=()=>b.isConnected && rt.dlg.open && user===rt.k._hass?.user?.id && (!rt.k._fn?.profile || rt.k._fn.profile()==="alla" || rt.k._fn.fullTo>Date.now());
  if(!current()) return;
  const host=b.nextElementSibling;
  if(host.firstChild) { host.replaceChildren(); b.setAttribute("aria-expanded","false"); return; }
  const el=(tag,text="")=>{ const x=document.createElement(tag); x.textContent=text; return x; };
  const input=el("input"), status=el("p"), list=el("div");
  input.type="search"; input.setAttribute("aria-label",say("Find")); input.style.cssText="min-height:44px;width:100%;font:inherit";
  status.setAttribute("role","status"); host.append(input,status,list); b.setAttribute("aria-expanded","true"); input.focus();
  input.addEventListener("keydown",e=>{
    if(e.key==="Escape") { e.preventDefault(); e.stopPropagation(); host.replaceChildren(); b.setAttribute("aria-expanded","false"); b.focus(); }
    if(e.key==="Enter"&&!e.isComposing) { e.preventDefault(); list.querySelector("button")?.click(); }
  });
  const kit=await import("./kit.js"); const [types]=await Promise.all([kit.types(),loadWords(rt.k._hass)]);
  if(!input.isConnected || !current()) return;
  const index=()=>indexDrawing(rt.plan,rt.proposal?pieces(rt):piecesOf(rt.plan,itemsOf(rt),rt.k._lampPos,nameOf(rt)),types);
  let snapshot=rt.plan, search=index();
  const render=()=>{
    if(!current()) {host.replaceChildren();return;}
    if(snapshot!==rt.plan) {snapshot=rt.plan; search=index();}
    list.replaceChildren(); let last=null;
    const hits=search(input.value);
    status.textContent=hits.length?say(hits.length===1?"{n} hit.":"{n} hits.",{n:hits.length}):say("Nothing found. Try another word, for example a room.");
    for(const row of hits) {
      const where=[row.room,rt.storeyName(row.storey,true)].filter(Boolean).join(" · ");
      if(row.group!==last) { list.append(el("h3",where)); last=row.group; }
      const text=row.ordinal?say("{n} of {m}:",{n:row.ordinal[0],m:row.ordinal[1]})+" "+row.label:row.label;
      const go=el("button",text); go.type="button"; go.className="rtk";
      go.setAttribute("aria-label",[text,where].join(" · "));
      go.style.cssText="min-height:44px;min-width:44px;max-width:100%;height:auto;white-space:normal;overflow-wrap:anywhere";
      go.addEventListener("click",()=>{
        const now=index()(input.value).find(x=>x.type===row.type&&x.id===row.id);
        if(now && input.isConnected && current()) locate(rt,now); else rt.notify("Nothing here.");
      }); list.append(go);
    }
  };
  input.addEventListener("input",render); render();
}
