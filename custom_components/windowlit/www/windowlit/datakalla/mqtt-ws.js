// Liten MQTT 3.1.1-klient över WebSocket för MQTT-källan (F2a, GRANSKNING-F FA-7). Laddas bara i MQTT-läge.
// Eget i stället för det vendrade mqtt.js (~100 kB): källan behöver bara CONNECT, SUBSCRIBE, PUBLISH (QoS 0, retain), PING och DISCONNECT.
// anslut({ url, klientId, anvandare, losen, keepalive, tidsgrans, onMeddelande(amne, Uint8Array, retain), onStang(fel) })
//   → Promise<{ prenumerera([filter]) → Promise, publicera(amne, text|Uint8Array, retain), stang() }>
// Felen har klartext (FA-8, F-U2): aldrig bara ett felnummer.
const TE = new TextEncoder();
const strang = (s) => { const b = typeof s === "string" ? TE.encode(s) : s; return [b.length >> 8, b.length & 255, ...b]; };
const langd = (n) => { const ut = []; do { let x = n % 128; n = Math.floor(n / 128); if (n) x |= 128; ut.push(x); } while (n); return ut; };
const paket = (forsta, kropp) => new Uint8Array([forsta, ...langd(kropp.length), ...kropp]);
const CONNACK = { 1: "Brokern stöder inte MQTT 3.1.1.", 2: "Brokern godtar inte klientens id.", 3: "Brokern är inte redo just nu. Försök igen om en stund.",
  4: "Fel användarnamn eller lösenord.", 5: "Brokern nekar inloggningen: kontot har inte behörighet." };

export class MqttFel extends Error { constructor(t, kod) { super(t); this.kod = kod; } }

export function klartextAdress(url) {
  const u = String(url || "");
  if (!/^wss?:\/\//.test(u)) return "Adressen ska börja med ws:// eller wss://, till exempel ws://192.0.2.10:1884.";
  if (typeof location !== "undefined" && location.protocol === "https:" && u.startsWith("ws://"))
    return "Sidan är https men brokern är ws:// (okrypterad), och det stoppar webbläsaren. Öppna appen via http:// i hemnätet eller använd wss://.";
  return "";
}

export function anslut(o) {
  return new Promise((klar, fel) => {
    const t0 = klartextAdress(o.url);
    if (t0) { fel(new MqttFel(t0, "adress")); return; }
    let ws;
    try { ws = new WebSocket(o.url, ["mqtt"]); } catch (e) { fel(new MqttFel(klartextAdress(o.url) || "Adressen går inte att använda: " + o.url, "adress")); return; }
    ws.binaryType = "arraybuffer";
    let buf = new Uint8Array(0), pid = 1, ansluten = false, slut = false, pingT = null, svarT = null;
    const vantar = new Map();   // paket-id → klar
    const ka = o.keepalive || 30;
    const tid = setTimeout(() => { if (!ansluten) avsluta(new MqttFel(`Inget svar från brokern på ${o.url} inom ${Math.round((o.tidsgrans || 10000) / 1000)} s. Kontrollera adressen och porten.`, "tid")); }, o.tidsgrans || 10000);
    const skicka = (b) => { if (ws.readyState === 1) ws.send(b); };
    function avsluta(e) {
      if (slut) return; slut = true; clearTimeout(tid); clearInterval(pingT); clearTimeout(svarT);
      try { ws.close(); } catch (x) {}
      for (const v of vantar.values()) v.fel(e || new MqttFel("Kontakten med brokern bröts.", "stang"));
      if (!ansluten) fel(e || new MqttFel(`Får ingen kontakt med brokern på ${o.url}. Kontrollera adressen och att WebSocket är påslaget (ofta port 1884 eller 9001).`, "kontakt"));
      else if (o.onStang) o.onStang(e || null);
    }
    ws.onopen = () => {
      let fl = 2; const kr = [...strang("MQTT"), 4, 0, ka >> 8, ka & 255, ...strang(o.klientId || "sg-hus-" + Math.random().toString(36).slice(2, 10))];
      if (o.anvandare) { fl |= 128; kr.push(...strang(o.anvandare)); if (o.losen) { fl |= 64; kr.push(...strang(o.losen)); } }
      kr[7] = fl;
      skicka(paket(0x10, kr));
    };
    ws.onerror = () => {};   // onclose kommer efteråt och säger det begripliga
    ws.onclose = () => avsluta(null);
    ws.onmessage = (e) => {
      const ny = new Uint8Array(e.data), b = new Uint8Array(buf.length + ny.length); b.set(buf); b.set(ny, buf.length); buf = b;
      for (;;) {
        if (buf.length < 2) return;
        let n = 0, m = 1, i = 1, x;
        do { if (i >= buf.length) return; x = buf[i++]; n += (x & 127) * m; m *= 128; } while (x & 128);
        if (buf.length < i + n) return;
        const typ = buf[0] >> 4, fl = buf[0] & 15, kr = buf.subarray(i, i + n); buf = buf.slice(i + n);
        if (typ === 2) {   // CONNACK
          const k = kr[1];
          if (k) { avsluta(new MqttFel(CONNACK[k] || "Brokern nekade anslutningen (kod " + k + ").", k === 4 || k === 5 ? "inlogg" : "nekad")); return; }
          ansluten = true; clearTimeout(tid);
          pingT = setInterval(() => { skicka(new Uint8Array([0xc0, 0])); clearTimeout(svarT); svarT = setTimeout(() => avsluta(new MqttFel("Brokern slutade svara.", "ping")), ka * 1000); }, ka * 750);
          klar(api);
        } else if (typ === 3) {   // PUBLISH
          const ln = (kr[0] << 8) | kr[1], amne = new TextDecoder().decode(kr.subarray(2, 2 + ln)), qos = (fl >> 1) & 3;
          let j = 2 + ln;
          if (qos) { skicka(paket(qos === 1 ? 0x40 : 0x50, [kr[j], kr[j + 1]])); j += 2; }
          try { if (o.onMeddelande) o.onMeddelande(amne, kr.slice(j), !!(fl & 1)); } catch (err) { console.error("sg-hus-3d mqtt:", err); }
        } else if (typ === 9 || typ === 11) {   // SUBACK / UNSUBACK
          const id = (kr[0] << 8) | kr[1], v = vantar.get(id); vantar.delete(id);
          if (v) { if (typ === 9 && [...kr.subarray(2)].some((x) => x === 0x80)) v.fel(new MqttFel("Brokern nekar läsning av ett ämne (behörighet).", "acl")); else v.klar(); }
        } else if (typ === 13) clearTimeout(svarT);   // PINGRESP
      }
    };
    const nyttId = () => { pid = pid % 65535 + 1; return pid; };
    const api = {
      prenumerera(filter) {
        const id = nyttId(), kr = [id >> 8, id & 255];
        for (const f of filter) kr.push(...strang(f), 0);
        return new Promise((ok, nej) => { vantar.set(id, { klar: ok, fel: nej }); skicka(paket(0x82, kr)); });
      },
      publicera(amne, data, retain = false) {
        if (ws.readyState !== 1) throw new MqttFel("Ingen kontakt med brokern.", "stang");
        const d = typeof data === "string" ? TE.encode(data) : data || new Uint8Array(0);
        skicka(paket(0x30 | (retain ? 1 : 0), [...strang(amne), ...d]));
      },
      stang() { skicka(new Uint8Array([0xe0, 0])); avsluta(null); },
      get oppen() { return ws.readyState === 1 && !slut; },
    };
  });
}
