import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { apiRequest, chooseAndUploadImage } from './client';
import {
  CATEGORY_OPTIONS,
  OCCASION_LABELS,
  SEASON_LABELS,
  type AiConnectivityResult,
  type AiSettingsPublic,
  type AiSettingsUpdate,
  type Category,
  type CutoutProvider,
  type CutoutResult,
  type OotdCreateInput,
  type OotdLog,
  type Occasion,
  type Outfit,
  type OutfitCreateInput,
  type ProfileUpdateInput,
  type RecognizeResult,
  type RecommendationItem,
  type RecommendationRequest,
  type RecommendationResult,
  type Season,
  type TryonRecord,
  type UserProfile,
  type VtonProvider,
  type WardrobeCreateInput,
  type WardrobeItem,
  type WardrobeStats,
  type WeatherCondition,
  type WeatherInfo
} from '../types/models';
import type { CanvasItemState } from '../stores/canvas';
import { localId, maskApiKey, normalizeMatchScore, parsePriceValue } from '../utils/format';
import { hasIndexedDb, idbGet, idbSet } from '../utils/idb-store';
import { filterWardrobeForTemperature, mapTemperatureToSeason } from '../utils/temp-filter';

/**
 * 纯离线 Android 单机适配层。
 *
 * - H5 开发模式：继续走现有 `/api/*`（无缝兼容当前本地后端）。
 * - APP-PLUS（Android APK）模式：自动切换为本机离线存储 ——
 *   数据落 `uni.setStorageSync`，用户选图落 `uni.saveFile`，
 *   AI 抠图 / 识别 / 推荐 / 试穿按用户配置的 BYOK Key 直接 `uni.request` 发起，
 *   Open-Meteo 天气直连查询，全程不依赖任何后端服务器。
 */

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  body?: unknown;
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

/** `@dcloudio/types` 的 `uni.request` method 联合未收录 PATCH，运行时支持，此处窄化断言。 */
type UniRequestMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'OPTIONS' | 'HEAD' | 'TRACE' | 'CONNECT';

interface HttpResponse<T> {
  statusCode: number;
  data: T;
}

/** APP-PLUS（5+）或 Capacitor 原生 Android APK 运行时自动进入纯离线单机模式；H5 开发态走本地后端。 */
export function isOfflineMode(): boolean {
  if (typeof plus !== 'undefined') return true;
  if (typeof window !== 'undefined') {
    const win = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } };
    if (win.Capacitor?.isNativePlatform?.()) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// 本机存储
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'dadastyle.local.db.v1';

/** 单张 AI 产出图允许落库的最大 base64 体积，避免撑爆本机存储 */
const MAX_INLINE_IMAGE_CHARS = 1_600_000;

interface LocalAiSettings {
  llmBaseUrl: string;
  llmModel: string;
  llmApiKey: string;
  cutoutProvider: CutoutProvider;
  cutoutBaseUrl: string;
  cutoutApiKey: string;
  vtonProvider: VtonProvider;
  vtonBaseUrl: string;
  vtonApiKey: string;
  vtonModel: string;
  updatedAt: string;
}

interface LocalDb {
  wardrobe: WardrobeItem[];
  outfits: Outfit[];
  ootd: OotdLog[];
  tryon: TryonRecord[];
  profile: UserProfile;
  ai: LocalAiSettings;
}

function nowIso(): string {
  return new Date().toISOString();
}

function defaultDb(): LocalDb {
  const ts = nowIso();
  return {
    wardrobe: [],
    outfits: [],
    ootd: [],
    tryon: [],
    profile: {
      nickname: '我的衣橱',
      heightCm: null,
      weightKg: null,
      bodyType: 'unspecified',
      skinTone: 'unspecified',
      preferredStyles: [],
      city: 'Shanghai',
      defaultModelPhotoUrl: null,
      updatedAt: ts
    },
    ai: {
      llmBaseUrl: '',
      llmModel: '',
      llmApiKey: '',
      cutoutProvider: 'none',
      cutoutBaseUrl: '',
      cutoutApiKey: '',
      vtonProvider: 'none',
      vtonBaseUrl: '',
      vtonApiKey: '',
      vtonModel: '',
      updatedAt: ts
    }
  };
}

function normalizeDb(parsed: Partial<LocalDb>): LocalDb {
  const base = defaultDb();
  return {
    wardrobe: Array.isArray(parsed.wardrobe) ? parsed.wardrobe : base.wardrobe,
    outfits: Array.isArray(parsed.outfits) ? parsed.outfits : base.outfits,
    ootd: Array.isArray(parsed.ootd) ? parsed.ootd : base.ootd,
    tryon: Array.isArray(parsed.tryon) ? parsed.tryon : base.tryon,
    profile: { ...base.profile, ...(parsed.profile ?? {}) },
    ai: { ...base.ai, ...(parsed.ai ?? {}) }
  };
}

async function readDb(): Promise<LocalDb> {
  if (hasIndexedDb()) {
    try {
      const fromIdb = await idbGet(STORAGE_KEY);
      if (fromIdb) {
        return normalizeDb(JSON.parse(fromIdb) as Partial<LocalDb>);
      }
      // 首次升级 v1.0.5：自动无痛迁移旧版 localStorage 里已录入的单品与密钥到 IndexedDB
      const legacy = uni.getStorageSync(STORAGE_KEY);
      if (legacy) {
        const legacyStr = String(legacy);
        const migrated = normalizeDb(JSON.parse(legacyStr) as Partial<LocalDb>);
        await idbSet(STORAGE_KEY, JSON.stringify(migrated));
        try {
          uni.removeStorageSync(STORAGE_KEY);
        } catch {
          // ignore cleanup failure
        }
        return migrated;
      }
      return defaultDb();
    } catch {
      // Fall through to legacy storage if IndexedDB fails
    }
  }
  const raw = uni.getStorageSync(STORAGE_KEY);
  if (!raw) return defaultDb();
  try {
    const parsed = JSON.parse(String(raw)) as Partial<LocalDb>;
    return normalizeDb(parsed);
  } catch {
    return defaultDb();
  }
}

async function writeDb(db: LocalDb): Promise<void> {
  const serialized = JSON.stringify(db);
  if (hasIndexedDb()) {
    await idbSet(STORAGE_KEY, serialized);
    return;
  }
  uni.setStorageSync(STORAGE_KEY, serialized);
}

// ---------------------------------------------------------------------------
// 单品派生字段（与后端 utils/wardrobe-calc.ts 保持一致）
// ---------------------------------------------------------------------------

function computeCpw(price: number, wearCount: number): number {
  if (price <= 0) return 0;
  const divisor = Math.max(wearCount, 1);
  return Math.round((price / divisor) * 100) / 100;
}

function computeIsIdle(wearCount: number, lastWornAt: string | null, now: Date): boolean {
  if (wearCount === 0 || !lastWornAt) return true;
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const parts = lastWornAt.split('-').map(Number);
  const year = parts[0] ?? 1970;
  const month = (parts[1] ?? 1) - 1;
  const day = parts[2] ?? 1;
  const lastUtc = Date.UTC(year, month, day);
  const diffDays = Math.floor((todayUtc - lastUtc) / 86_400_000);
  return diffDays > 90;
}

function hydrateItem(item: WardrobeItem, now: Date): WardrobeItem {
  return {
    ...item,
    cpw: computeCpw(item.price, item.wearCount),
    isIdle: computeIsIdle(item.wearCount, item.lastWornAt, now)
  };
}

