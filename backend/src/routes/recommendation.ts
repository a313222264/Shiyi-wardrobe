import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { OCCASIONS, WEATHER_CONDITIONS, type WardrobeItem } from '../types.js';
import { hydrateWardrobeItem, type WardrobeRow } from '../utils/wardrobe-calc.js';
import { fetchOpenMeteoWeather, type WeatherResult } from '../services/weather.js';
import { generateRuleRecommendations, type RecommendationCandidate } from '../services/recommender.js';
import { getRawAiSettings } from './profile-settings.js';

const recReqSchema = z.object({
  city: z.string().trim().min(1).max(60).optional(),
  manualWeather: z
    .object({
      condition: z.enum(WEATHER_CONDITIONS),
      temperatureC: z.number().min(-60).max(60)
    })
    .optional(),
  occasion: z.enum(OCCASIONS),
  stylePreference: z.string().max(60).optional(),
  count: z.number().int().min(1).max(5).optional().default(3)
});

const aiRecRespSchema = z.object({
  recommendations: z.array(
    z.object({
      title: z.string().min(1),
      itemIds: z.array(z.string().min(1)).min(1),
      reason: z.string().min(1),
      score: z.number().min(0).max(100).optional().default(90)
    })
  )
});

export function registerRecommendationRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  fetchImpl: typeof fetch,
  nowFn: () => Date
): void {
  app.get('/api/weather', async (req, reply) => {
    const query = req.query as { city?: string };
    const profile = db
      .prepare('SELECT city FROM user_profile WHERE id = ?')
      .get('default') as unknown as { city: string };
    const city = (query.city ?? profile.city ?? 'Shanghai').trim();
    try {
      const weather = await fetchOpenMeteoWeather(city, fetchImpl);
      return reply.send({ ok: true, data: weather });
    } catch (err) {
      return reply.status(502).send({
        ok: false,
        error: {
          code: 'WEATHER_UNAVAILABLE',
          message: `天气服务暂不可用，请手动输入天气 (${(err as Error).message})`
        }
      });
    }
  });

  app.post('/api/recommendations', async (req, reply) => {
    const parsed = recReqSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: '推荐参数校验失败', details: parsed.error.flatten() }
      });
    }
    const d = parsed.data;
    let weather: WeatherResult;
    if (d.manualWeather) {
      weather = {
        city: d.city ?? 'Manual',
        temperatureC: d.manualWeather.temperatureC,
        condition: d.manualWeather.condition,
        description: d.manualWeather.condition,
        source: 'manual'
      };
    } else {
      const profile = db
        .prepare('SELECT city FROM user_profile WHERE id = ?')
        .get('default') as unknown as { city: string };
      try {
        weather = await fetchOpenMeteoWeather(d.city ?? profile.city ?? 'Shanghai', fetchImpl);
      } catch {
        weather = {
          city: d.city ?? profile.city ?? 'Shanghai',
          temperatureC: 20,
          condition: 'cloudy',
          description: '默认温和天气',
          source: 'manual'
        };
      }
    }

    const rows = db.prepare('SELECT * FROM wardrobe_items').all() as unknown as WardrobeRow[];
    const wardrobe = rows.map((r) => hydrateWardrobeItem(r, nowFn()));
    const byId = new Map<string, WardrobeItem>(wardrobe.map((w) => [w.id, w]));

    const cfg = getRawAiSettings(db);
    let fallbackReason: string | undefined;

    if (wardrobe.length > 0 && cfg.llm_base_url && cfg.llm_api_key) {
      try {
        const endpoint = `${cfg.llm_base_url.replace(/\/+$/, '')}/chat/completions`;
        const summary = wardrobe.map((w) => ({
          id: w.id, name: w.name, category: w.category, color: w.color,
          seasons: w.seasons, occasions: w.occasions, wearCount: w.wearCount
        }));
        const resp = await fetchImpl(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cfg.llm_api_key}`
          },
          body: JSON.stringify({
            model: cfg.llm_model || 'gpt-4o-mini',
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'user',
                content: `根据天气(${weather.temperatureC}℃,${weather.condition})与场合(${d.occasion})，从衣橱选出${d.count}套穿搭，返回JSON {recommendations:[{title,itemIds,reason,score}]}。衣橱:${JSON.stringify(summary)}`
              }
            ]
          })
        });
        if (!resp.ok) {
          throw new Error(`LLM status ${resp.status}`);
        }
        const json = (await resp.json()) as { choices?: { message?: { content?: string } }[] };
        const raw = JSON.parse(json.choices?.[0]?.message?.content ?? '{}');
        const validated = aiRecRespSchema.safeParse(raw);
        if (!validated.success) throw new Error('Invalid AI JSON schema');
        const recs: RecommendationCandidate[] = validated.data.recommendations
          .map((r) => {
            const items = r.itemIds.map((id) => byId.get(id)).filter((x): x is WardrobeItem => Boolean(x));
            const normScore = r.score > 0 && r.score <= 10 ? Math.round(r.score * 10) : Math.round(r.score);
            return { title: r.title, itemIds: items.map((i) => i.id), items, reason: r.reason, score: Math.min(100, Math.max(0, normScore)) };
          })
          .filter((r) => r.items.length > 0);
        if (recs.length > 0) {
          return reply.send({ ok: true, data: { weather, engine: 'ai', recommendations: recs } });
        }
        fallbackReason = 'AI 未返回有效衣橱单品组合，已降级为本地规则引擎';
      } catch (err) {
        fallbackReason = `AI 推荐调用失败 (${(err as Error).message})，已自动降级为本地规则引擎`;
      }
    }

    const localRecs = generateRuleRecommendations(wardrobe, weather, d.occasion, d.count);
    return reply.send({
      ok: true,
      data: {
        weather,
        engine: 'local_rule',
        ...(fallbackReason ? { fallbackReason } : {}),
        recommendations: localRecs
      }
    });
  });
}
