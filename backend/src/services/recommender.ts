import type { Occasion, Season, WardrobeItem, WeatherCondition } from '../types.js';

export interface RecommendationCandidate {
  title: string;
  itemIds: string[];
  items: WardrobeItem[];
  reason: string;
  score: number;
}

const SEASON_ZH: Record<Season, string> = {
  spring: '春日',
  summer: '夏日',
  autumn: '秋日',
  winter: '冬日'
};

const OCCASION_ZH: Record<Occasion, string> = {
  commute: '通勤',
  casual: '休闲',
  date: '约会',
  sport: '运动',
  formal: '正式',
  home: '居家'
};

const SUMMER_ONLY_KW = ['吊带', '短袖', '短裤', '热裤', '凉鞋', '背心', '露脐', '抹胸', '拖鞋', '防晒衣'];
const WINTER_ONLY_KW = ['羽绒', '棉服', '棉袄', '呢大衣', '毛呢大衣', '羊绒大衣', '加绒', '高领毛衣', '雪地靴', '皮草', '围巾'];

function hasKeyword(text: string, keywords: string[]): boolean {
  return keywords.some((kw) => text.includes(kw));
}

function mapTempToSeason(temperatureC: number): Season {
  if (temperatureC >= 26) return 'summer';
  if (temperatureC <= 10) return 'winter';
  if (temperatureC <= 18) return 'autumn';
  return 'spring';
}

function isSuitableForTemp(item: WardrobeItem, temperatureC: number): boolean {
  const label = `${item.name} ${item.subCategory ?? ''} ${item.notes ?? ''}`;
  if (temperatureC <= 10) {
    if (hasKeyword(label, SUMMER_ONLY_KW)) return false;
    if (item.seasons.length > 0 && item.seasons.every((s) => s === 'summer')) return false;
    return true;
  }
  if (temperatureC >= 26) {
    if (hasKeyword(label, WINTER_ONLY_KW)) return false;
    if (item.seasons.length > 0 && item.seasons.every((s) => s === 'winter')) return false;
    if (item.category === 'outerwear' && !item.seasons.includes('summer')) return false;
    return true;
  }
  if (temperatureC >= 20 && hasKeyword(label, WINTER_ONLY_KW)) return false;
  if (temperatureC <= 14 && hasKeyword(label, SUMMER_ONLY_KW)) return false;
  return true;
}

function scoreItem(item: WardrobeItem, targetSeason: Season, occasion: Occasion): number {
  let score = 50;
  if (item.seasons.includes(targetSeason)) score += 25;
  if (item.occasions.includes(occasion)) score += 15;
  if (item.isIdle) score += 12;
  if (item.wearCount === 0) score += 5;
  return score;
}

export function generateRuleRecommendations(
  wardrobe: WardrobeItem[],
  weather: { condition: WeatherCondition; temperatureC: number },
  occasion: Occasion,
  count = 3
): RecommendationCandidate[] {
  if (wardrobe.length === 0) return [];
  const targetSeason = mapTempToSeason(weather.temperatureC);
  const eligible = wardrobe.filter((item) => isSuitableForTemp(item, weather.temperatureC));
  const pool = eligible.length > 0 ? eligible : wardrobe;
  const scored = [...pool].sort(
    (a, b) => scoreItem(b, targetSeason, occasion) - scoreItem(a, targetSeason, occasion)
  );

  const tops = scored.filter((i) => i.category === 'top');
  const bottoms = scored.filter((i) => i.category === 'bottom');
  const dresses = scored.filter((i) => i.category === 'dress');
  const outerwears = scored.filter((i) => i.category === 'outerwear');
  const shoes = scored.filter((i) => i.category === 'shoes');
  const bags = scored.filter((i) => i.category === 'bag');

  const needOuterwear = weather.temperatureC <= 18 || weather.condition === 'rainy';
  const results: RecommendationCandidate[] = [];

  // 1. Top + Bottom combinations
  for (let i = 0; i < Math.min(tops.length, count); i += 1) {
    const top = tops[i];
    const bottom = bottoms[i % Math.max(bottoms.length, 1)];
    if (!top || !bottom) break;
    const chosen: WardrobeItem[] = [top, bottom];
    if (needOuterwear && outerwears[0]) chosen.push(outerwears[0]);
    if (shoes[i % Math.max(shoes.length, 1)]) chosen.push(shoes[i % shoes.length]!);
    if (bags[0]) chosen.push(bags[0]);

    const avgScore = Math.round(
      chosen.reduce((acc, it) => acc + scoreItem(it, targetSeason, occasion), 0) / chosen.length
    );
    const hasIdle = chosen.some((it) => it.isIdle);
    results.push({
      title: `${top.color}${top.name} × ${bottom.name}`,
      itemIds: chosen.map((c) => c.id),
      items: chosen,
      reason: `适配 ${weather.temperatureC}℃ ${SEASON_ZH[targetSeason]}穿搭与${OCCASION_ZH[occasion]}场合${hasIdle ? '，并优先唤醒闲置单品' : ''}`,
      score: avgScore
    });
  }

  // 2. Dress solo outfits
  for (const dress of dresses) {
    if (results.length >= count) break;
    const chosen: WardrobeItem[] = [dress];
    if (needOuterwear && outerwears[0]) chosen.push(outerwears[0]);
    if (shoes[0]) chosen.push(shoes[0]);
    if (bags[0]) chosen.push(bags[0]);
    const avgScore = Math.round(
      chosen.reduce((acc, it) => acc + scoreItem(it, targetSeason, occasion), 0) / chosen.length
    );
    results.push({
      title: `${dress.name} 一件式搭配`,
      itemIds: chosen.map((c) => c.id),
      items: chosen,
      reason: `连衣裙独立成套，适配 ${weather.temperatureC}℃ 与${OCCASION_ZH[occasion]}场合`,
      score: avgScore
    });
  }

  // 3. Fallback when wardrobe has only sparse items (e.g. only tops or outerwear)
  if (results.length === 0 && scored[0]) {
    const chosen = scored.slice(0, Math.min(2, scored.length));
    results.push({
      title: `${chosen[0]!.name} 灵感组合`,
      itemIds: chosen.map((c) => c.id),
      items: chosen,
      reason: `当前衣橱单品品类较少，为您挑选最适配 ${weather.temperatureC}℃ 的单品`,
      score: scoreItem(chosen[0]!, targetSeason, occasion)
    });
  }

  return results.sort((a, b) => b.score - a.score).slice(0, count);
}
