// Puts appointments that happen at the same time side by side.
// Returns each one with its lane number and how many lanes its group needs.
export function placeInLanes(appointments) {
  const sorted = [...appointments].sort((a, b) => a.start_time.localeCompare(b.start_time));
  const placed = [];
  let group = [];
  let groupEnd = '';

  const closeGroup = () => {
    const lanes = Math.max(0, ...group.map((item) => item.lane + 1));
    placed.push(...group.map((item) => ({ ...item, lanes })));
    group = [];
    groupEnd = '';
  };

  for (const appointment of sorted) {
    if (group.length && appointment.start_time >= groupEnd) closeGroup();
    const busy = new Set(group.filter((item) => item.appointment.end_time > appointment.start_time).map((item) => item.lane));
    let lane = 0;
    while (busy.has(lane)) lane += 1;
    group.push({ appointment, lane });
    if (appointment.end_time > groupEnd) groupEnd = appointment.end_time;
  }
  closeGroup();
  return placed;
}
