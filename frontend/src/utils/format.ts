/** 数字与日期格式化工具：统一杂志画报感的数字排版与中文日期文案。 */

export function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function toMonthKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

export function todayKey(): string {
  return toDateKey(new Date());
}

export interface DateParts {
  year: number;
  month: number;
  day: number;
}

export function parseDateKey(key: string): DateParts | null {
  const parts = key.split('-').map((part) => Number(part));
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (
    year === undefined ||
    month === undefined ||
    day === undefined ||
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day)
  ) {
    return null;
  }
  return { year, month, day };
}

/** 杂志风月份标题：2026 年 12 月 */
export function monthTitle(year: number, month: number): string {
  return `${year} 年 ${month} 月`;
}

/** 12月7日 */
export function shortDateLabel(key: string): string {
  const parsed = parseDateKey(key);
  if (!parsed) return key;
  return `${parsed.month}月${parsed.day}日`;
}

/** 千分位分组（不使用正则，避免嵌套量词带来的 ReDoS 风险） */
function groupThousands(intPart: string): string {
  const digits = intPart.split('');
  const groups: string[] = [];
  for (let end = digits.length; end > 0; end -= 3) {
    groups.unshift(digits.slice(Math.max(0, end - 3), end).join(''));
  }
  return groups.join(',');
}

/** 千分位金额，抹掉无意义的 .00 */
export function formatMoney(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const rounded = Math.round(safe * 100) / 100;
  const fixed = rounded.toFixed(2);
  const dotIndex = fixed.indexOf('.');
  const intPart = dotIndex === -1 ? fixed : fixed.slice(0, dotIndex);
  const decPart = dotIndex === -1 ? '' : fixed.slice(dotIndex + 1);
  const grouped = groupThousands(intPart);
  return decPart && decPart !== '00' ? `${grouped}.${decPart}` : grouped;
}

/** CPW 展示：整数不带小数，否则保留两位 */
export function formatCpw(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return Number.isInteger(safe) ? String(safe) : safe.toFixed(2);
}

/** 百分比（0~100 整数） */
export function formatPercent(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return String(Math.round(safe));
}

/** 脱敏 API Key：严格按 SPEC §4.2（len<=8 返回 ****，否则前 3 位 + **** + 后 4 位） */
export function maskApiKey(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) return '****';
  return `${trimmed.slice(0, 3)}****${trimmed.slice(-4)}`;
}

/**
 * 本地记录 id：仅用于离线模式下的本地主键去重（不是安全用途，不参与鉴权或加密）。
 * 时间戳 + 进程内自增序号即可保证本机唯一。
 */
let localIdSeq = 0;

export function localId(prefix: string): string {
  localIdSeq += 1;
  return `${prefix}_${Date.now().toString(36)}_${localIdSeq.toString(36)}`;
}

/** 将 AI 识别出的中文颜色名映射到最接近的色卡色值 */
export function matchColorHex(colorName: string): string {
  const c = colorName.trim();
  if (/黑/.test(c)) return '#2B2623';
  if (/粉|玫|红|橘|珊瑚|桃|酒红/.test(c)) return '#E8CFC9';
  if (/棕|咖|驼|焦糖|栗|巧/.test(c)) return '#8B6B52';
  if (/卡其|沙色|土黄/.test(c)) return '#C9B79C';
  if (/燕麦|杏|米|奶黄/.test(c)) return '#E4D8C6';
  if (/白|象牙/.test(c)) return '#F7F3EC';
  if (/藏青|深蓝|丹宁|牛仔/.test(c)) return '#6F8496';
  if (/绿|青|薄荷|橄榄/.test(c)) return '#C3D0C2';
  if (/蓝|紫/.test(c)) return '#B8C6D0';
  if (/灰|银|炭/.test(c)) return '#4A403A';
  return '#F7F3EC';
}

/** 将 AI 可能返回的 1~10 分制或百分制统一归一化到 0~100 */
export function normalizeMatchScore(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  const scaled = raw <= 10 ? raw * 10 : raw;
  return Math.min(100, Math.max(0, Math.round(scaled)));
}

/** 清洗淘宝/AI 返回的价格（如 "¥299.50"、"券后￥89.9起" -> 89.9） */
export function parsePriceValue(raw: unknown): number | undefined {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw >= 0 ? Math.round(raw * 100) / 100 : undefined;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (/^-/.test(trimmed)) return undefined;
    const m = trimmed.match(/\d+\.\d{1,2}|\d+/);
    if (!m) return undefined;
    const n = Number(m[0]);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : undefined;
  }
  return undefined;
}
