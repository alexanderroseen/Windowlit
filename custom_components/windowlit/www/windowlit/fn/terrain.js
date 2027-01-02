// A file with heights of the ground becomes at most 64 heights on the plot. It runs in a worker (terrain-worker.js), for "Heights from a file" (terrain-file.js).
import { within, away } from "./ground-height.js";
const fail = code => { throw new Error(code); };
const round = v => Math.round(v*100)/100;
const bad = "format";
export const MAX_POINTS=64; // OUTDOOR.height: each mark affects every ground query and has an editable row.

async function* lines(blob) {
  const stream=blob.stream().getReader(), decoder=new TextDecoder();
  let tail="";
  try {
    for (;;) {
      const {done,value}=await stream.read();
      if(done) break;
      const parts=(tail+decoder.decode(value,{stream:true})).split("\n");
      tail=parts.pop();
      if(tail.length>2000000) fail(bad);
      yield* parts;
    }
    if(tail) yield tail+decoder.decode();
  } finally {stream.releaseLock();}
}
async function textGrid(file,asc,add) {
  const meta={};
  let count=0, header=true, xyz=false;
  for await (const raw of lines(file)) {
    const line=raw.trim();
    if(!line) continue;
    if(header && /\b(feet|ft|foot|degrees?|cm|mm)\b/i.test(line)) fail("units");
    if(line.startsWith("#")) continue;
    const fields=line.split(/[,;\s]+/);
    if(header && asc && /^[a-z]/i.test(line)) {
      if(fields.length!==2 || !Number.isFinite(+fields[1])) fail(bad);
      meta[fields[0].toLowerCase()]=+fields[1];continue;
    }
    if(header && !asc && /^(x|east(ing)?)$/i.test(fields[0])) {header=false;continue;}
    header=false;
    if(!asc) {
      if(fields.length!==3 || !fields.every(v=>v!=="" && Number.isFinite(+v))) fail(bad);
      xyz=true;
      if(+fields[2]!==-9999) add(+fields[0],+fields[1],+fields[2]);
      continue;
    }
    const {ncols:w,nrows:h,cellsize:s,nodata_value:no}=meta;
    const x=meta.xllcenter??meta.xllcorner+s/2,y=meta.yllcenter??meta.yllcorner+s/2;
    if(!Number.isInteger(w)||!Number.isInteger(h)||!(s>0)||!Number.isFinite(x+y)||fields.length!==w||count>=h) fail(bad);
    for(let i=0;i<w;i++) {
      const z=+fields[i];
      if(!Number.isFinite(z)) fail(bad);
      if(z!==no) add(x+i*s,y+(h-1-count)*s,z);
    }
    count++;
  }
  if(asc ? count!==meta.nrows : !xyz) fail(bad);
}
function tiff(buffer,add) {
  const v=new DataView(buffer),le=v.getUint16(0)===0x4949;
  const u=(i,n=2)=>n===2?v.getUint16(i,le):v.getUint32(i,le);
  if((!le && u(0)!==0x4d4d)||u(2)!==42) fail("tiff");
  const base=u(4),tags=new Map();
  if(u(base)>512) fail(bad);
  for(let i=0;i<u(base);i++) {
    const at=base+2+i*12;
    tags.set(u(at),at);
  }
  function values(tag) {
    const at=tags.get(tag);
    if(!at) return [];
    const t=u(at+2),n=u(at+4,4),size=({1:1,2:1,3:2,4:4,12:8})[t];
    if(!size||n>100000) fail(bad);
    const start=n*size>4?u(at+8,4):at+8;
    return Array.from({length:n},(_,i)=>{
      const p=start+size*i;
      return size===1?v.getUint8(p):size===8?v.getFloat64(p,le):u(p,size);
    });
  }
  const first=t=>values(t)[0], w=first(256), h=first(257), bits=first(258), fmt=first(339)??1;
  const strips=values(273), bytes=values(279), rows=first(278)??h;
  if((first(259)??1)!==1||(first(277)??1)!==1||(first(274)??1)!==1||(first(317)??1)!==1||
     tags.has(34264)||!w||!h||!rows||strips.length!==Math.ceil(h/rows)||bytes.length!==strips.length) fail("tiff");
  const method=fmt===3 ? ({32:"getFloat32",64:"getFloat64"})[bits] :
    [1,2].includes(fmt)&&[8,16,32].includes(bits) ? (fmt===1?"getUint":"getInt")+bits : null;
  if(!method||w*h*bits/8>buffer.byteLength) fail("tiff");
  const keys=values(34735);
  let half=.5;
  for(let i=4;i<keys.length;i+=4) {
    const key=keys[i],val=keys[i+3];
    if((key===1024 && val===2)||([3076,4099].includes(key)&&val!==9001)) fail("units");
    if(key===1025 && val===2) half=0;
  }
  const [dx,dy]=values(33550),[i,j,,x,y]=values(33922);
  if(!(dx>0 && dy>0 && Number.isFinite(i+j+x+y))) fail("location");
  const no=Number(values(42113).filter(Boolean).map(c=>String.fromCharCode(c)).join("")||NaN);
  for(let r=0;r<h;r++) {
    const strip=Math.floor(r/rows), offset=(r%rows)*w*bits/8;
    if(offset+w*bits/8>bytes[strip]) fail(bad);
    for(let c=0;c<w;c++){
      const z=v[method](strips[strip]+offset+c*bits/8,le);
      if(Number.isFinite(z)&&z!==no) add(x+(c-i+half)*dx,y-(r-j+half)*dy,z);
    }
  }
}

