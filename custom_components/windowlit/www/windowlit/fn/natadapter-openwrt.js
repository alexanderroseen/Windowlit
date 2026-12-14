// OpenWrt: HA-kärnans `luci` och `ubus` samt HACS-integrationen `openwrt` (ubus). Trackers ger oftast bara host_name/ip/mac –
// ingen accesspunkt per klient. Varje router/AP blir en nod: attributet `router`/`host`/`ap` om det finns (*antaget*,
// flera AP:er), annars en nod per integration ("OpenWrt-routern"). Signal läses om `signal` finns (HACS-varianten).
import { klientNat, ren } from "./natadapter-bas.js";

const PLATT = ["luci", "ubus", "openwrt"];
export default {
  id: "openwrt", namn: "OpenWrt", plattformar: PLATT,
  bygg(h, med) {
    const reg = (h && h.entities) || {};
    return klientNat(h, med, {
      kalla: "openwrt", namn: "OpenWrt", plattformar: PLATT,
      kanns: () => false,   // OpenWrt-trackers saknar egen signatur – bara registrets plattform räknas
      form: (a) => "mac" in a || "host_name" in a || "ip" in a,
      nod: (a, s) => {
        const ap = ren(a.router || a.host || a.ap);
        if (ap) return { id: "openwrt:" + ap, namn: ap };
        const p = (reg[s.entity_id] && reg[s.entity_id].platform) || "luci";
        return { id: "openwrt:" + p, namn: "OpenWrt-routern" };
      },
      huvud: (n) => /^openwrt:(luci|ubus|openwrt)$/.test(n.id),
      tradad: (a) => a.is_wired === true,
      band: (a) => (/5/.test(String(a.band || a.radio || "")) ? "band5" : /2/.test(String(a.band || a.radio || "")) ? "band2_4" : null),
      signal: (a) => (a.signal != null ? a.signal : null),
    });
  },
};
