// Command names up to 0.2.5. After an update these files are new while the integration still runs the old code until Home Assistant
// restarts: without the old names the card would read and save in the wrong place during that time.
const OLD = { read: "las", write: "skriv", subscribe: "folj", options: "val", list_files: "fil_lista", delete_file: "fil_ta_bort", fetch_neighbourhood: "osm_hamta" };
export const type = (name, old) => "windowlit/" + (old ? OLD[name] : name);
export async function command(h, name, data) {
  try { return await h.callWS({ ...data, type: type(name) }); }
  catch (e) { if (!e || e.code !== "unknown_command") throw e; return h.callWS({ ...data, type: type(name, true) }); }
}
/** Same for the 3D model files: `path` is "" for the upload address or "/<file name>". */
export async function modelFile(h, path, options) {
  const r = await h.fetchWithAuth("/api/windowlit/files" + path, options);
  return r.status === 404 ? h.fetchWithAuth("/api/windowlit/fil" + path, options) : r;
}
