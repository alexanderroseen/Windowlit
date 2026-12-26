// Plants in Latin and nine languages, from GBIF and Wikidata. The answer is in English: "Apfelbaum" is an Apple.
// English | Latin, "a+b" = the genus and that species | words as sound() writes them, "*" = also last in a longer word, ".nl" = only in a home with that language
import { homeLanguages, isAbroad, plainName } from "./name-words.js";

const LIST = `Apple|malus domestica|apfel,apel,able.da,eple.no,omen,pomier,mansan,melo.it,iablon
Pear|pyrus+communis|birn,per.nl,peren,pare.da.no,parin,poirier,peral,pero.it,grus
Plum|prunus domestica,prunus salicina|pflaum,pruim,blom,plom,lumu,prunier,sirul,susin,sliw
Cherry|prunus avium,prunus cerasus|kirsk,kers.nl,kirsebar,kirsik,serisier,seres,silieg,wisn,kseresn
Cherry bush|prunus fruticosa
Crab apple|malus
Bird cherry|prunus padus
Flowering cherry|prunus+serrulata
Peach|prunus persica|pfirsik,persik,fersk,peker,melokotoner,brsoskwin
Apricot|prunus armeniaca
Oak|quercus+robur|*eike,*eik.nl.no,eg.da,tami,kene,robl,krsi,dab.pl
Birch|betula+pendula|*birk,*berk,biork,koivu,bouleau,abedul,brsos
Maple|acer+platanoides|*ahorn,*esdorn,lon.da.no,vahter,erabl,arse.es,aser,klon
Japanese maple|acer palmatum
Rowan|sorbus aucuparia|eberesk,listerb,ron.da,rogn.no,pihla,sorbier,serbal,sorb,iarsebin
Linden|tilia+cordata|*lind.de.nl,lehm,tileul,tilo.es,tigl,lipa.pl
Ash|fraxinus+excelsior|*eske,es.nl,sarn,fren,fresn,frasin,iesion
Elm|ulmus+glabra|*ulme.de,iep.nl,olm.nl,ialav,orme.fr,olmo.es.it,wias.pl
Beech|fagus+sylvatica|*buke,*beuk.nl,bog.da,bok.no,piok,etre,aia.es,fagi,buk.pl
Hornbeam|carpinus|ainbuk,agbeuk,avnbog,agnbok,valkopiok,karm.fr,karp.es,grab.pl
Spruce|picea+abies|*fikt,finspar,rodgran,kusi,epise,peks,swierk
Fir|abies|*tane,*silverspar,adelgran,edelgran,*piht,sapin,abet,iodl
Pine|pinus+sylvestris|*kiefer,den.nl,grov den,fir.da,firetr,furu,mant,pin.fr,pin silvestr,pino,sosn
Larch|larix|*lark.de.da,*lariks,lork.nl,lerk.no,lehtikus,meles,alers,laris,modrsew
Juniper||wakolder,ieneverb,ene.da,einer.no,kata,genevrier,enebr,ginepr,ialowiek
Yew|taxus|*eibe.de,taks.da,barlind,mariakus,if.fr,teio.es,taso.it,sis.pl
Thuja||lebensba,levensbom,livstr,tuia,siwotnik
Cypress|cupressus,chamaecyparis|*sipres,sipr,sipris
Boxwood||buksba,buksbom,puksipu,buis.fr,boi.es,boso,bukspan
Willow|salix|*weid.de,*wilg.nl,seli.no,*paiu.fi,saul,saus.es,salis,wiersb
Alder|alnus|*erle.de,els.nl,el.da,or.no,*lepa,auln,alis,ontan,olka
Aspen|populus tremula
Poplar|populus|*papel,*populier,peuplier,alam,piop,topol
Chestnut|castanea,aesculus|*kastan,maronier,kataignier,kastagn
Walnut|juglans|*waln,*walnot,valnod,valnot,saksanpahkin,noier,nogal,nose.it
Hazel|corylus|*asel,pahkinapens,noisetier,avelan,noksiol,lesksin
Elder|sambucus
Hawthorn|crataegus
Blackthorn|prunus spinosa
Sea buckthorn|hippophae
Privet|ligustrum
Cherry laurel|prunus laurocerasus|kirsklorber,lorberkirsk,laurierkers,laurbareg,lakerikirsik,lauroseras,laurowisn
Holly|ilex
Lilac|syringa+vulgaris|flieder,sering,sirin,siren,lilas,lila.es.it,lilak
Hydrangea||ortens
Climbing hydrangea|hydrangea petiolaris
Rose|rosa|rose.de.nl.da.no.fr,ros.nl,rusu,rosier,rosal,rosa.it.pl
Rhododendron||alpirusu
Honeysuckle|lonicera periclymenum
Ivy|hedera+helix|efeu.de,klimop,vedbend,efoi.no,murat,lier,iedr,blusks
Grapevine|vitis+vinifera|weinreb,druif,druiv,vindru,vinikoin,vign,vid.es,vite.it,winorosl
Virginia creeper|parthenocissus
Hop|humulus+lupulus
Blueberry|vaccinium corymbosum,vaccinium angustifolium|eidelber,blabar,*mustik,mirtil,arandan,borowk
Honeyberry|lonicera caerulea
Raspberry|rubus idaeus|imber,framb,indbar,bringebar,vadelm,framboisier,frambus,lampon,malin
Blackberry|rubus+fruticosus|bromber,bram,brombar,biornebar,karunvatuk,rons,sarsamor,sars,rovo.it,iesin
Gooseberry|ribes uva-crispa|stakelber,kruisb,stikelsbar,karviain,agrest
Redcurrant|ribes rubrum|iohanisber,albes,ribs.da,rips.no,vinimar,groseilier,grosel,ribes.it,porseksk
Blackcurrant|ribes nigrum|skwars iohanisber,solbar,mustaheruk,kasis
Flowering currant|ribes sanguineum
Strawberry|fragaria+ananassa|erdber,ardbe,iordbar,mansik,fraisier,fres,fragol,truskawk
Lavender||laventel,lavand,lawend
Tulip|tulipa+gesneriana|tulp,tulipan,tulpan
Daffodil||narsis,paskelil
Peony||pfingstros,pionr,pion.nl.fi,paon.da,peon.no.es.it,pivoin,piwon
Rhubarb|rheum+rhabarbarum|rabarber,rabarbr,raparper,rubarb,ruibarb,rabarbar
Chives|allium schoenoprasum
Sunflower|helianthus annuus|sonenblum,soneblom,solsik,auringonkuk,tournesol,girasol,sloneksnik
Christmas rose|helleborus niger
Snowdrops|galanthus+nivalis
Tomato|solanum lycopersicum|tomat,pomodor,pomidor
Squash|cucurbita pepo
Potato plant|solanum tuberosum|kartofel,ardapel,potet,perun,patat,siemniak
Cucumber plant||gurk,komkomer,agurk,kurku,konkombr,pepin,setriol,ogorek
Carrots||karot,mohr,wortel,gulerod,gulrot,porkan,sanahor,markew
Lettuce||salat,sla.nl,laitu,lekug,latug
Onions||swiebel,ui.nl,uien.nl,log.da,lok.no,sipul,oignon,sebol,sipol,sebul
Rosemary||rosemarin,rosmarin,romarin,romer
Mint||mins,munt.nl,mint,mintu,ment,miet
Olive tree|olea+europaea|oliv,olif,olivier,oliwk
Lemon tree|citrus limon|sitron,sitrun,sitronier,limoner,limon,sitrin
Orange tree|citrus sinensis|orangenba,sinasapel,apelsin,oranger,naran,arans,pomaranks
Fig tree|ficus carica|feig,vig.nl,vigen,figen,fiken,vikun,figuier,igur,fiko.it,figowiek
Almond tree|prunus dulcis
Bay laurel|laurus+nobilis
Italian cypress|cupressus sempervirens
Palm|chamaerops
Canary Island date palm|phoenix canariensis
Windmill palm|trachycarpus+fortunei
Dwarf umbrella tree|schefflera arboricola
Ponytail palm|beaucarnea recurvata
Dragon tree|dracaena marginata
Ornamental grass|pennisetum,festuca
Tree||*baum.de,*bom.nl,*tra.da,*tre.no,*pu.fi,arbr,arbol,alber,drsew
Shrub||*strauk,*struik,*pens,arbust,krsew
Hedge||*eke,*ag.nl,*ak.da,*ek.no,*aita.fi,aie.fr,seto.es,siep,siwoplot
Tulip tree|liriodendron|tulpenba,tulpenbom
Strawberry tree|arbutus|erdberba,ardbeibom`;
const GROUP = /^(?:Tree|Fruit tree|Shrub|Hedge)$/, LATIN = {}, WORDS = {}, ENDS = [], NAMES = {};
/** Zypresse, cyprès and cipresso are one word. */
const sound = (s) => s.replace(/ph/g, "f").replace(/(?<=[trk])h|\bh/g, "").replace(/ch|[ck]k|c(?![eiy])|qu/g, "k").replace(/[cz]/g, "s").replace(/[yj]/g, "i").replace(/(.)\1+/g, "$1").replace(/(?<=\w{4})(?:i?[aeo]s?|i|en|us|um)\b/g, "");
const PLANT = /^(..+?)(?:baum|strauch|boom|struik|tr[ae]|puu|pensas|busk|(hecke|haag|hak|hekk|aita))(?:e|er|en|s|t)?$/;

