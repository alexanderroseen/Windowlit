

const SCOPE = ':host([data-design="2"]) .kort[data-lage=styr]';
export const KOL_CSS = `
  @media (hover:hover){${SCOPE} .sg-knapp.sekundar:hover{background:var(--sg-yta-svag)}}
  ${SCOPE} .sgber .mening{font-weight:var(--sg-vikt-fet)}
`;
