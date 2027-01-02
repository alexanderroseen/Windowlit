// Proposal edits are computed in drawing coordinates. Commit only after every check.
import { piecesOf, footprint, pieces } from "./proposal-things.js";
import { itemsOf } from "./drawer-stays.js";
import { say } from "./lang.js";
import { pointAt } from "./wall-arc.js";

const eps=.0001, close=(x,y)=>Math.abs(x-y)<eps;
const box=p=>[0,1].map(i=>Math.min(...p.map(a=>a[i]))).concat([0,1].map(i=>Math.max(...p.map(a=>a[i]))));
const rect=([x,z,a,b])=>[[x,z],[a,z],[a,b],[x,b]];
const add=(p,v)=>[p[0]+v[0],p[1]+v[1]];
const encloses=(b,p,m=0)=>p[0]>=b[0]+m-eps&&p[1]>=b[1]+m-eps&&p[0]<=b[2]-m+eps&&p[1]<=b[3]-m+eps;
const hits=(a,b,m=0)=>a[0]<b[2]+m-eps&&b[0]<a[2]+m-eps&&a[1]<b[3]+m-eps&&b[1]<a[3]+m-eps;
const rectangle=p=>p?.length===4&&p.every((a,i)=>a.filter((v,j)=>close(v,p[(i+1)%4][j])).length===1)&&
  rect(box(p)).every(a=>p.some(b=>a.every((v,i)=>close(v,b[i]))));
const level=q=>q.storey||0;
const stop=reason=>({reason});
const same=(p,q)=>close(p[0],q[0])&&close(p[1],q[1]);
const on=(p,[a,b,c,d])=>encloses([a,b,c,d],p)&&(close(p[0],a)||close(p[1],b)||close(p[0],c)||close(p[1],d));
const moved=(q,delta)=>Array.isArray(q)?[...add(q,delta),...q.slice(2)]:{...q,x:q.x+delta[0],z:q.z+delta[1]};

export function exchange(plan,a,b,now,list) {
  if(!a||!b||a===b||!rectangle(a.p)||!rectangle(b.p)||level(a)!==level(b)||(a.body||"k1")!==(b.body||"k1")||
     (a.floor||0)!==(b.floor||0)||a.ceilHeight!==b.ceilHeight) return stop("Rooms");
  const A=box(a.p), B=box(b.p), delta=[B[0]-A[0],B[1]-A[1]], back=delta.map(v=>-v);
  if(hits(A,B)||!same(add(A.slice(2),delta),B.slice(2))) return stop("Width");
  const both=[A,B], walls=plan.wallList.filter(w=>level(w)===level(a)), translation=new Map();
  // Require exact whole walls. An opening on a common wall cannot be moved unambiguously.
  for(const [i,r] of both.entries()) {
    const corners=rect(r);
    for(let n=0;n<4;n++) {
      const pair=[corners[n],corners[(n+1)%4]];
      const found=walls.filter(w=>pair.every(p=>same(w.a,p)||same(w.b,p)));
      if(found.length!==1||found[0].arc) return stop("Walls");
      const w=found[0];
      if(pair.every(p=>on(p,both[1-i]))) return stop("Wall");
      translation.set(w.id,i?back:delta);
    }
  }
  for(const w of walls) if(!translation.has(w.id)&&both.some(r=>hits(box([w.a,w.b]),r))) return stop("Wall");
  for(const r of plan.room) if(r!==a&&r!==b&&level(r)===level(a)&&both.some(t=>hits(t,box(r.p)))) return stop("Rooms");
  for(const o of plan.openings||[]) if(translation.has(o.wall)) {
    const w=walls.find(w=>w.id===o.wall), L=Math.hypot(w.b[0]-w.a[0],w.b[1]-w.a[1]);
    if(!(o.pos>=o.width/2 && o.pos+o.width/2<=L) || plan.openings.some(q=>q!==o&&o.wall===q.wall&&Math.abs(q.pos-o.pos)<(q.width+o.width)/2)) return stop("Door");
  }
  const things={...now.things}, lamps={...now.lamps}, occupied=[];
  for(const q of list) {
    if(level(q)!==level(a)) continue;
    const points=footprint(q), from=both.findIndex(r=>encloses(r,[q.x,q.z]));
    if(from<0) { if(both.some(r=>hits(box(points),r))) return stop(q.name||"Furniture"); continue; }
    const d=from?back:delta;
    if(!points.every(p=>encloses(both[from],p))||!points.every(p=>encloses(both[1-from],add(p,d)))) return stop(q.name||"Furniture");
    const bounds=box(points.map(p=>add(p,d)));
    if(!q.lamp) {
      if(occupied.some(t=>hits(bounds,t.box)&&t.y<q.y+q.h-eps&&q.y<t.top-eps)) return stop(q.name||"Furniture");
      occupied.push({box:bounds,y:q.y,top:q.y+q.h});
      things[q.id]=moved(things[q.id],d);
    } else lamps[q.lamp]=moved(lamps[q.lamp],d);
  }
  const room=plan.room.map(r=>{
    if(r!==a&&r!==b) return r;
    const shift=p=>p.map(q=>add(q,r===a?delta:back)), next={...r,p:shift(r.p)};
    for(const key of ["holes","floors"]) if(r[key]) next[key]=r[key].map(h=>({...h,p:shift(h.p)}));
    return next;
  });
  const wallList=plan.wallList.map(w=>translation.has(w.id)?{...w,a:add(w.a,translation.get(w.id)),b:add(w.b,translation.get(w.id))}:w);
  return {room,wallList,things,lamps};
}

