import type { Geometry, Camera } from './types.ts';
import { StageClock, quadInOut, quadOut, lerp, clamp01 } from './animation.ts';
import {
  drawConstructionBg,
  drawMainScale,
  drawCopySegment,
  drawRay,
  drawMarkStep,
  drawConnector,
  drawParaArcs,
  drawParaClosing,
  drawParallels,
  drawVernierScale,
  drawZeroLabel,
} from './drawing.ts';

// ── stage durations (ms) — tuned by user ──────────────────────────────────────
const D = {
  drawMainScale:          2500,
  pauseAfterMain:          500,
  riseConstructSegment:   1800,
  fadeConstructTicks:     1100,
  drawRay:                1500,
  drawRayMarks:           4000,
  drawConnector:          1200,
  zoomAndFly:             1500,
  drawParaArcs:           1100,
  closeParallelogram:      800,
  drawRightSideMarks:     2400,
  drawParallels:          2200,
  pauseBeforeFade:         300,
  fadeConstruction:       1100,
  pauseAfterFade:          400,
  landVernier:            2200,
};

export class AnimationManager {
  private clocks = new Map<string, StageClock>();

  constructor(private readonly g: Geometry) {}

  reset(nowMs: number): void {
    this.clocks.clear();
    let t = nowMs;
    const add = (key: string, dur: number) => {
      this.clocks.set(key, new StageClock(t, dur));
      t += dur;
    };
    add('drawMainScale',         D.drawMainScale);
    add('pauseAfterMain',        D.pauseAfterMain);
    add('riseConstructSegment',  D.riseConstructSegment);
    add('fadeConstructTicks',    D.fadeConstructTicks);
    add('drawRay',               D.drawRay);
    add('drawRayMarks',          D.drawRayMarks);
    add('drawConnector',         D.drawConnector);
    add('zoomAndFly',            D.zoomAndFly);
    add('drawParaArcs',          D.drawParaArcs);
    add('closeParallelogram',    D.closeParallelogram);
    add('drawRightSideMarks',    D.drawRightSideMarks);
    add('drawParallels',         D.drawParallels);
    add('pauseBeforeFade',       D.pauseBeforeFade);
    add('fadeConstruction',      D.fadeConstruction);
    add('pauseAfterFade',        D.pauseAfterFade);
    add('landVernier',           D.landVernier);
  }

  // ── camera: ONLY the construction zone zooms ──────────────────────────────
  // Main scale is drawn separately at 1:1 (see main.ts).
  // Zoom centred on Q10 so the ray apex stays at its original screen position.
  camera(now: number): Camera {
    const g    = this.g;
    const Q10  = g.Q[10];

    const zoomScale = 0.80;
    const tx = Q10.x * (1 - zoomScale);
    const ty = Q10.y * (1 - zoomScale);

    const flying = this.done(now, 'zoomAndFly');
    const landed = this.done(now, 'landVernier');

    let t: number;
    if (landed) {
      t = 0;
    } else if (flying) {
      t = 1 - quadOut(this.p(now, 'landVernier'));
    } else {
      t = quadInOut(this.p(now, 'zoomAndFly'));
    }

    return {
      scale: lerp(1, zoomScale, t),
      tx:    lerp(0, tx, t),
      ty:    lerp(0, ty, t),
    };
  }

  // ── Layer A: background tint (no zoom, drawn first) ───────────────────────
  drawBackground(ctx: CanvasRenderingContext2D, now: number): void {
    if (!this.done(now, 'pauseAfterMain')) return;

    // Fade in with copy rise, stay during construction, fade out with construction
    const riseA = quadOut(this.p(now, 'riseConstructSegment'));
    const fadeA = this.done(now, 'fadeConstruction')
      ? 1 - quadOut(this.p(now, 'fadeConstruction'))
      : 1;
    const alpha = riseA * fadeA;

    drawConstructionBg(ctx, this.g, alpha);
  }

