/* Small files for plan-import.test.mjs, made here: a home from Sweet Home 3D in a zip, a PDF and a house as .obj. */
import { deflateRawSync } from 'node:zlib';

/** A zip. files: { name: text }. o: { store: not packed, locked, lie: the size it says it has } */
export function zip(files, { store = false, locked = false, lie = null } = {}) {
  const parts = [], dir = []; let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = Buffer.from(name), raw = Buffer.from(text), b = store ? raw : deflateRawSync(raw), h = Buffer.alloc(30), c = Buffer.alloc(46), size = lie ?? raw.length;
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(store ? 0 : 8, 8); h.writeUInt32LE(b.length, 18); h.writeUInt32LE(size, 22); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(locked ? 1 : 0, 8); c.writeUInt16LE(store ? 0 : 8, 10); c.writeUInt32LE(b.length, 20); c.writeUInt32LE(size, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    parts.push(h, n, b); dir.push(c, n); at += 30 + n.length + b.length;
  }
  const d = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(dir.length / 2, 8); e.writeUInt16LE(dir.length / 2, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, d, e]);
}

const el = (tag, a, kids = '') => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}='${v}'`).join(' ')}${kids ? `>${kids}</${tag}>` : '/>'}`;
const wall = (level, [x1, y1, x2, y2], more = {}) => el('wall', { id: 'w', level, xStart: x1, yStart: y1, xEnd: x2, yEnd: y2, height: 250, thickness: 20, pattern: 'hatchUp', ...more });
const room = (level, name, p) => el('room', { id: 'r', level, ...(name ? { name } : {}) }, p.map(([x, y]) => `<point x='${x}' y='${y}'/>`).join(''));
/** 10 x 8 m on two floors, in centimetres as in Sweet Home 3D: outer walls, one wall between living room and kitchen, a room upstairs that nobody has drawn. */
export function homeXml({ extra = '', upstairs = true, version = 7400 } = {}) {
  const box = [[0, 0, 1000, 0], [1000, 0, 1000, 800], [1000, 800, 0, 800], [0, 800, 0, 0]];
  return `<?xml version='1.0'?>\n<!-- a > b -->\n<home version='${version}' name='Test' camera='topCamera' wallHeight='250.0'>
  <property name='x' value='a &gt; b'/><compass x='50' y='50' diameter='100' northDirection='1.5707964'/>
  ${el('level', { id: 'L0', name: 'Ground', elevation: 0, floorThickness: 12, height: 250, elevationIndex: 0 })}${upstairs ? el('level', { id: 'L1', name: 'Upstairs', elevation: 262, floorThickness: 12, height: 250, elevationIndex: 0 }) : ''}
  ${el('doorOrWindow', { id: 'd1', level: 'L0', catalogId: 'eTeks#frontDoor', name: 'Front door', x: 300, y: 800, angle: 0, width: 100, depth: 20, height: 210, cutOutShape: '&lt;?xml version=&quot;1.0&quot;?> &lt;svg>&lt;/svg>' }, "<sash xAxis='0' yAxis='0' width='1' startAngle='0' endAngle='1.57'/>")}
  ${el('doorOrWindow', { id: 'd2', level: 'L0', catalogId: 'eTeks#window85x123', name: 'Window', x: 300, y: 0, elevation: 90, angle: 3.1415927, width: 160, depth: 20, height: 120 })}
  ${el('doorOrWindow', { id: 'd3', level: 'L0', catalogId: 'eTeks#doorFrame', name: 'Door frame', x: 600, y: 400, angle: 1.5707964, width: 90, depth: 20, height: 208 })}
  ${el('doorOrWindow', { id: 'd4', level: 'L0', catalogId: 'eteks-opendoor', name: 'Open door', x: 800, y: 840, angle: 0, width: 100, depth: 100, height: 208.5, wallThickness: 0.2, wallDistance: 0 })}
  ${el('pieceOfFurniture', { id: 'f1', level: 'L0', catalogId: 'eTeks#sofa', name: 'Sofa', x: 300, y: 60, angle: 0, width: 210, depth: 90, height: 85 })}
  ${el('furnitureGroup', { id: 'g1', level: 'L0', name: 'Corner', x: 0, y: 0, width: 1, depth: 1, height: 1 }, el('pieceOfFurniture', { id: 'f2', name: 'Lit double', x: 150, y: 600, angle: 4.712389, width: 160, depth: 200, height: 60 }) + el('pieceOfFurniture', { id: 'f3', name: 'Zorblax &amp; co', x: 200, y: 300, width: 50, depth: 50, height: 50 }))}
  ${el('pieceOfFurniture', { id: 'f4', level: 'L0', name: 'Sofa', visible: 'false', x: 300, y: 300, width: 210, depth: 90, height: 85 })}
  ${box.map((q) => wall('L0', q)).join('')}${wall('L0', [600, 0, 600, 800], { thickness: 10 })}${upstairs ? box.map((q) => wall('L1', q)).join('') : ''}
  ${room('L0', 'Living room', [[0, 0], [600, 0], [600, 800], [0, 800]])}${room('L0', 'Kitchen', [[600, 0], [1000, 0], [1000, 800], [600, 800]])}
  ${extra}\n</home>`;
}
export const sh3d = (o = {}, z = {}) => zip({ Home: 'java', 'Home.xml': homeXml(o), '0': 'x'.repeat(3000) }, z);
export const wallXml = wall, elXml = el;

