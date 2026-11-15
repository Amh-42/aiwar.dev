// The Crown Protocol — pure date and time maths shared by the server page and
// the live client sheet. No schedule data lives here; that is encrypted in
// data/crown/ and decrypted by lib/crown.js.
//
// Everything runs on Addis Ababa wall-clock (UTC+3, no DST) wherever the page
// is opened.

export const START = '2026-11-15'; // Day 1
export const TOTAL = 1826;
const DAY_MS = 86400000;
const ADDIS_OFFSET_MS = 3 * 3600000;

export const pad = (n) => String(n).padStart(2, '0');

const utc = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const isoOf = (ms) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (iso, n) => isoOf(utc(iso) + n * DAY_MS);
export const END = addDays(START, TOTAL - 1); // 2031-11-14
export const dayNumber = (iso) => Math.round((utc(iso) - utc(START)) / DAY_MS) + 1;

export function isIsoDate(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && isoOf(utc(s)) === s;
}

export const clampDate = (iso) => (iso < START ? START : iso > END ? END : iso);

/** Addis wall clock now: the civil date and fractional minutes since midnight. */
export function addisNow(at = Date.now()) {
  const d = new Date(at + ADDIS_OFFSET_MS);
  const min = d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60;
  return { iso: d.toISOString().slice(0, 10), min, clock: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}` };
}

export const isTimed = (t) => /^\d{2}:\d{2}$/.test(t);
export const toMin = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
export const hhmm = (m) => {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`;
};

export function fmtDur(mins) {
  mins = Math.round(mins);
  if (mins <= 0) return '0m';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

// Row kind -> sheet tone (the CSS colour family) and icon (lib/idealDayIcons.js).
export const KINDS = {
  pray: { tone: 'pray', icon: 'mosque' },
  startup: { tone: 'deep', icon: 'heartPulse' },
  work: { tone: 'work', icon: 'notebook' },
  body: { tone: 'work', icon: 'barbell' },
  mind: { tone: 'work', icon: 'bookOpen' },
  home: { tone: 'rest', icon: 'sealCheck' },
  food: { tone: 'rest', icon: 'forkKnife' },
  rest: { tone: 'rest', icon: 'moonStars' },
};

export function decorate(row) {
  const k = KINDS[row.k] || KINDS.rest;
  return { ...row, tone: k.tone, icon: /SLEEP|LIGHTS OUT|SHUTDOWN/.test(row.b) ? 'bed' : k.icon };
}

/**
 * Split a day's rows into markers (non-time labels like NOW, ALL DAY, AFTER —
 * shown on top) and timed blocks. A block runs from its own time to the next
 * row's; the last one runs to the next day's first row (sleep), so its end is
 * past 1440.
 */
export function buildBlocks(rows, nextWake) {
  const markers = rows.filter((r) => !isTimed(r.t)).map(decorate);
  const timed = rows.filter((r) => isTimed(r.t));
  const blocks = timed.map((r, i) => {
    const s = toMin(r.t);
    let e = i + 1 < timed.length ? toMin(timed[i + 1].t) : toMin(nextWake || timed[0].t) + 1440;
    if (e <= s) e += 1440;
    return { ...decorate(r), i, s, e, mins: e - s };
  });
  return { markers, blocks };
}

/**
 * Where `min` (minutes since Addis midnight) falls on the day. Before the
 * first row it is still last night's block (prevLast, carried over from
 * yesterday). Returns the active block (or null), what is next, progress and
 * minutes left.
 */
export function locate(blocks, prevLast, min) {
  if (!blocks.length) return { active: null, next: null, progress: 0, left: 0 };
  const first = blocks[0];
  let active = null;
  let next = null;

  if (min < first.s) {
    next = first;
    if (prevLast) {
      const s = toMin(prevLast.t) - 1440;
      active = { ...decorate(prevLast), i: -1, s, e: first.s, mins: first.s - s, overnight: true };
    }
  } else {
    const i = blocks.findIndex((b) => min >= b.s && min < b.e);
    if (i >= 0) {
      active = blocks[i];
      next = blocks[i + 1] || null;
    }
  }

  const progress = active ? Math.min(1, Math.max(0, (min - active.s) / active.mins)) : 0;
  const left = active ? Math.max(0, Math.ceil(active.e - min)) : next ? Math.max(0, Math.ceil(next.s - min)) : 0;
  return { active, next, progress, left };
}
