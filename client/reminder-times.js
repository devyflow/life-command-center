const formatters = new Map();

export function validZone(zone) {
  if (typeof zone !== 'string' || zone.length > 80) return false;
  try { formatter(zone); return true; } catch { return false; }
}

function formatter(zone) {
  if (!formatters.has(zone)) {
    if (formatters.size >= 100) formatters.clear();
    formatters.set(zone, new Intl.DateTimeFormat('en-CA', {
      timeZone:zone, hourCycle:'h23', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit',
    }));
  }
  return formatters.get(zone);
}

export function wallTime(date, time, zone) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return NaN;
  const expected = Date.parse(`${date}T${time}:00Z`);
  if (!Number.isFinite(expected) || new Date(expected).toISOString().slice(0,16) !== `${date}T${time}`) return NaN;
  if (!zone) return new Date(`${date}T${time}:00`).getTime();
  if (!validZone(zone)) return NaN;
  const format = formatter(zone);
  const localValue = instant => {
    const parts = Object.fromEntries(format.formatToParts(instant).map(({type,value})=>[type,value]));
    return Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:00Z`);
  };
  // Check the offsets on both sides of a timezone transition.
  const matching = [-86400_000, 0, 86400_000].map(shift => {
    const sample = expected + shift;
    return expected - (localValue(sample) - sample);
  }).filter(result => localValue(result) === expected);
  return matching.length ? Math.min(...matching) : NaN;
}

export function reminderEntries(state, zone, now = Date.now()) {
  const lead = Math.min(60, Math.max(1, Number(state?.preferences?.reminderLead) || 10)) * 60000;
  const entries = [];
  for (const task of state?.tasks || []) {
    if (!state.preferences?.reminders || task.progress >= 100) continue;
    const startAt = wallTime(task.date, task.start, task.timeZone || zone);
    if (!Number.isFinite(startAt)) continue;
    const snooze = state.preferences.snoozed?.[task.id];
    const until = typeof snooze === 'object' && snooze !== null
      ? (snooze.schedule === `${task.date}:${task.start}` ? snooze.until : null) : snooze;
    const snoozedAt = Date.parse(until);
    const at = Number.isFinite(snoozedAt) ? snoozedAt : startAt - lead;
    entries.push({
      key: Number.isFinite(snoozedAt) ? `task:${task.id}:snooze:${until}` : `task:${task.id}:${task.date}:${task.start}`,
      at, until: Math.max(startAt, at) + 30 * 60000, startAt, taskId:task.id, task,
    });
  }
  for (const note of state?.boardNotes || []) {
    if (note.archived || !note.notifyAt) continue;
    const at = Date.parse(note.notifyAt);
    if (Number.isFinite(at)) entries.push({ key:`board:${note.id}:${note.notifyAt}`, at, until:at+30*60000, note });
  }
  return entries.filter(entry => entry.until >= now).sort((a,b)=>a.at-b.at);
}
