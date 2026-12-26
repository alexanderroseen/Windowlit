// Command names up to 0.2.5. After an update these files are new while the integration still runs the old code until Home Assistant
// restarts: without the old names the card would read and save in the wrong place during that time.
const OLD = { read: "las", write: "skriv", subscribe: "folj", options: "val", list_files: "fil_lista", delete_file: "fil_ta_bort", fetch_neighbourhood: "osm_hamta" };
export const type = (name, old) => "windowlit/" + (old ? OLD[name] : name);
export const unknownCommand = (e) => !!e && e.code === "unknown_command";
/** No answer because the connection went away (a number: 3, { code: 3 } or { error: { code: 3 } }), not a no from Home Assistant (a text code). */
export const lostContact = (e) => typeof (e?.error?.code ?? e?.code ?? e) === "number";

export const WAIT_MS = 5e3;
// Asked every time: the state in `h.config` can be from before a restart.
async function starting(h) {
  try { return ["NOT_RUNNING", "STARTING"].includes((await h.callWS({ type: "get_config" })).state); }
  catch (e) { if (lostContact(e)) throw e; return false; }
}
/** Home Assistant answers pages before it has started every integration. Until it has, "unknown command" means "not yet", not "not installed". */
export async function patiently(h, ask) {
  for (;;) {
    try { return await ask(); } catch (e) { if (!unknownCommand(e) || !h.config) throw e; }   // no config = demo or MQTT, nothing to wait for
    if (!(await starting(h))) return ask();   // started, perhaps since the question: this answer counts
    await new Promise((r) => setTimeout(r, WAIT_MS));
  }
}
export function command(h, name, data) {
  return patiently(h, async () => {
    try { return await h.callWS({ ...data, type: type(name) }); }
    catch (e) { if (!unknownCommand(e)) throw e; return h.callWS({ ...data, type: type(name, true) }); }
  });
}
/** Same for the 3D model files: `path` is "" for the upload address or "/<file name>". */
export async function modelFile(h, path, options) {
  const r = await h.fetchWithAuth("/api/windowlit/files" + path, options);
  return r.status === 404 ? h.fetchWithAuth("/api/windowlit/fil" + path, options) : r;
}
/** What a failed save says to the person who tried. */
export const saverError = (e) => (/unauthor/i.test(String(e && (e.code || e.message))) ? "Only an administrator can change this." : "Could not save in HA. Try again.");