function hydrateAll(items: WardrobeItem[]): WardrobeItem[] {
  const now = new Date();
  return items
    .map((item) => hydrateItem(item, now))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

function buildStats(items: WardrobeItem[]): WardrobeStats {
  const totalCount = items.length;
  const totalValue = Math.round(items.reduce((acc, i) => acc + i.price, 0) * 100) / 100;
  const averageCpw =
    totalCount === 0 ? 0 : Math.round((items.reduce((acc, i) => acc + i.cpw, 0) / totalCount) * 100) / 100;
  const idleItems = items.filter((i) => i.isIdle);
  const byCategory = CATEGORY_OPTIONS.map((option) => {
    const group = items.filter((i) => i.category === option.value);
    const count = group.length;
    return {
      category: option.value,
      count,
      percentage: totalCount === 0 ? 0 : Math.round((count / totalCount) * 10000) / 100,
      totalValue: Math.round(group.reduce((acc, i) => acc + i.price, 0) * 100) / 100
    };
  }).filter((entry) => entry.count > 0);

  return { totalCount, totalValue, averageCpw, idleCount: idleItems.length, idleItems, byCategory };
}

function recalcLastWorn(db: LocalDb, itemId: string): string | null {
  let maxDate: string | null = null;
  for (const log of db.ootd) {
    if (log.itemIds.includes(itemId) && (!maxDate || log.date > maxDate)) {
      maxDate = log.date;
    }
  }
  return maxDate;
}

// ---------------------------------------------------------------------------
// 网络与文件
// ---------------------------------------------------------------------------

async function httpJson<T>(
  url: string,
  options: { method?: HttpMethod; header?: Record<string, string>; data?: unknown } = {}
): Promise<HttpResponse<T>> {
  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.request({
      url,
      method: options.method ?? 'GET',
      headers: options.header ?? {},
      data: options.data,
      connectTimeout: 30000,
      readTimeout: 60000
    });
    let parsedData: unknown = res.data;
    if (typeof res.data === 'string') {
      try {
        parsedData = JSON.parse(res.data);
      } catch {
        parsedData = res.data;
      }
    }
    return { statusCode: res.status, data: parsedData as T };
  }

  return new Promise((resolve, reject) => {
    uni.request({
      url,
      method: (options.method ?? 'GET') as UniRequestMethod,
      header: options.header,
      data: options.data as Record<string, unknown> | undefined,
      success: (res) => resolve({ statusCode: res.statusCode, data: res.data as T }),
      fail: (err) => reject(new Error(err.errMsg || '网络请求失败'))
    });
  });
}

function readLocalFileBase64(path: string): Promise<string> {
  if (path.startsWith('data:')) {
    const comma = path.indexOf(',');
    return Promise.resolve(comma === -1 ? path : path.slice(comma + 1));
  }
  if (typeof plus === 'undefined') {
    return fetch(path)
      .then((r) => r.blob())
      .then(
        (blob) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const str = typeof reader.result === 'string' ? reader.result : '';
              const comma = str.indexOf(',');
              resolve(comma === -1 ? str : str.slice(comma + 1));
            };
            reader.onerror = () => reject(new Error('读取本地图片失败'));
            reader.readAsDataURL(blob);
          })
      );
  }
  return new Promise((resolve, reject) => {
    plus.io.resolveLocalFileSystemURL(
      path,
      (entry) => {
        const fileEntry = entry as unknown as PlusIoFileEntry;
        fileEntry.file(
          (file) => {
            const reader = new plus.io.FileReader();
            reader.onloadend = () => {
              const result = typeof reader.result === 'string' ? reader.result : '';
              const comma = result.indexOf(',');
              const base64 = comma === -1 ? result : result.slice(comma + 1);
              if (!base64) {
                reject(new Error('读取本地图片失败'));
                return;
              }
              resolve(base64);
            };
            reader.onerror = () => reject(new Error('读取本地图片失败'));
            reader.readAsDataURL(file);
          },
          () => reject(new Error('读取本地图片失败'))
        );
      },
      () => reject(new Error('读取本地图片失败'))
    );
  });
}

function compressBlobToDataUrl(tempPath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const maxDim = 960;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('画布初始化失败'));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => reject(new Error('读取所选图片失败'));
    img.src = tempPath;
  });
}

function pickImageViaNativeInput(): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.position = 'fixed';
    input.style.left = '-9999px';
    input.style.opacity = '0';
    let settled = false;
    let focusTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = (): void => {
      if (focusTimer !== null) {
        clearTimeout(focusTimer);
        focusTimer = null;
      }
      window.removeEventListener('focus', onWindowReturn);
      document.removeEventListener('visibilitychange', onVisibilityReturn);
      if (input.parentNode) input.parentNode.removeChild(input);
    };

    const failCancel = (): void => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('已取消选择图片'));
    };

    const onWindowReturn = (): void => {
      if (settled) return;
      if (focusTimer !== null) clearTimeout(focusTimer);
      focusTimer = setTimeout(() => {
        if (!settled && (!input.files || input.files.length === 0)) {
          failCancel();
        }
      }, 650);
    };

    const onVisibilityReturn = (): void => {
      if (document.visibilityState === 'visible') onWindowReturn();
    };

    input.addEventListener('cancel', failCancel);
    input.addEventListener('change', () => {
      if (settled) return;
      const file = input.files?.[0];
      if (!file) {
        failCancel();
        return;
      }
      settled = true;
      cleanup();
      const blobUrl = URL.createObjectURL(file);
      void compressBlobToDataUrl(blobUrl).then(
        (dataUrl) => {
          URL.revokeObjectURL(blobUrl);
          resolve(dataUrl);
        },
        (err) => {
          URL.revokeObjectURL(blobUrl);
          reject(err);
        }
      );
    });

    window.addEventListener('focus', onWindowReturn);
    document.addEventListener('visibilitychange', onVisibilityReturn);
    document.body.appendChild(input);
    input.click();
  });
}

export function chooseMultipleImages(maxCount = 9): Promise<string[]> {
  if (typeof document === 'undefined') {
    return Promise.reject(new Error('当前环境不支持批量选图'));
  }
  return new Promise<string[]>((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = true;
    input.style.position = 'fixed';
    input.style.left = '-9999px';
    input.style.opacity = '0';
    let settled = false;
    let focusTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = (): void => {
      if (focusTimer !== null) {
        clearTimeout(focusTimer);
        focusTimer = null;
      }
      window.removeEventListener('focus', onWindowReturn);
      document.removeEventListener('visibilitychange', onVisibilityReturn);
      if (input.parentNode) input.parentNode.removeChild(input);
    };

    const failCancel = (): void => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('已取消选择图片'));
    };

    const onWindowReturn = (): void => {
      if (settled) return;
      if (focusTimer !== null) clearTimeout(focusTimer);
      focusTimer = setTimeout(() => {
        if (!settled && (!input.files || input.files.length === 0)) {
          failCancel();
        }
      }, 650);
    };

    const onVisibilityReturn = (): void => {
      if (document.visibilityState === 'visible') onWindowReturn();
    };

    input.addEventListener('cancel', failCancel);
    input.addEventListener('change', () => {
      if (settled) return;
      const files = Array.from(input.files ?? []).slice(0, maxCount);
      if (files.length === 0) {
        failCancel();
        return;
      }
      settled = true;
      cleanup();
      void Promise.all(
        files.map((file) => {
          const blobUrl = URL.createObjectURL(file);
          return compressBlobToDataUrl(blobUrl).finally(() => URL.revokeObjectURL(blobUrl));
        })
      ).then(resolve, reject);
    });

    window.addEventListener('focus', onWindowReturn);
    document.addEventListener('visibilitychange', onVisibilityReturn);
    document.body.appendChild(input);
    input.click();
  });
}

