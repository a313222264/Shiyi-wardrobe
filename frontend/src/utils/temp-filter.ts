import type { Season, WardrobeItem } from '../types/models';

const SUMMER_ONLY_KW = ['吊带', '短袖', '短裤', '热裤', '凉鞋', '背心', '露脐', '抹胸', '拖鞋', '防晒衣'];
const WINTER_ONLY_KW = ['羽绒', '棉服', '棉袄', '呢大衣', '毛呢大衣', '羊绒大衣', '加绒', '高领毛衣', '雪地靴', '皮草', '围巾'];

function hasKeyword(text: string, keywords: string[]): boolean {
  return keywords.some((kw) => text.includes(kw));
}

export function mapTemperatureToSeason(temperatureC: number): Season {
  if (temperatureC >= 26) return 'summer';
  if (temperatureC <= 10) return 'winter';
  if (temperatureC <= 18) return 'autumn';
  return 'spring';
}

/**
 * 严格温度合理性过滤：
 * - 严寒 (<=10℃)：严禁仅夏装或含夏装关键词（短袖/短裤/吊带/凉鞋等）的单品入选；
 * - 炎热 (>=26℃)：严禁仅冬装、冬装外套或含冬装关键词（羽绒/棉服/大衣/加绒等）的单品入选；
 * - 凉爽/温和 (11~25℃)：剔除明显极端反季单品。
 */
export function isGarmentSuitableForTemperature(item: WardrobeItem, temperatureC: number): boolean {
  const label = `${item.name} ${item.subCategory ?? ''} ${item.notes ?? ''}`;
  const seasons = item.seasons;

  if (temperatureC <= 10) {
    if (hasKeyword(label, SUMMER_ONLY_KW)) return false;
    if (seasons.length > 0 && seasons.every((s) => s === 'summer')) return false;
    return true;
  }

  if (temperatureC >= 26) {
    if (hasKeyword(label, WINTER_ONLY_KW)) return false;
    if (seasons.length > 0 && seasons.every((s) => s === 'winter')) return false;
    if (item.category === 'outerwear' && !seasons.includes('summer')) return false;
    return true;
  }

  // 11~25℃ 春秋过渡季
  if (temperatureC >= 20 && hasKeyword(label, WINTER_ONLY_KW)) return false;
  if (temperatureC <= 14 && hasKeyword(label, SUMMER_ONLY_KW)) return false;
  return true;
}

export function filterWardrobeForTemperature(
  items: WardrobeItem[],
  temperatureC: number
): WardrobeItem[] {
  const filtered = items.filter((item) => isGarmentSuitableForTemperature(item, temperatureC));
  return filtered.length > 0 ? filtered : items;
}
