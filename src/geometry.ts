import type { Geometry, Point } from './types.ts';

export function computeGeometry(W: number, H: number): Geometry {
  // ── main scale ─────────────────────────────────────────────────────────────
  const originX = W * 0.04;
  const unitPx  = (W * 0.96) / 13;   // mark 13 lands at the right edge
  const spanPx  = 9 * unitPx;
  const scaleY  = H * 0.85;
  const tickUp  = Math.max(10, unitPx * 0.14);

  // ── construction baseline ──────────────────────────────────────────────────
  // constructY is the median of Q10.y and P.y:  constructY = (Q10.y + P.y) / 2.
  // With Q10.y = 0.10 H and P.y ≈ 0.78 H the baseline sits at 0.44 H —
  // just entered from the zone bottom (0.79 H), keeping P within the zone.
  const constructY = H * 0.44;
  const O: Point = { x: originX,          y: constructY };
  const B: Point = { x: originX + spanPx, y: constructY };

  // ── Q10: apex of the construction triangle ─────────────────────────────────
  // Near the viewport top so the ray sweeps most of the screen height.
  // P = O + (B − Q10) → P.y = 2·constructY − Q10.y = 0.78 H (within zone).
  const Q10: Point = {
    x: originX + 0.30 * spanPx,
    y: H * 0.10,
  };

  // ── ray O → Q10 ───────────────────────────────────────────────────────────
  const rayDist = Math.hypot(Q10.x - O.x, Q10.y - O.y);
  const rayStep = rayDist / 10;
  const rayDir: Point = {
    x: (Q10.x - O.x) / rayDist,
    y: (Q10.y - O.y) / rayDist,
  };

  // Q[0..10] – equal steps along the ray
  const Q: Point[] = Array.from({ length: 11 }, (_, i) => ({
    x: O.x + i * rayStep * rayDir.x,
    y: O.y + i * rayStep * rayDir.y,
  }));

  // ── P: fourth parallelogram vertex (BELOW the baseline) ───────────────────
  // P = O + (B − Q10).  Verified: B→P ∥ O→Q10, O→P ∥ Q10→B.
  const P: Point = {
    x: O.x + B.x - Q10.x,   // = O.x + 0.70 × spanPx
    y: O.y + B.y - Q10.y,   // = 2×constructY − Q10.y  (> constructY)
  };

  // ── Bseg[0..10]: right side B → P (reverse-ray direction) ─────────────────
  // Bseg[i] = B − i × rayStep × rayDir.
  // Key identity: the parallel through Q[i] in direction (Q10→B)
  // terminates exactly at Bseg[10−i], passing through D[i] at the baseline.
  const Bseg: Point[] = Array.from({ length: 11 }, (_, i) => ({
    x: B.x - i * rayStep * rayDir.x,
    y: B.y - i * rayStep * rayDir.y,
  }));

  // ── connector Q10 → B ─────────────────────────────────────────────────────
  const connDist = Math.hypot(B.x - Q10.x, B.y - Q10.y);
  const connDir: Point = {
    x: (B.x - Q10.x) / connDist,
    y: (B.y - Q10.y) / connDist,
  };

  // ── Vernier division points on O–B ────────────────────────────────────────
  const D: Point[] = Array.from({ length: 11 }, (_, i) => ({
    x: O.x + (i / 10) * spanPx,
    y: constructY,
  }));

  // ── landed Vernier: very tight gap below main scale ────────────────────────
  const vernierY = scaleY + H / 120;

  // ── construction zone background: explicit bottom H/50 above scale labels ──
  const labelH = Math.max(10, unitPx * 0.24);
  const zoneBgBottom = scaleY - tickUp - labelH - H / 50;

  return {
    W, H,
    scaleY, originX, unitPx, spanPx, tickUp,
    constructY, O, B,
    Q, P, Bseg,
    rayStep, rayDir,
    connDir, connDist,
    D,
    vernierY,
    zoneBgBottom,
  };
}