async function each(file,add) {
  if(/\.tiff?$/i.test(file.name)) tiff(await file.arrayBuffer(),add);
  else if(/\.(asc|csv|xyz)$/i.test(file.name)) await textGrid(file,/\.asc$/i.test(file.name),add);
  else fail(bad);
}
// Easting and northing of drawing (0,0), in the source projected metre system. null: the middle of the file is the middle of the plot.
export async function terrain(file,{plot,east=0,north=0,angle=0,unit="m",house=[],level=[],survey}) {
  const guess=east===null && north===null;
  if(guess) east=north=0;
  if(unit!=="m") fail("units");
  if(!plot?.length||plot.length<3||![east,north,angle].every(Number.isFinite)) fail("location");
  const limits=i=>[Math.min(...plot.map(q=>q[i])),Math.max(...plot.map(q=>q[i]))];
  const [x0,x1]=limits(0),[z0,z1]=limits(1),w=x1-x0,d=z1-z0;
  if(!(w>0 && d>0) || level.length>MAX_POINTS-4) fail("location");
  const budget=MAX_POINTS-level.length;
  const nx=Math.max(2,Math.min(Math.floor(budget/2),Math.round(Math.sqrt(budget*w/d)))),nz=Math.floor(budget/nx);
  const a=angle*Math.PI/180,cs=Math.cos(a),sn=Math.sin(a);
  const grid=Array.from({length:nx*nz},(_,i)=>({x:round(x0+(i%nx+.5)*w/nx),z:round(z0+(Math.floor(i/nx)+.5)*d/nz),sum:0,n:0}));
  if(guess) {
    let e0=Infinity,e1=-Infinity,n0=Infinity,n1=-Infinity;
    await each(file,(E,N)=>{e0=Math.min(e0,E);e1=Math.max(e1,E);n0=Math.min(n0,N);n1=Math.max(n1,N);});
    if(!(e1>=e0)) fail(bad);
    if(Math.max(e1-e0,n1-n0)>3*Math.hypot(w,d)+20) fail("large"); // a whole map sheet: its middle says nothing
    const x=(x0+x1)/2,z=(z0+z1)/2;
    east=(e0+e1)/2-(x*cs+z*sn);north=(n0+n1)/2-(x*sn-z*cs);
  }
  function add(E,N,h) {
    const x=(E-east)*cs+(N-north)*sn,z=(E-east)*sn-(N-north)*cs;
    if(x<x0||x>x1||z<z0||z>z1||!within(x,z,plot)) return;
    const cell=grid[Math.min(nz-1,Math.floor((z-z0)*nz/d))*nx+Math.min(nx-1,Math.floor((x-x0)*nx/w))];
    cell.sum+=h;cell.n++;
  }
  await each(file,add);
  const valid=grid.filter(q=>q.n);
  if(valid.length<3) fail("location");
  // Fill missing bins and soften quantisation without letting distant samples dominate.
  for(const q of grid) {
    let total=0,sum=0;
    for(const v of valid){
      const weight=1/(.4+((q.x-v.x)*nx/w)**2+((q.z-v.z)*nz/d)**2)**2;
      total+=weight;sum+=weight*v.sum/v.n;
    }
    q.y=sum/total;
  }
  const flat=[...house,...level];
  const under=grid.filter(q=>house.some(p=>within(q.x,q.z,p)));
  const heights=(under.length?under:grid).map(q=>q.y).sort((a,b)=>a-b);
  const zero=heights[Math.floor(heights.length/2)];
  if(survey) {
    // Least squares plane through the measured cells, before levelling the house and decks.
    const mean=f=>valid.reduce((sum,q)=>sum+f(q),0)/valid.length;
    const cx=mean(q=>q.x), cz=mean(q=>q.z);
    const xx=mean(q=>(q.x-cx)**2), zz=mean(q=>(q.z-cz)**2), xz=mean(q=>(q.x-cx)*(q.z-cz));
    const xy=mean(q=>(q.x-cx)*q.sum/q.n), zy=mean(q=>(q.z-cz)*q.sum/q.n), det=xx*zz-xz*xz;
    if(det<=1e-8 || valid.length<grid.filter(q=>within(q.x,q.z,plot)).length*.8) fail("location");
    survey.level=round(zero);
    survey.slope=round(100*Math.hypot(xy*zz-zy*xz,zy*xx-xy*xz)/det);
  }
  const result=level.map(p=>({p,h:0}));
  for(const {x,z,y} of grid) {
    if(!within(x,z,plot)) continue;
    const distance=Math.sqrt(Math.min(...flat.map(p=>away(x,z,p))));
    if(distance===0) continue;
    const t=Math.min(1,distance/2), h=round((y-zero)*t*t*(3-2*t));
    if(!Number.isFinite(h)||Math.abs(h)>10) fail("range");
    result.push({x,z,h});
  }
  if(!result.length) fail("location");
  return result;
}
