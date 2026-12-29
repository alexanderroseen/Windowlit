import { say } from "./lang.js";
export async function loadUp(h, folder, blob, nameLabel) {
  if (!h || !h.fetchWithAuth) throw new Error("upload is not possible here");
  const fd = new FormData(); fd.append("media_content_id", "media-source://media_source/local/" + folder); fd.append("file", blob, nameLabel);
  // fetchWithAuth puts the address of Home Assistant first by itself: only the path here
  const u = "/api/media_source/local_source/upload", r = await h.fetchWithAuth(u, { method: "POST", body: fd });
  if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? "only an administrator may save images" : r.status === 413 ? "the image is too large for HA" : r.status === 400 ? say("the folder {a} is missing in HA's media folder (/media/{a})", { a: folder }) : say("HA answered {n}", { n: r.status }));
  const j = await r.json();
  return j && j.media_content_id;
}
export async function takeAway(h, media) {
  try { await h.callWS({ type: "media_source/local_source/remove", media_content_id: media }); }
  catch (e) { console.warn("sg-hus-3d media: could not remove", media, e); }
}
export async function imageUrl(h, folder, media, sek = 3600) {
  const r = await h.callWS({ type: "auth/sign_path", path: `/media/local/${folder}/` + media.split("/").pop(), expires: sek });
  return /^(data|blob):/.test(r.path) ? r.path : h.hassUrl ? h.hassUrl(r.path) : r.path;
}
