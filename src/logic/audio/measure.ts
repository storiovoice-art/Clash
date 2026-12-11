// Messungen an gerenderten Puffern: Spitzenpegel, übersteuerte Samples, Klick-Sprünge, NaN und die
// Schleifennaht. Dieselben Messungen laufen in den Tests und (für die Diagnose) im Spiel.

export interface Measurement {
  peak: number;
  peakDb: number;
  /** Samples mit |x| ≥ 1 */
  clipped: number;
  /** Sprünge zwischen benachbarten Samples über der Klick-Schwelle */
  clicks: number;
  maxJump: number;
  nan: number;
  /** Sprung an der Schleifennaht (letztes → erstes Sample) */
  seamJump: number;
  /** Pegelsprung an der Naht: RMS der 10 ms vor und nach der Naht in dB */
  seamDb: number;
  rms: number;
}

/** Ab diesem Sprung zwischen zwei Samples (bei einer Spitze von höchstens −6 dBFS) gilt es als Klick. */
export const CLICK_JUMP = 0.2;

export function toDb(x: number): number {
  return 20 * Math.log10(Math.max(1e-9, x));
}

function rmsOf(d: Float32Array, from: number, n: number): number {
  let s = 0;
  for (let i = 0; i < n; i++) {
    const x = d[(from + i + d.length) % d.length];
    s += x * x;
  }
  return Math.sqrt(s / n);
}

export function measure(ch: Float32Array[], sr: number, jump = CLICK_JUMP): Measurement {
  let peak = 0;
  let clipped = 0;
  let clicks = 0;
  let maxJump = 0;
  let nan = 0;
  let sq = 0;
  let count = 0;
  let seamJump = 0;
  let seamDb = 0;
  for (const d of ch) {
    let prev = d[0] ?? 0;
    for (let i = 0; i < d.length; i++) {
      const x = d[i];
      if (!Number.isFinite(x)) {
        nan++;
        continue;
      }
      const a = Math.abs(x);
      if (a > peak) peak = a;
      if (a >= 1) clipped++;
      const j = Math.abs(x - prev);
      if (j > maxJump) maxJump = j;
      if (j > jump) clicks++;
      prev = x;
      sq += x * x;
      count++;
    }
    if (d.length > 1) {
      seamJump = Math.max(seamJump, Math.abs(d[0] - d[d.length - 1]));
      const n = Math.max(1, Math.round(sr * 0.01));
      const before = rmsOf(d, d.length - n, n);
      const after = rmsOf(d, 0, n);
      seamDb = Math.max(seamDb, Math.abs(toDb(after + 1e-6) - toDb(before + 1e-6)));
    }
  }
  return { peak, peakDb: toDb(peak), clipped, clicks, maxJump, nan, seamJump, seamDb, rms: Math.sqrt(sq / Math.max(1, count)) };
}

/** Speicherbedarf von Float32-Puffern in Bytes. */
export function bytesOf(ch: Float32Array[]): number {
  return ch.reduce((s, d) => s + d.byteLength, 0);
}
