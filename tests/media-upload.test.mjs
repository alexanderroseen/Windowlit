// A picture is sent to Home Assistant's media folder. fetchWithAuth is the one Home Assistant has: it puts its own address before the path.
import test from "node:test";
import assert from "node:assert/strict";
import { loadUp } from "../custom_components/windowlit/www/windowlit/fn/media.js";

for (const base of ["http://ha.example.org:8123", "https://home.example.org"]) test("the picture goes to the right address: " + base, async () => {
  const sent = [];
  const h = {
    hassUrl: (p) => new URL(p, base).toString(),
    fetchWithAuth: async (path, o) => { const u = new URL(`${base}${path}`); sent.push([u.href, o.method, o.body.get("media_content_id"), o.body.get("file").name]); return new Response(JSON.stringify({ media_content_id: "media-source://media_source/local/sgytor/a.jpg" })); },
  };
  assert.equal(await loadUp(h, "sgytor", new Blob(["x"]), "a.jpg"), "media-source://media_source/local/sgytor/a.jpg");
  assert.deepEqual(sent, [[base + "/api/media_source/local_source/upload", "POST", "media-source://media_source/local/sgytor", "a.jpg"]]);
});
