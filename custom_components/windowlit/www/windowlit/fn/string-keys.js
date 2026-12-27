export const STRING_KEY = "sg_plant_strings";
export const treeKey = tree => tree.plantItem ? "plant:" + tree.plantItem : "tree:" + tree.n;
export const bedKey = (bed, q) => "bed:" + JSON.stringify([bed.id ?? bed.nameLabel, q.id ?? q.v.id ?? [q.x, q.z]]);
