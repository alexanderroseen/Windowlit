

import { lilac } from "./fn/lilac.js";
import { hydrangea } from "./fn/hydrangea.js";
import { fetchPlantWords, isAbroad, plantWords } from "./fn/name-words.js";
import { dies, species, heightOf, shades, plantShape } from "./fn/plant-shapes.js";

export const COLOR = {
  trunk: "#5b4330", bark: "#75695a", snow: "#eef3fb", lilac: "#b796cf", leaf_autumn: "#a8a04a", cane: "#8a7256", bloom: "#f7f8f1", bloom_shade: "#dfe6d3", bloom_young: "#cfdca6", bloom_late: "#d3cfa9", bloom_pink: "#efc3d3", pale: "#b48a5a", protection: "#1d1f22", support: "#2a2c30",
  leaf: "#4e7d3a", leaf_dark: "#3a5f2c", leaf_blue: "#4f6f5a", leaf_rod: "#6b3b3b", leaf_light: "#7da64c",
  conifer: "#355a3c", conifer_dark: "#294a32", plume: "#c9b27a", cream: "#efe6bf", berry_blue: "#3f4f8f", berry_plum: "#5a3566", bloom_deep: "#cf4f86",
  fall_red: "#b0392c", fall_orange: "#d0782c", fall_pink: "#d0416f", fall_dark: "#5e1a22",
  cal: "#6e5d4c", grass: "#8aa05a", grass_winter: "#b8a47a", flipSwitch: "#c9b27a",
  white: "#f2f0e6", pink: "#e7a3c0", blue: "#7d8fd6", purple: "#9a6fb8", yellow: "#e8c84a", rod: "#c0392b", black: "#22232a",
};

function mat(THREE, cache, nameLabel, opts = {}) {
  const k = nameLabel + JSON.stringify(opts);
  if (!cache[k]) cache[k] = new THREE.MeshLambertMaterial(Object.assign({ color: COLOR[nameLabel] || nameLabel }, opts));
  return cache[k];
}

function geo(THREE, cache, type) {
  const k = "g_" + type;
  if (!cache[k]) {
    cache[k] = { sphere: () => new THREE.IcosahedronGeometry(1, 1), cyl: () => new THREE.CylinderGeometry(1, 1, 1, 6),
      cone: () => new THREE.ConeGeometry(1, 1, 6), ring: () => new THREE.TorusGeometry(1, 0.06, 4, 12), drawer: () => new THREE.BoxGeometry(1, 1, 1) }[type]();
  }
  return cache[k];
}