  // ── Layer B: construction elements (zoomed) ────────────────────────────────
  drawConstruction(ctx: CanvasRenderingContext2D, now: number): void {
    const g    = this.g;
    const p    = (k: string) => this.p(now, k);
    const done = (k: string) => this.done(now, k);

    if (!done('pauseAfterMain')) return;

    // ── copy segment ──────────────────────────────────────────────────────────
    const riseT    = quadInOut(p('riseConstructSegment'));
    const copyY    = lerp(g.scaleY, g.constructY, riseT);
    const tickAlpha = done('fadeConstructTicks')
      ? 0
      : done('riseConstructSegment') ? 1 - quadOut(p('fadeConstructTicks')) : 1;
    const copyAlpha = done('riseConstructSegment')
      ? (done('fadeConstruction') ? 0 : 1 - quadOut(p('fadeConstruction')) * 0.5)
      : riseT;

    if (copyAlpha > 0) drawCopySegment(ctx, g, copyY, tickAlpha, copyAlpha);

    // ── '0' stays after other labels fade ─────────────────────────────────────
    const zeroAlpha = done('riseConstructSegment')
      ? (done('fadeConstruction') ? 0 : 1 - quadOut(p('fadeConstruction')))
      : riseT;
    if (zeroAlpha > 0 && done('fadeConstructTicks')) {
      drawZeroLabel(ctx, g, copyY, zeroAlpha);
    }

    if (!done('fadeConstructTicks')) return;

    // ── ray ───────────────────────────────────────────────────────────────────
    const constrAlpha = done('fadeConstruction') ? 0 : 1 - quadOut(p('fadeConstruction'));
    if (constrAlpha > 0) {
      drawRay(ctx, g, quadInOut(p('drawRay')), constrAlpha);
    }

    // ── ray marks (arc → tick → label, arc fades) ─────────────────────────────
    if (done('drawRay') && constrAlpha > 0) {
      const rev = p('drawRayMarks') * 10;
      for (let i = 1; i <= 10; i++) {
        drawMarkStep(ctx, g, g.Q, g.rayDir, i, clamp01(rev - (i - 1)), constrAlpha, '#3a6645');
      }
    }

    // ── connector B → Q10 ────────────────────────────────────────────────────
    if (done('drawRayMarks') && constrAlpha > 0) {
      drawConnector(ctx, g, quadInOut(p('drawConnector')), constrAlpha);
    }

    // ── (zoom happens here — handled by camera() in main.ts) ─────────────────
    if (!done('zoomAndFly')) return;

    // ── compass arcs at P ─────────────────────────────────────────────────────
    if (constrAlpha > 0) {
      drawParaArcs(ctx, g, quadInOut(p('drawParaArcs')), constrAlpha);
    }

    // ── close parallelogram (B→P and P→O) ────────────────────────────────────
    if (done('drawParaArcs') && constrAlpha > 0) {
      drawParaClosing(ctx, g, quadInOut(p('closeParallelogram')), constrAlpha);
    }

    // ── right-side marks on Bseg (reverse-ray direction) ──────────────────────
    const revDir = { x: -g.rayDir.x, y: -g.rayDir.y };
    if (done('closeParallelogram') && constrAlpha > 0) {
      const rev = p('drawRightSideMarks') * 10;
      for (let i = 1; i <= 10; i++) {
        drawMarkStep(ctx, g, g.Bseg, revDir, i, clamp01(rev - (i - 1)), constrAlpha, '#7b3f00');
      }
    }

    // ── parallels Q[i]→Bseg[10−i] with Vernier ticks at D[i] ─────────────────
    if (done('drawRightSideMarks')) {
      // Fade with everything during fadeConstruction; fully gone after.
      const parAlpha = done('fadeConstruction') ? 0 : constrAlpha;
      if (parAlpha > 0) {
        drawParallels(ctx, g, p('drawParallels'), parAlpha);
      }
    }

    // ── Vernier lands (starts after the post-fade pause) ─────────────────────
    if (done('pauseAfterFade')) {
      const landT  = quadOut(p('landVernier'));
      const vernY  = lerp(g.constructY, g.vernierY, landT);
      const vAlpha = clamp01(p('landVernier') * 3);
      drawVernierScale(ctx, g, vernY, vAlpha);
    }
  }

  // ── Layer C: main scale (no zoom, drawn last — always on top) ────────────
  drawMainScaleLayer(ctx: CanvasRenderingContext2D, now: number): void {
    drawMainScale(ctx, this.g, quadInOut(this.p(now, 'drawMainScale')));
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private p(now: number, key: string): number {
    return this.clocks.get(key)?.progress(now) ?? 0;
  }
  private done(now: number, key: string): boolean {
    return this.clocks.get(key)?.done(now) ?? false;
  }
  isDone(now: number): boolean {
    return this.clocks.get('landVernier')?.done(now) ?? false;
  }
}
