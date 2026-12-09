const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Dhaka',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Today's calendar date in Dhaka as YYYY-MM-DD. */
export const dhakaToday = () => dayFormat.format(new Date());

/** Adds (or subtracts) whole days to a YYYY-MM-DD string. */
export function shiftDay(day, amount) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export const monthStart = (day) => `${day.slice(0, 7)}-01`;

/** Quick ranges used by the date filters. Each returns [from, to] ('' = open ended). */
export const DATE_PRESETS = [
  { id: 'today', label: 'Today', range: () => [dhakaToday(), dhakaToday()] },
  {
    id: 'yesterday',
    label: 'Yesterday',
    range: () => {
      const day = shiftDay(dhakaToday(), -1);
      return [day, day];
    },
  },
  { id: '7d', label: 'Last 7 days', range: () => [shiftDay(dhakaToday(), -6), dhakaToday()] },
  { id: 'month', label: 'This month', range: () => [monthStart(dhakaToday()), dhakaToday()] },
  { id: 'all', label: 'All time', range: () => ['', ''] },
];