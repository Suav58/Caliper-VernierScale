export function quadInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}

export function quadOut(t: number): number {
  return t * (2 - t);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function clamp01(t: number): number {
  return clamp(t, 0, 1);
}

export class StageClock {
  constructor(
    private readonly startMs: number,
    private readonly durationMs: number,
    private readonly ease: (t: number) => number = quadInOut,
  ) {}

  raw(now: number): number {
    return clamp01((now - this.startMs) / this.durationMs);
  }

  progress(now: number): number {
    return this.ease(this.raw(now));
  }

  done(now: number): boolean {
    return now >= this.startMs + this.durationMs;
  }
}
