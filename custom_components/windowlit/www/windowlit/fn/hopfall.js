// Fliken Koll som hopfällbara avsnitt (ägaren 2026-12-14): varje rad visar bara sin sammanfattning, resten öppnas med pilen.
// Gäller alla rader med en sammanfattning (.ovt); öppna avsnitt minns skärmen.
import { styleEl } from "../oversikt.js";
const LS = "sg_koll_oppna";
const CSS = `
  .sgfall{display:none}
  .kort[data-lage=koll] .ovrad .sgfall{display:inline-grid;place-items:center;flex:none;width:44px;height:44px;margin:0 -10px 0 -8px;padding:0;border:0;background:transparent;font-size:var(--sg-fs);color:var(--sg-text-2);cursor:pointer}
  .kort[data-lage=koll] .ovrad.sgkan .sghuv{cursor:pointer}
  .kort[data-lage=koll] .ovrad.sgkan .sghuv>.ovt{flex:1 1 0;min-width:0}
  .kort[data-lage=koll] .ovrad.sgkan:not(.sgoppen) .sgdel{display:none!important}
  .kort[data-lage=koll] .ovrad.sgkan.sgoppen .sghuv>.ovt{flex-basis:calc(100% - 100px)}
`;
const read = () => { try { const x = JSON.parse(localStorage.getItem(LS) || "{}"); for (const [a, b] of Object.entries({ arstid: "season", glom: "forget", godnatt: "goodnight", rensa: "clear", ritare: "designer", sol: "sun" })) if (a in x) x[b] ??= x[a]; return Array.isArray(x) ? {} : x; } catch (e) { return {}; } };

export function collapse(rotation, text) {
  if (rotation.__sgfall) return;   // raderna flyttas mellan remsan och sidopanelen: hela kortet bevakas
  rotation.__sgfall = true; rotation.appendChild(styleEl(CSS));
  const choice = read();
  // huvudet är raden själv eller dess .ovinne: den som har sammanfattningen (.ovt) direkt under sig
  const main = (rad) => [rad, ...rad.querySelectorAll(":scope>.ovinne")].find((x) => x.querySelector(":scope>.ovt"));
  // inget eget val: öppet när raden har något viktigt (varningar göms aldrig av sig självt)
  const desired = (rad) => choice[rad.dataset.fn] ?? rad.matches(".varn,.brattom");
  const lists = (rad) => { for (const d of rad.querySelectorAll("details.ovlista")) if (!d.dataset.sgoppnad) { d.dataset.sgoppnad = "1"; d.open = true; } };   // en nivå att öppna, inte två
  const assign = (rad, b) => {
    const o = !!desired(rad);
    if (o) lists(rad);
    if (b.getAttribute("aria-expanded") === String(o)) return;
    rad.classList.toggle("sgoppen", o); b.setAttribute("aria-expanded", String(o)); b.textContent = o ? "▾" : "▸";
    const t = b.parentElement.querySelector(":scope>.ovt"), nameLabel = ((t.querySelector("b") || t).textContent || "").trim().slice(0, 60);
    b.setAttribute("aria-label", `${text(o ? "Visa mindre" : "Visa mer")}: ${nameLabel}`);
  };
  const toggle = (rad, b) => {
    choice[rad.dataset.fn] = !rad.classList.contains("sgoppen"); assign(rad, b);
    try { localStorage.setItem(LS, JSON.stringify(choice)); } catch (e) {}
  };
  const arrange = () => {
    for (const rad of rotation.querySelectorAll(".ovrad[data-fn]")) {
      const H = main(rad); if (!H) continue;
      const t = H.querySelector(":scope>.ovt"), base = ".ovi,.ovt,.sgfall,.ovstatus,style,svg";
      const parts = [...H.children, ...(H === rad ? [] : rad.children), ...t.querySelectorAll(".ovk")].filter((c) => c !== H && !c.matches(base));
      for (const c of parts) if (!c.classList.contains("sgdel")) c.classList.add("sgdel");
      let b = H.querySelector(":scope>.sgfall");
      rad.classList.toggle("sgkan", !!parts.length);
      if (!parts.length) { if (b) b.remove(); continue; }
      if (!H.classList.contains("sghuv")) H.classList.add("sghuv");
      if (!b) { b = document.createElement("button"); b.type = "button"; b.className = "sgfall"; H.prepend(b); }
      assign(rad, b);
      if (!H.dataset.sgfall) {
        H.dataset.sgfall = "1";   // hela rubrikraden är tryckytan
        H.addEventListener("click", (e) => {
          const k = H.querySelector(":scope>.sgfall"), c = e.target.closest("button,a,input,select,summary,li,.sgdel");
          if (k && k.offsetParent && (c === k || !c || !H.contains(c))) { e.stopPropagation(); toggle(rad, k); }
        });
      }
    }
  };
  let waiting = 0;
  new MutationObserver(() => { waiting ||= requestAnimationFrame(() => { waiting = 0; arrange(); }); }).observe(rotation, { childList: true, subtree: true });
  arrange();
}

// Lagerpanelen ritas om vid varje val: den tryckta raden står kvar där den stod. Anropas före omritningen, svaret efter.
export function holdMode(el, focus) {
  let roller = el; while (roller && !(roller.scrollHeight > roller.clientHeight && /auto|scroll/.test(getComputedStyle(roller).overflowY))) roller = roller.parentElement;
  const sel = focus ? `[data-lager="${focus}"],[data-grund="${focus}"],[data-start="${focus}"]` : null, before = roller && sel && el.querySelector(sel);
  const y0 = before ? before.getBoundingClientRect().top : 0, s0 = roller ? roller.scrollTop : 0;
  return () => {
    const b = sel && el.querySelector(sel); if (b) b.focus({ preventScroll: true });
    if (roller) { roller.scrollTop = s0; if (b && before) roller.scrollTop += b.getBoundingClientRect().top - y0; }
  };
}
