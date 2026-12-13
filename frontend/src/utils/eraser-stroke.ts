export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface CanvasPoint {
  x: number;
  y: number;
}

export interface CanvasBrushHit extends CanvasPoint {
  radius: number;
}

/**
 * 将屏幕 clientX/clientY 映射为画布内部像素坐标及笔刷半径。
 */
export function mapClientToCanvasPoint(
  clientX: number,
  clientY: number,
  rect: RectLike,
  canvasWidth: number,
  canvasHeight: number,
  brushDiameterPx: number
): CanvasBrushHit | null {
  if (rect.width <= 0 || rect.height <= 0 || canvasWidth <= 0 || canvasHeight <= 0) {
    return null;
  }
  const x = ((clientX - rect.left) / rect.width) * canvasWidth;
  const y = ((clientY - rect.top) / rect.height) * canvasHeight;
  const radius = Math.max(4, (brushDiameterPx / rect.width) * canvasWidth * 0.5);
  return { x, y, radius };
}

/**
 * 限制橡皮擦画布缩放倍率在 1.0x ~ 4.0x 之间，保留两位小数。
 */
export function clampEraserZoom(scale: number): number {
  if (!Number.isFinite(scale)) return 1;
  return Math.round(Math.min(4, Math.max(1, scale)) * 100) / 100;
}

/**
 * 在两个画布点之间按笔刷半径的 1/3 做线性插值，确保手指快速滑动擦除不断点。
 */
export function interpolateStrokePoints(
  from: CanvasPoint,
  to: CanvasPoint,
  radius: number
): CanvasPoint[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.5) {
    return [{ x: to.x, y: to.y }];
  }
  const step = Math.max(2, radius * 0.35);
  const count = Math.max(1, Math.ceil(dist / step));
  const points: CanvasPoint[] = [];
  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    points.push({
      x: from.x + dx * t,
      y: from.y + dy * t
    });
  }
  return points;
}
