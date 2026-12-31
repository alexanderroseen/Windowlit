import { inside } from "./planbuild.js";
import { ceilAt } from "./room-at.js";

const width = (w,d) => Math.min(.95,w*.48,d*.4);
export function stairs(box,beam) {
  function build(w,d,h,turn) {
    const n = Math.max(1,Math.round(h/.175)), rise = h/n, high = h-.02, out = [];
    const size = turn ? width(w,d) : w;

    function run(x,z,dx,dz,start,count,side) {
      if (!count) return;
      const length = Math.hypot(dx,dz), step = length/count;
      const ox = side*dz/length*(size/2-.025), oz = -side*dx/length*(size/2-.025);
      const line = [];
      for (let j=0;j<count;j++) {
        const a = x+dx*(j+.5)/count, b = z+dz*(j+.5)/count, y = rise*(start+j+1);
        out.push(box(a,y-rise,b,dx ? step : size,rise,dz ? step : size));
        if (!(j%2) || j===count-1) line.push([a+ox,y+.88,b+oz]);
      }
      /* h is the height between the floors: the handrail ends there. A flight with room for one post only has none. */
      const posts = line.filter(p=>p[1]<=high), last = posts.at(-1), next = line[posts.length];
      if (posts.length<2) return;
      for (const [px,py,pz] of posts) out.push(box(px,py-.88,pz,.032,.88,.032,"b"));
      const t = next ? (high-last[1])/(next[1]-last[1]) : 0;
      const rail = t>.01 ? [...posts,last.map((v,k)=>v+(next[k]-v)*t)] : posts;
      for (let j=1;j<rail.length;j++) out.push(beam(...rail[j-1],...rail[j],.038,"b"));
    }
    if (!turn) run(0,d/2,0,-d,0,n,1);
    else {
      const along = d-size, across = turn===1 ? w-size : along;
      const first = Math.round((n-1)*along/(along+across)), level = first+1;
      const x = (w-size)/2, z = (d-size)/2;
      run(-x,d/2,0,-along,0,first,1);
      out.push(box(turn===1 ? -x : 0,first*rise,-z,turn===1 ? size : w,rise,size));
      if (turn===1) run(-w/2+size,-z,across,0,level,n-level,1);
      else run(x,-d/2+size,0,along,level,n-level,1);
    }
    return out;
  }
  return {stairs:(w,d,h)=>build(w,d,h,0),stairPost:(w,d,h)=>build(w,d,h,1),returnStairs:(w,d,h)=>build(w,d,h,2)};
}

/* apart: what is left on each side of the hole becomes a part of its own, for what somebody walks between. */
function subtract(part, f, rect, apart) {
  const angle = f.aimDir*Math.PI/180, c = Math.cos(angle), s = Math.sin(angle);
  const x = ([a,,b]) => (a-100*f.x)*c-(b-100*f.z)*s;
  const z = ([a,,b]) => (a-100*f.x)*s+(b-100*f.z)*c;
  const planes = [q=>x(q)-rect[0],q=>rect[1]-x(q),q=>z(q)-rect[2],q=>rect[3]-z(q)];
  let p=[], i=[]; const src=part.p, pieces=planes.map(()=>[[],[]]);
  let bottom=Infinity,top=-Infinity;
  for (let j=1;j<src.length;j+=3) {bottom=Math.min(bottom,src[j]);top=Math.max(top,src[j]);}
  function emit(poly) {
    if (poly.length<3) return;
    const a=p.length/3;
    for (const q of poly) p.push(...q);
    for (let j=2;j<poly.length;j++) i.push(a,a+j-1,a+j);
  }
  for (let k=0;k<part.i.length;k+=3) {
    let poly=part.i.slice(k,k+3).map(j=>src.slice(3*j,3*j+3));
    for (const [n,distance] of planes.entries()) {
      if (!poly.length) break;
      if (apart) [p,i]=pieces[n];
      const keep=[], rest=[];
      for (let j=0;j<poly.length;j++) {
        const a=poly[j], b=poly[(j+1)%poly.length], u=distance(a), v=distance(b);
        (u>=0 ? rest : keep).push(a);
        if ((u>=0)!==(v>=0)) {
          const cross=a.map((t,m)=>t+(b[m]-t)*u/(u-v));
          keep.push(cross); rest.push(cross);
        }
      }
      emit(keep); poly=rest;
    }
    if (!apart && poly.length>=3 && poly.every(q=>q[1]===top)) {
      poly.forEach((a,j)=>{
        const b=poly[(j+1)%poly.length];
        if (planes.some(g=>Math.abs(g(a))+Math.abs(g(b))<1e-6))
          emit([a,b,[b[0],bottom,b[2]],[a[0],bottom,a[2]]]);
      });
    }
  }
  return apart ? pieces.filter(q=>q[1].length).map(([p,i])=>({...part,p,i})) : {...part,p,i};
}

export function fitRoom(rooms,f) {
  if (!rooms || !["stairs","stairPost","returnStairs","fireplace","wallCabinet"].includes(f.type)) return;
  const at = r => r.poly?.length && !r.outdoor && inside([f.x,f.z],r.poly);
  const room = rooms.find(r=>Math.abs(r.y-f.y)<.12 && at(r));
  if (!room) return;
  if (f.type==="wallCabinet") {
    const height = f.m[2]/100;
    const lift = Math.max(0,Math.min(1.45,(room.leans ? ceilAt(null,room,f.x,f.z) : room.ceilHeight || 2.4)-height-(f.y-room.y)));
    return {item:{...f,y:f.y+lift}};
  }
  if (f.type==="fireplace") return {ceiling:room.ceilHeight && room.y+(room.leans ? ceilAt(null,room,f.x,f.z) : room.ceilHeight)-f.y};
  const [w,d]=f.m, size=width(w/100,d/100)*100;
  // where one steps off at the top: [x0, x1, z0, z1] seen from the middle of the stairs, in cm
  const off=f.type==="stairPost" ? [w/2-10,w/2+40,-d/2,-d/2+size] : f.type==="returnStairs" ? [w/2-size,w/2,d/2-10,d/2+40] : [-w/2,w/2,-d/2-40,-d/2+10];
  const angle=f.aimDir*Math.PI/180, c=Math.cos(angle), s=Math.sin(angle), lx=(off[0]+off[1])/200, lz=(off[2]+off[3])/200, step=[f.x+lx*c+lz*s,f.z-lx*s+lz*c];
  const above=rooms.filter(r=>r.storey===room.storey+1 && r.body===room.body && r.y>f.y), beside=r=>r.poly?.length && !r.outdoor && inside(step,r.poly);
  let next=above.filter(at); if (!next.length) next=above.filter(beside);   // stairs beside a loft go up to its edge
  if (!next.length) return;
  const rise=next[0].y-room.y;
  const item={...f,m:[w,d,rise*100]};
  const cuts=f.type==="stairPost" ? [[-w/2,-w/2+size,-d/2,d/2],[-w/2+size,w/2,-d/2,-d/2+size]] : [[-w/2,w/2,-d/2,d/2]];
  return {item,cut(objects) {
    const floors=new Set(next.map(r=>r.floor)), rails=new Set(next.map(r=>"racke_"+r.id));
    for (let j=0;j<objects.length;j++) {
      const o=objects[j];
      if (rails.has(o.n)) objects[j]={...o,d:o.d.flatMap(part=>subtract(part,f,off,true))};
      if (floors.has(o.n)) objects[j]={...o,d:o.d.map(part=>cuts.reduce((p,r)=>subtract(p,f,r),part))};
    }
  }};
}
