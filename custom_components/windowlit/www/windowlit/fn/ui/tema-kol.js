

const SCOPE = ':host([data-design="2"]) .kort[data-lage=styr]';
export const KOL_CSS = `
  ${SCOPE}{--sg-knapp-bg:transparent;--sg-knapp-kant:var(--sg-kant-yta);--sg-kant:var(--sg-kant-yta)}
  ${SCOPE} .sg-knapp.sekundar:hover{background:var(--sg-yta-svag)}
  ${SCOPE} .sgber .mening{font-weight:var(--sg-vikt-fet)}
`;