/**
 * 选图并持久化：
 * - H5 开发态：走现有 `chooseAndUploadImage()`（后端 `/api/uploads`）；
 * - Capacitor Android APK：使用可控原生 `<input type="file">` 监听取消/回焦，压缩为 Data URL 持久化；
 * - HBuilderX 5+ APK：`uni.chooseImage` + `uni.saveFile`。
 */
export function chooseAndSaveImage(): Promise<string> {
  if (!isOfflineMode()) {
    return chooseAndUploadImage();
  }
  if (typeof plus === 'undefined' && typeof document !== 'undefined') {
    return pickImageViaNativeInput();
  }
  return new Promise<string>((resolve, reject) => {
    uni.chooseImage({
      count: 1,
      sizeType: ['compressed', 'original'],
      sourceType: ['album', 'camera'],
      success: (chooseRes) => {
        const tempPath = Array.isArray(chooseRes.tempFilePaths)
          ? chooseRes.tempFilePaths[0]
          : chooseRes.tempFilePaths;
        if (!tempPath) {
          reject(new Error('未选择图片'));
          return;
        }
        if (typeof plus === 'undefined') {
          void compressBlobToDataUrl(tempPath).then(resolve, reject);
          return;
        }
        uni.saveFile({
          tempFilePath: tempPath,
          success: (saveRes) => resolve(saveRes.savedFilePath),
          fail: (err) => reject(new Error(err.errMsg || '图片保存失败'))
        });
      },
      fail: (err) => reject(new Error(err.errMsg || '已取消选择图片'))
    });
  });
}

function toInlineImage(base64: string): string {
  if (base64.length > MAX_INLINE_IMAGE_CHARS) {
    throw new Error('AI 产出图片体积过大，已改为本地叠加预览');
  }
  return `data:image/png;base64,${base64}`;
}

// ---------------------------------------------------------------------------
// 天气（Open-Meteo 直连）
// ---------------------------------------------------------------------------

function mapWmoCode(code: number): { condition: WeatherCondition; description: string } {
  if (code === 0 || code === 1) return { condition: 'sunny', description: '晴朗' };
  if (code === 2 || code === 3 || code === 45 || code === 48) return { condition: 'cloudy', description: '多云/阴' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) {
    return { condition: 'rainy', description: '有雨' };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { condition: 'snowy', description: '降雪' };
  }
  return { condition: 'windy', description: '微风/多变' };
}

async function fetchOpenMeteo(city: string): Promise<WeatherInfo> {
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=zh&format=json`;
  const geo = await httpJson<{ results?: { name: string; latitude: number; longitude: number }[] }>(geoUrl);
  if (geo.statusCode !== 200) {
    throw new Error(`Geocoding failed: ${geo.statusCode}`);
  }
  const loc = geo.data.results?.[0];
  if (!loc) {
    throw new Error('City not found');
  }
  const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,weather_code`;
  const forecast = await httpJson<{ current?: { temperature_2m?: number; weather_code?: number } }>(forecastUrl);
  if (forecast.statusCode !== 200) {
    throw new Error(`Forecast failed: ${forecast.statusCode}`);
  }
  const temp = forecast.data.current?.temperature_2m;
  if (typeof temp !== 'number') {
    throw new Error('Missing temperature data');
  }
  const mapped = mapWmoCode(forecast.data.current?.weather_code ?? 0);
  return {
    city: loc.name || city,
    temperatureC: Math.round(temp * 10) / 10,
    condition: mapped.condition,
    description: mapped.description,
    source: 'open-meteo'
  };
}

// ---------------------------------------------------------------------------
// 本地规则推荐引擎（与后端 services/recommender.ts 同构，文案本地化为中文）
// ---------------------------------------------------------------------------

function scoreItem(item: WardrobeItem, targetSeason: Season, occasion: Occasion): number {
  let score = 50;
  if (item.seasons.includes(targetSeason)) score += 25;
  if (item.occasions.includes(occasion)) score += 15;
  if (item.isIdle) score += 12;
  if (item.wearCount === 0) score += 5;
  return score;
}

function localRuleRecommendations(
  wardrobe: WardrobeItem[],
  weather: { condition: WeatherCondition; temperatureC: number },
  occasion: Occasion,
  count: number
): RecommendationItem[] {
  if (wardrobe.length === 0) return [];
  const targetSeason = mapTemperatureToSeason(weather.temperatureC);
  const occasionLabel = OCCASION_LABELS[occasion];
  const seasonLabel = SEASON_LABELS[targetSeason];
  const eligible = filterWardrobeForTemperature(wardrobe, weather.temperatureC);
  const scored = [...eligible].sort(
    (a, b) => scoreItem(b, targetSeason, occasion) - scoreItem(a, targetSeason, occasion)
  );

  const tops = scored.filter((i) => i.category === 'top');
  const bottoms = scored.filter((i) => i.category === 'bottom');
  const dresses = scored.filter((i) => i.category === 'dress');
  const outerwears = scored.filter((i) => i.category === 'outerwear');
  const shoes = scored.filter((i) => i.category === 'shoes');
  const bags = scored.filter((i) => i.category === 'bag');

  const needOuterwear = weather.temperatureC <= 18 || weather.condition === 'rainy';
  const results: RecommendationItem[] = [];

  for (let i = 0; i < Math.min(tops.length, count); i += 1) {
    const top = tops[i];
    const bottom = bottoms[i % Math.max(bottoms.length, 1)];
    if (!top || !bottom) break;
    const chosen: WardrobeItem[] = [top, bottom];
    const outer = outerwears[0];
    if (needOuterwear && outer) chosen.push(outer);
    const shoe = shoes[i % Math.max(shoes.length, 1)];
    if (shoe) chosen.push(shoe);
    const bag = bags[0];
    if (bag) chosen.push(bag);

    const avg = Math.round(
      chosen.reduce((acc, it) => acc + scoreItem(it, targetSeason, occasion), 0) / chosen.length
    );
    const hasIdle = chosen.some((it) => it.isIdle);
    results.push({
      title: `${top.color}${top.name} × ${bottom.name}`,
      itemIds: chosen.map((c) => c.id),
      items: chosen,
      reason: `适配 ${weather.temperatureC}℃ ${seasonLabel}日${occasionLabel}，${
        hasIdle ? '并优先唤醒闲置单品' : '兼顾舒适与质感'
      }`,
      score: avg
    });
  }

  for (const dress of dresses) {
    if (results.length >= count) break;
    const chosen: WardrobeItem[] = [dress];
    const outer = outerwears[0];
    if (needOuterwear && outer) chosen.push(outer);
    const shoe = shoes[0];
    if (shoe) chosen.push(shoe);
    const bag = bags[0];
    if (bag) chosen.push(bag);
    const avg = Math.round(
      chosen.reduce((acc, it) => acc + scoreItem(it, targetSeason, occasion), 0) / chosen.length
    );
    results.push({
      title: `${dress.name} 一件式搭配`,
      itemIds: chosen.map((c) => c.id),
      items: chosen,
      reason: `连衣裙独立成套，适配 ${weather.temperatureC}℃ 与${occasionLabel}场合`,
      score: avg
    });
  }

  const first = scored[0];
  if (results.length === 0 && first) {
    const chosen = scored.slice(0, Math.min(2, scored.length));
    results.push({
      title: `${first.name} 灵感组合`,
      itemIds: chosen.map((c) => c.id),
      items: chosen,
      reason: `当前衣橱单品品类较少，为您挑选最适配 ${weather.temperatureC}℃ 的单品`,
      score: scoreItem(first, targetSeason, occasion)
    });
  }

  return results.sort((a, b) => b.score - a.score).slice(0, count);
}

