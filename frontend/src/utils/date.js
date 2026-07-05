// Backend stores naive UTC timestamps (datetime.utcnow(), no tz marker).
// Treat any timestamp without a timezone as UTC, then format in the user's local zone.

export function parseUTC(d) {
  if (!d) return null;
  if (d instanceof Date) return isNaN(d) ? null : d;
  let s = String(d);
  const hasTz = /([zZ])|([+-]\d{2}:?\d{2})$/.test(s);
  if (!hasTz) {
    s = s.replace(" ", "T") + "Z";
  }
  const date = new Date(s);
  return isNaN(date) ? null : date;
}

// dd/mm/yyyy (local time)
export function fmtDate(d, fallback = "—") {
  const date = parseUTC(d);
  if (!date) return fallback;
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${date.getFullYear()}`;
}

// dd/mm/yyyy, HH:MM (local time, 24h)
export function fmtDateTime(d, fallback = "") {
  const date = parseUTC(d);
  if (!date) return fallback;
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${date.getFullYear()}, ${hh}:${min}`;
}
