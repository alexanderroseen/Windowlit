// AVM Fritz!Box (HA-kärnans integration `fritz`). Klient-trackers har connected_to (namnet på den mesh-enhet klienten hänger på,
// t.ex. "FRITZ!Box 7590" eller "FRITZ!Repeater 2400"), connection_type ("LAN"/"WLAN") och ssid. Ingen MAC för accesspunkten,
// ingen signal och ingen länk mellan box och repeater – därför id = "fritz:" + namnet (ett namnbyte i Fritz!Box flyttar
// symbolen till startplatsen). Huvudenheten = den vars namn innehåller "Fritz!Box". (*antaget* från integrationens källkod.)
import { klientNat, ren } from "./natadapter-bas.js";

export default {
  id: "fritz", namn: "Fritz!Box", plattformar: ["fritz"],
  bygg(h, med) {
    return klientNat(h, med, {
      kalla: "fritz", namn: "Fritz!Box", plattformar: ["fritz"],
      kanns: (a) => "connected_to" in a && "connection_type" in a,
      form: (a) => "connected_to" in a || "connection_type" in a,
      nod: (a) => (ren(a.connected_to) ? { id: "fritz:" + ren(a.connected_to), namn: ren(a.connected_to) } : null),
      huvud: (n) => /fritz!?\s*box/i.test(n.namn),
      tradad: (a) => /^lan$/i.test(String(a.connection_type || "")),
      band: () => null,
      signal: () => null,
    });
  },
};
