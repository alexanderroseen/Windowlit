import { say } from "./lang.js";
// The drawing for other programs: "Save as IFC" under File in the drawing tool (drawer-file.js), read back by plan-import-ifc.js.
// The names of the rooms are written. The name of the home and of a building can be an address, and is not; nor is the name of any device, or where a camera is.
import { planForm } from "./planbuild-format.js";
import { drawingItems } from "./drawing-items.js";
import { inside } from "./planbuild.js";
import { bodyIn, ceilingOf, floorOf, storeyAt, SLAB } from "./storey-heights.js";
import { nearestGround, plainName, planLevel, storeyNames } from "./storey-name.js";
import { swedish } from "./land.js";
import { faces } from "./round-wall.js";
import { arcOf, lengthOf, openingAt } from "./wall-arc.js";
import { holesOf, partsOf } from "./floor-holes.js";
import { leaningBody, topsOf } from "./draw3d-tops.js";

const number = n => {
  if (!Number.isFinite(n)) throw new RangeError("Invalid dimension");
  return n.toFixed(9).replace(/0+$/, "");
};
const quote = s => "'" + String(s).replace(/'/g, "''").replace(/[^ -~]|\\/g,
  c => "\\X2\\" + c.charCodeAt(0).toString(16).padStart(4,"0").toUpperCase() + "\\X0\\") + "'";
const chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$";
// Stable, opaque 128-bit identifiers in IFC's alphabet. Never include a source key as text.
function guid(key) {
  let bits = 0n, out = "";
  for (let i = 1; i <= 4; i++) {
    let n = 2166136261 ^ i;
    for (const c of key) n = Math.imul(n ^ c.codePointAt(0), 16777619);
    bits = bits * 4294967296n + BigInt(n >>> 0);
  }
  for (let i = 0; i < 22; i++, bits >>= 6n) out = chars[Number(bits & 63n)] + out;
  return quote(out);
}
const box = (w,d) => [[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
const roofTypes = { gableRoof:"GABLE", monoPitch:"SHED", flat:"FLAT", hipRoof:"HIP", halfHip:"HIPPED_GABLE", mansard:"MANSARD", gambrel:"GAMBREL" };
const rad = n => n * Math.PI / 180;
/** What a floor of a building is called in the file: as in the rest of Windowlit, and in a Swedish home by its number from the bottom as before. A garage or a cabin counts from its own floor nearest the ground. */
function floorNames(p, h) {
  const main = bodyIn(p), own = storeyNames(p, h);
  return (k, s) => { if (swedish(h)) return say("Floor {n}", { n: s+1 }); if (k.id === main.id) return own(s); return plainName(s - nearestGround(Array.from({ length: k.storeys }, (_,i) => floorOf(k,i)), planLevel(p)), say, h); };
}
/** h: Home Assistant, for the names of its floors and the way its country counts them. */
export function writeIfc(source, furniture = {}, h = undefined) {
  const p = planForm(source), rows = [], floorName = floorNames(p, h);
  const add = (type,...args) => {
    const id = "#" + (rows.length+1);
    rows.push(id + "=IFC" + type + "(" + args.join(",") + ");");
    return id;
  };
  const root = (type,key,name,...args) => add(type,guid(type+":"+key),"$",name ? quote(name) : "$","$",...args);
  const tuple = ids => "(" + ids.join(",") + ")";
  const vector = (type,v) => add(type,tuple(v.map(number)));
  const point = v => vector("CARTESIANPOINT",v), dir = v => vector("DIRECTION",v);
  const up = dir([0,0,1]), origin = add("AXIS2PLACEMENT3D",point([0,0,0]),"$","$");
  const place = (base,x=0,y=0,z=0,a=0) => add("LOCALPLACEMENT",base,
    add("AXIS2PLACEMENT3D",point([x,y,z]),up,dir([Math.cos(a),Math.sin(a),0])));
  const north = rad(p.north);
  const ctx = add("GEOMETRICREPRESENTATIONCONTEXT","$","'Model'",3,"0.000001",origin,dir([Math.sin(north),Math.cos(north)]));
  const units = add("UNITASSIGNMENT",tuple(["LENGTHUNIT.,$,.METRE","PLANEANGLEUNIT.,$,.RADIAN","AREAUNIT.,$,.SQUARE_METRE","VOLUMEUNIT.,$,.CUBIC_METRE"]
    .map(x => add("SIUNIT","*","."+x+"."))));
  const project = root("PROJECT",0,"Windowlit","$","$","$",tuple([ctx]),units);
  const curve = points => add("POLYLINE",tuple(points.map(point)));
  function shape(poly,h,length,tilt=0,offset=0) {
    const profile = add("ARBITRARYCLOSEDPROFILEDEF",".AREA.","$",curve([...poly,poly[0]]));
    const at = tilt ? add("AXIS2PLACEMENT3D",point([0,offset,0]),dir([0,-Math.sin(tilt),Math.cos(tilt)]),dir([1,0,0])) : origin;
    const solid = add("EXTRUDEDAREASOLID",profile,at,up,number(h));
    if (length === null) return solid;
    const parts = [add("SHAPEREPRESENTATION",ctx,"'Body'","'SweptSolid'",tuple([solid]))];
    if (length) parts.push(add("SHAPEREPRESENTATION",ctx,"'Axis'","'Curve2D'",tuple([curve([[0,0],[length,0]])])));
    return add("PRODUCTDEFINITIONSHAPE","$","$",tuple(parts));
  }
  // What the shapes in the file cannot say, in our own words, so that the drawing comes back as it was: how a wall is bent, for a wall made of an outline says neither its ends nor its turn, and pos is counted along the straight line between them, as in a saved drawing;
  // the heights somebody has given the ends of a wall, for the walls beside it only follow; the ceiling of a storey and a room where it leans; and the holes in a floor, as they were drawn.
  const tell = (thing,key,values) => root("RELDEFINESBYPROPERTIES",key,null,tuple([thing]),
    root("PROPERTYSET",key,"Windowlit",tuple(Object.entries(values).map(([k,v]) => Array.isArray(v) ? add("PROPERTYLISTVALUE",quote(k),"$",tuple(v.map(n=>"IFCREAL("+number(n)+")")),"$") : add("PROPERTYSINGLEVALUE",quote(k),"$","IFCREAL("+number(v)+")","$")))));
  const product = (solids,kind = "'SweptSolid'",outline) => add("PRODUCTDEFINITIONSHAPE","$","$",tuple([add("SHAPEREPRESENTATION",ctx,"'Body'",kind,tuple(solids)),
    ...(outline ? [add("SHAPEREPRESENTATION",ctx,"'FootPrint'","'GeometricCurveSet'",tuple([add("GEOMETRICCURVESET",tuple([curve([...outline,outline[0]])]))]))] : [])]));
  // a wall whose top is not level, seen from the front: [metres along it, height], as thick as t
  function upright(poly,t,length) {
    const profile = add("ARBITRARYCLOSEDPROFILEDEF",".AREA.","$",curve([...poly,poly[0]])), at = add("AXIS2PLACEMENT3D",point([0,t/2,0]),dir([0,-1,0]),dir([1,0,0]));
    const solid = add("EXTRUDEDAREASOLID",profile,at,up,number(t));
    return add("PRODUCTDEFINITIONSHAPE","$","$",tuple([add("SHAPEREPRESENTATION",ctx,"'Body'","'SweptSolid'",tuple([solid])),add("SHAPEREPRESENTATION",ctx,"'Axis'","'Curve2D'",tuple([curve([[0,0],[length,0]])]))]));
  }
  // a floor with holes in it
  const pierced = (parts,h) => product(parts.map(({ p,holes }) => {
    const ring = q => { const c = q.map(([x,y])=>[x,-y]); return curve([...c,c[0]]); };
    return add("EXTRUDEDAREASOLID",holes.length ? add("ARBITRARYPROFILEDEFWITHVOIDS",".AREA.","$",ring(p),tuple(holes.map(ring))) : add("ARBITRARYCLOSEDPROFILEDEF",".AREA.","$",ring(p)),origin,up,number(h));
  }));
  // triangles, with x, height and z of the drawing after each other
  const mesh = ({ p,i }) => add("TRIANGULATEDFACESET",add("CARTESIANPOINTLIST3D","("+Array.from({ length:p.length/3 },(_,k)=>tuple([p[k*3],-p[k*3+2],p[k*3+1]].map(number))).join(",")+")"),"$",".T.","("+Array.from({ length:i.length/3 },(_,k)=>tuple(i.slice(k*3,k*3+3).map(v=>v+1))).join(",")+")","$");
  function group(parent,ids) {
    if (ids.length) root("RELAGGREGATES",parent,null,parent,tuple(ids));
  }
  const buildings = [], tops = topsOf(p);
  const things = [...Object.values(drawingItems(p,furniture)),...(source.furniture || [])].filter(q => q?.m?.length === 3 && q.m.every(v=>v>0) && !q.hidden && !/camera|smartLock/i.test(q.type));
  const owner = q => q.body || p.bodyList[0].id;
  const byBuilding = things.map(q => owner(q.body ? q : p.room.find(r => inside([q.x,q.z],r.p)) || q));
  for (const k of p.bodyList) {
    const bp = place("$",0,0,k.floor);
    const same = p.bodyList.filter(q=>q.type===k.type), building = root("BUILDING",k.id,k.type+(same.length>1 ? " "+(same.indexOf(k)+1) : ""),"$",bp,"$","$",".ELEMENT.","$","$","$");
    buildings.push(building);
    const levels = [];
    for (let s=0; s<k.storeys; s++) {
      const z = floorOf(k,s), h = ceilingOf(k,s), key = k.id+"/"+s, contents = [], rooms = [];
      const sp = place(bp,0,0,z-k.floor);
      const level = root("BUILDINGSTOREY",key,floorName(k,s),"$",sp,"$","$",".ELEMENT.",number(z));
      levels.push(level);
      const here = q => owner(q) === k.id && q.storey === s;
      const walls = p.wallList.filter(here); let leans = false;
      for (const w of walls) {
        const [x,y] = w.a, dx = w.b[0]-x, dy = y-w.b[1], length = Math.hypot(dx,dy);
        const bent = arcOf(w) ? new Map(p.openings.filter(o=>o.wall === w.id).map(o=>[o.id,openingAt(w,o)])) : null, wp = bent ? place(sp,x,-y) : place(sp,x,-y,0,Math.atan2(dy,dx));
        const edge = bent && faces(w,{ flats: [...bent.values()].map(q=>[Math.max(0,q.s0),Math.min(lengthOf(w),q.s1)]) }), round = bent && [...edge.minus,...[...edge.plus].reverse()].map(([a,b])=>[a-x,y-b]);
        const top = bent ? null : tops.line(w), wall = root("WALL",w.id,"Wall","$",wp,top ? upright([[0,0],[length,0],...[...top].reverse()],w.t,length) : bent ? shape(round,h) : shape(box(length,w.t).map(([a,b])=>[a+length/2,b]),h,length),"$",".NOTDEFINED.");
        contents.push(wall);
        const half = rad(Math.abs(Number(w.arc) || 0))/2;
        if (top) leans = true;
        const words = {...(half ? {ax:w.a[0],ay:w.a[1],bx:w.b[0],by:w.b[1],t:w.t,arc:Number(w.arc)} : {}),...(w.tops ? {top_a:w.tops[0],top_b:w.tops[1]} : {})};
        if (Object.keys(words).length) tell(wall,"w/"+w.id,words);
        for (const o of p.openings.filter(o=>o.wall === w.id)) {
          const q = bent?.get(o.id), at = q ? place(wp,q.p[0]-x,y-q.p[1],o.sill,Math.atan2(-q.u[1],q.u[0])) : place(wp,o.pos,0,o.sill), win = ["windowPane","glazing","free"].includes(o.type);
          const cut = root("OPENINGELEMENT",o.id,"Opening","$",at,shape(box(o.width,w.t+.02),o.height),"$",".OPENING.");
          root("RELVOIDSELEMENT",o.id,null,wall,cut);
          if (half) tell(cut,"o/"+o.id,{pos:o.along == null ? o.pos*Math.sin(half)/half : o.pos});
          const fill = root(win?"WINDOW":"DOOR",o.id,win?"Window":"Door",quote(o.type),place(at),
            shape(box(o.width,Math.min(w.t,.07)),o.height),"$",number(o.height),number(o.width),win?".WINDOW.":".DOOR.",".NOTDEFINED.","$");
          contents.push(fill);
          root("RELFILLSELEMENT",o.id,null,cut,fill);
        }
      }
      if (leans) tell(level,"s/"+key,{ceiling:h});
      const floorRooms = p.room.filter(here);
      for (const r of floorRooms) {
        const poly = r.p.map(([x,y])=>[x,-y]), base = r.floor || 0, air = leaningBody(p,r,()=>0,q=>q-base);
        rooms.push(root("SPACE",r.id,r.nameLabel,"$",place(sp,0,0,base),air ? product([mesh(air)],"'Tessellation'",poly) : shape(poly,r.ceilHeight || h),"$",".ELEMENT.",".NOTDEFINED.","$"));
        const words = {...(air && r.ceilHeight ? {ceiling:r.ceilHeight} : {}),...Object.fromEntries((r.holes || []).map((q,i)=>["hole_"+(i+1),q.p.flat()]))};
        if (Object.keys(words).length) tell(rooms.at(-1),"r/"+r.id,words);
        contents.push(root("SLAB",r.id,"Floor","$",place(sp,0,0,base-SLAB),holesOf(r).length ? pierced(partsOf(r),SLAB) : shape(poly,SLAB),"$",".FLOOR."));
      }
      group(level,rooms);
      things.forEach((q,i) => {
        if (byBuilding[i] !== k.id || (q.storey ?? storeyAt(k,q.y ?? k.floor)) !== s) return;
        const [w,d,height] = q.m.map(v=>v/100);
        const at = place(sp,q.x,-q.z,(q.y ?? z)-z,rad(q.aimDir || 0));
        contents.push(root("FURNITURE",i,/^[a-zA-Z][a-zA-Z0-9_]*$/.test(q.type||"") ? q.type : "Furniture","$",at,shape(box(w,d),height),"$",".NOTDEFINED.",".NOTDEFINED."));
      });
      const points = [...walls.flatMap(w=>[w.a,w.b]),...floorRooms.flatMap(r=>r.p)];
      const roof = k.roof, lids = roof.form === "flat" ? floorRooms.map(r=>[r,leaningBody(p,r,q=>q,q=>q+.12)]) : [];
      if (lids.some(q=>q[1])) {   // a flat roof that follows the ceilings: a piece over each room
        const at = place(sp), pieces = lids.filter(([r])=>r.type !== "balcony").map(([r,b])=>root("ROOF",key+"/"+r.id,"Roof","$",at,b ? product([mesh(b)],"'Tessellation'") : product([add("EXTRUDEDAREASOLID",add("ARBITRARYCLOSEDPROFILEDEF",".AREA.","$",curve([...r.p,r.p[0]].map(([x,y])=>[x,-y]))),add("AXIS2PLACEMENT3D",point([0,0,(r.floor || 0)+(r.ceilHeight || h)]),"$","$"),up,number(.12))]),"$",".FLAT_ROOF."));
        contents.push(...pieces);
      } else if (s===k.storeys-1 && points.length && roof.form !== "none") {
        const extent = i => { const v=points.map(a=>a[i]); return [Math.min(...v),Math.max(...v)]; };
        const [x,X]=extent(0), [y,Y]=extent(1), shed=roof.form==="monoPitch", flat=roof.form==="flat";
        const along = shed ? rad((roof.slopeDir || 0)+180) : roof.ridge==="y" || (roof.ridge==="auto" && X-x<Y-y) ? Math.PI/2 : 0;
        const span = a => Math.abs(Math.cos(a))*(X-x)+Math.abs(Math.sin(a))*(Y-y)+2*(roof.eaves||0);
        const pitch = flat ? 0 : rad(roof.slope), d=span(along+Math.PI/2)/(flat||shed?1:2);
        const solids = [];
        for (const sign of flat||shed ? [1] : [-1,1]) {
          const offset = flat||shed ? 0 : -sign*d/2;
          solids.push(shape(box(Math.max(.1,span(along)),Math.max(.1,d)/Math.cos(pitch)),.12,null,sign*pitch,offset));
        }
        const at = place(sp,(X+x)/2,-(Y+y)/2,h+d/2*Math.tan(pitch),along);
        const rep = add("SHAPEREPRESENTATION",ctx,"'Body'","'SweptSolid'",tuple(solids));
        contents.push(root("ROOF",key,"Roof","$",at,add("PRODUCTDEFINITIONSHAPE","$","$",tuple([rep])),"$","."+roofTypes[roof.form]+"_ROOF."));
      }
      if (contents.length) root("RELCONTAINEDINSPATIALSTRUCTURE",key,null,tuple(contents),level);
    }
    group(building,levels);
  }
  group(project,buildings);
  return ["ISO-10303-21;","HEADER;","FILE_DESCRIPTION(('ViewDefinition [CoordinationView]'),'2;1');",
    "FILE_NAME('home.ifc','2000-01-01T00:00:00',(''),(''),'Windowlit','Windowlit','');","FILE_SCHEMA(('IFC4'));",
    "ENDSEC;","DATA;",...rows,"ENDSEC;","END-ISO-10303-21;",""].join("\n");
}
