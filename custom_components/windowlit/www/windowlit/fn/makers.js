/* The makers a search knows. Apart from catalogue-search.js, so that a lamp on the picture does not fetch the search of the whole catalogue. */

export const plain = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ø/g, "o").replace(/æ/g, "a");

/** One letter wrong, missing, too many, or two that changed places. */
export function oneOff(a, b) {
  if (a === b) return true; if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const same = (x, y) => a.slice(x) === b.slice(y);
  return same(i + 1, i + 1) || same(i + 1, i) || same(i, i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && same(i + 2, i + 2));
}

/* Makers of lamps and of what stands in a home. None of them is a thing: govee is not a stove. The first list is every maker in lamp-catalog.json, and a test
   says when a new one is missing. */
const MAKERS = new Set(("cleverio cync deltaco feit hombli kasa lifx malmbergs meross nedis plejd smartwares sonoff switchbot tapo tp tplink twinkly wiz wyze yeelight adeo adurosmart airam ajax alchemy aldi aqara aurora awox bankamp bega belkin calex candeo control4 cree cwd cylighting directsigns domraem dresden ecodim ecodo ecosmart eglo envilar eria essentielb ewelink feibit fischer futurehome garza "
  + "giderwel gidealed gledopto govee gumax halemeier hampton heatit heiman hejhome hfh hilux hornbach hue icasa ikea ilightsin iluminize ilux immax innr istar jiawen kojima konke kurvia lanesto lds ledeply ledisons ledvance leedarson legrand letsleds lidl lifecontrol "
  + "lifud linkind livarno ltech luumr megaman megos melec mercator miboxer mli moes muller namron nanoleaf neuhaus niviss nous nue orvibo osram paulmann philips phoscon prolight quotra rademacher radium ribag robb schwaiger sengled shelly shenzhen sibling skydance "
  + "slc slv smartthings sowilo sunricher svetomaniya sylvania tci techtoy terncy tradfri tuya ubisys villeroy woox xal ynoa ysrsai zemismart "
  + "aeg asko bosch cylinda dyson electrolux elko eufy gorenje haier hisense husqvarna irobot jysk miele neff netatmo nexa panasonic samsung siemens smeg sony whirlpool xiaomi").split(" "));
/* Makers whose name is a word too, or so short that it may be the start of one: what the catalogue has for the word is shown as well. */
export const WORDLIKE = new Set("ge gs hive lg ls mill nova oz paul qa trust".split(" "));
/** The maker a word is, also with one letter wrong, or "". */
export function maker(word) {
  const w = plain(word).replace(/[^a-z0-9]/g, ""); if (MAKERS.has(w) || WORDLIKE.has(w)) return w;
  return w.length < 6 ? "" : [...MAKERS].find((m) => m.length >= 5 && m[0] === w[0] && oneOff(w, m)) || "";
}

export const LAMP_WORDS = new Set("lamp lamps lampa lampan lampor lamporna light lights ljus led belysning".split(" "));
