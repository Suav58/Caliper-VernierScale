import type { Geometry, Point } from './types.ts';
import { lerp, clamp01 } from './animation.ts';

// ── palette ───────────────────────────────────────────────────────────────────
const C = {
  scale:    '#2c3e6b',
  copy:     '#2c3e6b',
  vernier:  '#7b3f00',
  ray:      '#3a6645',
  compass:  '#b06030',
  parallel: '#4a6080',
  label:    '#1a1a2e',
} as const;

// ── micro-utilities ───────────────────────────────────────────────────────────
function seg(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function setStroke(ctx: CanvasRenderingContext2D, color: string, width: number, dash: number[] = []): void {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash);
}

// ── construction-zone background ──────────────────────────────────────────────
// Soft tint behind the construction area, fades in/out with the build.
export function drawConstructionBg(ctx: CanvasRenderingContext2D, g: Geometry, alpha: number): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha * 0.30;
  ctx.fillStyle = '#d0dff8';
  // Extend tint to H*0.05 even if Q10 sits below that.
  const zoneTop = Math.min(g.Q[10].y - g.tickUp * 2, g.H * 0.05);
  ctx.fillRect(0, zoneTop, g.W, g.zoneBgBottom - zoneTop);
  ctx.restore();
}

// ── main scale ────────────────────────────────────────────────────────────────
// Labels: to the RIGHT of each tick, just above the scale line.
export function drawMainScale(ctx: CanvasRenderingContext2D, g: Geometry, progress: number): void {
  const right = g.originX + 12 * g.unitPx;
  // Extend clip slightly right so the '12' label is never cut off.
  const clipR = lerp(g.originX, right + g.unitPx * 0.5, progress);

  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, clipR, g.H); ctx.clip();

  setStroke(ctx, C.scale, 2.5);
  // Extend segment one unit past '12' so no label hangs over empty space.
  seg(ctx, g.originX, g.scaleY, right + g.unitPx, g.scaleY);

  const fs = Math.max(10, g.unitPx * 0.24);
  ctx.font = `600 ${fs}px 'Source Code Pro', monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.label;

  for (let i = 0; i <= 12; i++) {
    const x = g.originX + i * g.unitPx;
    setStroke(ctx, C.scale, 2);
    seg(ctx, x, g.scaleY, x, g.scaleY - g.tickUp);
    // Label to the right, baseline at the scale line
    ctx.fillText(String(i), x + 3, g.scaleY - 3);
  }
  ctx.restore();
}

// ── copy segment (0–9 at arbitrary y, during rise and construction) ────────────
// tickAlpha: opacity for ticks/labels 1–9 (fades to 0 before construction starts)
// '0' tick and label are always drawn at full alpha.
export function drawCopySegment(
  ctx: CanvasRenderingContext2D,
  g: Geometry,
  y: number,
  tickAlpha: number,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;

  setStroke(ctx, C.copy, 2);
  seg(ctx, g.O.x, y, g.B.x, y);

  const fs = Math.max(9, g.unitPx * 0.22);
  ctx.font = `600 ${fs}px 'Source Code Pro', monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  for (let i = 0; i <= 9; i++) {
    const x = g.originX + i * g.unitPx;
    const ta = i === 0 ? 1 : tickAlpha;
    ctx.globalAlpha = alpha * ta;
    setStroke(ctx, C.copy, i === 0 ? 2.2 : 1.6);
    seg(ctx, x, y, x, y - g.tickUp);
    ctx.fillStyle = C.copy;
    ctx.fillText(String(i), x + 3, y - 3);
  }
  ctx.restore();
}

