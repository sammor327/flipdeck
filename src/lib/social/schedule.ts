// Pure date/scheduling helpers for the social runner — separate from run.ts
// (which executes on import, like the worker entry point) so they stay testable.

/** Local-time "yyyy-mm-dd" stamp used for filenames and the posted-today guard. */
export function localDateStamp(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * ms until the next occurrence of "HH:MM" local time — today if still ahead,
 * else tomorrow. Malformed input falls back to 09:00 rather than throwing:
 * a bad SOCIAL_POST_TIME should degrade to a sane cadence, not kill the loop.
 */
export function msUntil(postTime: string, now: Date): number {
  const m = postTime.match(/^(\d{1,2}):(\d{2})$/);
  let [hh, mm] = m ? [Number(m[1]), Number(m[2])] : [9, 0];
  if (hh > 23 || mm > 59) [hh, mm] = [9, 0];
  const next = new Date(now);
  next.setHours(hh, mm, 0, 0);
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
  return next.getTime() - now.getTime();
}
