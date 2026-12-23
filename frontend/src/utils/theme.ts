export type MorandiThemeId = 'cream' | 'rose' | 'sage' | 'mist' | 'lavender';

export interface MorandiTheme {
  id: MorandiThemeId;
  name: string;
  desc: string;
  swatch: string;
  accentSwatch: string;
  vars: Record<string, string>;
}

const THEME_STORAGE_KEY = 'shiyi.theme.id.v1';

export const MORANDI_THEMES: MorandiTheme[] = [
  {
    id: 'cream',
    name: '奶油燕麦',
    desc: '经典低饱和韩系暖奶白',
    swatch: '#FBF8F3',
    accentSwatch: '#EDE4D8',
    vars: {
      '--bg-canvas': '#fbf8f3',
      '--bg-surface': '#ffffff',
      '--bg-soft': '#f5efe6',
      '--accent-rose': '#e9d6d0',
      '--accent-rose-ink': '#6b4c45',
      '--accent-mist': '#d8e2e8',
      '--accent-mist-ink': '#3f5463',
      '--accent-oat': '#ede4d8',
      '--accent-oat-ink': '#5c4d3c',
      '--accent-sage': '#dce5dc',
      '--accent-sage-ink': '#4a5a4b',
      '--grad-cream': 'linear-gradient(135deg, #f7ece6 0%, #efe5dc 55%, #e7ebf0 100%)',
      '--grad-charcoal': 'linear-gradient(135deg, #4a403a 0%, #2f2925 100%)',
      '--grad-oat-rose': 'linear-gradient(135deg, #ede4d8 0%, #e9d6d0 100%)',
      '--text-primary': '#332c28',
      '--text-secondary': '#7d736b',
      '--text-muted': '#b0a69d'
    }
  },
  {
    id: 'rose',
    name: '干枯玫瑰',
    desc: '温柔烟粉与雾灰杏色',
    swatch: '#FAF4F3',
    accentSwatch: '#EEDAD7',
    vars: {
      '--bg-canvas': '#faf4f3',
      '--bg-surface': '#ffffff',
      '--bg-soft': '#f4e7e5',
      '--accent-rose': '#ebd0cc',
      '--accent-rose-ink': '#6d4745',
      '--accent-mist': '#e2dde4',
      '--accent-mist-ink': '#4f4859',
      '--accent-oat': '#f0dfdc',
      '--accent-oat-ink': '#664844',
      '--accent-sage': '#e2e5df',
      '--accent-sage-ink': '#4f584d',
      '--grad-cream': 'linear-gradient(135deg, #f7e4e2 0%, #f1dfe0 55%, #ebe4ec 100%)',
      '--grad-charcoal': 'linear-gradient(135deg, #543e3e 0%, #382829 100%)',
      '--grad-oat-rose': 'linear-gradient(135deg, #f0dfdc 0%, #e7c9c5 100%)',
      '--text-primary': '#3a2b2b',
      '--text-secondary': '#826f6f',
      '--text-muted': '#b3a1a1'
    }
  },
  {
    id: 'sage',
    name: '鼠尾草绿',
    desc: '清新霜叶与浅灰抹茶',
    swatch: '#F4F7F4',
    accentSwatch: '#DAE4DA',
    vars: {
      '--bg-canvas': '#f4f7f4',
      '--bg-surface': '#ffffff',
      '--bg-soft': '#e9f0e9',
      '--accent-rose': '#e6dcd6',
      '--accent-rose-ink': '#655049',
      '--accent-mist': '#d7e4e4',
      '--accent-mist-ink': '#3c5556',
      '--accent-oat': '#dce6dc',
      '--accent-oat-ink': '#435544',
      '--accent-sage': '#cfe0cf',
      '--accent-sage-ink': '#3a4f3c',
      '--grad-cream': 'linear-gradient(135deg, #e7f0e6 0%, #e4ece7 55%, #e3ecef 100%)',
      '--grad-charcoal': 'linear-gradient(135deg, #3c4a40 0%, #263129 100%)',
      '--grad-oat-rose': 'linear-gradient(135deg, #dce6dc 0%, #d2e0d4 100%)',
      '--text-primary': '#2a332c',
      '--text-secondary': '#6a786d',
      '--text-muted': '#9ca89e'
    }
  },
  {
    id: 'mist',
    name: '海盐雾蓝',
    desc: '清透冰雾与浅灰海盐',
    swatch: '#F3F6F9',
    accentSwatch: '#D7E2EC',
    vars: {
      '--bg-canvas': '#f3f6f9',
      '--bg-surface': '#ffffff',
      '--bg-soft': '#e8eff5',
      '--accent-rose': '#e6dce0',
      '--accent-rose-ink': '#634f57',
      '--accent-mist': '#cfe0ec',
      '--accent-mist-ink': '#364d61',
      '--accent-oat': '#dce6ef',
      '--accent-oat-ink': '#3d5163',
      '--accent-sage': '#d8e6e2',
      '--accent-sage-ink': '#415953',
      '--grad-cream': 'linear-gradient(135deg, #e5eef6 0%, #e4eaf3 55%, #ebe8f2 100%)',
      '--grad-charcoal': 'linear-gradient(135deg, #3a4654 0%, #252e38 100%)',
      '--grad-oat-rose': 'linear-gradient(135deg, #dce6ef 0%, #d1dfec 100%)',
      '--text-primary': '#28313b',
      '--text-secondary': '#697582',
      '--text-muted': '#9ca7b3'
    }
  },
  {
    id: 'lavender',
    name: '芋泥淡紫',
    desc: '软糯藕荷与浅烟薰衣草',
    swatch: '#F7F4FA',
    accentSwatch: '#E4DCF0',
    vars: {
      '--bg-canvas': '#f7f4fa',
      '--bg-surface': '#ffffff',
      '--bg-soft': '#efe9f6',
      '--accent-rose': '#ecd9e2',
      '--accent-rose-ink': '#694958',
      '--accent-mist': '#dce1f0',
      '--accent-mist-ink': '#454d69',
      '--accent-oat': '#e5ddf0',
      '--accent-oat-ink': '#504563',
      '--accent-sage': '#dfe6e4',
      '--accent-sage-ink': '#485753',
      '--grad-cream': 'linear-gradient(135deg, #eee5f6 0%, #ebe3f2 55%, #f3e6ec 100%)',
      '--grad-charcoal': 'linear-gradient(135deg, #473e54 0%, #2f2838 100%)',
      '--grad-oat-rose': 'linear-gradient(135deg, #e5ddf0 0%, #ecd9e2 100%)',
      '--text-primary': '#322b3b',
      '--text-secondary': '#776d82',
      '--text-muted': '#a9a0b3'
    }
  }
];

