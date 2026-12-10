import { describe, expect, it } from 'vitest';
import { detectLlmPreset, getLlmPreset, LLM_PRESETS } from '../src/utils/ai-presets';

describe('LLM provider presets for beginner-friendly BYOK config', () => {
  it('provides preconfigured baseUrl and vision model for mainstream providers', () => {
    expect(LLM_PRESETS.length).toBeGreaterThanOrEqual(5);
    const zhipu = getLlmPreset('zhipu');
    expect(zhipu.baseUrl).toBe('https://open.bigmodel.cn/api/paas/v4');
    expect(zhipu.model).toBe('glm-4v-flash');

    const qwen = getLlmPreset('dashscope');
    expect(qwen.baseUrl).toContain('dashscope.aliyuncs.com');
    expect(qwen.model).toContain('qwen-vl');
  });

  it('detects saved preset from baseUrl and falls back to custom', () => {
    expect(detectLlmPreset('https://open.bigmodel.cn/api/paas/v4')).toBe('zhipu');
    expect(detectLlmPreset('https://dashscope.aliyuncs.com/compatible-mode/v1')).toBe('dashscope');
    expect(detectLlmPreset('https://api.deepseek.com')).toBe('deepseek');
    expect(detectLlmPreset('https://my-proxy.example.com/v1')).toBe('custom');
    expect(detectLlmPreset('')).toBe('zhipu');
  });
});
