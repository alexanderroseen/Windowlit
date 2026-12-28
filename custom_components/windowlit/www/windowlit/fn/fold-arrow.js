/* The arrow of every row that opens, the same everywhere: to the right, down when there is more to see and up when it is open.
   The whole row is what is pressed. The rules weigh little and come first, so that a page can still set its own height and size of text. */
const SHAPE = "content:\"\";flex:none;box-sizing:border-box;width:.7rem;height:.7rem;border:solid var(--sg-text,currentColor);border-width:0 .15rem .15rem 0";
export const FOLD_ARROW = `
  details>summary{display:flex;align-items:center;gap:10px;min-height:44px;box-sizing:border-box;cursor:pointer;list-style:none;overflow-wrap:anywhere}
  details>summary::-webkit-details-marker{display:none}
  details>summary::after{${SHAPE};margin:-.35rem .4rem 0 auto;transform:rotate(45deg)}
  details>summary:has(>small:last-child)::after{margin-inline-start:0}
  details[open]>summary::after{margin-top:.35rem;transform:rotate(-135deg)}
  :is(.sgfall,.ovvik)::after{${SHAPE};margin-top:-.35rem;transform:rotate(45deg)}
  .ovvik::after{margin-inline-start:.6rem}
  :is(.sgfall,.ovvik)[aria-expanded=true]::after{margin-top:.35rem;transform:rotate(-135deg)}
  @media (forced-colors:active){details>summary::after,:is(.sgfall,.ovvik)::after{border-color:ButtonText}}
`;
