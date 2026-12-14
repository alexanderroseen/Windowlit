// TP-Link Omada (HA-kärnans integration `tplink_omada`). Klient-trackers med accesspunktens MAC/namn och signal.
// Attributnamnen är *antagna* (inte provat mot en riktig Omada): ap_mac / ap_name, ssid, wireless, signal_level (procent)
// eller rssi (dBm), radio_id (0 = 2,4, 1 = 5, 2 = 6 GHz). Adaptern läser alla varianter och säger "okänd form" om ingen finns.
import { klientNat, macN, enhetForMac, ren } from "./natadapter-bas.js";

const RADIO = { 0: "band2_4", 1: "band5", 2: "band6" };
export default {
  id: "tplink_omada", namn: "TP-Link Omada", plattformar: ["tplink_omada"],
  bygg(h, med) {
    return klientNat(h, med, {
      kalla: "tplink_omada", namn: "TP-Link Omada", plattformar: ["tplink_omada"],
      kanns: (a) => "ap_mac" in a && ("signal_level" in a || "rssi" in a || "ssid" in a),
      form: (a) => "ap_mac" in a || "ap_name" in a || "wireless" in a,
      nod: (a) => {
        const m = macN(a.ap_mac);
        if (!m && !a.ap_name) return null;
        const e = m && enhetForMac(h, m);
        return { id: m || "omada:" + ren(a.ap_name), namn: (e && e.namn) || ren(a.ap_name) || "Accesspunkt " + m.slice(-5), modell: e && e.modell, fw: e && e.fw };
      },
      tradad: (a) => a.wireless === false,
      band: (a) => RADIO[a.radio_id] || (/^5/.test(String(a.band || "")) ? "band5" : /^2/.test(String(a.band || "")) ? "band2_4" : null),
      signal: (a) => (a.rssi != null ? a.rssi : a.signal_level != null ? `${a.signal_level}%` : null),
    });
  },
};
