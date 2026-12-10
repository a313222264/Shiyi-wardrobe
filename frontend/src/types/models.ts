import type { CanvasItemState } from '../stores/canvas';

export type Category = 'top' | 'bottom' | 'dress' | 'outerwear' | 'shoes' | 'bag' | 'accessory';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type Occasion = 'commute' | 'casual' | 'date' | 'sport' | 'formal' | 'home';
export type WeatherCondition = 'sunny' | 'cloudy' | 'rainy' | 'snowy' | 'windy';
export type BodyType = 'hourglass' | 'pear' | 'apple' | 'rectangle' | 'inverted_triangle' | 'unspecified';
export type SkinTone = 'cool_fair' | 'warm_fair' | 'neutral' | 'warm_tan' | 'deep' | 'unspecified';
export type CutoutProvider = 'none' | 'removebg' | 'custom';
export type VtonProvider = 'none' | 'fashn' | 'replicate' | 'dashscope' | 'custom';

export interface OptionItem<T extends string> {
  value: T;
  label: string;
}

export const CATEGORY_LABELS: Record<Category, string> = {
  top: '上装',
  bottom: '下装',
  dress: '连衣裙',
  outerwear: '外套',
  shoes: '鞋履',
  bag: '包包',
  accessory: '配饰'
};

export const OCCASION_LABELS: Record<Occasion, string> = {
  commute: '通勤',
  casual: '休闲',
  date: '约会',
  sport: '运动',
  formal: '正式',
  home: '居家'
};

export const SEASON_LABELS: Record<Season, string> = {
  spring: '春',
  summer: '夏',
  autumn: '秋',
  winter: '冬'
};

export const WEATHER_LABELS: Record<WeatherCondition, string> = {
  sunny: '晴',
  cloudy: '多云',
  rainy: '有雨',
  snowy: '降雪',
  windy: '微风'
};

export const BODY_TYPE_LABELS: Record<BodyType, string> = {
  hourglass: '沙漏型',
  pear: '梨形',
  apple: '苹果型',
  rectangle: 'H 型',
  inverted_triangle: '倒三角',
  unspecified: '未设置'
};

export const SKIN_TONE_LABELS: Record<SkinTone, string> = {
  cool_fair: '冷白皮',
  warm_fair: '暖白皮',
  neutral: '自然色',
  warm_tan: '暖小麦',
  deep: '深肤色',
  unspecified: '未设置'
};

export const CUTOUT_PROVIDER_LABELS: Record<CutoutProvider, string> = {
  none: '本地降级',
  removebg: 'remove.bg',
  custom: '自定义'
};

export const VTON_PROVIDER_LABELS: Record<VtonProvider, string> = {
  none: '未配置',
  fashn: 'FASHN',
  replicate: 'Replicate',
  dashscope: '百炼',
  custom: '自定义'
};

export const CATEGORY_OPTIONS: OptionItem<Category>[] = [
  { value: 'top', label: '上装' },
  { value: 'bottom', label: '下装' },
  { value: 'dress', label: '连衣裙' },
  { value: 'outerwear', label: '外套' },
  { value: 'shoes', label: '鞋履' },
  { value: 'bag', label: '包包' },
  { value: 'accessory', label: '配饰' }
];

export const SEASON_OPTIONS: OptionItem<Season>[] = [
  { value: 'spring', label: '春' },
  { value: 'summer', label: '夏' },
  { value: 'autumn', label: '秋' },
  { value: 'winter', label: '冬' }
];

export const OCCASION_OPTIONS: OptionItem<Occasion>[] = [
  { value: 'commute', label: '通勤' },
  { value: 'casual', label: '休闲' },
  { value: 'date', label: '约会' },
  { value: 'sport', label: '运动' },
  { value: 'formal', label: '正式' },
  { value: 'home', label: '居家' }
];

export const WEATHER_OPTIONS: OptionItem<WeatherCondition>[] = [
  { value: 'sunny', label: '晴' },
  { value: 'cloudy', label: '多云' },
  { value: 'rainy', label: '有雨' },
  { value: 'snowy', label: '降雪' },
  { value: 'windy', label: '微风' }
];

