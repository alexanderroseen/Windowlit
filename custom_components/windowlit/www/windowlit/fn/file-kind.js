/* Which tool a file belongs to: one way in for everybody who already has something (drawer.js, "I already have …").
   What is in the file goes before its name, since phones and mail programs rename files. */

const EXT = { svg: "lines", dxf: "lines", glb: "model", json: "drawing", txt: "drawing", md: "drawing", jpg: "picture", jpeg: "picture", png: "picture", webp: "picture", heic: "picture", heif: "picture", avif: "picture", gif: "picture", bmp: "picture", tif: "picture", tiff: "picture" };
/** What cannot be read, and what to do instead. The texts are keys in the languages. */
export const INSTEAD = {
  dwg: "DWG cannot be read. Export the drawing as DXF or SVG in the drawing program",
  gltf: "it is a 3D model in several parts. Export it as one .glb file",
  mesh: "this kind of 3D model cannot be read. Open it in Blender (free) and export it as glTF Binary (.glb)",
  incompleteIfc: "The IFC file is incomplete or damaged. Export it again as an IFC STEP file (.ifc)",
  ifczip: "Unzip the IFC archive and choose the .ifc file inside",
  ifcxml: "IFC XML cannot be read. Export as IFC STEP (.ifc)",
  zip: "it is a zip file. Unpack it and choose the file inside",
};
const NOT = { pdf: "pdf", dwg: "dwg", gltf: "gltf", obj: "obj", stl: "mesh", fbx: "mesh", "3ds": "mesh", dae: "mesh", usdz: "mesh", usd: "mesh", skp: "mesh", blend: "mesh", ply: "mesh", sh3d: "sh3d", sh3x: "sh3d", ifc: "incompleteIfc", ifczip: "ifczip", ifcxml: "ifcxml", zip: "zip" };

/** The first bytes of the file as text, its name and its type → "picture", "lines", "model", "drawing", "pdf", "sh3d", "ifc", "obj" (plan-import.js), a key of INSTEAD, or null. */
export function fileKind(name, type = "", head = "") {
  const ext = (/\.([a-z0-9]+)$/i.exec(name || "") || [])[1]?.toLowerCase() || "", t = head.replace(/^\ufeff/, "").trimStart();
  if (head.startsWith("glTF")) return "model";
  if (t.startsWith("%PDF")) return "pdf";
  if (/^AC10\d\d/.test(t)) return "dwg";
  if (/^ISO-10303/i.test(t)) return "ifc";
  if (ext === "ifc" && head.startsWith("PK")) return "ifczip";
  if (ext === "ifc" && /^<(?:\?xml|ifcXML)/i.test(t)) return "ifcxml";
  if (head.startsWith("PK\u0003\u0004")) return NOT[ext] || "zip";
  if (/^(\u0089PNG|\u00ff\u00d8\u00ff|GIF8|RIFF[\s\S]{4}WEBP|[\s\S]{4}ftyp(heic|heix|mif1|avif))/.test(head)) return "picture";
  if (/<svg[\s>]/i.test(t) && t.startsWith("<")) return "lines";
  if (/^\{[\s\S]*"asset"\s*:/.test(t) || ext === "gltf") return "gltf";
  if (/^[{[]/.test(t)) return "drawing";
  if (/^(999[\s\S]*?\n\s*)?0\s*\r?\n\s*SECTION/.test(t)) return "lines";
  if (/^(#[^\n]*\n\s*)*(mtllib\s|[og]\s+\S[^\n]*\n\s*(#[^\n]*\n\s*)*(v|usemtl)\s|v\s+-?[\d.]+(e[-+]?\d+)?\s+-?[\d.])/i.test(t)) return "obj";
  if (NOT[ext]) return NOT[ext];
  return EXT[ext] || (/svg/.test(type) ? "lines" : /^image\//.test(type) ? "picture" : null);
}
export async function kindOf(file, scans = false) {
  const b = new Uint8Array(await file.slice(0, 600).arrayBuffer());
  if (!scans) return fileKind(file.name, file.type, String.fromCharCode(...b));
  if (/\.usdz$/i.test(file.name)) return "scan";
  if (/\.glb$/i.test(file.name) && b.length >= 20 && String.fromCharCode(...b.subarray(0, 4)) === "glTF") {
    if (/polycam/i.test(file.name)) return "scan";
    const length = new DataView(b.buffer).getUint32(12, true);
    if (length <= 4194304 && length <= file.size - 20) {
      try {
        const doc = JSON.parse(await file.slice(20, 20 + length).text());
        if (/polycam/i.test(doc.asset?.generator)) return "scan";
      } catch { /* Let the model reader explain a damaged GLB. */ }
    }
  }
  return fileKind(file.name, file.type, String.fromCharCode(...b));
}
