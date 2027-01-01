// Pure calculations. Counter samples use milliseconds, valve intervals use seconds.
import { midnight } from "./night-hours.js";

export function litres(value,unit) {
  const scale=({l:1,ml:.001,"m³":1000,m3:1000,gal:3.785411784,gallon:3.785411784,"us gal":3.785411784,"imp gal":4.54609})[String(unit).toLowerCase()];
  return Number.isFinite(scale)&&Number.isFinite(value)&&value>=0 ? value*scale : null;
}

// A decreasing total_increasing counter restarted. Do not count the first reading as consumption.
export function waterToday(samples,now,zone,unit="L") {
  const start=midnight(now,0,zone);
  const ordered=new Map();
  for(const sample of samples) {
    const at=sample.t??Date.parse(sample.last_updated||sample.last_changed);
    if(!Number.isFinite(at)||at>now) continue;
    const raw=sample.value??sample.state;
    const value=raw==null || String(raw).trim()==="" ? NaN : Number(raw);
    ordered.set(at,litres(value,sample.unit||sample.attributes?.unit_of_measurement||unit));
  }
  let previous,total=null,resets=0,partial=false;
  for(const [at,value] of [...ordered].sort(([a],[b])=>a-b)) {
    if(value===null) { if(at>=start) partial=true; continue; }
    if(at>start && previous) {
      if(previous.at<start) partial=true;
      const diff=value-previous.value;
      if(diff<0) resets++;
      total=(total||0)+(diff<0?value:diff);
    } else if(at>start) partial=true;
    if(at===start) total=0;
    previous={at,value};
  }
  return {litres:total,resets,partial,estimated:partial||resets>0};
}

// Compare completed hours only. Omit days with a different clock change, gaps or missing meters.
export function usualWater(today,previous,unit,now) {
  const sum=hours=>{
    if(!hours.length || hours.some(q=>!Number.isFinite(q.v)||q.v<0)) return null;
    return litres(hours.reduce((s,q)=>s+q.v,0),unit);
  };
  const n=today.filter(q=>q.to<=now).length;
  const current=sum(today.slice(0,n));
  if(current===null) return null;
  const days=previous.filter(day=>day.length===today.length).map(day=>sum(day.slice(0,n)))
    .filter(x=>x!==null).sort((a,b)=>a-b);
  if(days.length<7) return null;
  const i=Math.floor(days.length/2);
  return {current,usual:(days[i]+days[days.length-1-i])/2,days:days.length};
}
const seconds=v=>v!=null && v!=="" && Number.isFinite(+v)&&+v>=0 ? +v : null;
const yes=v=>[true,"on","true"].includes(v);
/** The surfaces that somebody has said a valve waters, in the drawing (ent on a ground surface): { "valve.x": { p: the first, all: [each of them] } }. */
export function valveAreas(plan) {
  const out={};
  for(const m of plan?.mark||[]) if(/^valve\.\w+$/.test(m.ent||"") && m.p?.length>=3) (out[m.ent]||={p:m.p,all:[]}).all.push(m.p);
  return out;
}
export function irrigation(states,now,areas={}) {
  const zones=[];
  for(const [id,s] of Object.entries(states||{})) {
    if(!id.startsWith("valve.")||!s) continue;
    const a=s.attributes||{},name=a.friendly_name||id;
    const known=a.device_class==="irrigation" || Object.hasOwn(areas,id) || a.irrigation_zone!=null;
    if(!known && !/irrigat|sprinkl|watering|bevatt|bewässer|bewaesser|beregen|sproei|rasensprenger|(?<!\p{L})(?:arrosage|riego|irrigazione|nawadnianie|zraszacz|vanning|(?:have)?vanding|kastelu|z[áa]vlaha|rega|[öo]nt[öo]z[ée]s|полив)(?!\p{L})/iu.test(id+" "+name)) continue;
    const running=s.state==="open", elapsed=running?seconds((now-Date.parse(s.last_changed))/1000):null;
    const pause=yes(a.rain_pause)||yes(a.rain_delay)||Date.parse(a.rain_delay_until)>now;
    let remaining=running?seconds(a.remaining_seconds??a.remaining_duration):null, estimated=false;
    const duration=seconds(a.duration_seconds);
    if(running && remaining===null && duration!==null && elapsed!==null) {
      estimated=true;remaining=Math.max(0,duration-elapsed);
    }
    const p=areas[id]?.p||a.zone_polygon;
    const polygon=Array.isArray(p)&&p.length>=3&&p.every(q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite)) ? p : null;
    zones.push({id,name,running,pause,elapsed,remaining,estimated,guessed:!known,polygon,closed:s.state==="closed"});
  }
  return zones;
}

// Equal-width strips clipped to a convex plot are illustrative only. Never invent world coordinates.
export function zoneShapes(zones,plot) {
  if(!plot?.length) return zones.filter(z=>z.polygon).map(z=>({...z,approximate:false}));
  const xs=plot.map(q=>q[0]), left=Math.min(...xs),width=(Math.max(...xs)-left)/zones.length;
  function cut(path,bound,sign) {
    const result=[];
    path.forEach(([x,y],i)=>{
      const [u,v]=path[(i+1)%path.length], here=(x-bound)*sign>=0;
      if(here) result.push([x,y]);
      if(here!==((u-bound)*sign>=0)) result.push([bound,y+(v-y)*(bound-x)/(u-x)]);
    });
    return result;
  }
  return zones.map((zone,i)=>({...zone,approximate:!zone.polygon,
    polygon:zone.polygon||cut(cut(plot,left+i*width,1),left+(i+1)*width,-1)}));
}