/** A PDF with one page for each list of drawing operators. A page is 595 x 842 points. locked: as if it had a password. */
export function pdf(pages, { locked = false } = {}) {
  const obj = [`<< /Type /Catalog /Pages 2 0 R >>`, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + 2 * i} 0 R`).join(' ')}] >>`];
  for (const p of pages) { obj.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << >> /Contents ${obj.length + 2} 0 R >>`, `<< /Length ${p.length} >>\nstream\n${p}\nendstream`); }
  if (locked) obj.push(`<< /Filter /Standard /V 1 /R 2 /Length 40 /P -4 /O <${'5a'.repeat(32)}> /U <${'a5'.repeat(32)}> >>`);
  let out = '%PDF-1.4\n'; const at = obj.map((o, i) => { const n = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return n; }), x = out.length;
  return Buffer.from(out + `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${at.map((n) => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${obj.length + 1} /Root 1 0 R${locked ? ` /Encrypt ${obj.length} 0 R /ID [<00> <00>]` : ''} >>\nstartxref\n${x}\n%%EOF\n`, 'latin1');
}

/** 10 x 8 x 2.7 m with two rooms as .obj, the way Blender writes it: walls as boxes, one of them a single face with a hole down to the floor. s: units in a metre. lying: Z up. */
export function obj({ s = 1, lying = false } = {}) {
  const v = [], f = [], p = (x, y, z) => { v.push(lying ? [x * s, -z * s, y * s] : [x * s, y * s, z * s]); return v.length; }, out = ['# Blender', 'mtllib house.mtl'];
  const box = (name, [x0, y0, z0, x1, y1, z1], material = 'White') => {
    const i = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]].map((q) => p(...q)); f.push(`o ${name}`, `usemtl ${material}`);
    for (const q of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]]) f.push('f ' + q.map((k) => i[k]).join(' '));
  };
  box('Floor', [0, -0.1, 0, 10, 0, 8]); box('Roof', [0, 2.6, 0, 10, 2.7, 8]); box('North', [0, 0, 0, 10, 2.6, 0.2]); box('West', [0, 0, 0, 0.2, 2.6, 8]); box('East', [9.8, 0, 0, 10, 2.6, 8]); box('Inner', [6, 0, 0, 6.1, 2.6, 8]);
  box('Pane', [3, 0.9, 7.88, 4, 2.1, 7.92], 'Window_Glass');
  // the south wall: a face with eight corners round a door, in front and behind, and what closes it
  const S = [[0, 0], [7, 0], [7, 2.1], [8, 2.1], [8, 0], [10, 0], [10, 2.6], [0, 2.6]], a = S.map(([x, y]) => p(x, y, 8)), b = S.map(([x, y]) => p(x, y, 7.8)); f.push('o South', 'usemtl White', 'f ' + a.join(' '), 'f ' + [...b].reverse().join(' '));
  S.forEach((_, i) => { const j = (i + 1) % 8; f.push(`f ${a[j]} ${a[i]} ${b[i]} ${b[j]}`); });
  return [...out, ...v.map((q) => 'v ' + q.map((n) => +n.toFixed(4)).join(' ')), ...f].join('\n') + '\n';
}
