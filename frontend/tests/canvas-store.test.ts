import { describe, expect, it } from 'vitest';
import { createCanvasStore } from '../src/stores/canvas';
import { buildApiUrl, unwrapApiResponse } from '../src/api/client';

describe('AC-19: Frontend Canvas State Machine & API Client', () => {
  it('supports adding, moving, scaling, rotating, layering, removing items and changing background', () => {
    const store = createCanvasStore();
    store.addItem('item-1');
    store.addItem('item-2');
    expect(store.state.items).toHaveLength(2);
    expect(store.state.selectedItemId).toBe('item-2');

    // Move clamped to [0, 100]
    store.moveItem('item-1', 120, -10);
    const first = store.state.items.find((i) => i.itemId === 'item-1');
    expect(first?.x).toBe(100);
    expect(first?.y).toBe(0);

    // Scale clamped to [0.1, 5.0]
    store.scaleItem('item-1', 8);
    expect(first?.scale).toBe(5);
    store.scaleItem('item-1', 0.01);
    expect(first?.scale).toBe(0.1);

    // Rotate normalized within [-360, 360]
    store.rotateItem('item-1', 45);
    expect(first?.rotation).toBe(45);

    // Layering: bringToFront / sendToBack
    store.bringToFront('item-1');
    const second = store.state.items.find((i) => i.itemId === 'item-2');
    expect((first?.zIndex ?? 0) > (second?.zIndex ?? 0)).toBe(true);

    store.sendToBack('item-1');
    expect((first?.zIndex ?? 0) < (second?.zIndex ?? 0)).toBe(true);

    // Background & grid
    store.setBackground('#F3EFEA', true);
    expect(store.state.backgroundColor).toBe('#F3EFEA');
    expect(store.state.showGrid).toBe(true);

    // Remove item clears selection if selected
    store.removeItem('item-2');
    expect(store.state.items).toHaveLength(1);
    expect(store.state.selectedItemId).toBeNull();
  });

  it('builds normalized API URLs and unwraps API responses properly', () => {
    expect(buildApiUrl('/api/wardrobe', 'http://127.0.0.1:3001/')).toBe('http://127.0.0.1:3001/api/wardrobe');
    expect(buildApiUrl('api/health', '')).toBe('/api/health');

    expect(unwrapApiResponse({ ok: true, data: { count: 3 } })).toEqual({ count: 3 });
    expect(() =>
      unwrapApiResponse({ ok: false, error: { code: 'VALIDATION_ERROR', message: '名称不能为空' } })
    ).toThrow('名称不能为空');
  });
});
