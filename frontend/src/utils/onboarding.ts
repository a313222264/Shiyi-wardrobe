export interface OnboardingStep {
  badge: string;
  title: string;
  desc: string;
  tip: string;
}

const ONBOARDING_KEY = 'shiyi.onboarding.done.v1';

export const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    badge: '01 · 一键入橱',
    title: '点右下角 + 自由选 1–9 张图直接入橱',
    desc: '选 1 张自动进入单件精修（智能抠图 / 手动橡皮擦 / AI 识图填表）；一次选 1–9 张自动切换批量入库列表，省心又高效。',
    tip: '小技巧：点衣橱顶部资产卡片可直接看「衣橱体检」，右上角「心愿单」可买前先试搭。'
  },
  {
    badge: '02 · 搭配与试穿',
    title: '自由画布拼贴 · 选体型实时看上身比例',
    desc: '「搭配」页右上角「更多 ⋯」收纳了杂志海报与出行行李箱；「推荐」页按今日气温智能筛衣，试穿时可切换 7 种体型并按需展开微调。',
    tip: '小技巧：画布单品双指即可缩放，点「一键排版」秒出杂志风平铺图。'
  },
  {
    badge: '03 · 日历算回本',
    title: '记录每日 OOTD，每件衣服越穿越划算',
    desc: '在「日历」按分类快速挑出今日穿搭，系统自动累加穿着次数与 CPW 单次成本，月尾还能一键生成九宫格穿搭复盘海报。',
    tip: '小技巧：记错了点右上角铅笔随时修改，穿着次数自动增减同步。'
  },
  {
    badge: '04 · 皮肤与微信备份',
    title: '5 套莫兰迪皮肤 · 转发微信换机不丢数据',
    desc: '在「我的」可秒切 5 套莫兰迪浅色皮肤；点「导出转发微信」发给文件传输助手保存，换手机点「导入恢复」可选合并或覆盖。',
    tip: '所有照片与 API Key 仅存在你的手机本地，绝不上传第三方服务器。'
  }
];

function readFlag(): string {
  try {
    if (typeof uni !== 'undefined' && typeof uni.getStorageSync === 'function') {
      return (uni.getStorageSync(ONBOARDING_KEY) as string) || '';
    }
  } catch {
    // ignore
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(ONBOARDING_KEY) ?? '';
    }
  } catch {
    // ignore
  }
  return '';
}

function writeFlag(value: string): void {
  try {
    if (typeof uni !== 'undefined' && typeof uni.setStorageSync === 'function') {
      uni.setStorageSync(ONBOARDING_KEY, value);
    }
  } catch {
    // ignore
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ONBOARDING_KEY, value);
    }
  } catch {
    // ignore
  }
}

export function hasCompletedOnboarding(): boolean {
  return readFlag() === '1';
}

export function markOnboardingCompleted(): void {
  writeFlag('1');
}

export function resetOnboarding(): void {
  writeFlag('');
}
