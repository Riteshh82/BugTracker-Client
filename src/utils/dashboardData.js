// Normalize dashboard analytics into chart-ready series.
// The API returns sparse aggregates ([{ _id, count }]); charts need every
// category present (zero-filled) or a sparse project looks "broken".

export function seriesFromAggregate(rows, categories, colors = {}) {
  const counts = new Map();
  for (const row of rows || []) {
    const name = row?._id == null || row._id === '' ? 'Unknown' : String(row._id);
    counts.set(name, (counts.get(name) || 0) + (Number(row?.count) || 0));
  }
  const ordered = [...categories];
  for (const name of counts.keys()) {
    if (!ordered.includes(name)) ordered.push(name);
  }
  return ordered.map((name) => ({
    name,
    value: counts.get(name) || 0,
    count: counts.get(name) || 0,
    fill: colors[name] || '#52525b',
  }));
}

/** Only non-zero slices, for pie charts (zero slices render as nothing). */
export function pieSeries(rows, categories, colors = {}) {
  return seriesFromAggregate(rows, categories, colors).filter((d) => d.value > 0);
}

/** Fill the last `days` calendar days with zeros so the trend line is honest. */
export function bugsOverTimeSeries(rows, days = 30, today = new Date()) {
  const counts = new Map((rows || []).map((r) => [String(r?._id), Number(r?.count) || 0]));
  const out = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const key = [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0'),
    ].join('-');
    out.push({
      date: key.slice(5),
      fullDate: key,
      count: counts.get(key) || 0,
    });
  }
  return out;
}

export function hasChartData(series) {
  return (series || []).some((d) => (d.value ?? d.count ?? 0) > 0);
}
