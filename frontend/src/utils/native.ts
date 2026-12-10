/**
 * 原生壳层适配层：把 `uni.*` 平台 API 收口在 .ts 模块里，
 * 页面 / 组件（.vue）只调用这里的语义化函数，不直接触碰平台全局对象。
 */

export interface RectInfo {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 自研 FloatingTabBar 取代 UniApp 原生死板 TabBar：H5 走 CSS 兜底，APP-PLUS 走运行时 API。 */
export function hideNativeTabBar(): void {
  uni.hideTabBar({ animation: false, fail: () => undefined });
}

/** TabBar 切换：页面实例被 KeepAlive 复用，无闪烁。 */
export function switchTabPage(path: string): void {
  uni.switchTab({ url: path.startsWith('/') ? path : `/${path}` });
}

export function showToast(message: string, icon: 'none' | 'success' | 'error' = 'none'): void {
  uni.showToast({ title: message, icon, duration: 1800 });
}

/** 原生确认弹窗：删除类操作统一走这里，避免误触。 */
export function confirmDialog(content: string, title = '确认操作'): Promise<boolean> {
  return new Promise((resolve) => {
    uni.showModal({
      title,
      content,
      confirmColor: '#4A403A',
      cancelColor: '#7D736B',
      success: (res) => resolve(Boolean(res.confirm)),
      fail: () => resolve(false)
    });
  });
}

/**
 * 同步量取节点矩形（画布手势换算百分比坐标用）。
 *
 * H5 与 APP-PLUS 的 vue 页面都运行在 WebView 中，直接用 DOM 测量既同步又稳定；
 * 拖拽手势需要在 touchstart 当下就拿到最新矩形，异步的 uni 选择器会慢一拍。
 */
export function measureRectSync(selector: string): RectInfo | null {
  if (typeof document === 'undefined') return null;
  const el = document.querySelector(selector);
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

/** 异步版本：优先 DOM 直测，小程序端（无 document）退回 uni 选择器。 */
export function measureRect(selector: string): Promise<RectInfo | null> {
  const sync = measureRectSync(selector);
  if (sync) return Promise.resolve(sync);

  return new Promise((resolve) => {
    uni
      .createSelectorQuery()
      .select(selector)
      .boundingClientRect((data) => {
        const info = Array.isArray(data) ? data[0] : data;
        if (!info) {
          resolve(null);
          return;
        }
        resolve({
          left: info.left ?? 0,
          top: info.top ?? 0,
          width: info.width ?? 0,
          height: info.height ?? 0
        });
      })
      .exec();
  });
}

/**
 * 「去画布精修」跨 Tab 传参：tabBar 页面无法带 query，
 * 这里用一次性本机存储把推荐方案的单品交给画布页。
 */
const PENDING_CANVAS_KEY = 'dadastyle.canvas.pending';

export function stashPendingCanvasItems(itemIds: string[]): void {
  uni.setStorageSync(PENDING_CANVAS_KEY, JSON.stringify(itemIds));
}

export function takePendingCanvasItems(): string[] {
  const raw = uni.getStorageSync(PENDING_CANVAS_KEY);
  if (!raw) return [];
  uni.removeStorageSync(PENDING_CANVAS_KEY);
  try {
    const parsed = JSON.parse(String(raw)) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is string => typeof entry === 'string');
  } catch {
    return [];
  }
}
