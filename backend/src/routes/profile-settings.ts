import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { CUTOUT_PROVIDERS, profileUpdateSchema, VTON_PROVIDERS } from '../types.js';
import { isValidHttpUrl, maskApiKey } from '../utils/security.js';

export interface AiSettingsRow {
  llm_base_url: string;
  llm_api_key: string;
  llm_model: string;
  cutout_provider: string;
  cutout_base_url: string;
  cutout_api_key: string;
  vton_provider: string;
  vton_base_url: string;
  vton_api_key: string;
  vton_model: string;
  updated_at: string;
}

interface ProfileRow {
  nickname: string;
  height_cm: number | null;
  weight_kg: number | null;
  body_type: string;
  skin_tone: string;
  preferred_styles: string;
  city: string;
  default_model_photo_url: string | null;
  updated_at: string;
}

const aiSettingsUpdateSchema = z.object({
  llmBaseUrl: z.string().max(300).refine(isValidHttpUrl, '无效 URL').optional(),
  llmApiKey: z.string().max(300).optional(),
  llmModel: z.string().max(120).optional(),
  cutoutProvider: z.enum(CUTOUT_PROVIDERS).optional(),
  cutoutBaseUrl: z.string().max(300).refine(isValidHttpUrl, '无效 URL').optional(),
  cutoutApiKey: z.string().max(300).optional(),
  vtonProvider: z.enum(VTON_PROVIDERS).optional(),
  vtonBaseUrl: z.string().max(300).refine(isValidHttpUrl, '无效 URL').optional(),
  vtonApiKey: z.string().max(300).optional(),
  vtonModel: z.string().max(120).optional()
});

export function getRawAiSettings(db: DatabaseSync): AiSettingsRow {
  return db
    .prepare('SELECT * FROM ai_settings WHERE id = ?')
    .get('default') as unknown as AiSettingsRow;
}

function toPublicAiSettings(row: AiSettingsRow) {
  return {
    llmBaseUrl: row.llm_base_url,
    llmModel: row.llm_model,
    hasLlmApiKey: row.llm_api_key.trim().length > 0,
    llmApiKeyMasked: maskApiKey(row.llm_api_key),
    cutoutProvider: row.cutout_provider,
    cutoutBaseUrl: row.cutout_base_url,
    hasCutoutApiKey: row.cutout_api_key.trim().length > 0,
    cutoutApiKeyMasked: maskApiKey(row.cutout_api_key),
    vtonProvider: row.vton_provider,
    vtonBaseUrl: row.vton_base_url,
    vtonModel: row.vton_model,
    hasVtonApiKey: row.vton_api_key.trim().length > 0,
    vtonApiKeyMasked: maskApiKey(row.vton_api_key),
    updatedAt: row.updated_at
  };
}

