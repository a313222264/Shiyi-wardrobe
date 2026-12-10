import { describe, expect, it } from 'vitest';
import { matchColorHex, normalizeMatchScore } from '../src/utils/format';

describe('Color swatch matching & AI score normalization', () => {
  it('matches Chinese AI color descriptions to the right swatch hex', () => {
    expect(matchColorHex('深棕色')).toBe('#8B6B52');
    expect(matchColorHex('奶油白')).toBe('#F7F3EC');
    expect(matchColorHex('藏青蓝')).toBe('#6F8496');
    expect(matchColorHex('浅灰色')).toBe('#4A403A');
    expect(matchColorHex('纯黑')).toBe('#2B2623');
    expect(matchColorHex('豆沙粉')).toBe('#E8CFC9');
    expect(matchColorHex('军绿色')).toBe('#C3D0C2');
  });

  it('normalizes 1..10 AI scores to 0..100 percentage scale', () => {
    expect(normalizeMatchScore(8)).toBe(80);
    expect(normalizeMatchScore(8.5)).toBe(85);
    expect(normalizeMatchScore(92)).toBe(92);
    expect(normalizeMatchScore(120)).toBe(100);
    expect(normalizeMatchScore(0)).toBe(0);
  });
});
