import type { Landmark } from './face';

export function drawFaceBorder(ctx: CanvasRenderingContext2D, landmarks: Landmark[], w: number, h: number, ok: boolean) {
  const pForehead = landmarks[10];
  const pChin = landmarks[152];
  const pLeft = landmarks[234];
  const pRight = landmarks[454];

  if (pForehead && pChin && pLeft && pRight) {
    const fx = pLeft.x * w;
    const fy = pForehead.y * h;
    const fw = (pRight.x - pLeft.x) * w;
    const fh = (pChin.y - pForehead.y) * h;

    ctx.save();
    ctx.strokeStyle = ok ? 'rgba(16, 185, 129, 0.7)' : 'rgba(239, 68, 68, 0.7)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    // Top-Left corner
    ctx.moveTo(fx, fy + 20); ctx.lineTo(fx, fy); ctx.lineTo(fx + 20, fy);
    // Top-Right corner
    ctx.moveTo(fx + fw - 20, fy); ctx.lineTo(fx + fw, fy); ctx.lineTo(fx + fw, fy + 20);
    // Bottom-Left corner
    ctx.moveTo(fx, fy + fh - 20); ctx.lineTo(fx, fy + fh); ctx.lineTo(fx + 20, fy + fh);
    // Bottom-Right corner
    ctx.moveTo(fx + fw - 20, fy + fh); ctx.lineTo(fx + fw, fy + fh); ctx.lineTo(fx + fw, fy + fh - 20);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawShoulders(ctx: CanvasRenderingContext2D, left: Landmark, right: Landmark, w: number, h: number, ok: boolean) {
  const lx = left.x * w;
  const ly = left.y * h;
  const rx = right.x * w;
  const ry = right.y * h;

  ctx.save();
  ctx.strokeStyle = ok ? 'rgba(99, 102, 241, 0.5)' : 'rgba(245, 158, 11, 0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lx, ly);
  ctx.lineTo(rx, ry);
  ctx.stroke();

  ctx.fillStyle = ok ? '#6366f1' : '#f59e0b';
  ctx.beginPath();
  ctx.arc(lx, ly, 5, 0, 2 * Math.PI);
  ctx.arc(rx, ry, 5, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();
}
