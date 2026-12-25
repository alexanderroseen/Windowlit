/* What the name of a waste bin says about it. */
const LETTER = /(?:k[aä]rl|\bbin)\s+([a-z0-9])\b/i;
/** "Bin A" and "Kärl A": the letter many collectors use for a bin. */
export const binLetter = (name) => LETTER.exec(name || "")?.[1].toLowerCase();

/* The labels on a sorting bin: "Bin B (residual, plastic)" gets a black one and a purple one, in that order. */
const SORTED = [["#cca87d", /^(papp|paper|kartong|cardboard)/], ["#54a854", /^(mat$|matavfall|food|organi|kompost|compost|bio)/], ["#1f1f21", /^(rest|residual|general|brännbart|landfill)/], ["#9e5499", /^plast/], ["#8a939b", /^metal/], ["#3f8f8a", /^gla/]];
export function binLabels(name, pal) {
  const l = String(name || "").toLowerCase().split(/[^a-zåäö]+/).flatMap((w) => SORTED.find(([, r]) => r.test(w))?.[0] || []);
  return l.length ? { ...pal, label1: l[0], label2: l[1] || l[0] } : pal;
}

/* Letters of 3 × 5 squares, row by row from the top. */
const FONT = { a: "25755", b: "65656", c: "34443", d: "65556", e: "74647", f: "74644", g: "34553", h: "55755", 1: "26227", 2: "61247", 3: "61216", 4: "55711", 5: "74616", 6: "34757", 7: "71122", 8: "75757", 9: "75716" };
/** The filled squares of a letter as [column, row from the top]; none for a letter without a drawing. */
export const squares = (c) => [...(FONT[c] || "")].flatMap((v, row) => [0, 1, 2].filter((k) => +v & (4 >> k)).map((k) => [k, row]));