export const BODY_TYPE_OPTIONS: OptionItem<BodyType>[] = [
  { value: 'unspecified', label: '未设置' },
  { value: 'hourglass', label: '沙漏型' },
  { value: 'pear', label: '梨形' },
  { value: 'apple', label: '苹果型' },
  { value: 'rectangle', label: 'H 型' },
  { value: 'inverted_triangle', label: '倒三角' }
];

export const SKIN_TONE_OPTIONS: OptionItem<SkinTone>[] = [
  { value: 'unspecified', label: '未设置' },
  { value: 'cool_fair', label: '冷白皮' },
  { value: 'warm_fair', label: '暖白皮' },
  { value: 'neutral', label: '自然色' },
  { value: 'warm_tan', label: '暖小麦' },
  { value: 'deep', label: '深肤色' }
];

export const CUTOUT_PROVIDER_OPTIONS: OptionItem<CutoutProvider>[] = [
  { value: 'none', label: '本地降级' },
  { value: 'removebg', label: 'remove.bg' },
  { value: 'custom', label: '自定义' }
];

export const VTON_PROVIDER_OPTIONS: OptionItem<VtonProvider>[] = [
  { value: 'none', label: '未配置' },
  { value: 'fashn', label: 'FASHN' },
  { value: 'replicate', label: 'Replicate' },
  { value: 'dashscope', label: '百炼' },
  { value: 'custom', label: '自定义' }
];

/** 场合 → 莫兰迪色标（日历时间轴、推荐胶囊共用） */
export const OCCASION_TONES: Record<Occasion, { bg: string; ink: string }> = {
  commute: { bg: '#D8E2E8', ink: '#3F5463' },
  casual: { bg: '#EDE4D8', ink: '#5C4D3C' },
  date: { bg: '#E9D6D0', ink: '#6B4C45' },
  sport: { bg: '#DCE5DC', ink: '#4A5A4B' },
  formal: { bg: '#E4E0DC', ink: '#4A403A' },
  home: { bg: '#F0E8E0', ink: '#7D736B' }
};

/** 录入单品时的颜色小圆点选择器 */
export const COLOR_SWATCHES: { name: string; hex: string }[] = [
  { name: '奶油白', hex: '#F7F3EC' },
  { name: '燕麦米', hex: '#E4D8C6' },
  { name: '卡其', hex: '#C9B79C' },
  { name: '焦糖棕', hex: '#8B6B52' },
  { name: '雾霾蓝', hex: '#B8C6D0' },
  { name: '鼠尾草绿', hex: '#C3D0C2' },
  { name: '柔雾粉', hex: '#E8CFC9' },
  { name: '丹宁蓝', hex: '#6F8496' },
  { name: '炭灰', hex: '#4A403A' },
  { name: '纯黑', hex: '#2B2623' }
];

/** 画布背景色圆点栏（5 颗实心圆色卡） */
export const CANVAS_BACKGROUNDS: { label: string; color: string }[] = [
  { label: '奶油白', color: '#FAF8F5' },
  { label: '暖浅灰', color: '#E8E4DC' },
  { label: '燕麦米', color: '#DFD6C7' },
  { label: '柔雾粉', color: '#F2E4E1' },
  { label: '静谧灰蓝', color: '#E1E7EC' }
];