export function getThemeById(id: string | null | undefined): MorandiTheme {
  const found = MORANDI_THEMES.find((t) => t.id === id);
  return found ?? MORANDI_THEMES[0]!;
}

export function loadSavedThemeId(): MorandiThemeId {
  try {
    if (typeof uni !== 'undefined' && typeof uni.getStorageSync === 'function') {
      const saved = uni.getStorageSync(THEME_STORAGE_KEY) as string | undefined;
      if (saved) return getThemeById(saved).id;
    }
  } catch {
    // ignore storage errors
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved) return getThemeById(saved).id;
    }
  } catch {
    // ignore
  }
  return 'cream';
}

export function saveThemeId(id: MorandiThemeId): void {
  try {
    if (typeof uni !== 'undefined' && typeof uni.setStorageSync === 'function') {
      uni.setStorageSync(THEME_STORAGE_KEY, id);
    }
  } catch {
    // ignore
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(THEME_STORAGE_KEY, id);
    }
  } catch {
    // ignore
  }
}

export function applyMorandiTheme(id: MorandiThemeId): MorandiTheme {
  const theme = getThemeById(id);
  saveThemeId(theme.id);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    for (const [k, v] of Object.entries(theme.vars)) {
      root.style.setProperty(k, v);
    }
    // 清理可能残留在 uni-page / uni-page-body / body 上的旧内联变量，确保所有已缓存 Tab 立即实时继承 :root
    const staleNodes = document.querySelectorAll<HTMLElement>('body, uni-page, uni-page-body');
    staleNodes.forEach((el) => {
      for (const k of Object.keys(theme.vars)) {
        el.style.removeProperty(k);
      }
    });
  }
  return theme;
}

export function syncSavedTheme(): MorandiTheme {
  return applyMorandiTheme(loadSavedThemeId());
}
