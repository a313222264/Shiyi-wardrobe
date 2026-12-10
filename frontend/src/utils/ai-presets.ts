export type LlmPresetId = 'zhipu' | 'dashscope' | 'siliconflow' | 'openai' | 'deepseek' | 'custom';

export interface LlmPreset {
  id: LlmPresetId;
  label: string;
  baseUrl: string;
  model: string;
  hint: string;
}

export const LLM_PRESETS: LlmPreset[] = [
  {
    id: 'zhipu',
    label: '智谱清言（免费推荐）',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4v-flash',
    hint: '已自动配好免费视觉模型，支持「看图识衣」与「智能推荐」，只需粘贴智谱密钥即可'
  },
  {
    id: 'dashscope',
    label: '通义千问（阿里云）',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-vl-plus',
    hint: '已自动配好阿里云百炼视觉模型，支持「看图识衣」与「智能推荐」'
  },
  {
    id: 'siliconflow',
    label: '硅基流动',
    baseUrl: 'https://api.siliconflow.cn/v1',
    model: 'Qwen/Qwen2.5-VL-72B-Instruct',
    hint: '已自动配好开源视觉大模型，支持「看图识衣」与「智能推荐」'
  },
  {
    id: 'openai',
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    hint: '已自动配好 GPT-4o-mini，支持「看图识衣」与「智能推荐」'
  },
  {
    id: 'deepseek',
    label: 'DeepSeek（仅推荐）',
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-chat',
    hint: '提示：DeepSeek 目前仅支持「智能搭配推荐」，不支持「看图识衣」'
  },
  {
    id: 'custom',
    label: '自定义（高级）',
    baseUrl: '',
    model: '',
    hint: '适合自建中转站或其他 OpenAI 兼容接口，可手动填写地址与模型名'
  }
];

export function getLlmPreset(id: LlmPresetId): LlmPreset {
  return LLM_PRESETS.find((p) => p.id === id) ?? LLM_PRESETS[0]!;
}

export function detectLlmPreset(baseUrl: string): LlmPresetId {
  const url = baseUrl.trim().toLowerCase();
  if (!url) return 'zhipu';
  if (url.includes('bigmodel.cn')) return 'zhipu';
  if (url.includes('dashscope.aliyuncs.com')) return 'dashscope';
  if (url.includes('siliconflow.cn')) return 'siliconflow';
  if (url.includes('api.openai.com')) return 'openai';
  if (url.includes('deepseek.com')) return 'deepseek';
  return 'custom';
}
