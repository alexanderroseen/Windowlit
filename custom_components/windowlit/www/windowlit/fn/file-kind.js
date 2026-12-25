/* Which tool a file belongs to: one way in for everybody who already has something (drawer.js, "I already have …").
   What is in the file goes before its name, since phones and mail programs rename files. */

const EXT = { svg: "lines", dxf: "lines", glb: "model", json: "drawing", txt: "drawing", md: "drawing", jpg: "picture", jpeg: "picture", png: "picture", webp: "picture", heic: "picture", heif: "picture", avif: "picture", gif: "picture", bmp: "picture", tif: "picture", tiff: "picture" };
/** What cannot be read, and what to do instead. The texts are keys in the languages. */
export const INSTEAD = {
  pdf: "it is a PDF. Open it, save the page or take a screenshot of it as a picture (PNG or JPG), and choose that",
  dwg: "DWG cannot be read. Export the drawing as DXF or SVG in the drawing program",
  gltf: "it is a 3D model in several parts. Export it as one .glb file",
  mesh: "this kind of 3D model cannot be read. Open it in Blender (free) and export it as glTF Binary (.glb)",
  sh3d: "Sweet Home 3D files cannot be read. In Sweet Home 3D, choose Plan → Export to SVG format, and choose that file",
  ifc: "IFC cannot be read. Export the floor plan as DXF or SVG, or the whole house as .glb",
  zip: "it is a zip file. Unpack it and choose the file inside",
};
const NOT = { pdf: "pdf", dwg: "dwg", gltf: "gltf", obj: "mesh", stl: "mesh", fbx: "mesh", "3ds": "mesh", dae: "mesh", usdz: "mesh", usd: "mesh", skp: "mesh", blend: "mesh", ply: "mesh", sh3d: "sh3d", ifc: "ifc", zip: "zip" };

/** The first bytes of the file as text, its name and its type → "picture", "lines", "model", "drawing", a key of INSTEAD, or null. */
export function fileKind(name, type = "", head = "") {
  const ext = (/\.([a-z0-9]+)$/i.exec(name || "") || [])[1]?.toLowerCase() || "", t = head.replace(/^\ufeff/, "").trimStart();
  if (head.startsWith("glTF")) return "model";
  if (t.startsWith("%PDF")) return "pdf";
  if (/^AC10\d\d/.test(t)) return "dwg";
  if (t.startsWith("ISO-10303")) return "ifc";
  if (head.startsWith("PK\u0003\u0004")) return NOT[ext] || "zip";
  if (/^(\u0089PNG|\u00ff\u00d8\u00ff|GIF8|RIFF[\s\S]{4}WEBP|[\s\S]{4}ftyp(heic|heix|mif1|avif))/.test(head)) return "picture";
  if (/<svg[\s>]/i.test(t) && t.startsWith("<")) return "lines";
  if (/^\{[\s\S]*"asset"\s*:/.test(t) || ext === "gltf") return "gltf";
  if (/^[{[]/.test(t)) return "drawing";
  if (/^(999[\s\S]*?\n\s*)?0\s*\r?\n\s*SECTION/.test(t)) return "lines";
  if (NOT[ext]) return NOT[ext];
  return EXT[ext] || (/svg/.test(type) ? "lines" : /^image\//.test(type) ? "picture" : null);
}
export async function kindOf(file) {
  const b = new Uint8Array(await file.slice(0, 600).arrayBuffer());
  return fileKind(file.name, file.type, String.fromCharCode(...b));
}
