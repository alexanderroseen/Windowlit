// Material ids in house data are kept as they are (saved surfaces and templates refer to them), but the code compares surfaces by their English names.
// surfaceName() gives the name to compare with: materials get it as userData.surface.
const OLD = {
  glas: "glass", lykt_glas: "lantern_glass", bil_ruta: "car_cell", vatten: "water", kanalplast: "channelPlastic", stal: "steel",
  bil_falg: "car_rim", port_las: "gate_read", kok_gra: "kitchen_gray", bil: "car", svart: "black", marmor: "marble",
  gras: "grass", asfalt: "asphalt", grus: "gravel", betong: "concrete", sockel: "plinth", plattor: "tiles",
  tegel: "brick", eldsten: "firebrick", tak: "roof", forrad_tak: "shed_roof", vagg: "wall", forrad: "shed",
  dorr: "door", tra: "wood", staket: "fence", golv: "floor", golv_vat: "floor_vat", golv_klinker: "floor_tile", golv_klinker_kvadrat: "floor_slate_square",
  golv_garage: "floor_garage", golv_malat: "floor_paint", vagg_beige: "wall_beige", furupanel: "pinePanel", stam: "trunk", jord: "soil",
};
export const surfaceName = (id) => (Object.hasOwn(OLD, id) ? OLD[id] : id);
// A drawn house has one roof material per building part (tak_<part>). They keep their own names but share the roof texture. A covering stands last: tak_<part>__roof_sheet.
// A facade says what it is made of last, as a model does: fasad_brick__brick.
// A model from the catalogue says what a colour is made of after the colour: fm_8a3b34__shed.
export const textureName = (id) => (/^(fm|fasad)_.*__/.test(id) ? id.slice(id.indexOf("__") + 2) : !Object.hasOwn(OLD, id) && /^tak_/.test(id) ? (/__(roof_\w+)$/.exec(id) || [, "roof"])[1] : surfaceName(id));