for (const line of LIST.split("\n")) {
  const [name, latin, words] = line.split("|"), put = (key, langs) => (WORDS[key] ||= []).push([name, langs]);
  NAMES[name] = !GROUP.test(name);
  for (const l of latin?.split(",") || []) {
    const [genus] = l.split(/[+ ]/); LATIN[l.replace("+", " ")] = name;
    if (!/ /.test(l)) { LATIN[genus] = name; if (genus[4]) put(sound(genus)); }
  }
  for (const w of words?.split(",") || []) { const [word, ...langs] = w.replace("*", "").split("."); put(word, langs[0] && langs); if (w[0] === "*") ENDS.push([sound("bdfg" + word).slice(4), word]); }
}

const named = (key, any) => { const all = WORDS[key] || [], own = homeLanguages(); return (all.find(([, l]) => l?.some((x) => own.includes(x))) || all.find(([, l]) => any || (!l && (key[4] || isAbroad()))))?.[0]; };
/** A word or its plural. any = also a short one: "Æbletræ" says that it is a tree. */
const word = (s, any) => ["", /[nrs]$/, /e[rt]$/].reduce((hit, end) => hit || named(sound(s.replace(end, "")), any), "");
/** [in English, it says just that] */
function read(s) {
  const [, stem, hedge] = PLANT.exec(s) || [], of = (n) => (hedge && NAMES[n] ? n + " hedge" : n), whole = word(s) || of(stem && (word(stem, stem[2]) || word(stem + "e"))); if (whole) return [whole, true];
  for (const part of [stem, s]) { const key = sound(part || ""), end = ENDS.find(([e, w]) => key.length > e.length + 2 && key.endsWith(e) && named(w)); if (end) return [of(named(end[1]))]; }
  return [];
}
/** Latin first in the text, also with a variety after it. */
function latin(text) {
  const [, genus, rest] = /^\s*([a-z]+)(?![\p{L}'’-])(.*)$/isu.exec(text) || [], g = genus?.toLowerCase(), name = LATIN[g];
  const [, epithet, form] = /^\s+(?:[x×]\s*)?(?!(?:x|spp?|cv|hybrids?)\b)([a-z][a-z-]{2,})(?=(.*\b(?:var|subsp|convar)\.)?)/u.exec(rest || "") || [], species = LATIN[g + " " + epithet];
  return species || name ? { name: species || name, sure: !(epithet && !species) && !form, strong: !!species || (!epithet && /^\s*(?:$|[x×'"‘’“(,]|spp?\b)/.test(rest)) } : null;
}

const seen = {};
/** { name, sure: it says that plant and no more, so its care is right, strong: certainly Latin, group: only the sort of plant }, or null. */
export function plantIn(text) {
  const id = homeLanguages() + "|" + text; if (id in seen) return seen[id];
  let hit = latin(text), group = null;
  const all = hit ? [] : plainName(text.replace(/["“”„«»‘(].*$|(?<=\s)['’].*$/, "")).split(" ");
  for (let i = 0; i < all.length && !hit; i++) for (let n = 3; n && !hit; n--) {
    const part = all.slice(i, i + n), [name, sure] = part[n - 1] ? n > 1 ? [named(part.map(sound).join(" ")), true] : read(part[0]) : [];
    if (NAMES[name] === false) group ||= { name, group: true }; else if (name) hit = { name, sure: sure && n === all.length };
  }
  return (seen[id] = hit || group);
}
export const isPlantName = (text) => !!NAMES[text];
