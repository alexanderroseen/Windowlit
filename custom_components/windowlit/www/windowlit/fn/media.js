// HA:s mediamapp (SK-21c1, REGISTER SK-21c-U): uppladdning, signerad adress och borttagning – gemensamt för Egna ytor,
// underlaget och snabbkortets bilder. h = hass-objektet (riktiga HA, inte tidsresan), mapp = undermapp i local/ (t.ex. "sgytor").
export async function loadUp(h, folder, blob, nameLabel) {
  if (!h || !h.fetchWithAuth) throw new Error("uppladdning går inte här");
  const fd = new FormData(); fd.append("media_content_id", "media-source://media_source/local/" + folder); fd.append("file", blob, nameLabel);
  const u = "/api/media_source/local_source/upload", r = await h.fetchWithAuth(h.hassUrl ? h.hassUrl(u) : u, { method: "POST", body: fd });
  if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? "bara admin får spara bilder" : r.status === 413 ? "bilden är för stor för HA" : r.status === 400 ? `mappen ${folder} saknas i HA:s mediamapp (/media/${folder})` : "HA svarade " + r.status);
  const j = await r.json();
  return j && j.media_content_id;
}
export async function takeAway(h, media) {
  try { await h.callWS({ type: "media_source/local_source/remove", media_content_id: media }); }
  catch (e) { console.warn("sg-hus-3d media: kunde inte ta bort", media, e); }
}
export async function imageUrl(h, folder, media, sek = 3600) {
  const r = await h.callWS({ type: "auth/sign_path", path: `/media/local/${folder}/` + media.split("/").pop(), expires: sek });
  return /^(data|blob):/.test(r.path) ? r.path : h.hassUrl ? h.hassUrl(r.path) : r.path;
}