export function registerProfileSettingsRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  fetchImpl: typeof fetch,
  nowFn: () => Date
): void {
  app.get('/api/profile', async (_req, reply) => {
    const row = db.prepare('SELECT * FROM user_profile WHERE id = ?').get('default') as unknown as ProfileRow;
    return reply.send({
      ok: true,
      data: {
        nickname: row.nickname,
        heightCm: row.height_cm,
        weightKg: row.weight_kg,
        bodyType: row.body_type,
        skinTone: row.skin_tone,
        preferredStyles: JSON.parse(row.preferred_styles) as string[],
        city: row.city,
        defaultModelPhotoUrl: row.default_model_photo_url,
        updatedAt: row.updated_at
      }
    });
  });

  app.put('/api/profile', async (req, reply) => {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: '个人档案参数校验失败', details: parsed.error.flatten() }
      });
    }
    const existing = db.prepare('SELECT * FROM user_profile WHERE id = ?').get('default') as unknown as ProfileRow;
    const d = parsed.data;
    const ts = nowFn().toISOString();
    db.prepare(
      `UPDATE user_profile SET
        nickname = ?, height_cm = ?, weight_kg = ?, body_type = ?, skin_tone = ?,
        preferred_styles = ?, city = ?, default_model_photo_url = ?, updated_at = ?
       WHERE id = 'default'`
    ).run(
      d.nickname ?? existing.nickname,
      d.heightCm !== undefined ? d.heightCm : existing.height_cm,
      d.weightKg !== undefined ? d.weightKg : existing.weight_kg,
      d.bodyType ?? existing.body_type,
      d.skinTone ?? existing.skin_tone,
      d.preferredStyles ? JSON.stringify(d.preferredStyles) : existing.preferred_styles,
      d.city ?? existing.city,
      d.defaultModelPhotoUrl !== undefined ? d.defaultModelPhotoUrl : existing.default_model_photo_url,
      ts
    );
    const updated = db.prepare('SELECT * FROM user_profile WHERE id = ?').get('default') as unknown as ProfileRow;
    return reply.send({
      ok: true,
      data: {
        nickname: updated.nickname,
        heightCm: updated.height_cm,
        weightKg: updated.weight_kg,
        bodyType: updated.body_type,
        skinTone: updated.skin_tone,
        preferredStyles: JSON.parse(updated.preferred_styles) as string[],
        city: updated.city,
        defaultModelPhotoUrl: updated.default_model_photo_url,
        updatedAt: updated.updated_at
      }
    });
  });

  app.get('/api/settings/ai', async (_req, reply) => {
    return reply.send({ ok: true, data: toPublicAiSettings(getRawAiSettings(db)) });
  });

  app.put('/api/settings/ai', async (req, reply) => {
    const parsed = aiSettingsUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: 'AI 配置参数校验失败', details: parsed.error.flatten() }
      });
    }
    const cur = getRawAiSettings(db);
    const d = parsed.data;
    const ts = nowFn().toISOString();
    db.prepare(
      `UPDATE ai_settings SET
        llm_base_url = ?, llm_api_key = ?, llm_model = ?,
        cutout_provider = ?, cutout_base_url = ?, cutout_api_key = ?,
        vton_provider = ?, vton_base_url = ?, vton_api_key = ?, vton_model = ?,
        updated_at = ?
       WHERE id = 'default'`
    ).run(
      d.llmBaseUrl !== undefined ? d.llmBaseUrl : cur.llm_base_url,
      d.llmApiKey !== undefined ? d.llmApiKey : cur.llm_api_key,
      d.llmModel !== undefined ? d.llmModel : cur.llm_model,
      d.cutoutProvider ?? cur.cutout_provider,
      d.cutoutBaseUrl !== undefined ? d.cutoutBaseUrl : cur.cutout_base_url,
      d.cutoutApiKey !== undefined ? d.cutoutApiKey : cur.cutout_api_key,
      d.vtonProvider ?? cur.vton_provider,
      d.vtonBaseUrl !== undefined ? d.vtonBaseUrl : cur.vton_base_url,
      d.vtonApiKey !== undefined ? d.vtonApiKey : cur.vton_api_key,
      d.vtonModel !== undefined ? d.vtonModel : cur.vton_model,
      ts
    );
    return reply.send({ ok: true, data: toPublicAiSettings(getRawAiSettings(db)) });
  });

  app.post('/api/settings/ai/test', async (req, reply) => {
    const body = (req.body ?? {}) as { target?: string };
    const target = body.target;
    if (target !== 'llm' && target !== 'cutout' && target !== 'vton') {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: 'target 必须为 llm / cutout / vton' }
      });
    }
    const cfg = getRawAiSettings(db);
    const start = Date.now();
    try {
      if (target === 'llm') {
        if (!cfg.llm_base_url || !cfg.llm_api_key) {
          return reply.send({ ok: true, data: { reachable: false, latencyMs: 0, message: '尚未配置 LLM BaseURL 或 API Key' } });
        }
        const endpoint = `${cfg.llm_base_url.replace(/\/+$/, '')}/models`;
        const resp = await fetchImpl(endpoint, { headers: { Authorization: `Bearer ${cfg.llm_api_key}` } });
        return reply.send({
          ok: true,
          data: {
            reachable: resp.ok,
            latencyMs: Date.now() - start,
            message: resp.ok ? 'LLM 服务连通正常' : `LLM 返回状态 ${resp.status}`
          }
        });
      }
      const key = target === 'cutout' ? cfg.cutout_api_key : cfg.vton_api_key;
      const provider = target === 'cutout' ? cfg.cutout_provider : cfg.vton_provider;
      const hasConfig = provider !== 'none' && key.trim().length > 0;
      return reply.send({
        ok: true,
        data: {
          reachable: hasConfig,
          latencyMs: Date.now() - start,
          message: hasConfig ? `${provider} 配置已就绪` : '尚未配置对应服务的 Provider 或 API Key'
        }
      });
    } catch (err) {
      return reply.send({
        ok: true,
        data: { reachable: false, latencyMs: Date.now() - start, message: `连接失败: ${(err as Error).message}` }
      });
    }
  });
}
