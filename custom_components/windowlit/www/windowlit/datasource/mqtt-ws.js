

import { say } from "../fn/lang.js";
const TE = new TextEncoder();
const str = (s) => { const b = typeof s === "string" ? TE.encode(s) : s; return [b.length >> 8, b.length & 255, ...b]; };
const lengthM = (n) => { const out = []; do { let x = n % 128; n = Math.floor(n / 128); if (n) x |= 128; out.push(x); } while (n); return out; };
const bundle = (first, body) => new Uint8Array([first, ...lengthM(body.length), ...body]);
const CONNACK = { 1: "The broker does not support MQTT 3.1.1.", 2: "The broker does not accept the client ID.", 3: "The broker is not ready right now. Try again in a moment.",
  4: "Wrong username or password.", 5: "The broker rejects the login: the account lacks permission." };

export class MqttError extends Error { constructor(t, code) { super(t); this.code = code; } }

export function plainTextAdress(url) {
  const u = String(url || "");
  if (!/^wss?:\/\//.test(u)) return "The address must start with ws:// or wss://, for example ws://192.0.2.10:1884.";
  if (typeof location !== "undefined" && location.protocol === "https:" && u.startsWith("ws://"))
    return "The page is https but the broker is ws:// (unencrypted), and the browser blocks that. Open the app via http:// on the home network or use wss://.";
  return "";
}

export function connectTo(o) {
  return new Promise((done, error) => {
    const t0 = plainTextAdress(o.url);
    if (t0) { error(new MqttError(t0, "adress")); return; }
    let ws;
    try { ws = new WebSocket(o.url, ["mqtt"]); } catch (e) { error(new MqttError(plainTextAdress(o.url) || say("The address cannot be used: {a}", { a: o.url }), "adress")); return; }
    ws.binaryType = "arraybuffer";
    let buf = new Uint8Array(0), pid = 1, connected = false, end = false, pingT = null, replyT = null;
    const waiting = new Map();
    const ka = o.keepalive || 30;
    const time = setTimeout(() => { if (!connected) finish(new MqttError(say("No response from the broker at {a} within {n} s. Check the address and the port.", { a: o.url, n: Math.round((o.timeLimit || 10000) / 1000) }), "time")); }, o.timeLimit || 10000);
    const send = (b) => { if (ws.readyState === 1) ws.send(b); };
    function finish(e) {
      if (end) return; end = true; clearTimeout(time); clearInterval(pingT); clearTimeout(replyT);
      try { ws.close(); } catch (x) {}
      for (const v of waiting.values()) v.error(e || new MqttError("The connection to the broker was lost.", "close"));
      if (!connected) error(e || new MqttError(say("Cannot reach the broker at {a}. Check the address and that WebSocket is enabled (often port 1884 or 9001).", { a: o.url }), "contact"));
      else if (o.onClose) o.onClose(e || null);
    }
    ws.onopen = () => {
      let fl = 2; const kr = [...str("MQTT"), 4, 0, ka >> 8, ka & 255, ...str(o.clientId || "sg-hus-" + Math.random().toString(36).slice(2, 10))];
      if (o.user) { fl |= 128; kr.push(...str(o.user)); if (o.password) { fl |= 64; kr.push(...str(o.password)); } }
      kr[7] = fl;
      send(bundle(0x10, kr));
    };
    ws.onerror = () => {};
    ws.onclose = () => finish(null);
    ws.onmessage = (e) => {
      const fresh = new Uint8Array(e.data), b = new Uint8Array(buf.length + fresh.length); b.set(buf); b.set(fresh, buf.length); buf = b;
      for (;;) {
        if (buf.length < 2) return;
        let n = 0, m = 1, i = 1, x;
        do { if (i >= buf.length) return; x = buf[i++]; n += (x & 127) * m; m *= 128; } while (x & 128);
        if (buf.length < i + n) return;
        const type = buf[0] >> 4, fl = buf[0] & 15, kr = buf.subarray(i, i + n); buf = buf.slice(i + n);
        if (type === 2) {
          const k = kr[1];
          if (k) { finish(new MqttError(CONNACK[k] || say("The broker refused the connection (code {n}).", { n: k }), k === 4 || k === 5 ? "inlogg" : "nekad")); return; }
          connected = true; clearTimeout(time);
          pingT = setInterval(() => { send(new Uint8Array([0xc0, 0])); clearTimeout(replyT); replyT = setTimeout(() => finish(new MqttError("The broker stopped responding.", "ping")), ka * 1000); }, ka * 750);
          done(api);
        } else if (type === 3) {
          const ln = (kr[0] << 8) | kr[1], topic = new TextDecoder().decode(kr.subarray(2, 2 + ln)), qos = (fl >> 1) & 3;
          let j = 2 + ln;
          if (qos) { send(bundle(qos === 1 ? 0x40 : 0x50, [kr[j], kr[j + 1]])); j += 2; }
          try { if (o.onMessage) o.onMessage(topic, kr.slice(j), !!(fl & 1)); } catch (err) { console.error("sg-hus-3d mqtt:", err); }
        } else if (type === 9 || type === 11) {
          const id = (kr[0] << 8) | kr[1], v = waiting.get(id); waiting.delete(id);
          if (v) { if (type === 9 && [...kr.subarray(2)].some((x) => x === 0x80)) v.error(new MqttError("The broker denies reading a topic (permission).", "acl")); else v.done(); }
        } else if (type === 13) clearTimeout(replyT);
      }
    };
    const newItemId = () => { pid = pid % 65535 + 1; return pid; };
    const api = {
      subscribe(filter) {
        const id = newItemId(), kr = [id >> 8, id & 255];
        for (const f of filter) kr.push(...str(f), 0);
        return new Promise((ok, no) => { waiting.set(id, { done: ok, error: no }); send(bundle(0x82, kr)); });
      },
      publish(topic, data, retain = false) {
        if (ws.readyState !== 1) throw new MqttError("No connection to the broker.", "close");
        const d = typeof data === "string" ? TE.encode(data) : data || new Uint8Array(0);
        send(bundle(0x30 | (retain ? 1 : 0), [...str(topic), ...d]));
      },
      close() { send(new Uint8Array([0xe0, 0])); finish(null); },
      get open() { return ws.readyState === 1 && !end; },
    };
  });
}