// Flat areas meet along a common edge. Each tread is a low deck on the lower area.
// A deck to flat ground uses the existing 28 cm steps of planbuild-ground.
export function flights(plan,high,list=[]) {
  if(!rectangle(high?.p)||high.line||high.stairs) return [];
  const deck=plan.deck?.includes(high), H=box(high.p), out=[];
  if(deck && plan.height?.length) return [];
  if(plan.wallList?.some(w=>w.arc)) return [];
  if(plan.plot?.p&&!rectangle(plan.plot.p)) return [];
  const blockers=[...(plan.room||[]),...(plan.lines||[]),...(plan.beds||[]),...(plan.deck||[]).filter(d=>d!==high)]
    .filter(q=>q.p?.length).map(q=>box(q.p));
  for(const w of plan.wallList||[]) {
    blockers.push(box([w.a,w.b]));
    for(const o of plan.openings||[]) if(o.wall===w.id) {
      const [x,z]=pointAt(w,o.pos).p, r=Math.max(o.width||1,1);
      blockers.push([x-r,z-r,x+r,z+r]);
    }
  }
  for(const q of list) blockers.push(box(footprint(q)));
  for(const t of plan.tree||[]) { const r=t.radius||.6; blockers.push([t.x-r,t.z-r,t.x+r,t.z+r]); }
  for(let edge=0;edge<4;edge++) {
    const p=high.p[edge], q=high.p[(edge+1)%4], L=Math.hypot(q[0]-p[0],q[1]-p[1]);
    const ux=(q[0]-p[0])/L, uz=(q[1]-p[1])/L;
    let nx=-uz,nz=ux;
    if(encloses(H,[(p[0]+q[0])/2+.01*nx,(p[1]+q[1])/2+.01*nz])) { nx=-nx;nz=-nz; }
    const pos=(u,v)=>[p[0]+ux*u+nx*v,p[1]+uz*u+nz*v];
    for(const low of deck?[null]:plan.height.filter(t=>!t.line&&rectangle(t.p)&&t.h<high.h)) {
      const rise=(high.h??.3)-(low?.h||0), count=Math.ceil(rise/.18);
      if(count<2||rise>3||rise/count<.12) continue;
      const run=.28*(count-1), width=1.2;
      for(let offset=.1;offset+width<=L-.1+eps;offset+=.1) {
        const part=(a,b)=>[pos(offset,a),pos(offset+width,a),pos(offset+width,b),pos(offset,b)];
        const space=part(-.8,run+.8), bounds=box(space);
        if(!space.slice(0,2).every(t=>encloses(H,t))||blockers.some(b=>hits(bounds,b,.12))) continue;
        if(plan.plot?.p&&!space.every(t=>encloses(box(plan.plot.p),t))) continue;
        if(low && (!part(0,run+.8).every(t=>encloses(box(low.p),t))||hits(H,box(low.p))||
          plan.height.some(t=>t!==low&&t!==high&&hits(bounds,box(t.p||[[t.x,t.z]]),.1)))) continue;
        const steps=Array.from({length:count-1},(_,i)=>({p:part(.28*i,.28*(i+1)),h:rise*(count-i-1)/count,railing:"none"}));
        out.push({edge,pos:+offset.toFixed(3),width,count,steps}); break;
      }
    }
  }
  return out;
}

