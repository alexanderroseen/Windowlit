// Uses the same history and opening checks as manual edits. What is chosen is kept in the drawing until it is saved: link-edits.js.
import { unlinked, changeLinks, roomMatches } from "./unlinked.js";
import { say } from "./lang.js";
import { linksOf, types } from "./kit.js";
import { itemsOf, linked } from "./drawer-stays.js";
import { setWithout, without } from "./link-edits.js";

export async function showLinks(drawer,button,current) {
  const user=drawer.k._hass?.user?.id;
  const currentUser=()=>drawer.k._hass?.user?.id===user && (!drawer.k._fn?.profile || drawer.k._fn.profile()==="alla" || drawer.k._fn.fullTo>Date.now());
  if (!currentUser()) return;
  const catalogue=await types();
  if (!currentUser() || !button.isConnected || drawer.proposal || !drawer.dlg?.open) return;
  const h=()=>drawer.k._hassLive||drawer.k._hass;
  const plan=()=>({...drawer.plan,items:itemsOf(drawer)});
  const options={
    links:type=>catalogue[type] ? linksOf(catalogue[type]) : undefined,
    opening:(o,ent)=>{
      const w=drawer.plan.wallList.find(w=>w.id===o.wall);
      const n=w && drawer.normOpening({...o,ent},w);
      return n && !drawer.collision(n) ? n : null;
    }
  };
  const host=button.nextElementSibling;
  const make=(parent,tag,text,click)=>{
    const el=document.createElement(tag); parent.appendChild(el); el.textContent=text;
    if (click) {
      el.type="button"; el.className="rtk"; el.style.cssText="min-width:44px;min-height:44px;height:auto;white-space:normal;overflow-wrap:anywhere";
      el.addEventListener("click",click);
    }
    return el;
  };
  function render() {
    host.replaceChildren();
    const rows=unlinked(plan(),h(),options);
    const heading=make(host,"strong",say("Unlinked")+" ("+rows.length+")");
    heading.tabIndex=-1; heading.focus();
    const selected=new Map(), rooms=new Map();
    const offer=(map,key,id,text)=>{
      map.set(key,id);
      const b=make(host,"button",[say("Suggestion"),...text].join(" · "),()=>{
        if(map.has(key)) map.delete(key); else map.set(key,id);
        b.setAttribute("aria-pressed",String(map.has(key)));
        b.textContent=(map.has(key)?"✓ ":"")+label;
      });
      const label=b.textContent; b.textContent="✓ "+label; b.setAttribute("aria-pressed","true");
    };
    for(const row of rows) if(row.safe) {
      const room=drawer.plan.room.find(r=>r.id===row.place.room);
      const label=row.group==="openings"?drawer.openingName(drawer.plan.openings[row.index]):row.label;
      offer(selected,row.key,row.safe,[room?.nameLabel,label,row.suggestions[0].label].filter(Boolean));
    }
    for(const x of roomMatches(drawer.plan,h())) offer(rooms,x.room.id,JSON.stringify([x.id,x.area]),[x.room.nameLabel,say("Area in HA"),h().areas[x.area].name,x.label]);
    if(selected.size||rooms.size) make(host,"button",say("Link safe matches"),()=>apply({selected,rooms}));
    for(const row of rows) {
      const field=make(host,"fieldset","");
      make(field,"legend",row.label+" · "+row.id);
      if(row.missing) make(field,"p",say("Device missing")+" · "+row.missing);
      make(field,"button",row.label,()=>host.dispatchEvent(new CustomEvent("windowlit-locate",{bubbles:true,detail:{id:row.id,...row.place}})));
      for(const s of row.suggestions) make(field,"button",[say("Link device"),s.label,s.id,say(s.reason)].join(" · "),()=>apply({key:row.key,entity:s.id}));
      make(field,"button",say("Leave without a device"),()=>apply({key:row.key,ignore:true}));
    }
  }
  function apply(action) {
    if (!currentUser() || !host.isConnected || !drawer.dlg.open || drawer.proposal) return;
    const before=plan(), result=changeLinks(before,h(),action,options);
    const matched=roomMatches(drawer.plan,h()).filter(x=>action.rooms?.get(x.room.id)===JSON.stringify([x.id,x.area]));
    if(!result.changed.length && !matched.length) return render();
    drawer.before();
    for(const x of matched) x.room.area_id=x.area;
    linked(drawer,before.items,result.plan.items);
    drawer.plan.openings=result.plan.openings; setWithout(drawer.plan,without(result.plan));
    drawer.after("");
    const next=current();
    if(next) showLinks(drawer,next,current);
  }
  render();
}
