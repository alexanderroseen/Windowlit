// Camera history uses the home's calendar and half-open intervals in milliseconds.
import { midnight } from "./night-hours.js";

export function bounds(at,zone,now) {
  const start=midnight(at,0,zone);
  return {start,end:Math.max(start,Math.min(now,midnight(at,1,zone)))};
}
function states(rows,start,end) {
  const sorted=rows.filter(q=>Number.isFinite(q.t)&&q.t<end).slice().sort((a,b)=>a.t-b.t);
  return sorted.map(({t,s},i)=>({start:Math.max(start,t),end:sorted[i+1]?.t??end,s})).filter(q=>q.end>q.start);
}
function union(rows,delay=0) {
  const out=[];
  for(const q of rows.sort((a,b)=>a.start-b.start)) {
    const last=out.at(-1);
    if(last && q.start-last.end<=delay) {
      last.end=Math.max(last.end,q.end);
      if(q.types) for(const type of q.types) if(!last.types.includes(type)) last.types.push(type);
    } else out.push({...q,types:[...(q.types||[])]});
  }
  return out;
}

// Null recordings means the library could not be read. An empty list means no recorded coverage.
export function cameraDay({at,zone,now,availability=[],sensors={},recordings=null,mergeMs=30000}) {
  const {start,end}=bounds(at,zone,now);
  const periods=states(availability,start,end);
  const clips=(recordings||[]).filter(q=>Number.isFinite(q.start)&&Number.isFinite(q.end))
    .map(q=>({start:Math.max(start,q.start),end:Math.min(end,q.end),types:q.types})).filter(q=>q.end>q.start);
  const coverage=union(clips.slice()), gaps=[],events=[];
  const edges=new Set([start,end]);
  for(const q of [...periods,...coverage]) {edges.add(q.start);edges.add(q.end);}
  let i=0,j=0,from=start;
  for(const to of [...edges].sort((a,b)=>a-b)) {
    if(to<=from) continue;
    while(periods[i]?.end<=from) i++;
    while(coverage[j]?.end<=from) j++;
    const state=periods[i]?.start<=from ? periods[i].s : null;
    const reason=state==="unavailable"?"offline":state==="unknown"?"unknown":
      coverage[j]?.start<=from ? null : recordings===null?"unknown":"unrecorded";
    if(reason) {
      const last=gaps.at(-1);
      if(last?.reason===reason && last.end===from) last.end=to;
      else gaps.push({start:from,end:to,reason});
    }
    from=to;
  }
  for(const [type,rows] of Object.entries(sensors)) {
    for(const q of states(rows,start,end)) if(q.s==="on") events.push({start:q.start,end:q.end,types:[type]});
  }
  // An event and a gap may overlap. Merging nearby events never fills the gap with invented footage.
  for(const q of clips) if(q.types?.length) events.push(q);
  return {start,end,events:union(events,mergeMs),gaps};
}
