import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { CATEGORIES, OCCASIONS, SEASONS } from '../types.js';
import { detectImageType, resolveUploadPath } from '../utils/security.js';
import { removeSolidBackground } from '../utils/local-cutout.js';
import { getRawAiSettings } from './profile-settings.js';

function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start !== -1 && end > start) {
    return JSON.parse(candidate.slice(start, end + 1));
  }
  return JSON.parse(candidate);
}

const imageReqSchema = z.object({
  imageUrl: z.string().min(1),
  mode: z.enum(['garment', 'taobao_screenshot']).optional().default('garment')
});

function parseFlexiblePrice(val: unknown): number | undefined {
  if (typeof val === 'number') {
    return Number.isFinite(val) && val >= 0 ? Math.round(val * 100) / 100 : undefined;
  }
  if (typeof val === 'string') {
    const m = val.match(/\d+\.\d{1,2}|\d+/);
    if (!m) return undefined;
    const n = Number(m[0]);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : undefined;
  }
  return undefined;
}

const suggestionSchema = z.object({
  name: z.string().min(1).max(80),
  category: z.enum(CATEGORIES),
  subCategory: z.string().max(40).optional(),
  color: z.string().min(1).max(30),
  seasons: z.array(z.enum(SEASONS)).min(1),
  occasions: z.array(z.enum(OCCASIONS)).optional().default([]),
  price: z.preprocess(parseFlexiblePrice, z.number().min(0).optional()),
  brand: z.string().max(60).optional()
});

export function registerAiVisionRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  uploadDir: string,
  fetchImpl: typeof fetch
): void {
  app.post('/api/wardrobe/cutout', async (req, reply) => {
    const parsed = imageReqSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: '缺少合法的 imageUrl' }
      });
    }
    const localPath = resolveUploadPath(uploadDir, parsed.data.imageUrl);
    if (!localPath || !fs.existsSync(localPath)) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: '图片路径无效或不存在' }
      });
    }

    const cfg = getRawAiSettings(db);
    const inputBuf = fs.readFileSync(localPath);
    const outName = `${randomUUID()}.png`;
    const outPath = path.join(uploadDir, outName);

    if (cfg.cutout_provider !== 'none' && cfg.cutout_api_key.trim().length > 0) {
      try {
        const endpoint =
          cfg.cutout_provider === 'removebg'
            ? 'https://api.remove.bg/v1.0/removebg'
            : cfg.cutout_base_url;
        if (endpoint) {
          const form = new FormData();
          form.append('image_file', new Blob([inputBuf], { type: 'image/png' }), 'item.png');
          form.append('size', 'auto');
          const headers: Record<string, string> =
            cfg.cutout_provider === 'removebg'
              ? { 'X-Api-Key': cfg.cutout_api_key }
              : { Authorization: `Bearer ${cfg.cutout_api_key}` };
          const resp = await fetchImpl(endpoint, { method: 'POST', headers, body: form });
          if (resp.ok) {
            const arr = await resp.arrayBuffer();
            fs.writeFileSync(outPath, Buffer.from(arr));
            return reply.send({
              ok: true,
              data: {
                cutoutImageUrl: `/uploads/${outName}`,
                engine: 'ai',
                provider: cfg.cutout_provider
              }
            });
          }
        }
      } catch {
        // Fall back gracefully to local cutout
      }
    }

    // Local lightweight fallback: 4-corner BFS solid-background removal -> transparent PNG
    let cutoutBuf: Buffer = inputBuf;
    try {
      cutoutBuf = await removeSolidBackground(inputBuf);
    } catch {
      cutoutBuf = inputBuf;
    }
    fs.writeFileSync(outPath, cutoutBuf);
    return reply.send({
      ok: true,
      data: {
        cutoutImageUrl: `/uploads/${outName}`,
        engine: 'local_fallback',
        provider: 'local'
      }
    });
  });

  app.post('/api/wardrobe/recognize', async (req, reply) => {
    const parsed = imageReqSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: '缺少合法的 imageUrl' }
      });
    }
    const localPath = resolveUploadPath(uploadDir, parsed.data.imageUrl);
    if (!localPath || !fs.existsSync(localPath)) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: '图片路径无效或不存在' }
      });
    }

    const cfg = getRawAiSettings(db);
    if (!cfg.llm_base_url || !cfg.llm_api_key) {
      return reply.send({
        ok: true,
        data: {
          engine: 'manual_required',
          suggestion: null,
          message: '未配置视觉大模型 Key，请手动填写单品属性'
        }
      });
    }

    const imgBuf = fs.readFileSync(localPath);
    const detected = detectImageType(imgBuf);
    const mime = detected?.mime ?? 'image/png';
    const base64 = imgBuf.toString('base64');
    const endpoint = `${cfg.llm_base_url.replace(/\/+$/, '')}/chat/completions`;
    try {
      const resp = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.llm_api_key}`
        },
        body: JSON.stringify({
          model: cfg.llm_model || 'gpt-4o-mini',
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text:
                    parsed.data.mode === 'taobao_screenshot'
                      ? '这是一张淘宝/电商商品页截图，请提取商品信息，只返回一个 JSON 对象（不要额外解释）：{"name":"简短中文单品名","category":"top|bottom|dress|outerwear|shoes|bag|accessory","subCategory":"细分品类","color":"主色调中文","seasons":["spring"|"summer"|"autumn"|"winter"],"occasions":["commute"|"casual"|"date"|"sport"|"formal"|"home"],"price":数字价格(去掉货币符号),"brand":"品牌或店铺名"}'
                      : '识别这件衣物，只返回一个 JSON 对象（不要额外解释）：{"name":"简短中文名称","category":"top|bottom|dress|outerwear|shoes|bag|accessory","subCategory":"细分品类","color":"主色调中文","seasons":["spring"|"summer"|"autumn"|"winter"],"occasions":["commute"|"casual"|"date"|"sport"|"formal"|"home"]}'
                },
                { type: 'image_url', image_url: { url: `data:${mime};base64,${base64}` } }
              ]
            }
          ]
        })
      });
      if (!resp.ok) {
        let detail = '';
        try {
          const errText = await resp.text();
          const errJson = JSON.parse(errText) as { error?: { message?: string }; message?: string };
          detail = errJson.error?.message || errJson.message || errText.slice(0, 120);
        } catch {
          detail = '';
        }
        return reply.send({
          ok: true,
          data: {
            engine: 'manual_required',
            suggestion: null,
            message: `视觉模型调用失败 (${resp.status})${detail ? `：${detail}` : ''}`
          }
        });
      }
      const json = (await resp.json()) as { choices?: { message?: { content?: string } }[] };
      const content = json.choices?.[0]?.message?.content ?? '{}';
      const parsedSuggestion = suggestionSchema.safeParse(extractJsonObject(content));
      if (!parsedSuggestion.success) {
        return reply.send({
          ok: true,
          data: { engine: 'manual_required', suggestion: null, message: 'AI 返回格式无法解析，请手动填写' }
        });
      }
      return reply.send({ ok: true, data: { engine: 'ai', suggestion: parsedSuggestion.data } });
    } catch {
      return reply.send({
        ok: true,
        data: { engine: 'manual_required', suggestion: null, message: '视觉模型请求异常，请手动填写' }
      });
    }
  });
}