// ── '0' label (stays on construction baseline after other labels fade) ─────────
export function drawZeroLabel(ctx: CanvasRenderingContext2D, g: Geometry, y: number, alpha: number): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  const fs = Math.max(9, g.unitPx * 0.22);
  ctx.font = `600 ${fs}px 'Source Code Pro', monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.ray;
  ctx.fillText('0', g.O.x + 3, y - 3);
  // Keep the '0' tick visible too
  setStroke(ctx, C.ray, 2.2);
  seg(ctx, g.O.x, y, g.O.x, y - g.tickUp);
  ctx.restore();
}

// ── ray (O → Q10) ─────────────────────────────────────────────────────────────
export function drawRay(ctx: CanvasRenderingContext2D, g: Geometry, progress: number, alpha: number): void {
  const Q10 = g.Q[10];
  ctx.save();
  ctx.globalAlpha = alpha;
  setStroke(ctx, C.ray, 1.8, [6, 4]);
  seg(ctx, g.O.x, g.constructY,
    lerp(g.O.x, Q10.x, progress),
    lerp(g.constructY, Q10.y, progress));
  ctx.setLineDash([]);
  ctx.restore();
}

// ── one arc→tick→label step along a mark array ────────────────────────────────
// points : Q[] (ray) or Bseg[] (right side)
// stepDir: unit vector of the step (rayDir for Q, −rayDir for Bseg)
// i      : mark index (1..10)
// stepT  : progress within this step [0..1]
export function drawMarkStep(
  ctx: CanvasRenderingContext2D,
  g: Geometry,
  points: Point[],
  stepDir: Point,
  i: number,
  stepT: number,
  alpha: number,
  color: string,
): void {
  if (stepT <= 0) return;
  ctx.save();

  const prev = points[i - 1];
  const curr = points[i];

  // Perpendicular to the step direction (for tick orientation)
  const perpX = -stepDir.y;
  const perpY =  stepDir.x;
  const ht = g.tickUp * 0.40;

  // Compass arc (fades out once tick is solid)
  const arcAlpha = clamp01(1 - (stepT - 0.40) / 0.30);
  if (arcAlpha > 0) {
    const sweepCenter = Math.atan2(stepDir.y, stepDir.x);
    const halfSweep   = Math.PI * 0.45;
    ctx.globalAlpha   = alpha * arcAlpha * 0.50;
    setStroke(ctx, C.compass, 1.2);
    ctx.beginPath();
    ctx.arc(prev.x, prev.y, g.rayStep, sweepCenter - halfSweep, sweepCenter + halfSweep);
    ctx.stroke();
  }

  // Tick (small perpendicular stroke centred on the mark)
  const tickA = clamp01((stepT - 0.25) / 0.20);
  if (tickA > 0) {
    ctx.globalAlpha = alpha * tickA;
    ctx.setLineDash([]);
    setStroke(ctx, color, 1.8);
    seg(ctx, curr.x - perpX * ht, curr.y - perpY * ht,
             curr.x + perpX * ht, curr.y + perpY * ht);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(curr.x, curr.y, 2.5, 0, Math.PI * 2); ctx.fill();
  }

  // Label (offset in the perpendicular direction, away from the baseline)
  const labelA = clamp01((stepT - 0.50) / 0.20);
  if (labelA > 0) {
    ctx.globalAlpha = alpha * labelA;
    const fs  = Math.max(9, g.unitPx * 0.21);
    ctx.font  = `600 ${fs}px 'Source Code Pro', monospace`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const off = g.tickUp * 0.85;
    ctx.fillText(String(i), curr.x + perpX * off, curr.y + perpY * off);
  }

  ctx.restore();
}

// ── connector B → Q10 ─────────────────────────────────────────────────────────
export function drawConnector(ctx: CanvasRenderingContext2D, g: Geometry, progress: number, alpha: number): void {
  const Q10 = g.Q[10];
  ctx.save();
  ctx.globalAlpha = alpha;
  setStroke(ctx, C.ray, 2);
  seg(ctx, g.B.x, g.B.y,
    lerp(g.B.x, Q10.x, progress),
    lerp(g.B.y, Q10.y, progress));
  ctx.restore();
}

// ── compass arcs locating P ────────────────────────────────────────────────────
// Arc from O  (radius = connDist, sweeping in connDir toward P)
// Arc from B  (radius = rayDist,  sweeping in −rayDir toward P)
export function drawParaArcs(ctx: CanvasRenderingContext2D, g: Geometry, progress: number, alpha: number): void {
  if (progress <= 0) return;
  ctx.save();
  const sweep = Math.PI * 0.55;

  // Arcs fade out after P dot appears (progress > 0.80).
  const arcFade = clamp01(1 - (progress - 0.80) / 0.20);

  // Clip arcs to the construction zone so they don't bleed into the scale.
  const zoneTop = Math.min(g.Q[10].y - g.tickUp * 2, g.H * 0.05);
  ctx.beginPath();
  ctx.rect(0, zoneTop, g.W, g.zoneBgBottom - zoneTop);
  ctx.clip();

  // Arc from O
  const a1 = clamp01(progress / 0.55) * arcFade;
  if (a1 > 0) {
    ctx.globalAlpha = alpha * a1 * 0.55;
    setStroke(ctx, C.compass, 1.3);
    const ang = Math.atan2(g.connDir.y, g.connDir.x);
    ctx.beginPath();
    ctx.arc(g.O.x, g.O.y, g.connDist, ang - sweep / 2, ang + sweep / 2);
    ctx.stroke();
  }

  // Arc from B
  const a2 = clamp01((progress - 0.30) / 0.70) * arcFade;
  if (a2 > 0) {
    ctx.globalAlpha = alpha * a2 * 0.55;
    setStroke(ctx, C.compass, 1.3);
    const ang = Math.atan2(-g.rayDir.y, -g.rayDir.x);
    ctx.beginPath();
    ctx.arc(g.B.x, g.B.y, g.rayStep * 10, ang - sweep / 2, ang + sweep / 2);
    ctx.stroke();
  }

  // P dot
  const pd = clamp01((progress - 0.80) / 0.20);
  if (pd > 0) {
    ctx.globalAlpha = alpha * pd;
    ctx.fillStyle = C.compass;
    ctx.beginPath(); ctx.arc(g.P.x, g.P.y, 3.5, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

// ── close the parallelogram: B→P and P→O ─────────────────────────────────────
export function drawParaClosing(ctx: CanvasRenderingContext2D, g: Geometry, progress: number, alpha: number): void {
  if (progress <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  setStroke(ctx, C.ray, 1.8, [5, 4]);

  // B → P (right side, reverse-ray direction)
  const p1 = clamp01(progress / 0.55);
  seg(ctx, g.B.x, g.B.y,
    lerp(g.B.x, g.P.x, p1),
    lerp(g.B.y, g.P.y, p1));

  // P → O (bottom side, reverse-connector direction)
  const p2 = clamp01((progress - 0.35) / 0.65);
  seg(ctx, g.P.x, g.P.y,
    lerp(g.P.x, g.O.x, p2),
    lerp(g.P.y, g.O.y, p2));

  ctx.setLineDash([]);
  ctx.restore();
}

// ── 9 parallels: Q[i] → D[i] → Bseg[10−i] ────────────────────────────────────
// Each line is the FULL segment Q[i]→Bseg[10−i], which passes through D[i]
// at baseline parameter t = i/10.  Tick + label appear at D[i] as line passes.
export function drawParallels(
  ctx: CanvasRenderingContext2D,
  g: Geometry,
  progress: number,
  alpha: number,
): void {
  const revealed = progress * 9;
  ctx.save();

  const fs = Math.max(9, g.unitPx * 0.21);
  ctx.font = `600 ${fs}px 'Source Code Pro', monospace`;

  for (let i = 1; i <= 9; i++) {
    const stepT = clamp01(revealed - (i - 1));
    if (stepT <= 0) break;

    const Qi     = g.Q[i];
    const endPt  = g.Bseg[10 - i];
    const Di     = g.D[i];
    const tD     = i / 10;   // t at which line crosses the baseline

    // Animated line Q[i] → Bseg[10−i]
    ctx.globalAlpha = alpha * 0.70;
    setStroke(ctx, C.parallel, 1.4);
    seg(ctx, Qi.x, Qi.y,
      lerp(Qi.x, endPt.x, stepT),
      lerp(Qi.y, endPt.y, stepT));

    // Tick at D[i]: appears as line passes the baseline; points DOWN (Vernier direction).
    const tickT = clamp01((stepT - tD) / 0.12);
    if (tickT > 0) {
      ctx.globalAlpha = alpha * tickT;
      ctx.setLineDash([]);
      setStroke(ctx, C.vernier, 2.2);
      seg(ctx, Di.x, Di.y, Di.x, Di.y + g.tickUp * 0.9);

      // Label: to the right, just below the baseline (same side as the tick).
      const labelT = clamp01((stepT - tD - 0.08) / 0.10);
      if (labelT > 0) {
        ctx.globalAlpha = alpha * labelT;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = C.vernier;
        ctx.fillText(String(i), Di.x + 3, Di.y + fs + 2);
      }
    }
  }

  ctx.setLineDash([]);
  ctx.restore();
}

// ── Vernier scale at arbitrary y (ticks pointing DOWN, labels right + near baseline) ─
export function drawVernierScale(
  ctx: CanvasRenderingContext2D,
  g: Geometry,
  y: number,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;

  setStroke(ctx, C.vernier, 2.5);
  seg(ctx, g.D[0].x, y, g.D[10].x, y);

  const fs = Math.max(9, g.unitPx * 0.21);
  ctx.font = `600 ${fs}px 'Source Code Pro', monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.vernier;

  for (let i = 0; i <= 10; i++) {
    const x = g.D[i].x;
    setStroke(ctx, C.vernier, i === 0 || i === 10 ? 2.2 : 1.5);
    seg(ctx, x, y, x, y + g.tickUp);
    // Label to the right, just below the baseline (not below the tick end)
    ctx.fillText(String(i), x + 3, y + fs + 2);
  }

  ctx.restore();
}
