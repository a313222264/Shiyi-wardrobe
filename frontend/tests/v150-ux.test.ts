import { describe, expect, it } from 'vitest';
import { ONBOARDING_STEPS } from '../src/utils/onboarding';
import {
  resolveEntryModeFromCount,
  summarizeBackupSnapshot
} from '../src/utils/ux-helpers';

describe('v1.5.0 simplified UX helpers (AC-47, AC-51)', () => {
  it('AC-47: switches cleanly between single and batch mode based on selected image count', () => {
    expect(resolveEntryModeFromCount(0)).toBe('single');
    expect(resolveEntryModeFromCount(1)).toBe('single');
    expect(resolveEntryModeFromCount(2)).toBe('batch');
    expect(resolveEntryModeFromCount(9)).toBe('batch');
  });

  it('AC-51: summarizes backup snapshot counts safely before user chooses merge vs replace', () => {
    const summary = summarizeBackupSnapshot({
      version: 1,
      app: 'shiyi',
      data: {
        wardrobe: [{ id: '1' }, { id: '2' }],
        outfits: [{ id: 'o1' }],
        ootd: [{ id: 'l1' }, { id: 'l2' }, { id: 'l3' }]
      }
    });
    expect(summary).toEqual({ wardrobeCount: 2, outfitCount: 1, ootdCount: 3 });
    expect(summarizeBackupSnapshot({ bad: true })).toBeNull();
  });

  it('updates onboarding guide copy to match v1.5.0 unified entry and simplified UI', () => {
    expect(ONBOARDING_STEPS).toHaveLength(4);
    expect(ONBOARDING_STEPS[0]?.desc).toContain('1–9');
    expect(ONBOARDING_STEPS[3]?.desc).toContain('导入恢复');
  });
});