export function changePlan(rt,b) {
  if(!b.isConnected||!rt.dlg?.open) return;
  const busy=rt.finishKind(); if(busy) return rt.notify(busy);
  const user=rt.k._hass?.user?.id;
  const allowed=()=>user===rt.k._hass?.user?.id && (!rt.k._fn?.profile || rt.k._fn.profile()==="alla" || rt.k._fn.fullTo>Date.now());
  if(!allowed()) return;
  const target=b.nextElementSibling;
  if(target.firstChild) {target.replaceChildren(); b.setAttribute("aria-expanded","false");return;}
  const plan=rt.plan, proposal=rt.proposal, pick=rt.plotPick;
  const fail=a=>rt.notify(say("Not possible to move right now: {a}. Try again.",{a:say(a)}));
  const make=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;el.style.cssText="min-width:44px;min-height:44px;height:auto;white-space:normal;overflow-wrap:anywhere;max-width:100%";target.append(el);return el;};
  b.setAttribute("aria-expanded","true");
  const valid=()=>allowed()&&target.isConnected&&rt.plan===plan&&rt.proposal===proposal&&!rt.finishKind();
  if(b.dataset.rt==="swap-rooms"&&proposal) {
    const select=(label,i)=>{
      const el=make("select","");el.setAttribute("aria-label",say(label));
      for(const r of plan.room) el.add(new Option([r.nameLabel||r.id,rt.storeyName(level(r),true)].join(" · "),r.id));
      el.selectedIndex=i;return el;
    };
    const first=select("From",0),second=select("To",1), go=make("button",say("Move")+" ↔");
    go.className="rtk"; go.type="button"; first.focus();
    go.onclick=()=>{
      if(!valid()) return;
      const get=x=>plan.room.find(r=>r.id===x.value);
      const now=proposal.view.now();
      const next=exchange(plan,get(first),get(second),now,piecesOf(plan,now.things,now.lamps));
      if(next.reason) return fail(next.reason);
      rt.before();plan.room=next.room;plan.wallList=next.wallList;
      proposal.view.set("things",next.things);proposal.view.set("lamps",next.lamps);
      rt.selected=null;target.replaceChildren();b.setAttribute("aria-expanded","false");rt.after("");b.focus();
    };
  } else {
    if(!pick || !["height","deck"].includes(pick.kind)) return;
    const owner=()=>rt.plotPick?.kind==="deck"?plan.deck.find(d=>d.id===rt.plotPick.id):plan.height?.[Number(rt.plotPick?.id)];
    const all=()=>flights(plan,owner(),proposal?pieces(rt):piecesOf(plan,itemsOf(rt),rt.k._lampPos));
    const choices=all();
    if(!choices.length) { b.setAttribute("aria-expanded","false");return rt.notify(say("Too small or too narrow: {b}.",{b:say("Stairs")})); }
    for(const c of choices) {
      const go=make("button",[say("Stairs on edge {n}.",{n:c.edge+1}),c.steps.length+" × 0.28 m"].join(" · "));
      go.className="rtk";go.type="button";
      go.onclick=()=>{
        if(!valid()) return;
        if(rt.plotPick!==pick) return;
        const current=all().find(x=>JSON.stringify(x)===JSON.stringify(c));if(!current) return fail("Stairs");
        rt.before();
        if(rt.plotPick.kind==="deck") owner().stairs={edge:c.edge,pos:c.pos,width:c.width};
        else for(const step of c.steps) (plan.deck||=[]).push({...step,id:rt.newItemId("d",plan.deck)});
        target.replaceChildren();b.setAttribute("aria-expanded","false");rt.outdoorNewItem();
      };
    }
    target.firstChild.focus();
  }
}
