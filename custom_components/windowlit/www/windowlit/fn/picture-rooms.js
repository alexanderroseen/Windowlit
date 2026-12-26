/** The rooms of a saved picture. Those it does not show come last, as { id, nameLabel, light, elsewhere: true }: without a place nothing can be drawn or tapped there.
    A picture from before this was known has every room. The view is fitted to the ground floor, so a floor that begins above the picture belongs to a storey that was cut away. */
export function roomsOf(d) {
  const bare = (r) => ({ id: r.id, nameLabel: r.nameLabel, light: r.light || [], elsewhere: true }), list = d.room || [];
  if (Array.isArray(d.elsewhere)) return d.elsewhere.length ? [...list, ...d.elsewhere.map(bare)] : list;
  const above = d.fitted ? list.filter((r) => Array.isArray(r.area) && r.area.some((q) => q[1] < 0)) : [];
  return above.length && above.length < list.length ? [...list.filter((r) => !above.includes(r)), ...above.map(bare)] : list;
}
