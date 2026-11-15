import 'server-only';

import { createDecipheriv } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { END, START, addDays, isTimed } from './crownDay.js';

// The Crown Protocol book, one encrypted file per calendar month:
// data/crown/YYYY-MM.bin = 12-byte IV | 16-byte GCM tag | AES-256-GCM(gzip(JSON)).
// The repo is public, so only ciphertext is committed; CROWN_DATA_KEY (64 hex)
// lives in the environment. Only call this for unlocked visitors — whatever it
// returns is rendered into the page.

const DIR = path.join(process.cwd(), 'data', 'crown');
const months = new Map(); // ym -> decrypted month object (warm-instance cache)

export function crownConfigured() {
  return /^[0-9a-f]{64}$/i.test(process.env.CROWN_DATA_KEY || '');
}

async function loadMonth(ym) {
  if (!/^\d{4}-\d{2}$/.test(ym)) throw new Error('bad month');
  if (months.has(ym)) return months.get(ym);
  if (!crownConfigured()) throw new Error('CROWN_DATA_KEY is not set');

  const buf = await readFile(path.join(DIR, `${ym}.bin`));
  const key = Buffer.from(process.env.CROWN_DATA_KEY, 'hex');
  const decipher = createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12));
  decipher.setAuthTag(buf.subarray(12, 28));
  const plain = Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]);
  const data = JSON.parse(gunzipSync(plain).toString('utf8'));
  months.set(ym, data);
  return data;
}

export async function getDay(iso) {
  if (iso < START || iso > END) return null;
  const month = await loadMonth(iso.slice(0, 7));
  return month[iso] || null;
}

/**
 * The day plus the two edges the live clock needs: the previous day's last
 * timed row (the overnight block before today's first row) and the next
 * day's first timed row (where today's last block ends). Those only touch a
 * second month file on the first or last day of a month.
 */
export async function getDayWithEdges(iso) {
  const day = await getDay(iso);
  if (!day) return null;
  const [prev, next] = await Promise.all([getDay(addDays(iso, -1)), getDay(addDays(iso, 1))]);
  const prevTimed = prev ? prev.rows.filter((r) => isTimed(r.t)) : [];
  const nextTimed = next ? next.rows.filter((r) => isTimed(r.t)) : [];
  return {
    day,
    prevLast: prevTimed.length ? prevTimed[prevTimed.length - 1] : null,
    nextWake: nextTimed.length ? nextTimed[0].t : null,
  };
}
