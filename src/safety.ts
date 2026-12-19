/** Largest allowed drop in record count between two runs, as a fraction. */
export const MAX_DROP = 0.05;

export type SafetyVerdict = { ok: true } | { ok: false; reason: string };

/**
 * Decide whether a fresh result may replace the committed file.
 * A source that suddenly shrinks is far more likely broken than changed overnight,
 * so the last valid data is kept and the run fails loudly instead.
 */
export function checkRecordCount(previous: number | undefined, next: number): SafetyVerdict {
  if (next === 0) return { ok: false, reason: 'source returned no records' };
  if (previous === undefined || previous === 0) return { ok: true };
  const drop = (previous - next) / previous;
  if (drop > MAX_DROP) {
    return {
      ok: false,
      reason: `record count dropped ${(drop * 100).toFixed(1)}% (${previous} -> ${next}), more than ${MAX_DROP * 100}%`,
    };
  }
  return { ok: true };
}
