import { describe, expect, it } from 'vitest';
import {
  interpolateStrokePoints,
  mapClientToCanvasPoint
} from '../src/utils/eraser-stroke';

describe('eraser-stroke utilities', () => {
  it('maps client coordinates accurately to canvas pixel coordinates and radius', () => {
    const pt = mapClientToCanvasPoint(
      150,
      200,
      { left: 50, top: 100, width: 200, height: 200 },
      800,
      800,
      36
    );
    expect(pt).not.toBeNull();
    expect(pt?.x).toBe(400);
    expect(pt?.y).toBe(400);
    expect(pt?.radius).toBe(72);
  });

  it('returns null when rect has zero size', () => {
    const pt = mapClientToCanvasPoint(
      10,
      10,
      { left: 0, top: 0, width: 0, height: 100 },
      400,
      400,
      36
    );
    expect(pt).toBeNull();
  });

  it('interpolates dense intermediate points along fast finger drags', () => {
    const pts = interpolateStrokePoints({ x: 0, y: 0 }, { x: 100, y: 0 }, 20);
    expect(pts.length).toBeGreaterThanOrEqual(10);
    expect(pts[0]).toEqual({ x: 0, y: 0 });
    expect(pts[pts.length - 1]).toEqual({ x: 100, y: 0 });
  });

  it('returns single point when start and end coincide', () => {
    const pts = interpolateStrokePoints({ x: 42, y: 18 }, { x: 42, y: 18 }, 20);
    expect(pts).toEqual([{ x: 42, y: 18 }]);
  });
});
