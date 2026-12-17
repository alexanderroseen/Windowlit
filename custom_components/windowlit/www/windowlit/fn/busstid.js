// bussraden: minuter bara inom en timme, sedan klockslag – "om 412 min" säger ingenting
export function whenText(min, time, now = new Date()) {
  if (min < 60) return `om ${min} min`;
  const k = time.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
  return time.toDateString() === now.toDateString() ? `kl ${k}` : `i morgon ${k}`;
}