// ---------------------------------------------------------------------------
// BYOK 直连 AI 能力
// ---------------------------------------------------------------------------

function llmEndpoint(baseUrl: string, suffix: string): string {
  return `${baseUrl.replace(/\/+$/, '')}${suffix}`;
}

async function offlineCutout(db: LocalDb, imageUrl: string): Promise<CutoutResult> {
  const cfg = db.ai;
  const localFallback: CutoutResult = {
    cutoutImageUrl: imageUrl,
    engine: 'local_fallback',
    provider: 'local'
  };
  if (cfg.cutoutProvider === 'none' || !cfg.cutoutApiKey.trim()) {
    return localFallback;
  }
  try {
    const base64 = await readLocalFileBase64(imageUrl);
    const isRemoveBg = cfg.cutoutProvider === 'removebg';
    const endpoint = isRemoveBg ? 'https://api.remove.bg/v1.0/removebg' : cfg.cutoutBaseUrl;
    if (!endpoint) return localFallback;

    const res = await httpJson<{ data?: { result_b64?: string }; resultBase64?: string }>(endpoint, {
      method: 'POST',
      header: isRemoveBg
        ? { 'X-Api-Key': cfg.cutoutApiKey, 'Content-Type': 'application/json', Accept: 'application/json' }
        : { Authorization: `Bearer ${cfg.cutoutApiKey}`, 'Content-Type': 'application/json' },
      data: isRemoveBg
        ? { image_file_b64: base64, size: 'auto', format: 'png' }
        : { imageBase64: base64, format: 'png' }
    });
    if (res.statusCode < 200 || res.statusCode >= 300) return localFallback;
    const outBase64 = res.data.data?.result_b64 ?? res.data.resultBase64;
    if (!outBase64) return localFallback;
    return {
      cutoutImageUrl: toInlineImage(outBase64),
      engine: 'ai',
      provider: cfg.cutoutProvider
    };
  } catch {
    return localFallback;
  }
}

async function offlineRecognize(
  db: LocalDb,
  imageUrl: string,
  mode: 'garment' | 'taobao_screenshot' = 'garment'
): Promise<RecognizeResult> {
  const cfg = db.ai;
  const manual: RecognizeResult = {
    engine: 'manual_required',
    suggestion: null,
    message: '未配置视觉大模型 Key，请手动填写单品属性'
  };
  if (!cfg.llmBaseUrl || !cfg.llmApiKey.trim()) return manual;

  try {
    const base64 = await readLocalFileBase64(imageUrl);
    const mimeMatch = imageUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/);
    const mime = mimeMatch?.[1] ?? 'image/jpeg';
    const res = await httpJson<{ choices?: { message?: { content?: string } }[] }>(
      llmEndpoint(cfg.llmBaseUrl, '/chat/completions'),
      {
        method: 'POST',
        header: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.llmApiKey}` },
        data: {
          model: cfg.llmModel || 'gpt-4o-mini',
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text:
                    mode === 'taobao_screenshot'
                      ? '这是一张淘宝/电商商品页截图，请提取商品信息，只返回一个 JSON 对象（不要额外解释）：{"name":"简短中文单品名","category":"top|bottom|dress|outerwear|shoes|bag|accessory","subCategory":"细分品类","color":"主色调中文","seasons":["spring"|"summer"|"autumn"|"winter"],"occasions":["commute"|"casual"|"date"|"sport"|"formal"|"home"],"price":数字价格(去掉货币符号),"brand":"品牌或店铺名"}'
                      : '识别这件衣物，只返回一个 JSON 对象（不要额外解释）：{"name":"简短中文名称","category":"top|bottom|dress|outerwear|shoes|bag|accessory","subCategory":"细分品类","color":"主色调中文","seasons":["spring"|"summer"|"autumn"|"winter"],"occasions":["commute"|"casual"|"date"|"sport"|"formal"|"home"]}'
                },
                { type: 'image_url', image_url: { url: `data:${mime};base64,${base64}` } }
              ]
            }
          ]
        }
      }
    );
    if (res.statusCode < 200 || res.statusCode >= 300) {
      return { ...manual, message: `视觉模型调用失败 (${res.statusCode})` };
    }
    const content = (res.data.choices?.[0]?.message?.content ?? '{}').trim();
    const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const jsonCandidate = fenced?.[1]?.trim() ?? content;
    const sIdx = jsonCandidate.indexOf('{');
    const eIdx = jsonCandidate.lastIndexOf('}');
    const parsed = JSON.parse(sIdx !== -1 && eIdx > sIdx ? jsonCandidate.slice(sIdx, eIdx + 1) : jsonCandidate) as {
      name?: string;
      category?: Category;
      subCategory?: string;
      color?: string;
      seasons?: Season[];
      occasions?: Occasion[];
      price?: unknown;
      brand?: string;
    };
    if (!parsed.name || !parsed.category || !parsed.color || !Array.isArray(parsed.seasons) || parsed.seasons.length === 0) {
      return { ...manual, message: 'AI 返回格式无法解析，请手动填写' };
    }
    const parsedPrice = parsePriceValue(parsed.price);
    return {
      engine: 'ai',
      suggestion: {
        name: parsed.name,
        category: parsed.category,
        subCategory: parsed.subCategory,
        color: parsed.color,
        seasons: parsed.seasons,
        occasions: Array.isArray(parsed.occasions) ? parsed.occasions : [],
        ...(parsedPrice !== undefined ? { price: parsedPrice } : {}),
        ...(typeof parsed.brand === 'string' && parsed.brand.trim() ? { brand: parsed.brand.trim() } : {})
      }
    };
  } catch (err) {
    return { ...manual, message: `视觉模型请求异常：${(err as Error).message}` };
  }
}

async function offlineRecommendations(
  db: LocalDb,
  req: RecommendationRequest
): Promise<RecommendationResult> {
  const wardrobe = hydrateAll(db.wardrobe);
  const byId = new Map<string, WardrobeItem>(wardrobe.map((w) => [w.id, w]));
  const cfg = db.ai;

  let weather: WeatherInfo;
  if (req.manualWeather) {
    weather = {
      city: req.city || '手动',
      temperatureC: req.manualWeather.temperatureC,
      condition: req.manualWeather.condition,
      description: req.manualWeather.condition,
      source: 'manual'
    };
  } else {
    try {
      weather = await fetchOpenMeteo(req.city || db.profile.city || 'Shanghai');
    } catch {
      weather = {
        city: req.city || db.profile.city || 'Shanghai',
        temperatureC: 20,
        condition: 'cloudy',
        description: '默认温和天气',
        source: 'manual'
      };
    }
  }

  let fallbackReason: string | undefined;

  const eligibleWardrobe = filterWardrobeForTemperature(wardrobe, weather.temperatureC);

  if (eligibleWardrobe.length > 0 && cfg.llmBaseUrl && cfg.llmApiKey.trim()) {
    try {
      const summary = eligibleWardrobe.map((w) => ({
        id: w.id,
        name: w.name,
        category: w.category,
        color: w.color,
        seasons: w.seasons,
        occasions: w.occasions,
        wearCount: w.wearCount
      }));
      const res = await httpJson<{ choices?: { message?: { content?: string } }[] }>(
        llmEndpoint(cfg.llmBaseUrl, '/chat/completions'),
        {
          method: 'POST',
          header: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.llmApiKey}` },
          data: {
            model: cfg.llmModel || 'gpt-4o-mini',
            messages: [
              {
                role: 'user',
                content: `你是专业穿搭造型师。根据当前天气(${weather.temperatureC}℃,${weather.condition})与场合(${req.occasion})，严格遵守温度合理性（低温配保暖上衣+长裤+外套，严禁反季单品；每套最多1件上衣+1件下装或1件连衣裙，不可重复品类），从以下已筛选衣橱选出${req.count}套穿搭，只返回一个 JSON 对象：{"recommendations":[{"title":"搭配标题","itemIds":["单品id"],"reason":"中文理由","score":90}]}。衣橱:${JSON.stringify(summary)}`
              }
            ]
          }
        }
      );
      if (res.statusCode < 200 || res.statusCode >= 300) {
        throw new Error(`LLM status ${res.statusCode}`);
      }
      const recContent = (res.data.choices?.[0]?.message?.content ?? '{}').trim();
      const recFenced = recContent.match(/```(?:json)?\s*([\s\S]*?)```/i);
      const recCandidate = recFenced?.[1]?.trim() ?? recContent;
      const rs = recCandidate.indexOf('{');
      const re = recCandidate.lastIndexOf('}');
      const raw = JSON.parse(rs !== -1 && re > rs ? recCandidate.slice(rs, re + 1) : recCandidate) as {
        recommendations?: { title?: string; itemIds?: string[]; reason?: string; score?: number }[];
      };
      const recs: RecommendationItem[] = (raw.recommendations ?? [])
        .map((r) => {
          const items = (r.itemIds ?? []).map((id) => byId.get(id)).filter((x): x is WardrobeItem => Boolean(x));
          return {
            title: r.title ?? '今日灵感',
            itemIds: items.map((i) => i.id),
            items,
            reason: r.reason ?? '',
            score: typeof r.score === 'number' ? normalizeMatchScore(r.score) : 90
          };
        })
        .filter((r) => r.items.length > 0);
      if (recs.length > 0) {
        return { weather, engine: 'ai', recommendations: recs };
      }
      fallbackReason = 'AI 未返回有效衣橱单品组合，已降级为本地规则引擎';
    } catch (err) {
      fallbackReason = `AI 推荐调用失败 (${(err as Error).message})，已自动降级为本地规则引擎`;
    }
  }

  return {
    weather,
    engine: 'local_rule',
    ...(fallbackReason ? { fallbackReason } : {}),
    recommendations: localRuleRecommendations(
      wardrobe,
      { condition: weather.condition, temperatureC: weather.temperatureC },
      req.occasion,
      req.count
    )
  };
}

