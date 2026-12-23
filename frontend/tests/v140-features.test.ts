import { beforeEach, describe, expect, it } from 'vitest';
import {
  ONBOARDING_STEPS,
  hasCompletedOnboarding,
  markOnboardingCompleted,
  resetOnboarding
} from '../src/utils/onboarding';
import { syncSavedTheme } from '../src/utils/theme';

const memoryStore = new Map<string, string>();

beforeEach(() => {
  memoryStore.clear();
  (globalThis as unknown as { uni?: unknown }).uni = {
    getStorageSync: (k: string) => memoryStore.get(k) ?? '',
    setStorageSync: (k: string, v: string) => {
      memoryStore.set(k, v);
    }
  };
});

describe('v1.4.0 features (AC-43 Onboarding & AC-45 Theme Sync)', () => {
  it('AC-43: provides 4 onboarding steps and persists completion/reset state', () => {
    expect(ONBOARDING_STEPS).toHaveLength(4);
    expect(hasCompletedOnboarding()).toBe(false);

    markOnboardingCompleted();
    expect(hasCompletedOnboarding()).toBe(true);

    resetOnboarding();
    expect(hasCompletedOnboarding()).toBe(false);
  });

  it('AC-45: syncSavedTheme returns active theme cleanly', () => {
    const theme = syncSavedTheme();
    expect(theme.id).toBe('cream');
  });
});