export interface WardrobeItem {
  id: string;
  name: string;
  category: Category;
  subCategory: string | null;
  color: string;
  colorHex: string | null;
  seasons: Season[];
  occasions: Occasion[];
  brand: string | null;
  price: number;
  purchasedAt: string | null;
  originalImageUrl: string;
  cutoutImageUrl: string | null;
  wearCount: number;
  lastWornAt: string | null;
  notes: string | null;
  cpw: number;
  isIdle: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WardrobeCategoryStat {
  category: Category;
  count: number;
  percentage: number;
  totalValue: number;
}

export interface WardrobeStats {
  totalCount: number;
  totalValue: number;
  averageCpw: number;
  idleCount: number;
  idleItems: WardrobeItem[];
  byCategory: WardrobeCategoryStat[];
}

export interface Outfit {
  id: string;
  name: string;
  occasion: Occasion;
  seasons: Season[];
  backgroundColor: string;
  showGrid: boolean;
  canvasItems: CanvasItemState[];
  missingItemIds: string[];
  previewImageUrl: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OotdLog {
  id: string;
  date: string;
  outfitId: string | null;
  itemIds: string[];
  weatherCondition: WeatherCondition | null;
  temperatureC: number | null;
  occasion: Occasion;
  mood: string | null;
  photoUrl: string | null;
  notes: string | null;
  createdAt: string;
}

export interface WeatherInfo {
  city: string;
  temperatureC: number;
  condition: WeatherCondition;
  description: string;
  source: string;
}

export interface RecommendationItem {
  title: string;
  itemIds: string[];
  items: WardrobeItem[];
  reason: string;
  score: number;
}

export interface RecommendationResult {
  weather: WeatherInfo;
  engine: 'ai' | 'local_rule';
  fallbackReason?: string;
  recommendations: RecommendationItem[];
}

export interface TryonRecord {
  id: string;
  personImageUrl: string;
  itemIds: string[];
  outfitId: string | null;
  resultImageUrl: string | null;
  mode: 'ai_vton' | 'fallback_overlay';
  provider: string;
  status: 'completed' | 'failed';
  errorMessage: string | null;
  createdAt: string;
}

export interface UserProfile {
  nickname: string;
  heightCm: number | null;
  weightKg: number | null;
  bodyType: string;
  skinTone: string;
  preferredStyles: string[];
  city: string;
  defaultModelPhotoUrl: string | null;
  updatedAt: string;
}

export interface AiSettingsPublic {
  llmBaseUrl: string;
  llmModel: string;
  hasLlmApiKey: boolean;
  llmApiKeyMasked: string;
  cutoutProvider: CutoutProvider;
  cutoutBaseUrl: string;
  hasCutoutApiKey: boolean;
  cutoutApiKeyMasked: string;
  vtonProvider: VtonProvider;
  vtonBaseUrl: string;
  vtonModel: string;
  hasVtonApiKey: boolean;
  vtonApiKeyMasked: string;
  updatedAt: string;
}

export interface AiSettingsUpdate {
  llmBaseUrl?: string;
  llmModel?: string;
  llmApiKey?: string;
  cutoutProvider?: CutoutProvider;
  cutoutBaseUrl?: string;
  cutoutApiKey?: string;
  vtonProvider?: VtonProvider;
  vtonBaseUrl?: string;
  vtonApiKey?: string;
  vtonModel?: string;
}

export interface WardrobeCreateInput {
  name: string;
  category: Category;
  color: string;
  colorHex: string | null;
  seasons: Season[];
  occasions: Occasion[];
  price: number;
  originalImageUrl: string;
  cutoutImageUrl: string | null;
  brand?: string | null;
  notes?: string | null;
}

export interface OutfitCreateInput {
  name: string;
  occasion: Occasion;
  seasons: Season[];
  backgroundColor: string;
  showGrid: boolean;
  canvasItems: CanvasItemState[];
  notes?: string | null;
}

export interface OotdCreateInput {
  date: string;
  outfitId: string | null;
  itemIds: string[];
  occasion: Occasion;
  mood: string | null;
  weatherCondition: WeatherCondition | null;
  temperatureC: number | null;
  notes?: string | null;
}

export interface ProfileUpdateInput {
  nickname: string;
  city: string;
  heightCm: number | null;
  weightKg: number | null;
  bodyType: BodyType;
  skinTone: SkinTone;
  defaultModelPhotoUrl: string | null;
}

export interface RecommendationRequest {
  city: string;
  manualWeather: { condition: WeatherCondition; temperatureC: number } | null;
  occasion: Occasion;
  count: number;
}

export interface AiConnectivityResult {
  reachable: boolean;
  latencyMs: number;
  message: string;
}

export interface CutoutResult {
  cutoutImageUrl: string;
  engine: 'ai' | 'local_fallback';
  provider: string;
}

export interface RecognizeSuggestion {
  name: string;
  category: Category;
  subCategory?: string;
  color: string;
  seasons: Season[];
  occasions: Occasion[];
  price?: number;
  brand?: string;
}

export interface RecognizeResult {
  engine: 'ai' | 'manual_required';
  suggestion: RecognizeSuggestion | null;
  message?: string;
}