function random(id) {
  let s = 0; for (const c of String(id)) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/* Names that sound like one of the species below but are something else, and trees, bushes and climbers that have no drawing of their own: they get a plain shape. */
const OTHERS = [
  ["perenn", /afrikas blå lilj|african lil(?:y|ies)|lily of the nile|agapanthus|\bagave|century plant/],   // the plants of mild winters. A fruit alone counts only as the type: as a name it can be a variety, such as the apple Apelsin
  ["lov", /\boliv(?:träd|e tree)|^\s*oliv$|^oliv(?:er|es?)$|olea europaea|(?:citron|apelsin|citrus|mandarin|clementin|lime|grapefrukt)träd|\b(?:lemon|orange|citrus|mandarin|clementine|grapefruit) tree|^(?:citron|apelsin|citrus|lemon|mandarin|clementine?)(?:er)?$|\bfikon(?!kaktus)|\bfig tree|^figs?$|ficus carica|mandelträd|\balmond tree|^(?:mandel|almond)$|prunus dulcis|eukalyptus|eucalypt|dollar gum/],
  ["lov", /palm(?:er|en|träd)?\b(?!lil)|trachycarpus|washingtonia|phoenix canariensis|chamaerops/],
  ["shrub", /oleander|\bnerium|lampborst(?:e|buske|ar)\b|bottle ?brush(?! ?grass)|callistemon|pomegranate|punica granatum|granatäppel(?:buske|träd)|granatäpple|\blager(?:träd|buske|bär)?\b|\bbay (?:tree|laurel)|\bsweet bay\b(?! magnolia)|(?:vinter|winter ?)jasmin/],
  ["climber", /bougainvill|(?<!falsk )(?<!false )\b\p{L}*jasmin(?!e tobacco)/u],
  ["perenn", /humleblom|humlesuga|julros|(?:christmas|lenten) rose|hellebor|rose campion|roseroot|näckros|water ?lil|stockros|hollyhock|solros|sunflower|phlox|flox\b|astilbe|(?:sea|cotton) lavender|lavender cotton|äppelmynt|apple ?mint|kapkrusbär|cape gooseberr|ground cherr|physalis|tomatillo|plumbago|plume popp|pearly everlasting|blackberry lil|trädlupin|tree lupin|willow ?herb|willow gentian|grape hyacinth|kaktus|\bcact(?:us|i)\b|prickly pear/],
  ["shrub", /häggmispel|serviceberr|juneberr|amelanchier|lagerhägg|\blaurel|hassel(?!ört)|\bhazel|havtorn|buckthorn|fläder(?!vän)|\belder(?:berr\w*|flower\w*)?\b|\baronia|chokeberr|hagtorn|hawthorn|slån|blackthorn|\bsloe|liguster|\bprivet|oxbär|cotoneaster|måbär|(?:alpine|flowering) currant|rosenrips|blodrips|berberis|barberr|ölandstok|cinquefoil|potentilla|perukbuske|smoke ?(?:bush|tree)|kornell|dogwood|\bcornus|cornelian|rosenkvitten|(?:flowering|japanese) quince|forsythia|buddle|(?:summer|california) lilac|butterfly bush|azalea|hibisk|hibiscus|rose of sharon|rock ?rose|deutzia|weigela|prakttry|\b(?:skogs|rosen)?try\b|rönnspirea|trädpion|tree peon|järnek|\bholly\b|avenbokshäck|hornbeam hedge|snöbär|snowberr|pearl ?bush|(?:kejsar|doft|vinter)olvon/],
  ["climber", /klätterhortensia|climbing hydrangea|kaprifol|honeysuckle|vildvin|rådhusvin|virginia creeper|murgrön|\bivy\b|vindruv|vinrank|grape ?vine|\bgrapes?\b|blåregn|wisteria|klätterväxt|\bclimber|pipranka|trumpet vine|kiwi/],
  ["barrtrad", /krypen\b|creeping juniper/],
  ["lov", /avenbok|hornbeam|kastanj|chestnut|\basp\b|\baspen\b|poppel|poplar|sälg|(?:\b|tår|häng|knäcke|vit|korg|klot|gull)pil\b|willow|klibbal|gråal|\balder\b|magnolia|valnöt|walnut|lärk(?!spor)|\blarch|\boxel\b|whitebeam|platan|plane tree|sycamore|robinia|katsura|ginkgo|gullregn|laburnum|(?:prydnads|berg|japanskt )körsbär|(?:flowering|japanese|ornamental) cherr|mullbär|mulberr|tulpanträd|tulip tree|jordgubbsträd|strawberry tree/],
];
const NAMES = [   // Swedish and English names, the most telling first
  ["humle", /humle|\bhops?\b/], ["bjornbar", /björnbär|blackberr/], ["hallon", /hallon|raspberr/], ["blabarstry", /blåbärstry|honeyberr|haskap/], ["blabar", /blåbär|blueberr/],
  ["vinbar", /vinbär|currant/], ["krusbar", /krusbär|gooseberr/], ["benved", /benved|spindle|euonymus|burning bush/], ["korsbarsbuske", /körs?bärsbuske|bush cherry|cherry bush/],
  ["syrenhortensia", /syr[eé]nhortensia|vipphortensia|panicle hydrangea|paniculata/], ["hortensia", /hortensia|hydrangea/], ["tuvror", /tuvrör|reed grass|calamagrostis/], ["funkia", /funkia|hosta/],
  ["snoboll", /snöboll|olvon|snowball|viburnum|guelder rose/], ["schersmin", /schersmin|mock orange|philadelphus/], ["syren", /syr[eé]n|\blilac/], ["spirea", /spirea|spiraea|bridal ?wreath/], ["juniper", /\benbusk|\benen\b|juniper/], ["thuja", /thuja|tuja|cypress|arborvitae/],
  ["yew", /idegran|\byew\b|\btaxus/], ["boxwood", /buxbom|\bbuxus|\bbox ?wood|\bbox (?:hedge|ball)/], ["beechHedge", /bokhäck|beech hedge/], ["rhododendron", /rh?odd?odendron|alpros/], ["clematis", /[ck]lematis/], ["strawberry", /jordgubb|smultron|strawberr/], ["tomato", /tomat/], ["squash", /\bsquash|zucchini|courgette/],
  ["peony", /(?:\b|lukt|bond|silkes|dill)pion(?:en|er|erna)?\b|\bpeon(?:y|ies)\b|paeonia/], ["lavender", /lavendel|lavend[ue]r|lavandula/], ["tulip", /tulpan(?!träd)|\btulips?\b(?! tree)/], ["daffodil", /påsklilj|pingstlilj|narciss|daffodil/], ["daylily", /daglilj|day ?lil(?:y|ies)|hemerocallis/],
  ["blackEyedSusan", /rudbeck|gul solhatt|black[ -]eyed susan/], ["coneflower", /solhatt|coneflower|echinacea/], ["chives", /gräslök|\bchives?\b/],
  ["rabarber", /rabarber|rhubarb/], ["gras", /gräs\b|\bgrass(?:es)?\b|miscanthus|lampborst/], ["prydnadsapel", /apel(?!sin|l)|crab ?apple/], ["barrtrad", /(?:\b|ädel|silver|blå|kungs|röd|vit|svart|jul|dvärg|kryp|nordmanns|douglas|hemlock)gran(?:en)?\b|(?:\btallen|(?:berg|svart|cembra|contorta|dvärg)tall(?:en)?)\b|\btall\b(?! (?:\w+ )?(?:trees?|hedges?|bush(?:es)?|shrubs?|grass(?:es)?|phlox|verbena|iris|flowers?|plants?|perennials?|roses?|sedum|stonecrop|sunflowers?|spruce|fir)\b)|spruce|\bpine\b|\bfir\b/],
  ["lov", /rönn|lönn|björk|\b(?:skogs|röd|berg)?ek(?:en)?\b|\bask(?:en)?\b|\b(?:skogs)?alm(?:en)?\b|\b(?:skogs|park)?lind\b|\b(?:blod)?bok(?:en)?\b|\bbeech\b|rowan|maple|birch|\boak\b|\bash\b|\belm\b|linden|\blime tree|(?:leaved|common|european) lime\b|\b(?:blod)?hägg(?:en)?\b|bird cherry/], ["frukttrad", /äpple|äppelträd|päron|plommon|körs?bär|fågelbär|klarbär|bigarr|morell|persik|aprikos|nektarin|kvitten|\bapples?\b(?! blossom)|\bpears?\b|\bplums?\b|\bcherr(?:y|ies)\b|\bpeach|apricot|nectarine|\bquince/], ["rose", /äppelros|\b(?:busk|klätter|park|rabatt|honungs|vres|nypon|sten|kanel|hund)?ros(?:or|en|buske)?\b(?!é)|\broses?\b/],
];
const GROUPS = [["frukttrad", /fruktträd|\bfruit trees?\b/], ["lov", /träd(?!gård)|\btrees?\b/], ["shrub", /busk|shrub|\bbush|häck|\bhedge/]];   // an unknown species: what sort of plant it is

/* The species the catalogue has a drawing of look the same here. Those drawings are fetched by the first home that has one of them in its plant list;
 * without them they are drawn as any tree, bush or perennial. A young pine is a small cone, so the model starts where it gets its crown. */
const SPECIES = [["birch", /björk|birch/], ["maple", /lönn|maple/], ["rowan", /rönn|rowan|mountain[ -]ash/], ["birdCherry", /hägg|bird cherry/], ["oak", /\b(?:skogs|röd|berg)?ek(?:en)?\b|\boak\b/], ["linden", /\b(?:skogs|park)?lind\b|linden|\blime\b/],
  ["ash", /\bask(?:en)?\b|\bash\b/], ["elm", /\b(?:skogs)?alm(?:en)?\b|\belm\b/], ["beech", /\b(?:blod)?bok(?:en)?\b|\bbeech\b/]], PINE_FROM = 4;
const SAME_NAME = new Set("juniper yew boxwood beechHedge rhododendron clematis spirea rose peony lavender tulip daffodil chives daylily coneflower blackEyedSusan strawberry tomato squash".split(" ")), KEEPS_LEAVES = /^(?:rhododendron|lavender|beechHedge)$/;
let garden = null, coming = null;
export function treeSpecies(v) {
  v = inEnglish(v);
  const type = plantType(v), t = `${v.type || ""} ${v.nameLabel || ""}`.toLowerCase();
  if (/dvärg|dwarf|japansk lönn|solfjäder|japanese maple/.test(t)) return SAME_NAME.has(type) ? type : null;   // lower than the tree that is drawn
  if (type === "barrtrad") return species(type, v).bare ? (/(?:berg|svart|cembra|contorta)tall|(?:mountain|black|stone|lodgepole) pine/.test(t) ? null : "scotsPine") : /(?:ädel|silver|kungs|nordmanns|douglas|hemlock|kryp)gran|\bfir\b|krypen|juniper/.test(t) ? null : "spruce";
  if (type === "frukttrad") return /körs?bär|fågelbär|klarbär|bigarr|morell|\bcherr/.test(t) && !/plommon|\bplum/.test(t) ? "cherryTree" : null;
  if (SAME_NAME.has(type)) return type;
  return type === "lov" && !named(OTHERS, told(v)) ? SPECIES.find(([, words]) => words.test(t))?.[0] || null : null;
}
/** Waits for the drawings, and for the names in other languages, when one of the plants needs them. Never fails: true when something new came. */
export const fetchTrees = async (plants) => {
  const list = (plants || []).filter(Boolean), names = list.some((v) => isAbroad() || !(settled(v.type) || (!v.latin && settled(v.nameLabel)))) && await fetchPlantWords();
  return (await fetchDrawings(list)) || names;
};
const fetchDrawings = async (plants) => {
  if (garden || !plants.some(treeSpecies)) return false;
  coming ||= import(new URL("./fn/garden-plants.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => { garden = m; return true; }, () => { coming = null; return false; });
  return coming;
};

export const diesDown = (v) => dies(plantType(v), inEnglish(v));   // its place is marked in winter
const named = (list, t) => list.find(([, words]) => words.test(t))?.[0];
/* The words that tell the species. A type that is a species goes before its name, for an apple can be called Holly. */
const told = (v) => { const type = (v.type || "").toLowerCase(); return named(OTHERS, type) || named(NAMES, type) ? type : `${type} ${v.nameLabel || ""}`.toLowerCase(); };
const settled = (text) => { const t = (text || "").trim().toLowerCase(); return /^(?:en|al)$/.test(t) || !!(named(OTHERS, t) || named(NAMES, t)); };
/** The plant with its type in English. What somebody has chosen goes first, then the Latin name, then the name. */
export function inEnglish(v) {
  const words = plantWords(); if (!words || !v || words.isPlantName(v.type)) return v;
  let sort;
  for (const text of [v.type, v.latin, v.nameLabel]) if (text) {
    const p = words.plantIn(text);
    if (!p?.strong && !(p?.sure && isAbroad()) && settled(text)) return text === v.latin ? { ...v, type: text } : v;
    if (p && !p.group) return { ...v, type: p.name };
    sort ||= p;
  }
  sort ||= words.plantIn(v.category || "");
  return sort?.group ? { ...v, type: sort.name } : v;
}
export function plantType(v) {
  v = inEnglish(v); if (plantWords()?.isPlantName(v.type)) v = { ...v, nameLabel: "" };
  const t = `${v.category || ""} ${v.type || ""} ${v.nameLabel || ""}`.toLowerCase(), short = /^(?:(en)|al)$/i.exec((v.type || v.nameLabel || "").trim());
  if (short) return short[1] ? "juniper" : "lov";   // these two Swedish names are also common little words
  return named(OTHERS, told(v)) || named(NAMES, t) || named(GROUPS, t) || "perenn";
}

export function plantModelRef(THREE, v, { isIt = new Date().getFullYear(), month = new Date().getMonth() + 1, snow = false, cache = {} } = {}) {
  const g = new THREE.Group(); v = inEnglish(v);
  const type = plantType(v), rnd = random(v.id);
  const plant = parseInt(v.planted, 10);
  const age = Math.max(0, Math.min(4, Number.isFinite(plant) ? isIt - plant : 2));
  const cm = (n) => (n >= 1 && n <= 4000 ? n / 100 : 0), tall = cm(Number(v.heightCm)), wide = cm(Number(v.widthCm));   // what the owner has measured
  const m = (n, o) => mat(THREE, cache, n, o);
  const G = (t) => geo(THREE, cache, t);
  const add = (gg, mm, sx, sy, sz, x, y, z, rx = 0, rz = 0) => {
    const me = new THREE.Mesh(gg, mm); me.scale.set(sx, sy, sz); me.position.set(x, y, z); me.rotation.set(rx, 0, rz);
    me.userData.plantItem = v.id; g.add(me); return me;
  };
  let airy = false, foot = 0, own = false;
  switch (type) {
    case "hortensia": case "syrenhortensia": {
      const h = tall || 0.6 + 0.2 * age, cone = type === "syrenhortensia", pink = /colou?r|cocktail|pink|rosa/i.test(v.nameLabel || ""), late = month >= 9, k = `g_hydrangea_${v.id}_${h}_${wide}_${month}_`;
      const colour = { wood: "cane", snow: snow ? "snow" : "", leaf: month === 10 ? "leaf_autumn" : "leaf", leaf2: month === 10 ? "leaf_light" : "leaf_dark",
        flower: pink ? "pink" : month === 6 ? "bloom_young" : late ? "bloom_late" : "bloom", flower2: pink ? "bloom_pink" : month === 6 ? "bloom" : late ? "bloom_young" : "bloom_shade" };
      if (!cache[k + "wood"]) for (const [n, gg] of Object.entries(hydrangea(THREE, { rnd, h, w: wide, month, head: cone ? "cone" : "globe" }))) cache[k + n] = gg;
      for (const n of Object.keys(colour)) if (colour[n] && cache[k + n]) add(cache[k + n], m(colour[n], /leaf/.test(n) ? { side: THREE.DoubleSide } : {}), 1, 1, 1, 0, 0, 0);
      break;
    }
    case "syren": {
      const h = tall || (Number.isFinite(plant) ? 1.2 + 0.25 * age : 2.4), k = `g_lilac_${v.id}_${h}_${wide}_${month}_`;   // no planting year = an old, full-grown bush
      const colour = { wood: "bark", twigs: "bark", snow: snow ? "snow" : "", leaf: month === 10 ? "leaf_autumn" : "leaf", leaf2: month === 10 ? "leaf_light" : "leaf_dark", flower: "purple", flower2: "lilac" };
      if (!cache[k + "wood"]) for (const [n, gg] of Object.entries(lilac(THREE, { rnd, h, w: wide, month }))) cache[k + n] = gg;
      for (const n of Object.keys(colour)) if (colour[n] && cache[k + n]) add(cache[k + n], m(colour[n], /leaf|snow/.test(n) ? { side: THREE.DoubleSide } : {}), 1, 1, 1, 0, 0, 0);
      break;
    }
    default: {
      const s = species(type, v), h = tall || heightOf(s, age), colour = shades(s, month, snow), k = `g_shape_${v.id}_${h}_${wide}_${month}_`, dry = month >= 11 || month <= 4;
      const tree = garden && treeSpecies(v);
      if (tree && !(tree === "scotsPine" && h < PINE_FROM)) {
        const key = `g_tree_${tree}_${v.id}_${h}_${wide}_${month}_${snow}_`, all = (cache[key] ||= new THREE.BufferGeometry()).userData;   // every part of the tree, and which colour it has
        if (!all.parts) {
          const made = garden.listedTree(tree, wide || h * s.wide, h, month, snow, Math.floor(rnd() * 8192) % 8); all.foot = made.foot;
          all.parts = made.parts.map(({ p, c }, i) => { const gg = cache[key + i] = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.BufferAttribute(p, 3)); gg.computeVertexNormals(); return [gg, c]; });
        }
        foot = all.foot; own = true;
        for (const [gg, c] of all.parts) add(gg, m(c, { side: THREE.DoubleSide }), 1, 1, 1, 0, 0, 0);
      } else {
        if (!cache[k + "done"]) { for (const [n, gg] of Object.entries(plantShape(THREE, { rnd, s, h, w: wide, month }))) cache[k + n] = gg; cache[k + "done"] = new THREE.BufferGeometry(); }
        for (const n of Object.keys(colour)) if (colour[n] && cache[k + n]) add(cache[k + n], m(colour[n], /leaf|snow/.test(n) ? { side: THREE.DoubleSide } : {}), 1, 1, 1, 0, 0, 0);
      }
      airy = /bush|tree|canes/.test(s.kind) && dry && !s.evergreen && !KEEPS_LEAVES.test(type);
      if (s.ring && h < 1.6) {   // the hoop that holds up currants and gooseberries
        const r = (wide || h * s.wide) * 0.36, y = h * 0.5;
        add(G("ring"), m("black"), r, r, r, 0, y, 0, Math.PI / 2);
        for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; add(G("cyl"), m("black"), 0.01, y, 0.01, Math.cos(a) * r, y / 2, Math.sin(a) * r); }
      }
      if (s.kind === "tree" && isIt - plant <= 3) {   // newly planted: two stakes that keep their size while the tree grows past them
        const stake = Math.min(1, h * 0.8), r = Math.max(0.022 + 0.0095 * h, foot + 0.006);
        add(G("cyl"), m("protection"), r, Math.min(0.5, h * 0.3), r, 0, Math.min(0.25, h * 0.15), 0);
        add(G("drawer"), m("pale"), 0.44, 0.04, 0.02, 0, stake * 0.65, 0);
        for (const x of [-0.22, 0.22]) { add(G("cyl"), m("pale"), 0.028, stake, 0.028, x, stake / 2, 0); if (snow) add(G("sphere"), m("snow"), 0.036, 0.022, 0.036, x, stake + 0.008, 0); }
      }
    }
  }

  if (wide && !own && !/^(frukttrad|prydnadsapel|lov)$/.test(type) && g.children.length) {   // a tree keeps its stakes, and the drawings of the catalogue have the right width
    const b = new THREE.Box3().setFromObject(g), f = wide / Math.max(0.01, b.max.x - b.min.x, b.max.z - b.min.z);
    for (const o of g.children) { o.position.x *= f; o.position.z *= f; o.scale.x *= f; o.scale.z *= f; }
  }
  const here = new THREE.Mesh(G("cyl"), m("#000000", { transparent: true, opacity: 0, depthWrite: false }));
  here.scale.set(0.45, 1.6, 0.45); here.position.y = 0.8; here.userData.plantItem = v.id; g.add(here);
  g.userData.type = type; g.userData.age = age; g.userData.airy = airy || type === "syren";
  return g;
}
