import { icon } from "./icons.js";

// The inset is measured from the nearest surface (sheet, list or card).
export const INSET = "12px", ARROW = "1.125rem";
export const nextArrow = () => icon("pil-h", { cls: "go" });
const arrow = `flex:none;width:${ARROW};height:${ARROW}`;

// Mounted once with the Control panel, alongside the shared sheet styles.
export const PANEL_ROWS = `
  :host([data-design="2"]) .sgark :is(.sgark-huv,.sgark-inre,.sgark-andrar),
  :host([data-design="2"]) .sgkoli>.sgark.sglagesark[data-bak]>.sgark-huv{padding-inline:${INSET}}
  :host([data-design="2"]) .sgark :is(.sgpl-lista,.sglg,.sglan-inre,.sgsok-plats) h3,
  :host([data-design="2"]) .sgark .sglan-inre :is(.ovrad:not(.varn),section>h3){padding-inline:0}
  :host([data-design="2"]) .sgark :is(.sgpl-lista ul,.sglg-rader,.sgsok-plats>.chips.platser,.okl,.ovlista ul,.nlista,.sgrlam,.sgrum ul,.sgcen>div){padding-inline:${INSET}}
  .sgber li .txt .chev,.sgark .ovpost .okp,.sgark .sgpl-lista button .sgpl-pil{${arrow}}
  /* Keep the same switch symbol when the longer label competes with Undo.
     fitTop can collapse the label without shrinking the symbol away. */
  .topp .io:not(.v2d)>svg{display:block;flex:0 0 20px;min-width:20px;min-height:20px}
`;

export const DASHBOARD_ROWS = `
  .home .row>.sg-i.go,.home .tile .sg-i.go,.rooms .rm>.sg-i.go,.mer .elv .r>.sg-i.go{${arrow}}
`;
