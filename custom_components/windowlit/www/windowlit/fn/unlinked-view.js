// Standalone until the drawer patch is applied. Use the same history and opening checks as manual edits.
import { unlinked, changeLinks } from "./unlinked.js";
import { say } from "./lang.js";
import { linksOf, types } from "./kit.js";

export async function showLinks(drawer,button,current) {
  const catalogue=await types();
  if (!button.isConnected) return;
  const h=()=>drawer.k._hassLive||drawer.k._hass;
  const plan=()=>({...drawer.plan,items:{...drawer.plan.items,...drawer.k._fmStorage,...drawer.plan.linkEdits}});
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
    if(rows.some(r=>r.safe)) make(host,"button",say("Link safe matches"),()=>apply({}));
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
    const before=plan(), result=changeLinks(before,h(),action,options);
    if(!result.changed.length) return render();
    drawer.before();
    const edits={...before.linkEdits};
    for(const [id,q] of Object.entries(result.plan.items)) if(before.items[id]!==q) edits[id]=q;
    Object.assign(drawer.plan,{openings:result.plan.openings,withoutDevice:result.plan.withoutDevice,linkEdits:edits});
    drawer.after("");
    const next=current();
    if(next) showLinks(drawer,next,current);
  }
  render();
}
