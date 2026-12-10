import { reactive } from 'vue';

export interface CanvasItemState {
  itemId: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  zIndex: number;
}

export interface CanvasState {
  items: CanvasItemState[];
  selectedItemId: string | null;
  backgroundColor: string;
  showGrid: boolean;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function createCanvasStore() {
  const state = reactive<CanvasState>({
    items: [],
    selectedItemId: null,
    backgroundColor: '#FAF8F5',
    showGrid: false
  });

  function maxZ(): number {
    return state.items.reduce((acc, item) => Math.max(acc, item.zIndex), 0);
  }

  function minZ(): number {
    if (state.items.length === 0) return 1;
    return state.items.reduce((acc, item) => Math.min(acc, item.zIndex), state.items[0]!.zIndex);
  }

  return {
    state,
    addItem(itemId: string): void {
      const existing = state.items.find((i) => i.itemId === itemId);
      if (existing) {
        state.selectedItemId = itemId;
        return;
      }
      const offset = (state.items.length % 5) * 6;
      state.items.push({
        itemId,
        x: clamp(40 + offset, 0, 100),
        y: clamp(35 + offset, 0, 100),
        scale: 1,
        rotation: 0,
        zIndex: Math.min(999, maxZ() + 1)
      });
      state.selectedItemId = itemId;
    },
    moveItem(itemId: string, x: number, y: number): void {
      const target = state.items.find((i) => i.itemId === itemId);
      if (!target) return;
      target.x = clamp(x, 0, 100);
      target.y = clamp(y, 0, 100);
    },
    scaleItem(itemId: string, scale: number): void {
      const target = state.items.find((i) => i.itemId === itemId);
      if (!target) return;
      target.scale = clamp(Math.round(scale * 100) / 100, 0.1, 5.0);
    },
    rotateItem(itemId: string, rotation: number): void {
      const target = state.items.find((i) => i.itemId === itemId);
      if (!target) return;
      target.rotation = clamp(rotation, -360, 360);
    },
    bringToFront(itemId: string): void {
      const target = state.items.find((i) => i.itemId === itemId);
      if (!target) return;
      target.zIndex = Math.min(999, maxZ() + 1);
    },
    sendToBack(itemId: string): void {
      const target = state.items.find((i) => i.itemId === itemId);
      if (!target) return;
      const currentMin = minZ();
      if (currentMin <= 0) {
        for (const item of state.items) {
          item.zIndex = Math.min(999, item.zIndex + 1);
        }
        target.zIndex = 0;
      } else {
        target.zIndex = currentMin - 1;
      }
    },
    removeItem(itemId: string): void {
      state.items = state.items.filter((i) => i.itemId !== itemId);
      if (state.selectedItemId === itemId) {
        state.selectedItemId = null;
      }
    },
    setBackground(color: string, showGrid?: boolean): void {
      state.backgroundColor = color;
      if (typeof showGrid === 'boolean') {
        state.showGrid = showGrid;
      }
    },
    loadItems(items: CanvasItemState[], backgroundColor = '#FAF8F5', showGrid = false): void {
      state.items = items.map((i) => ({ ...i }));
      state.selectedItemId = items[0]?.itemId ?? null;
      state.backgroundColor = backgroundColor;
      state.showGrid = showGrid;
    }
  };
}