async function offlineTryon(
  db: LocalDb,
  body: { personImageUrl?: string; itemIds: string[]; outfitId?: string | null }
): Promise<TryonRecord> {
  const personImageUrl = body.personImageUrl ?? db.profile.defaultModelPhotoUrl;
  if (!personImageUrl) {
    throw new Error('请先上传人物全身照，或在个人档案中设置默认全身照');
  }
  const id = localId('tryon');
  const createdAt = nowIso();
  const cfg = db.ai;

  const pushRecord = async (record: TryonRecord): Promise<TryonRecord> => {
    db.tryon.unshift(record);
    await writeDb(db);
    return record;
  };

  if (cfg.vtonProvider === 'none' || !cfg.vtonApiKey.trim()) {
    return pushRecord({
      id,
      personImageUrl,
      itemIds: body.itemIds,
      outfitId: body.outfitId ?? null,
      resultImageUrl: personImageUrl,
      mode: 'fallback_overlay',
      provider: 'local',
      status: 'completed',
      errorMessage: null,
      createdAt
    });
  }

  const endpoint = cfg.vtonBaseUrl || 'https://api.fashn.ai/v1/run';
  try {
    const personBase64 = await readLocalFileBase64(personImageUrl);
    const res = await httpJson<{ resultBase64?: string; imageUrl?: string }>(endpoint, {
      method: 'POST',
      header: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.vtonApiKey}` },
      data: {
        provider: cfg.vtonProvider,
        model: cfg.vtonModel || undefined,
        personBase64,
        itemIds: body.itemIds
      }
    });
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(`VTON upstream status ${res.statusCode}`);
    }
    const resultImageUrl = res.data.resultBase64
      ? toInlineImage(res.data.resultBase64)
      : (res.data.imageUrl ?? null);
    if (!resultImageUrl) {
      throw new Error('VTON response missing result image');
    }
    return pushRecord({
      id,
      personImageUrl,
      itemIds: body.itemIds,
      outfitId: body.outfitId ?? null,
      resultImageUrl,
      mode: 'ai_vton',
      provider: cfg.vtonProvider,
      status: 'completed',
      errorMessage: null,
      createdAt
    });
  } catch (err) {
    const message = (err as Error).message;
    await pushRecord({
      id,
      personImageUrl,
      itemIds: body.itemIds,
      outfitId: body.outfitId ?? null,
      resultImageUrl: null,
      mode: 'ai_vton',
      provider: cfg.vtonProvider,
      status: 'failed',
      errorMessage: message,
      createdAt
    });
    throw new Error(`虚拟试穿服务调用失败: ${message}`);
  }
}

// ---------------------------------------------------------------------------
// AI 配置对外脱敏视图
// ---------------------------------------------------------------------------

function toPublicAiSettings(ai: LocalAiSettings): AiSettingsPublic {
  return {
    llmBaseUrl: ai.llmBaseUrl,
    llmModel: ai.llmModel,
    hasLlmApiKey: ai.llmApiKey.trim().length > 0,
    llmApiKeyMasked: maskApiKey(ai.llmApiKey),
    cutoutProvider: ai.cutoutProvider,
    cutoutBaseUrl: ai.cutoutBaseUrl,
    hasCutoutApiKey: ai.cutoutApiKey.trim().length > 0,
    cutoutApiKeyMasked: maskApiKey(ai.cutoutApiKey),
    vtonProvider: ai.vtonProvider,
    vtonBaseUrl: ai.vtonBaseUrl,
    vtonModel: ai.vtonModel,
    hasVtonApiKey: ai.vtonApiKey.trim().length > 0,
    vtonApiKeyMasked: maskApiKey(ai.vtonApiKey),
    updatedAt: ai.updatedAt
  };
}

// ---------------------------------------------------------------------------
// 离线路由
// ---------------------------------------------------------------------------

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function parsePath(path: string): { pathname: string; query: Record<string, string> } {
  const qIndex = path.indexOf('?');
  const pathname = qIndex === -1 ? path : path.slice(0, qIndex);
  const query: Record<string, string> = {};
  if (qIndex !== -1) {
    for (const pair of path.slice(qIndex + 1).split('&')) {
      if (!pair) continue;
      const eq = pair.indexOf('=');
      const key = eq === -1 ? pair : pair.slice(0, eq);
      query[safeDecode(key)] = eq === -1 ? '' : safeDecode(pair.slice(eq + 1));
    }
  }
  return { pathname, query };
}

function matchId(pathname: string, prefix: string): string | null {
  if (!pathname.startsWith(prefix)) return null;
  const rest = pathname.slice(prefix.length);
  return rest.length > 0 && !rest.includes('/') ? rest : null;
}

function hydrateOutfit(db: LocalDb, outfit: Outfit): Outfit {
  const existing = new Set(db.wardrobe.map((w) => w.id));
  const canvasItems = outfit.canvasItems.filter((c) => existing.has(c.itemId));
  const missingItemIds = Array.from(
    new Set(outfit.canvasItems.filter((c) => !existing.has(c.itemId)).map((c) => c.itemId))
  );
  return { ...outfit, canvasItems, missingItemIds };
}

export async function offlineRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const { pathname, query } = parsePath(path);
  const body = (options.body ?? {}) as Record<string, unknown>;
  const db = await readDb();

  // ---- 衣橱 ----
  if (pathname === '/api/wardrobe' && method === 'GET') {
    let items = hydrateAll(db.wardrobe);
    const category = query.category;
    if (category) items = items.filter((i) => i.category === category);
    const season = query.season;
    if (season) items = items.filter((i) => i.seasons.includes(season as Season));
    const color = query.color;
    if (color) {
      const c = color.toLowerCase();
      items = items.filter((i) => i.color.toLowerCase().includes(c));
    }
    const keyword = query.q;
    if (keyword) {
      const q = keyword.toLowerCase();
      items = items.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          (i.brand?.toLowerCase().includes(q) ?? false) ||
          (i.notes?.toLowerCase().includes(q) ?? false)
      );
    }
    if (query.idleOnly === 'true') items = items.filter((i) => i.isIdle);
    return items as unknown as T;
  }

  if (pathname === '/api/wardrobe' && method === 'POST') {
    const input = body as unknown as WardrobeCreateInput;
    const name = (input.name ?? '').trim();
    if (!name) throw new Error('单品名称不能为空');
    if (!input.originalImageUrl) throw new Error('请先上传单品图片');
    const ts = nowIso();
    const created: WardrobeItem = {
      id: localId('item'),
      name,
      category: input.category,
      subCategory: null,
      color: (input.color ?? '').trim() || '基础色',
      colorHex: input.colorHex ?? null,
      seasons: input.seasons && input.seasons.length > 0 ? input.seasons : ['spring', 'autumn'],
      occasions: input.occasions ?? [],
      brand: input.brand ?? null,
      price: typeof input.price === 'number' && input.price >= 0 ? input.price : 0,
      purchasedAt: null,
      originalImageUrl: input.originalImageUrl,
      cutoutImageUrl: input.cutoutImageUrl ?? null,
      wearCount: 0,
      lastWornAt: null,
      notes: input.notes ?? null,
      cpw: 0,
      isIdle: true,
      createdAt: ts,
      updatedAt: ts
    };
    db.wardrobe.unshift(created);
    await writeDb(db);
    return hydrateItem(created, new Date()) as unknown as T;
  }

  if (pathname === '/api/wardrobe/stats' && method === 'GET') {
    return buildStats(hydrateAll(db.wardrobe)) as unknown as T;
  }

  const wardrobeId = matchId(pathname, '/api/wardrobe/');
  if (wardrobeId && method === 'PATCH') {
    const target = db.wardrobe.find((w) => w.id === wardrobeId);
    if (!target) throw new Error('单品不存在');
    const patch = body as Partial<WardrobeCreateInput>;
    if (typeof patch.name === 'string' && patch.name.trim()) target.name = patch.name.trim();
    if (patch.category) target.category = patch.category;
    if (typeof patch.color === 'string' && patch.color.trim()) target.color = patch.color.trim();
    if (patch.colorHex !== undefined) target.colorHex = patch.colorHex;
    if (Array.isArray(patch.seasons) && patch.seasons.length > 0) target.seasons = patch.seasons;
    if (Array.isArray(patch.occasions)) target.occasions = patch.occasions;
    if (typeof patch.price === 'number' && patch.price >= 0) target.price = patch.price;
    if (patch.cutoutImageUrl !== undefined) target.cutoutImageUrl = patch.cutoutImageUrl;
    if (patch.originalImageUrl) target.originalImageUrl = patch.originalImageUrl;
    if (patch.brand !== undefined) target.brand = patch.brand;
    if (patch.notes !== undefined) target.notes = patch.notes;
    if (body.wearCount !== undefined) {
      const wc = Number(body.wearCount);
      if (!Number.isInteger(wc) || wc < 0 || wc > 9999) {
        throw new Error('穿着次数必须为 0 ~ 9999 的整数');
      }
      target.wearCount = wc;
      if (wc === 0) {
        target.lastWornAt = null;
      } else if (!target.lastWornAt) {
        target.lastWornAt = nowIso().slice(0, 10);
      }
    }
    target.updatedAt = nowIso();
    await writeDb(db);
    return hydrateItem(target, new Date()) as unknown as T;
  }

  if (wardrobeId && method === 'GET') {
    const target = db.wardrobe.find((w) => w.id === wardrobeId);
    if (!target) throw new Error('单品不存在');
    return hydrateItem(target, new Date()) as unknown as T;
  }

  if (wardrobeId && method === 'DELETE') {
    const before = db.wardrobe.length;
    db.wardrobe = db.wardrobe.filter((w) => w.id !== wardrobeId);
    if (db.wardrobe.length === before) throw new Error('单品不存在');
    db.outfits = db.outfits.map((o) => hydrateOutfit(db, o));
    await writeDb(db);
    return { deletedId: wardrobeId } as unknown as T;
  }

  if (pathname === '/api/wardrobe/cutout' && method === 'POST') {
    const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl : '';
    if (!imageUrl) throw new Error('缺少合法的 imageUrl');
    return (await offlineCutout(db, imageUrl)) as unknown as T;
  }

  if (pathname === '/api/wardrobe/recognize' && method === 'POST') {
    const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl : '';
    if (!imageUrl) throw new Error('缺少合法的 imageUrl');
    const mode = body.mode === 'taobao_screenshot' ? 'taobao_screenshot' : 'garment';
    return (await offlineRecognize(db, imageUrl, mode)) as unknown as T;
  }

  // ---- 搭配方案 ----
  if (pathname === '/api/outfits' && method === 'GET') {
    let outfits = db.outfits.map((o) => hydrateOutfit(db, o));
    const occasion = query.occasion;
    if (occasion) outfits = outfits.filter((o) => o.occasion === occasion);
    const season = query.season;
    if (season) outfits = outfits.filter((o) => o.seasons.includes(season as Season));
    const keyword = query.q;
    if (keyword) {
      const q = keyword.toLowerCase();
      outfits = outfits.filter((o) => o.name.toLowerCase().includes(q));
    }
    return outfits as unknown as T;
  }

  if (pathname === '/api/outfits' && method === 'POST') {
    const input = body as unknown as OutfitCreateInput;
    const name = (input.name ?? '').trim();
    if (!name) throw new Error('搭配名称不能为空');
    const canvasItems = (input.canvasItems ?? []) as CanvasItemState[];
    if (canvasItems.length === 0) throw new Error('画布至少需要 1 件单品');
    const existing = new Set(db.wardrobe.map((w) => w.id));
    const missing = canvasItems.map((c) => c.itemId).filter((id) => !existing.has(id));
    if (missing.length > 0) throw new Error('画布引用了不存在的单品');
    const ts = nowIso();
    const created: Outfit = {
      id: localId('outfit'),
      name,
      occasion: input.occasion,
      seasons: input.seasons && input.seasons.length > 0 ? input.seasons : ['spring', 'autumn'],
      backgroundColor: input.backgroundColor || '#FAF8F5',
      showGrid: Boolean(input.showGrid),
      canvasItems,
      missingItemIds: [],
      previewImageUrl: null,
      notes: input.notes ?? null,
      createdAt: ts,
      updatedAt: ts
    };
    db.outfits.unshift(created);
    await writeDb(db);
    return created as unknown as T;
  }

  const outfitId = matchId(pathname, '/api/outfits/');
  if (outfitId && method === 'DELETE') {
    const before = db.outfits.length;
    db.outfits = db.outfits.filter((o) => o.id !== outfitId);
    if (db.outfits.length === before) throw new Error('搭配方案不存在');
    await writeDb(db);
    return { deletedId: outfitId } as unknown as T;
  }

  // ---- 穿搭日历 ----
  if (pathname === '/api/ootd' && method === 'GET') {
    let logs = [...db.ootd];
    const date = query.date;
    if (date) {
      logs = logs.filter((l) => l.date === date);
    } else {
      const month = query.month;
      if (month) logs = logs.filter((l) => l.date.startsWith(`${month}-`));
    }
    logs.sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1));
    return logs as unknown as T;
  }

  if (pathname === '/api/ootd' && method === 'POST') {
    const input = body as unknown as OotdCreateInput;
    const merged = new Set<string>(input.itemIds ?? []);
    if (input.outfitId) {
      const outfit = db.outfits.find((o) => o.id === input.outfitId);
      if (!outfit) throw new Error('关联的搭配方案不存在');
      for (const c of outfit.canvasItems) merged.add(c.itemId);
    }
    const valid = new Set(db.wardrobe.map((w) => w.id));
    const finalItemIds = Array.from(merged).filter((id) => valid.has(id));
    if (finalItemIds.length === 0) throw new Error('至少需要包含 1 件有效衣橱单品');

    const ts = nowIso();
    const created: OotdLog = {
      id: localId('ootd'),
      date: input.date,
      outfitId: input.outfitId ?? null,
      itemIds: finalItemIds,
      weatherCondition: input.weatherCondition ?? null,
      temperatureC: input.temperatureC ?? null,
      occasion: input.occasion,
      mood: input.mood ?? null,
      photoUrl: null,
      notes: input.notes ?? null,
      createdAt: ts
    };
    db.ootd.unshift(created);
    for (const itemId of finalItemIds) {
      const target = db.wardrobe.find((w) => w.id === itemId);
      if (!target) continue;
      target.wearCount += 1;
      target.lastWornAt = recalcLastWorn(db, itemId);
      target.updatedAt = ts;
    }
    await writeDb(db);
    return created as unknown as T;
  }

  const ootdId = matchId(pathname, '/api/ootd/');
  if (ootdId && method === 'PUT') {
    const existing = db.ootd.find((l) => l.id === ootdId);
    if (!existing) throw new Error('穿搭记录不存在');
    const input = body as Partial<OotdCreateInput>;
    const oldItemIds = [...existing.itemIds];
    const nextOutfitId = input.outfitId !== undefined ? input.outfitId : existing.outfitId;
    const merged = new Set<string>(input.itemIds ?? oldItemIds);
    if (nextOutfitId) {
      const outfit = db.outfits.find((o) => o.id === nextOutfitId);
      if (!outfit) throw new Error('关联的搭配方案不存在');
      if (input.outfitId !== undefined) {
        for (const c of outfit.canvasItems) merged.add(c.itemId);
      }
    }
    const valid = new Set(db.wardrobe.map((w) => w.id));
    const finalItemIds = Array.from(merged).filter((id) => valid.has(id));
    if (finalItemIds.length === 0) throw new Error('至少需要包含 1 件有效衣橱单品');

    const oldSet = new Set(oldItemIds);
    const newSet = new Set(finalItemIds);
    const removed = oldItemIds.filter((id) => !newSet.has(id));
    const added = finalItemIds.filter((id) => !oldSet.has(id));

    existing.outfitId = nextOutfitId ?? null;
    existing.itemIds = finalItemIds;
    if (input.occasion) existing.occasion = input.occasion;
    if (input.mood !== undefined) existing.mood = input.mood ?? null;
    if (input.notes !== undefined) existing.notes = input.notes ?? null;
    if (input.weatherCondition !== undefined) existing.weatherCondition = input.weatherCondition ?? null;
    if (input.temperatureC !== undefined) existing.temperatureC = input.temperatureC ?? null;

    const ts = nowIso();
    for (const itemId of removed) {
      const target = db.wardrobe.find((w) => w.id === itemId);
      if (!target) continue;
      target.wearCount = Math.max(0, target.wearCount - 1);
      target.lastWornAt = recalcLastWorn(db, itemId);
      target.updatedAt = ts;
    }
    for (const itemId of added) {
      const target = db.wardrobe.find((w) => w.id === itemId);
      if (!target) continue;
      target.wearCount += 1;
      target.lastWornAt = recalcLastWorn(db, itemId);
      target.updatedAt = ts;
    }
    await writeDb(db);
    return existing as unknown as T;
  }

  if (ootdId && method === 'DELETE') {
    const existing = db.ootd.find((l) => l.id === ootdId);
    if (!existing) throw new Error('穿搭记录不存在');
    db.ootd = db.ootd.filter((l) => l.id !== ootdId);
    const ts = nowIso();
    for (const itemId of existing.itemIds) {
      const target = db.wardrobe.find((w) => w.id === itemId);
      if (!target) continue;
      target.wearCount = Math.max(0, target.wearCount - 1);
      target.lastWornAt = recalcLastWorn(db, itemId);
      target.updatedAt = ts;
    }
    await writeDb(db);
    return { deletedId: ootdId } as unknown as T;
  }

  // ---- 天气与推荐 ----
  if (pathname === '/api/weather' && method === 'GET') {
    const city = (query.city ?? db.profile.city ?? 'Shanghai').trim();
    try {
      return (await fetchOpenMeteo(city)) as unknown as T;
    } catch (err) {
      throw new Error(`天气服务暂不可用，请手动输入天气 (${(err as Error).message})`);
    }
  }

  if (pathname === '/api/recommendations' && method === 'POST') {
    return (await offlineRecommendations(db, body as unknown as RecommendationRequest)) as unknown as T;
  }

  // ---- 虚拟试穿 ----
  if (pathname === '/api/tryon/history' && method === 'GET') {
    return [...db.tryon] as unknown as T;
  }

  if (pathname === '/api/tryon' && method === 'POST') {
    const itemIds = Array.isArray(body.itemIds) ? (body.itemIds as string[]) : [];
    if (itemIds.length === 0) throw new Error('请选择要试穿的单品');
    return (await offlineTryon(db, {
      personImageUrl: typeof body.personImageUrl === 'string' ? body.personImageUrl : undefined,
      itemIds,
      outfitId: typeof body.outfitId === 'string' ? body.outfitId : null
    })) as unknown as T;
  }

  const tryonId = matchId(pathname, '/api/tryon/');
  if (tryonId && method === 'DELETE') {
    const before = db.tryon.length;
    db.tryon = db.tryon.filter((r) => r.id !== tryonId);
    if (db.tryon.length === before) throw new Error('试穿记录不存在');
    await writeDb(db);
    return { deletedId: tryonId } as unknown as T;
  }

  // ---- 个人档案 ----
  if (pathname === '/api/profile' && method === 'GET') {
    return { ...db.profile } as unknown as T;
  }

  if (pathname === '/api/profile' && method === 'PUT') {
    const input = body as unknown as ProfileUpdateInput;
    db.profile = {
      ...db.profile,
      nickname: input.nickname?.trim() || db.profile.nickname,
      city: input.city?.trim() || db.profile.city,
      heightCm: input.heightCm !== undefined ? input.heightCm : db.profile.heightCm,
      weightKg: input.weightKg !== undefined ? input.weightKg : db.profile.weightKg,
      bodyType: input.bodyType ?? db.profile.bodyType,
      skinTone: input.skinTone ?? db.profile.skinTone,
      defaultModelPhotoUrl:
        input.defaultModelPhotoUrl !== undefined ? input.defaultModelPhotoUrl : db.profile.defaultModelPhotoUrl,
      updatedAt: nowIso()
    };
    await writeDb(db);
    return { ...db.profile } as unknown as T;
  }

  // ---- AI 配置（仅存本机） ----
  if (pathname === '/api/settings/ai' && method === 'GET') {
    return toPublicAiSettings(db.ai) as unknown as T;
  }

  if (pathname === '/api/settings/ai' && method === 'PUT') {
    const update = body as AiSettingsUpdate;
    const ai = db.ai;
    if (update.llmBaseUrl !== undefined) ai.llmBaseUrl = update.llmBaseUrl;
    if (update.llmModel !== undefined) ai.llmModel = update.llmModel;
    if (update.llmApiKey !== undefined) ai.llmApiKey = update.llmApiKey;
    if (update.cutoutProvider !== undefined) ai.cutoutProvider = update.cutoutProvider;
    if (update.cutoutBaseUrl !== undefined) ai.cutoutBaseUrl = update.cutoutBaseUrl;
    if (update.cutoutApiKey !== undefined) ai.cutoutApiKey = update.cutoutApiKey;
    if (update.vtonProvider !== undefined) ai.vtonProvider = update.vtonProvider;
    if (update.vtonBaseUrl !== undefined) ai.vtonBaseUrl = update.vtonBaseUrl;
    if (update.vtonApiKey !== undefined) ai.vtonApiKey = update.vtonApiKey;
    if (update.vtonModel !== undefined) ai.vtonModel = update.vtonModel;
    ai.updatedAt = nowIso();
    await writeDb(db);
    return toPublicAiSettings(ai) as unknown as T;
  }

  if (pathname === '/api/settings/ai/test' && method === 'POST') {
    const target = body.target;
    if (target !== 'llm' && target !== 'cutout' && target !== 'vton') {
      throw new Error('target 必须为 llm / cutout / vton');
    }
    const cfg = db.ai;
    const started = Date.now();
    if (target === 'llm') {
      if (!cfg.llmBaseUrl || !cfg.llmApiKey) {
        return { reachable: false, latencyMs: 0, message: '尚未配置 LLM BaseURL 或 API Key' } as unknown as T;
      }
      try {
        let res = await httpJson<unknown>(llmEndpoint(cfg.llmBaseUrl, '/models'), {
          header: { Authorization: `Bearer ${cfg.llmApiKey}` }
        });
        // 部分国产厂商（如智谱 bigmodel.cn）不提供 GET /models，回退用极简对话探测真实连通性
        if (res.statusCode === 404 || res.statusCode === 405) {
          res = await httpJson<unknown>(llmEndpoint(cfg.llmBaseUrl, '/chat/completions'), {
            method: 'POST',
            header: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.llmApiKey}` },
            data: {
              model: cfg.llmModel || 'glm-4v-flash',
              max_tokens: 1,
              messages: [{ role: 'user', content: 'hi' }]
            }
          });
        }
        const ok = res.statusCode >= 200 && res.statusCode < 300;
        const result: AiConnectivityResult = {
          reachable: ok,
          latencyMs: Date.now() - started,
          message: ok ? 'LLM 服务连通正常' : `LLM 返回状态 ${res.statusCode}`
        };
        return result as unknown as T;
      } catch (err) {
        return {
          reachable: false,
          latencyMs: Date.now() - started,
          message: `连接失败: ${(err as Error).message}`
        } as unknown as T;
      }
    }
    const key = target === 'cutout' ? cfg.cutoutApiKey : cfg.vtonApiKey;
    const provider = target === 'cutout' ? cfg.cutoutProvider : cfg.vtonProvider;
    const hasConfig = provider !== 'none' && key.trim().length > 0;
    return {
      reachable: hasConfig,
      latencyMs: Date.now() - started,
      message: hasConfig ? `${provider} 配置已就绪` : '尚未配置对应服务的 Provider 或 API Key'
    } as unknown as T;
  }

  // ---- 数据备份与换机迁移（绝不导出任何 AI API Key） ----
  if (pathname === '/api/backup/export' && method === 'GET') {
    return {
      version: 1,
      app: 'shiyi',
      exportedAt: nowIso(),
      data: {
        profile: db.profile,
        wardrobe: db.wardrobe,
        outfits: db.outfits,
        ootd: db.ootd
      }
    } as unknown as T;
  }

  if (pathname === '/api/backup/import' && method === 'POST') {
    const mode = body.mode === 'replace' ? 'replace' : body.mode === 'merge' ? 'merge' : null;
    const backup = body.backup as {
      version?: unknown;
      app?: unknown;
      data?: {
        profile?: UserProfile;
        wardrobe?: WardrobeItem[];
        outfits?: Outfit[];
        ootd?: OotdLog[];
      };
    } | null;
    if (!mode || !backup || backup.version !== 1 || backup.app !== 'shiyi' || !backup.data || !Array.isArray(backup.data.wardrobe)) {
      throw new Error('备份文件格式无效或版本不兼容');
    }
    const incomingWardrobe = backup.data.wardrobe;
    const incomingOutfits = Array.isArray(backup.data.outfits) ? backup.data.outfits : [];
    const incomingOotd = Array.isArray(backup.data.ootd) ? backup.data.ootd : [];
    if (mode === 'replace') {
      db.wardrobe = [...incomingWardrobe];
      db.outfits = [...incomingOutfits];
      db.ootd = [...incomingOotd];
      if (backup.data.profile) {
        db.profile = { ...db.profile, ...backup.data.profile, updatedAt: nowIso() };
      }
    } else {
      const existingW = new Set(db.wardrobe.map((w) => w.id));
      for (const w of incomingWardrobe) {
        if (w.id && !existingW.has(w.id)) db.wardrobe.push(w);
      }
      const existingO = new Set(db.outfits.map((o) => o.id));
      for (const o of incomingOutfits) {
        if (o.id && !existingO.has(o.id)) db.outfits.push(o);
      }
      const existingL = new Set(db.ootd.map((l) => l.id));
      for (const l of incomingOotd) {
        if (l.id && !existingL.has(l.id)) db.ootd.push(l);
      }
    }
    await writeDb(db);
    return {
      mode,
      wardrobeCount: db.wardrobe.length,
      outfitCount: db.outfits.length,
      ootdCount: db.ootd.length
    } as unknown as T;
  }

  throw new Error(`离线模式暂不支持该接口：${method} ${pathname}`);
}

/**
 * 统一数据入口：页面只调用 `requestData`，不关心自己跑在 H5 还是离线 APK 上。
 */
export async function requestData<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!isOfflineMode()) {
    return apiRequest<T>(path, options);
  }
  return offlineRequest<T>(path, options);
}
