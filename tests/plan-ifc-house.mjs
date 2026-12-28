// Generated STEP records. All dimensions below are in metres.
export function house(schema = "IFC4", unit = "m", extra = () => {}) {
  const rows = [], ref = x => x ?? "$";
  const add = (name, ...a) => {
    const id = "#" + (rows.length+1);
    rows.push(id + "=IFC" + name + "(" + a.map(ref).join(",") + ");");
    return id;
  };
  const n = m => (m / ({ mm: .001, m: 1, ft: .3048 })[unit]).toFixed(8);
  const point = (...a) => add("CARTESIANPOINT", "(" + a.map(n) + ")");
  const dir = (...a) => add("DIRECTION", "(" + a + ")");
  const frame = (x,y,z,turn) => add("AXIS2PLACEMENT3D", point(x,y,z), null, turn);
  const place = (parent,x,y,z,turn) => add("LOCALPLACEMENT", parent, frame(x,y,z,turn));
  const up = dir(0,0,1), turn = dir(0,1,0), zero = frame(0,0,0);
  const context = add("GEOMETRICREPRESENTATIONCONTEXT",null,"'Model'",3,"1.E-5",zero,dir(1,0));
  const si = add("SIUNIT","*",".LENGTHUNIT.",unit === "mm" ? ".MILLI." : null,".METRE.");
  const length = unit === "ft" ? add("CONVERSIONBASEDUNIT",null,".LENGTHUNIT.","'FOOT'",add("MEASUREWITHUNIT","IFCLENGTHMEASURE(0.3048)",si)) : si;
  add("UNITASSIGNMENT","(" + length + ")");
  const root = place(null,14,9,0,turn);
  const product = (type,name,p,shape,...a) => add(type,"'id'",null,"'" + name + "'",null,null,p,shape,...a);
  const rel = (name,a,b) => add("REL" + name,"'id'",null,null,null,a,b);
  const rep = (id,kind = "Body") => add("SHAPEREPRESENTATION",context,"'" + kind + "'",kind === "Body" ? "'SweptSolid'" : "'Curve2D'","(" + id + ")");
  const shape = (...reps) => add("PRODUCTDEFINITIONSHAPE",null,null,"(" + reps + ")");
  const box = (w,d,h,x=w/2,y=0,at=frame(x,y,0)) => add("EXTRUDEDAREASOLID",add("RECTANGLEPROFILEDEF",".AREA.",null,null,n(w),n(d)),at,up,n(h));
  for (let i=0; i<2; i++) {
    const level = place(root,0,0,i*3), storey = product("BUILDINGSTOREY",i ? "Upper" : "Ground",level,null,null,".ELEMENT.",n(i*3));
    const walls = [[0,0,8],[0,6,8],[0,0,6,turn],[8,0,6,turn],[4,0,6,turn]].map(([x,y,w,r],j) => {
      let body = box(w,.2,2.7);
      if (j === 1) body = add("BOOLEANCLIPPINGRESULT",".DIFFERENCE.",body,add("HALFSPACESOLID",null,".T."));
      if (j === 2) body = add("MAPPEDITEM",add("REPRESENTATIONMAP",zero,rep(body)),add("CARTESIANTRANSFORMATIONOPERATOR3D",null,null,point(0,0,0),1,null));
      const axis = rep(add("POLYLINE","(" + point(0,0) + "," + point(w,0) + ")"),"Axis");
      const p = place(level,x,y,0,r);
      return { p, id: product(j ? "WALL" : "WALLSTANDARDCASE","Wall",p,j ? shape(rep(body)) : shape(axis,rep(body))) };
    });
    rel("CONTAINEDINSPATIALSTRUCTURE","(" + walls.map(w => w.id) + ")",storey);
    const space = product("SPACE","101",level,shape(rep(box(3.8,5.8,2.7,2,3))),"'\\X2\\00E500E4\\X0\\\\S\\v''s; room'",".ELEMENT.");
    rel("AGGREGATES",storey,"(" + space + ")");
    for (const [j,kind,x,z,w,h] of [[0,"DOOR",1,0,.9,2.1],[2,"WINDOW",2,.85,1.4,1.3]]) {
      const wall = walls[j], p = place(wall.p,x,0,z), opening = product("OPENINGELEMENT","",p,shape(rep(box(w,.3,h))));
      rel("VOIDSELEMENT",wall.id,opening);
      rel("FILLSELEMENT",opening,product(kind,kind,place(p,0,0,0),null,null,n(h),n(w)));
    }
    if (!i) extra({ add, place, point, n, level, storey, product, rel, rep, shape, box, dir, frame, zero });
  }
  return "ISO-10303-21;\nHEADER;\nFILE_SCHEMA(('" + schema + "'));\nENDSEC;\nDATA;\n" + rows.join("\n") + "\nENDSEC;\nEND-ISO-10303-21;";
}
