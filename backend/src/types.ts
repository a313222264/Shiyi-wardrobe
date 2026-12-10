import { z } from 'zod';

export const CATEGORIES = ['top', 'bottom', 'dress', 'outerwear', 'shoes', 'bag', 'accessory'] as const;
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export const OCCASIONS = ['commute', 'casual', 'date', 'sport', 'formal', 'home'] as const;
export const WEATHER_CONDITIONS = ['sunny', 'cloudy', 'rainy', 'snowy', 'windy'] as const;
export const BODY_TYPES = ['hourglass', 'pear', 'apple', 'rectangle', 'inverted_triangle', 'unspecified'] as const;
export const SKIN_TONES = ['cool_fair', 'warm_fair', 'neutral', 'warm_tan', 'deep', 'unspecified'] as const;
export const CUTOUT_PROVIDERS = ['none', 'removebg', 'custom'] as const;
export const VTON_PROVIDERS = ['none', 'fashn', 'replicate', 'dashscope', 'custom'] as const;

export type Category = (typeof CATEGORIES)[number];
export type Season = (typeof SEASONS)[number];
export type Occasion = (typeof OCCASIONS)[number];
export type WeatherCondition = (typeof WEATHER_CONDITIONS)[number];
export type BodyType = (typeof BODY_TYPES)[number];
export type SkinTone = (typeof SKIN_TONES)[number];
export type CutoutProvider = (typeof CUTOUT_PROVIDERS)[number];
export type VtonProvider = (typeof VTON_PROVIDERS)[number];

export const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
export const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;

export const wardrobeCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  category: z.enum(CATEGORIES),
  subCategory: z.string().trim().max(40).nullable().optional(),
  color: z.string().trim().min(1).max(30),
  colorHex: z.string().regex(hexColorRegex).nullable().optional(),
  seasons: z.array(z.enum(SEASONS)).min(1),
  occasions: z.array(z.enum(OCCASIONS)).optional().default([]),
  brand: z.string().trim().max(60).nullable().optional(),
  price: z.number().min(0).optional().default(0),
  purchasedAt: z.string().regex(dateRegex).nullable().optional(),
  originalImageUrl: z.string().min(1),
  cutoutImageUrl: z.string().min(1).nullable().optional(),
  notes: z.string().max(500).nullable().optional()
});

export const wardrobeUpdateSchema = wardrobeCreateSchema.partial().extend({
  wearCount: z.number().int().min(0).max(9999).optional()
});

export const canvasItemSchema = z.object({
  itemId: z.string().min(1),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  scale: z.number().min(0.1).max(5.0),
  rotation: z.number().min(-360).max(360),
  zIndex: z.number().int().min(0).max(999)
});

export const outfitCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  occasion: z.enum(OCCASIONS),
  seasons: z.array(z.enum(SEASONS)).min(1),
  backgroundColor: z.string().regex(hexColorRegex).optional().default('#FAF8F5'),
  showGrid: z.boolean().optional().default(false),
  canvasItems: z.array(canvasItemSchema).min(1),
  previewImageUrl: z.string().min(1).nullable().optional(),
  notes: z.string().max(500).nullable().optional()
});

export const outfitUpdateSchema = outfitCreateSchema.partial();

export const ootdCreateSchema = z.object({
  date: z.string().regex(dateRegex),
  outfitId: z.string().min(1).nullable().optional(),
  itemIds: z.array(z.string().min(1)).optional().default([]),
  weatherCondition: z.enum(WEATHER_CONDITIONS).nullable().optional(),
  temperatureC: z.number().min(-60).max(60).nullable().optional(),
  occasion: z.enum(OCCASIONS),
  mood: z.string().max(30).nullable().optional(),
  photoUrl: z.string().min(1).nullable().optional(),
  notes: z.string().max(500).nullable().optional()
});

export const profileUpdateSchema = z.object({
  nickname: z.string().trim().min(1).max(40).optional(),
  heightCm: z.number().min(50).max(250).nullable().optional(),
  weightKg: z.number().min(20).max(300).nullable().optional(),
  bodyType: z.enum(BODY_TYPES).optional(),
  skinTone: z.enum(SKIN_TONES).optional(),
  preferredStyles: z.array(z.string().trim().min(1).max(30)).max(20).optional(),
  city: z.string().trim().min(1).max(60).optional(),
  defaultModelPhotoUrl: z.string().min(1).nullable().optional()
});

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

export interface CanvasItem {
  itemId: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  zIndex: number;
}
