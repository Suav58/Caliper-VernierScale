import './style.css';
import { computeGeometry } from './geometry.ts';
import { AnimationManager } from './stages.ts';

const canvas = document.getElementById('canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

let manager: AnimationManager;
let dpr = 1;
let rafId = 0;

function resize(): void {
  dpr = window.devicePixelRatio || 1;
  const W = window.innerWidth;
  const H = window.innerHeight;
  canvas.width  = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width  = `${W}px`;
  canvas.style.height = `${H}px`;
  manager = new AnimationManager(computeGeometry(W, H));
  manager.reset(performance.now());
}

function loop(now: number): void {
  const W = window.innerWidth;
  const H = window.innerHeight;
  ctx.clearRect(0, 0, W * dpr, H * dpr);

  // Layer A — background tint (no zoom, no transform beyond DPR)
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  manager.drawBackground(ctx, now);
  ctx.restore();

  // Layer B — construction elements (zoom applied to this layer only)
  const cam = manager.camera(now);
  ctx.save();
  ctx.setTransform(dpr * cam.scale, 0, 0, dpr * cam.scale, dpr * cam.tx, dpr * cam.ty);
  manager.drawConstruction(ctx, now);
  ctx.restore();

  // Layer C — main scale (no zoom, always on top)
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  manager.drawMainScaleLayer(ctx, now);
  ctx.restore();

  rafId = requestAnimationFrame(loop);
}

window.addEventListener('resize', () => {
  cancelAnimationFrame(rafId);
  resize();
  rafId = requestAnimationFrame(loop);
});

resize();
rafId = requestAnimationFrame(loop);
