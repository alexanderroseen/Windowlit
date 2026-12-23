const hourOf = (v, std) => { const h = v === "" || v == null ? NaN : Number(v); return Number.isInteger(h) && h >= 0 && h < 24 ? h : std; };
export const inNight = (d, start, stop, end = 6) => {
  const from = hourOf(start, 22), to = hourOf(stop, end), h = d.getHours();
  return from <= to ? h >= from && h < to : h >= from || h < to;
};
