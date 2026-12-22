

const SCOPE = ':host([data-design="2"]) .kort[data-lage=styr]';
const VIEWS = ':host([data-design="2"]) :is(.sgber,.chips.rum,.sgnl,.okl)';
export const KOL_CSS = `
  ${VIEWS}{--sg-varning:var(--sg-warning);--sg-fokus:var(--sg-focus);--sg-aktiv:var(--sg-active);--sg-linje:var(--sg-line);--sg-kontroll:var(--sg-verification)}
  ${SCOPE}{--sg-knapp-bg:transparent;--sg-knapp-kant:var(--sg-kant-yta);--sg-kant:var(--sg-kant-yta)}
  ${SCOPE} .sg-knapp.sekundar:hover{background:var(--sg-yta-svag)}
  ${SCOPE} .sgber .mening{font-weight:var(--sg-vikt-fet)}
`;
