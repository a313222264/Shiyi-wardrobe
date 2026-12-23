# 搭搭同款个人穿搭 APP（DadaStyle）工程规范文档（Spec）

> 版本：v1.0.0（MVP 第一期）  
> 架构：UniApp（Vue 3 + TypeScript + Vite CLI）+ 本地后端（Node.js + TypeScript + Fastify + SQLite）  
> 用户模式：单用户个人版（本地存储、免登录、BYOK 自带 AI Key）

---

## 1. 范围定义：做什么 / 不做什么

### 1.1 做什么（In Scope）
1. **电子衣橱 & 衣橱资产统计**
   - 单品的增删改查、多维度筛选（分类、季节、颜色、关键字、闲置状态）。
   - 图片上传与本地持久化，支持高精度 AI 抠图（BYOK）及未配置 Key 时的本地去纯色背景/透明 PNG 处理降级。
   - AI 视觉自动识别单品属性（品类、颜色、季节、风格标签），未配置 Key 时支持纯手动填写。
   - 衣橱资产统计：单品总数、衣橱总花费、单品及全局单次穿着成本（CPW）、闲置衣物列表（超过 90 天未穿或穿着次数为 0）、各一级分类件数与占比。
2. **自由画布搭配**
   - 从衣橱选取单品加入画布，支持拖拽定位（x, y）、缩放（scale）、旋转（rotation）、图层层级（zIndex 置顶/置底）、删除单品、切换画布背景色/网格。
   - 保存为搭配方案（名称、场合、季节、画布状态 JSON、预览图），支持再次加载编辑、删除与列表筛选。
3. **穿搭日历 / OOTD 记录**
   - 按年/月日历视图查看与记录每日穿搭，**同一天允许记录多套**。
   - 支持关联已有搭配方案或直接勾选衣橱单品，并记录当日天气、温度、场合、心情/备注、实拍图。
   - **穿着次数联动**：新增记录时自动使涉及单品 `wearCount + 1` 并更新 `lastWornAt`；删除记录时自动 `wearCount - 1`（下限为 0）并重算 `lastWornAt`。
4. **智能搭配推荐**
   - 支持按城市自动获取实时天气（Open-Meteo 免 Key），也支持用户手动覆盖天气状况与温度。
   - 结合天气/温度、目标场合、个人身材与风格档案，从现有衣橱生成搭配建议。
   - **双引擎**：配置 OpenAI 兼容大模型 Key 时调用 AI 推荐；未配置或调用失败时降级至本地确定性规则引擎（温度→季节映射、色彩协调评分、场合匹配、优先推荐低穿着次数/闲置单品）。
5. **虚拟试穿 / AI 换装**
   - 使用个人档案默认全身照或临时上传人物照 + 指定衣橱单品/搭配，调用用户配置的 VTON API（支持 `fashn` / `replicate` / `dashscope` / `custom`）。
   - 保存试穿历史记录（输入人物图、输入单品 ID、输出效果图、状态、提供商、时间戳），支持查看与删除。
   - 未配置 VTON Key 时返回明确降级状态（`fallback_overlay`）并在前端提供本地画布叠加预览与配置引导。
6. **个人身材与风格档案 & BYOK 配置中心**
   - 管理个人身高、体重、体型、肤色、风格偏好、常驻城市、默认全身照。
   - 分别管理三类 AI 服务配置：视觉与推荐 LLM（OpenAI 兼容）、抠图服务（remove.bg / custom）、虚拟试穿服务（fashn / replicate / dashscope / custom）。
   - API Key 仅存本地 SQLite，**对外读取接口必须脱敏**（仅返回如 `sk-****1234` 与 `hasApiKey: boolean`），支持连通性测试。
7. **清新极简 UI（UniApp）**
   - 参考“搭搭”奶白/浅灰底色卡片风格，底部 5 Tab 导航：衣橱 / 搭配 / 日历 / 推荐 / 我的。

### 1.2 不做什么（Out of Scope）
- 不做穿搭社区、灵感广场、动态流、关注、点赞、评论等社交功能。
- 不做多用户注册/登录/鉴权/RBAC 及云端对象存储（OSS/S3）。
- 不做电商比价、淘宝/京东商品链接抓取。
- 不在本地部署重型深度学习推理模型（如 PyTorch/Diffusion 本地权重推理）。
- 第一期不做跨设备云同步与 JSON 导入导出。

---

## 2. 数据模型（字段、类型、约束）

所有数据持久化在本地 SQLite 数据库（`backend/data/dadastyle.sqlite`），图片文件存储在本地目录（`backend/uploads/`）并通过 `/uploads/<filename>` 提供静态访问。所有时间字段采用 ISO-8601 UTC 字符串，日期字段采用 `YYYY-MM-DD`。

### 2.1 枚举约束（Enums）
- `Category`（一级分类）：`'top' | 'bottom' | 'dress' | 'outerwear' | 'shoes' | 'bag' | 'accessory'`
- `Season`（季节）：`'spring' | 'summer' | 'autumn' | 'winter'`
- `Occasion`（场合）：`'commute' | 'casual' | 'date' | 'sport' | 'formal' | 'home'`
- `WeatherCondition`（天气）：`'sunny' | 'cloudy' | 'rainy' | 'snowy' | 'windy'`
- `BodyType`（体型）：`'hourglass' | 'pear' | 'apple' | 'rectangle' | 'inverted_triangle' | 'unspecified'`
- `SkinTone`（肤色）：`'cool_fair' | 'warm_fair' | 'neutral' | 'warm_tan' | 'deep' | 'unspecified'`

### 2.2 表：`wardrobe_items`（衣橱单品）
| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT (UUID) | PK, NOT NULL | 单品唯一标识 |
| `name` | TEXT | NOT NULL, 1..80 字符 | 单品名称 |
| `category` | TEXT | NOT NULL, `Category` | 一级分类 |
| `sub_category` | TEXT | NULLABLE, <=40 字符 | 细分品类（如卫衣、牛仔裤） |
| `color` | TEXT | NOT NULL, 1..30 字符 | 主色调名称（如 奶油白、藏青） |
| `color_hex` | TEXT | NULLABLE, `^#[0-9A-Fa-f]{6}$` | 十六进制色值 |
| `seasons` | TEXT (JSON array) | NOT NULL, 非空 `Season[]` | 适用季节列表 |
| `occasions` | TEXT (JSON array) | NOT NULL, `Occasion[]` | 适用场合列表（可空数组） |
| `brand` | TEXT | NULLABLE, <=60 字符 | 品牌 |
| `price` | REAL | NOT NULL, `>= 0`, 默认 `0` | 购入价格（元） |
| `purchased_at` | TEXT | NULLABLE, `YYYY-MM-DD` | 购买日期 |
| `original_image_url` | TEXT | NOT NULL | 原图相对路径 `/uploads/...` |
| `cutout_image_url` | TEXT | NULLABLE | 抠图透明底路径 `/uploads/...` |
| `wear_count` | INTEGER | NOT NULL, `>= 0`, 默认 `0` | 累计穿着次数 |
| `last_worn_at` | TEXT | NULLABLE, `YYYY-MM-DD` | 最近一次穿着日期 |
| `notes` | TEXT | NULLABLE, <=500 字符 | 备注 |
| `created_at` | TEXT | NOT NULL | 创建时间 |
| `updated_at` | TEXT | NOT NULL | 更新时间 |

**派生计算字段（接口返回，不落库）：**
- `cpw`: `number` = `price === 0 ? 0 : round2(price / Math.max(wearCount, 1))`
- `isIdle`: `boolean` = `wearCount === 0` 或 `lastWornAt` 距当前日期 `> 90` 天

### 2.3 表：`outfits`（自由画布搭配方案）
| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT (UUID) | PK, NOT NULL | 搭配方案 ID |
| `name` | TEXT | NOT NULL, 1..80 字符 | 搭配名称 |
| `occasion` | TEXT | NOT NULL, `Occasion` | 主要适用场合 |
| `seasons` | TEXT (JSON array) | NOT NULL, 非空 `Season[]` | 适用季节 |
| `background_color` | TEXT | NOT NULL, `^#[0-9A-Fa-f]{6}$`, 默认 `#FAF8F5` | 画布底色 |
| `show_grid` | INTEGER (0/1) | NOT NULL, 默认 `0` | 是否显示画布网格 |
| `canvas_items` | TEXT (JSON array) | NOT NULL, 至少 1 项 | 画布元素数组（见下方结构） |
| `preview_image_url` | TEXT | NULLABLE | 合成预览图路径 |
| `notes` | TEXT | NULLABLE, <=500 字符 | 搭配备注 |
| `created_at` | TEXT | NOT NULL | 创建时间 |
| `updated_at` | TEXT | NOT NULL | 更新时间 |

`canvas_items` 元素约束：
- `itemId`: TEXT（必须存在于 `wardrobe_items`）
- `x`, `y`: NUMBER（归一化坐标 `0..1` 或像素 `0..1000`，规范采用相对画布百分比 `0..100`）
- `scale`: NUMBER（`0.1..5.0`）
- `rotation`: NUMBER（`-360..360`）
- `zIndex`: INTEGER（`0..999`）

### 2.4 表：`ootd_logs`（穿搭日历记录）
| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT (UUID) | PK, NOT NULL | 记录 ID |
| `date` | TEXT | NOT NULL, `YYYY-MM-DD` | 穿搭日期（允许同日多条） |
| `outfit_id` | TEXT | NULLABLE, FK -> `outfits.id` (SET NULL) | 关联搭配方案 ID |
| `item_ids` | TEXT (JSON array) | NOT NULL, 至少 1 个有效单品 ID（若关联 outfit 则自动合并） | 实际穿着的单品 ID 去重集合 |
| `weather_condition` | TEXT | NULLABLE, `WeatherCondition` | 当日天气 |
| `temperature_c` | REAL | NULLABLE, `-60..60` | 当日温度（℃） |
| `occasion` | TEXT | NOT NULL, `Occasion` | 场合 |
| `mood` | TEXT | NULLABLE, <=30 字符 | 心情标签 |
| `photo_url` | TEXT | NULLABLE | 实拍 OOTD 照片 |
| `notes` | TEXT | NULLABLE, <=500 字符 | 日记备注 |
| `created_at` | TEXT | NOT NULL | 创建时间 |

### 2.5 表：`user_profile`（单例，固定 `id = 'default'`）
| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| `id` | TEXT | PK, 固定 `'default'` | 单用户主键 |
| `nickname` | TEXT | NOT NULL, 默认 `'我的衣橱'` | 昵称 |
| `height_cm` | REAL | NULLABLE, `50..250` | 身高（cm） |
| `weight_kg` | REAL | NULLABLE, `20..300` | 体重（kg） |
| `body_type` | TEXT | NOT NULL, `BodyType`, 默认 `'unspecified'` | 体型 |
| `skin_tone` | TEXT | NOT NULL, `SkinTone`, 默认 `'unspecified'` | 肤色 |
| `preferred_styles` | TEXT (JSON array) | NOT NULL, `string[]`, 默认 `[]` | 风格偏好（如通勤简约、法式复古） |
| `city` | TEXT | NOT NULL, 默认 `'Shanghai'` | 常驻城市（天气查询用） |
| `default_model_photo_url` | TEXT | NULLABLE | 虚拟试穿默认全身照 |
| `updated_at` | TEXT | NOT NULL | 更新时间 |

### 2.6 表：`ai_settings`（单例，固定 `id = 'default'`）& `tryon_records`（试穿历史）
- `ai_settings`：
  - `llm_base_url` (TEXT), `llm_api_key` (TEXT), `llm_model` (TEXT)
  - `cutout_provider` (`'none' | 'removebg' | 'custom'`), `cutout_base_url` (TEXT), `cutout_api_key` (TEXT)
  - `vton_provider` (`'none' | 'fashn' | 'replicate' | 'dashscope' | 'custom'`), `vton_base_url` (TEXT), `vton_api_key` (TEXT), `vton_model` (TEXT)
  - `updated_at` (TEXT)
- `tryon_records`：
  - `id` (UUID PK), `person_image_url` (TEXT NOT NULL), `item_ids` (JSON array NOT NULL), `outfit_id` (TEXT NULLABLE), `result_image_url` (TEXT NULLABLE), `mode` (`'ai_vton' | 'fallback_overlay'`), `provider` (TEXT NOT NULL), `status` (`'completed' | 'failed'`), `error_message` (TEXT NULLABLE), `created_at` (TEXT NOT NULL).

---

## 3. 输入输出与接口契约（REST API）

后端默认监听 `http://127.0.0.1:3101`（支持环境变量 `PORT` 覆盖），所有业务接口前缀为 `/api`。

### 3.1 统一响应格式
- **成功响应**（HTTP `200` / `201`）：
  ```json
  { "ok": true, "data": { ... } }
  ```
- **失败响应**（HTTP `400` / `404` / `413` / `415` / `502` / `500`）：
  ```json
  { "ok": false, "error": { "code": "VALIDATION_ERROR", "message": "人类可读错误说明", "details": {} } }
  ```

### 3.2 健康检查与媒体上传
- `GET /api/health`
  - 输出：`{ status: "ok", db: "connected", timestamp }`
- `POST /api/uploads`
  - 输入：`multipart/form-data` 字段 `file`（或 JSON `{ base64, filename, mimeType }`）
  - 限制：仅允许 `image/jpeg | image/png | image/webp`，最大 **10 MB**。
  - 输出（201）：`{ url: "/uploads/<uuid>.<ext>", mimeType, size }`

### 3.3 电子衣橱 & 资产统计
- `GET /api/wardrobe`
  - 查询参数：`category?`, `season?`, `color?`, `q?`（模糊匹配名称/品牌/备注）, `idleOnly?` (`true|false`)
  - 输出：`WardrobeItem[]`（含派生字段 `cpw`, `isIdle`，按 `createdAt` 倒序）
- `POST /api/wardrobe`
  - 输入：`{ name, category, subCategory?, color, colorHex?, seasons, occasions?, brand?, price?, purchasedAt?, originalImageUrl, cutoutImageUrl?, notes? }`
  - 输出（201）：创建后的 `WardrobeItem`
- `GET /api/wardrobe/:id` / `PATCH /api/wardrobe/:id` / `DELETE /api/wardrobe/:id`
  - 删除单品时：若搭配方案引用了该单品，不强制阻断删除，但在搭配详情读取时标记缺失项或过滤无效项，防止页面崩溃。
- `GET /api/wardrobe/stats`
  - 输出：`{ totalCount, totalValue, averageCpw, idleCount, idleItems: WardrobeItem[], byCategory: { category, count, percentage, totalValue }[] }`
- `POST /api/wardrobe/cutout`
  - 输入：`{ imageUrl }`
  - 行为：若配置了抠图 Provider + API Key，则调用外部高精度抠图 API 并保存透明 PNG；否则执行本地轻量去纯色背景降级，返回 `{ cutoutImageUrl, engine: "ai" | "local_fallback", provider }`。
- `POST /api/wardrobe/recognize`
  - 输入：`{ imageUrl }`
  - 行为：若配置了 LLM Key，调用 OpenAI 兼容视觉模型返回结构化建议 `{ name, category, subCategory, color, seasons, occasions, engine: "ai" }`；未配置 Key 时返回 `{ engine: "manual_required", suggestion: null, message: "未配置视觉大模型 Key，请手动填写" }`。

### 3.4 自由画布搭配（Outfits）
- `GET /api/outfits`（支持 `?occasion=&season=&q=`）→ `Outfit[]`
- `POST /api/outfits`
  - 输入：`{ name, occasion, seasons, backgroundColor?, showGrid?, canvasItems, previewImageUrl?, notes? }`
  - 校验：`canvasItems` 非空，且每个 `itemId` 必须存在于 `wardrobe_items`，坐标/缩放/旋转/层级满足第 2.3 节约束。
  - 输出（201）：`Outfit`
- `GET /api/outfits/:id` / `PATCH /api/outfits/:id` / `DELETE /api/outfits/:id`

### 3.5 穿搭日历（OOTD Logs）
- `GET /api/ootd`（支持 `?month=YYYY-MM` 或 `?date=YYYY-MM-DD`）→ `OotdLog[]`（按 `date` 倒序、同日按 `createdAt` 倒序）
- `POST /api/ootd`
  - 输入：`{ date, outfitId?, itemIds?, weatherCondition?, temperatureC?, occasion, mood?, photoUrl?, notes? }`
  - 规则：
    1. 若提供 `outfitId`，自动合并该搭配方案下的全部有效 `itemIds` 与显式传入的 `itemIds` 并去重。
    2. 合并后 `itemIds` 必须至少包含 1 个有效单品 ID。
    3. **事务执行**：写入 `ootd_logs` 同时，对涉及的每个去重单品执行 `wear_count = wear_count + 1` 并重算 `last_worn_at = MAX(所有关联记录的 date)`。
- `DELETE /api/ootd/:id`
  - **事务执行**：删除记录，并对涉及的每个去重单品执行 `wear_count = MAX(wear_count - 1, 0)`，同时重算 `last_worn_at`（若无剩余记录则置为 `null`）。

### 3.6 天气 & 智能搭配推荐
- `GET /api/weather?city=Shanghai`
  - 行为：调用 Open-Meteo Geocoding + Forecast 免 Key 接口，返回 `{ city, temperatureC, condition, description, source: "open-meteo" }`；网络不可达或城市未找到时返回结构化错误，前端允许用户切换手动输入。
- `POST /api/recommendations`
  - 输入：`{ city?, manualWeather?: { condition, temperatureC }, occasion, stylePreference?, count? (1..5, 默认 3) }`
  - 输出：`{ weather, engine: "ai" | "local_rule", fallbackReason?, recommendations: [{ title, itemIds, items, reason, score }] }`

### 3.7 虚拟试穿（Virtual Try-On）
- `GET /api/tryon/history` → `TryonRecord[]`
- `POST /api/tryon`
  - 输入：`{ personImageUrl?, itemIds, outfitId? }`（若未传 `personImageUrl`，自动回退使用 `user_profile.defaultModelPhotoUrl`）
  - 行为：
    - 若已配置 VTON Provider + Key，调用外部 VTON API，将生成结果下载并持久化到 `/uploads/`，写入 `tryon_records`（`mode: "ai_vton"`）。
    - 若未配置 VTON Key，写入一条 `mode: "fallback_overlay"` 的记录并返回清晰提示与叠加预览所需数据，不报错崩溃。
- `DELETE /api/tryon/:id`

### 3.8 个人档案 & BYOK AI 配置中心
- `GET /api/profile` / `PUT /api/profile`
- `GET /api/settings/ai`：返回脱敏后的配置（`llmApiKeyMasked`, `hasLlmApiKey`, `cutoutApiKeyMasked`, `hasCutoutApiKey`, `vtonApiKeyMasked`, `hasVtonApiKey`），**绝对禁止返回明文 API Key**。
- `PUT /api/settings/ai`：更新配置；若某 Key 字段为 `undefined` 则保留原值，若传空字符串 `""` 则清空该 Key。
- `POST /api/settings/ai/test`：输入 `{ target: "llm" | "cutout" | "vton" }`，测试当前已保存配置（或请求体内临时传入配置）的连通性，返回 `{ reachable: boolean, latencyMs, message }`。

---

## 4. 边界情况、错误处理与安全约束

### 4.1 业务边界情况（Edge Cases）
1. **价格为 0 或穿着次数为 0 时的 CPW 计算**：
   - `price = 0` 时，`cpw = 0`（不出现 `NaN` 或 `Infinity`）。
   - `price > 0` 且 `wearCount = 0` 时，`cpw = price`（即 `price / max(wearCount, 1)`）。
2. **闲置衣物判定边界**：
   - `wearCount === 0` 必为闲置。
   - `lastWornAt` 距当前 UTC 日期严格大于 90 天（`diffDays > 90`）为闲置；恰好等于 90 天不算闲置。
3. **衣橱为空或单品不足时的智能推荐**：
   - 衣橱为空时，返回 `recommendations: []` 与友好提示，不抛出 500。
   - 仅有上装无下装（或仅有连衣裙）时，规则引擎支持“连衣裙独立成套”或“单品 + 外套/鞋包”优雅降级，不崩溃。
4. **同日多条 OOTD 与单品去重**：
   - 同一条 OOTD 里若 `outfitId` 和 `itemIds` 包含同一单品，该单品仅计数 `+1`（不重复累加）。
   - 同一天记录两套包含同一单品的 OOTD，该单品累加 `+2`；删除其中一条时减 `1`，且 `lastWornAt` 仍保留该日期。
   - 删除早于最新穿着日期的 OOTD 时，`lastWornAt` 保持最新日期不变；删除唯一一条 OOTD 时，`wearCount` 归 `0` 且 `lastWornAt` 置 `null`。
5. **虚拟试穿缺少人物底图**：
   - 请求未提供 `personImageUrl` 且 `user_profile.defaultModelPhotoUrl` 也为空时，返回 `400 VALIDATION_ERROR`（提示先上传人物照片或在个人档案设置默认全身照）。
6. **画布单品引用了已删除的衣橱单品**：
   - 创建/更新搭配方案时，引用不存在的 `itemId` 返回 `400 VALIDATION_ERROR`。
   - 读取历史搭配方案时，若关联的某单品后续被删除，接口正常返回方案并在 `missingItemIds` 中标注，避免 500。
7. **图片上传与路径遍历防护**：
   - 仅允许白名单 MIME（`image/jpeg`, `image/png`, `image/webp`）及真实魔数（Magic Bytes）校验，拒绝伪造后缀的脚本/HTML 文件（`415 UNSUPPORTED_MEDIA_TYPE`）。
   - 文件超过 10 MB 返回 `413 PAYLOAD_TOO_LARGE`。
   - 所有文件名由服务端生成 UUID，拒绝路径穿越（`../`）；抠图与试穿接口仅允许读取 `/uploads/` 下的本地合法文件，禁止任意本地文件读取（SSRF / LFI 防护）。

### 4.2 外部依赖出错与降级策略
| 场景 | 处理方式 | HTTP 状态 |
|---|---|---|
| 请求参数校验失败（Zod） | 返回字段级 `VALIDATION_ERROR` | `400` |
| 资源不存在（单品/搭配/日历/试穿） | 返回 `NOT_FOUND` | `404` |
| 外部 AI 接口超时（>30s）或返回 4xx/5xx | 推荐接口自动降级至本地规则引擎并返回 `fallbackReason`；抠图接口降级至本地轻量去背景；试穿接口记录 `status: "failed"` 并返回 `502 UPSTREAM_AI_ERROR` | `200`（已降级）或 `502` |
| Open-Meteo 天气接口超时/失败 | 返回 `502 WEATHER_UNAVAILABLE`，前端提示切换手动输入天气 | `502` |
| 外部自定义 BaseURL 校验 | 仅允许 `http://` 或 `https://` 协议；保存前校验 URL 合法性 | `400` |
| API Key 脱敏规则 | `len <= 8` 返回 `****`；`len > 8` 返回前 3 位 + `****` + 后 4 位；日志中严禁打印任何 API Key | - |
| SQLite 初始化/约束冲突 | 启动时自动建表并开启 `PRAGMA foreign_keys = ON`；写操作使用事务保证原子性 | `500` |

---

## 5. 验收标准清单（每条至少对应 1 个自动化测试）

| AC 编号 | 验收标准描述 | 对应测试文件 |
|---|---|---|
| `AC-01` | `GET /api/health` 返回 `200` 且 `db: "connected"` | `backend/tests/health-upload.test.ts` |
| `AC-02` | `POST /api/uploads` 接受合法 PNG/JPEG/WebP 并持久化，拒绝非法类型（415）与超限文件（413）及路径遍历 | `backend/tests/health-upload.test.ts` |
| `AC-03` | 衣橱单品 CRUD 完整可用，参数非法返回 400，不存在返回 404 | `backend/tests/wardrobe.test.ts` |
| `AC-04` | 衣橱筛选支持 `category`、`season`、`color`、`q`、`idleOnly` 组合查询 | `backend/tests/wardrobe.test.ts` |
| `AC-05` | 单品 CPW 计算正确（含 `price=0`、`wearCount=0`、`wearCount>0`）且闲置判定符合 `wearCount===0 || diffDays>90` | `backend/tests/wardrobe.test.ts` |
| `AC-06` | `GET /api/wardrobe/stats` 准确统计总件数、总花费、平均 CPW、闲置件数与各分类占比 | `backend/tests/wardrobe.test.ts` |
| `AC-07` | 抠图接口：未配置 Key 时走本地降级生成透明 PNG；配置 Key 时调用外部适配器并持久化结果 | `backend/tests/ai-vision.test.ts` |
| `AC-08` | 自动识别打标：未配置 Key 时返回 `manual_required`；配置 LLM Key 时解析返回结构化单品建议 | `backend/tests/ai-vision.test.ts` |
| `AC-09` | 自由画布搭配方案 CRUD 完整可用，校验 `canvasItems` 坐标/缩放/旋转/层级与单品存在性 | `backend/tests/outfits.test.ts` |
| `AC-10` | 当搭配方案引用的单品被删除后，读取该搭配不报错并在 `missingItemIds` 中标注 | `backend/tests/outfits.test.ts` |
| `AC-11` | 穿搭日历支持同一天记录多套，且支持关联 `outfitId` 与 `itemIds` 自动合并去重 | `backend/tests/ootd.test.ts` |
| `AC-12` | 新增 OOTD 自动使涉及单品 `wearCount + 1` 并更新 `lastWornAt`；删除 OOTD 自动 `-1`（下限 0）并重算 `lastWornAt` | `backend/tests/ootd.test.ts` |
| `AC-13` | 天气查询成功解析 Open-Meteo 响应；上游失败时返回 `502 WEATHER_UNAVAILABLE` | `backend/tests/recommendation.test.ts` |
| `AC-14` | 智能推荐本地规则引擎按温度映射季节、匹配场合、优先低穿着/闲置单品，并优雅处理空衣橱与连衣裙单件成套 | `backend/tests/recommendation.test.ts` |
| `AC-15` | 智能推荐在配置 LLM Key 时调用 AI 引擎，上游失败时自动降级至本地规则引擎并返回 `fallbackReason` | `backend/tests/recommendation.test.ts` |
| `AC-16` | 虚拟试穿：缺少人物照返回 400；未配置 Key 返回 `fallback_overlay` 并写入历史；配置 Key 时调用 VTON 适配器保存结果图与历史，支持删除历史 | `backend/tests/tryon.test.ts` |
| `AC-17` | 个人身材与风格档案可读取默认值并更新持久化，非法身高/体重返回 400 | `backend/tests/profile-settings.test.ts` |
| `AC-18` | BYOK AI 配置中心保存 Key 后，读取接口必须脱敏且绝不泄露明文；支持局部更新保留原 Key、传空字符串清空 Key 及连通性测试 | `backend/tests/profile-settings.test.ts` |
| `AC-19` | 前端自由画布状态机（添加、移动、缩放、旋转、置顶/置底、删除、背景切换）与 API 客户端单元测试全部通过 | `frontend/tests/canvas-store.test.ts` |
| `AC-20` | 静态检查（ESLint + TypeScript `tsc --noEmit` + 安全检查）与 UniApp H5/后端真实启动运行验证全部通过 | CI / CLI 验证 |

---

## 6. v1.0.6 迭代规范（AC-21 ~ AC-24）

### 6.1 透明抠图精修后处理（AC-21）
- 在本地开源 AI 抠图（`ai-cutout.ts`）与去人只留衣（`clothes-segment.ts`）输出透明 PNG 前，执行纯像素后处理 `refineAlphaMask(rgba, width, height)`：
  1. **连通域去噪**：4-邻域连通域扫描，移除面积小于主连通域 `1.5%`（且下限 `12px`）的孤立碎块/毛发杂点（`alpha = 0`）。
  2. **1px 边缘收缩去毛边**：对紧邻透明区的最外层前景像素进行轻度透明度衰减，消除衣物轮廓的白边/背景泛色。
- **边界情况**：全透明或极小图（`< 4px`）直接原样返回，不抛异常。

### 6.2 手动橡皮擦边界虚线与实时笔刷圈（AC-22）
- 在 `CutoutEraserSheet.vue` 中为可擦除画布容器添加清晰虚线边界框，并在按下/滑动擦除时实时显示跟随指针的 **虚线圆形笔刷指示圈**（直径随「小/中/大」笔刷实时变化，`pointer-events: none` 不拦截触摸事件）。

### 6.3 穿着次数手动修改（AC-23）
- `PATCH /api/wardrobe/:id`（后端与前端离线层保持同构）新增可选字段 `wearCount`：整数，`0 <= wearCount <= 9999`，负数或非整数返回 `400 VALIDATION_ERROR`。
- 修改 `wearCount` 时同步规则：`wearCount === 0` 则 `lastWornAt = null`；`wearCount > 0 && !lastWornAt` 则 `lastWornAt` 设为当日 UTC 日期；并立即重算返回最新 `cpw` 与 `isIdle`。
- 前端单品详情抽屉提供 `[ -1 ]`、`[ 可编辑数字框 ]`、`[ +1 ]` 步进器，实时联动展示最新 CPW。

### 6.4 淘宝商品截图 AI 自动识价与填表（AC-24）
- `POST /api/wardrobe/recognize` 扩展可选参数 `mode?: 'garment' | 'taobao_screenshot'`（默认 `'garment'`）。
- 响应 `suggestion` 扩展可选字段 `price?: number`（`>= 0`）与 `brand?: string`。
- `mode === 'taobao_screenshot'` 时使用专用视觉提示词，从淘宝商品页截图中提取单品名称、价格（自动清洗 `¥`/`￥`/中文前缀为纯数字）、品牌、分类、主色调、季节与场合，前端一键回填表单（不覆盖用户已上传的干净抠图）。
- 未配置 LLM Key 或解析不到价格时优雅降级提示手动填写，绝不崩溃。

---

## 7. v1.0.7 迭代规范（AC-25 ~ AC-27）

### 7.1 浅色衣物保洞抠图 + 橡皮擦「恢复画笔」（AC-25）
- `refineAlphaMask(rgba, width, height)` 升级：
  1. 前景置信度阈值放宽至 `alpha > 90`（避免白底浅色打底衫/白衬衫内部被误判透明）。
  2. 新增 **内部空洞自动填充（Interior Hole-Fill）**：从图像四边向外做背景连通域标记，凡是**未与图像四边相连的内部透明空洞**，自动恢复为不透明（`alpha = 255`），防止浅色衣物中间被抠穿。
- `CutoutEraserSheet.vue` 升级：接收 `originalImageUrl` 与 `imageUrl`，新增 **`[ 擦除 / 恢复原图 ]`** 双模式切换——用户可用「恢复画笔」直接把误抠掉的浅色衣角/下摆从原图涂回来。

### 7.2 衣橱与搭配全链路季节标签与筛选（AC-26）
- **衣橱页**：
  - 新增横向季节筛选胶囊（`全部季节 / 春 / 夏 / 秋 / 冬`），支持与一级分类、闲置状态、关键词组合筛选。
  - `WardrobeCard.vue` 展示单品季节标签（如 `春·秋`）。
  - 单品详情抽屉支持查看与修改 `seasons`（至少保留 1 个季节），并通过 `PATCH /api/wardrobe/:id` 持久化。
- **搭配页**：
  - 底部衣橱单品托盘支持按季节筛选；「搭配册」抽屉支持按季节筛选已保存的搭配方案并展示方案季节胶囊。

### 7.3 女性高阶自由搭配画布升级（AC-27）
- 底部衣橱托盘补齐全部 8 个分组：`全部 / 上装 / 下装 / 连衣裙 / 外套 / 鞋履 / 包包 / 配饰`。
- 新增 **一键杂志排版（`computeLookbookLayout`）**：根据画布上每件单品的品类（上装/下装/连衣裙/外套/鞋履/包包/配饰）自动计算不重叠的杂志风平铺坐标与缩放比例。
- 新增 4 种画布氛围样式（`纯色` / `点阵网格` / `法式杂志框` / `奶油拍立得`）及可选的杂志风季节角标（`SPRING` / `SUMMER` / `AUTUMN` / `WINTER`）。


---

## 8. v1.1.0 迭代规范（AC-28 ~ AC-33）

### 8.1 手动橡皮擦缩放与平移（AC-28）
- `CutoutEraserSheet.vue` 支持 **1.0x ~ 4.0x 缩放** 与画布平移：
  - 移动端支持**双指捏合缩放 + 双指拖动平移**，单指保持专注擦除/恢复原图不误触。
  - 提供画布下方快捷按钮：**「缩小」「100% 复位」「放大」**，显示当前倍率。
- 缩放后擦除落点与笔刷半径必须基于 `<canvas>` 实际屏幕边界精确换算，确保指哪擦哪、不偏移。

### 8.2 选图与淘宝截图取消不卡死（AC-29）
- `chooseAndSaveImage()` 与 `chooseAndUploadImage()` 在浏览器/Capacitor WebView 中改用可控的原生 `<input type="file">`，同时监听 `change`、`cancel` 与 `window.focus` / `visibilitychange` 回焦兜底，用户取消选图时 Promise 必须在有限时间内 cleanly reject（`'已取消选择图片'`），绝不悬空挂起。
- 录入/详情弹窗关闭时同步清理 `busy` 状态，彻底杜绝按钮永久锁死。

### 8.3 已存单品详情页更换图片与重新抠图（AC-30）
- `PATCH /api/wardrobe/:id`（后端与前端离线层同构）支持更新 `originalImageUrl` 与 `cutoutImageUrl`。
- 前端单品详情抽屉新增「更换照片」「一键抠图」「去人只留衣」「手动橡皮擦」4 项操作；用户可基于原图重新抠图、微调并点击「保存修改」持久化，不改图时保持原图不变。

### 8.4 日历记录穿搭分类筛选单品（AC-31）
- 日历页「记穿搭 / 修改穿搭」抽屉的选单品区域新增分类胶囊筛选（`全部 / 上装 / 下装 / 连衣裙 / 外套 / 鞋履 / 包袋 / 配饰`），切换分类不清空已勾选的其他分类单品。

### 8.5 日历支持修改已记录的穿搭与穿着次数联动（AC-32）
- 后端与前端离线层均新增 `PUT /api/ootd/:id`：
  - 请求体可更新 `outfitId`、`itemIds`、`occasion`、`mood`、`notes`、`weatherCondition`、`temperatureC`；若传 `outfitId` 则自动合并该搭配单品并去重；最终 `itemIds` 不能为空（否则返回 `400 VALIDATION_ERROR`）；记录不存在返回 `404 NOT_FOUND`。
  - **事务联动穿着次数**：对比旧 `itemIds` 与新 `itemIds`，被移除单品 `wearCount = Math.max(0, wearCount - 1)`，新增单品 `wearCount += 1`，且受影响单品全部重算 `lastWornAt` 与 `cpw`。
- 前端日历当日 OOTD 卡片右上角新增「编辑」按钮，点击回填原记录并支持保存更新。

### 8.6 莫兰迪浅色系皮肤主题（AC-33）
- 新增 5 套低饱和莫兰迪浅色皮肤预设：
  1. `cream`：**奶油燕麦**（默认）
  2. `rose`：**干枯玫瑰粉**
  3. `sage`：**鼠尾草抹茶绿**
  4. `mist`：**海盐雾霾蓝**
  5. `lavender`：**薰衣草芋泥紫**
- 主题工具 `frontend/src/utils/theme.ts` 负责注册色板、动态写入根元素 CSS 变量（`--bg-canvas`、`--bg-surface`、`--bg-soft`、`--accent-*`、`--grad-cream`、`--grad-oat-rose`、`--text-primary`、`--text-secondary`）并持久化至本机存储；启动时自动恢复。
- 「我的」页面新增「主题皮肤」卡片，展示 5 套色板预览与选中态，点击即时全站生效。


---

## 9. v1.2.0 迭代规范（AC-34 ~ AC-36）

### 9.1 一键导出 / 导入衣橱备份（AC-34）
- 后端与前端离线层同构提供：
  - `GET /api/backup/export`：返回版本化备份快照 `{ version: 1, exportedAt, app: 'shiyi', data: { profile, wardrobe, outfits, ootd } }`。
  - **安全约束**：备份快照**严禁包含任何 AI API Key / BaseURL 明文**，避免用户分享或迁移备份文件时泄露密钥。
  - `POST /api/backup/import`：接收 `{ mode: 'merge' | 'replace', backup }`。
    - `replace`：清空现有衣橱/搭配/日历数据并全量还原备份（用于换机或切换正式签名无损迁移）。
    - `merge`：保留现有数据，仅补充备份中不存在的新 ID 单品、搭配与 OOTD 记录。
    - 非法结构或未知版本返回 `400 VALIDATION_ERROR`，不破坏现有数据。
- 前端「我的」页面新增「数据备份与换机迁移」卡片，支持一键导出 `.shiyi.json` 文件与选择备份文件恢复（可选合并/覆盖）。

### 9.2 衣橱可视化体检报告（AC-35）
- 纯函数 `buildWardrobeReport(items: WardrobeItem[])` 计算：
  - `totalCount`、`totalValue`、`averageCpw`、`idleCount`、`paybackRate`（穿着次数 `>= 3` 的单品占比，0–100 整数）。
  - `colorStats`：按单品颜色名称聚合件数与占比（降序，最多展示前 6 组 + 其余归为「其他」），附带展示色值 `hex`。
  - `categoryStats`：按分类聚合件数、总花费与花费占比（降序）。
  - `bestValueTop`：按 CPW 升序取前 3 件（仅统计 `price > 0 && wearCount > 0`）。
  - `priciestIdleTop`：按单价降序取前 3 件闲置单品（`isIdle === true && price > 0`）。
- 前端「衣橱」页资产总览卡新增「衣橱体检 →」入口，点击弹出可视化体检报告抽屉。

### 9.3 杂志感 OOTD 海报 & 月度九宫格导出（AC-36）
- 纯渲染模块 `poster-renderer.ts` 使用原生 HTML5 Canvas 生成 `1080×1440` 高清 PNG 海报：
  - **搭配画布杂志海报**：渲染当前莫兰迪/奶油背景、画布上的所有单品图层（含位置/缩放/旋转/层级）、搭配名称、季节/场合胶囊、单品总价与底部 `拾衣 · Shiyi` 精致角标。
  - **月度 OOTD 九宫格复盘海报**：渲染当月最多 9 套打卡记录（日期、代表单品图、场合标签与本月总打卡套数），支持空月份优雅提示。
- 新增通用预览弹窗 `PosterPreviewSheet.vue`，展示高清预览图并提供「保存到本地」一键下载能力；入口分别位于「搭配」页与「日历」页。


---

## 10. v1.3.0 迭代规范（AC-37 ~ AC-39）

### 10.1 相册批量选图入库（AC-37）
- `storage-adapter.ts` 新增 `chooseMultipleImages(maxCount = 9): Promise<string[]>`，支持相册一次多选最多 9 张图片并自动压缩，取消选图时 cleanly reject，绝不锁死界面。
- 新增 `BatchImportSheet.vue`，支持批量预览、逐条修改名称/分类/价格、一键批量快速去底，以及一键按队列批量写入 `/api/wardrobe`（展示实时进度）。

### 10.2 出行打包清单（AC-38）
- 新增纯逻辑模块 `packing-list.ts`：
  - `buildPackingItems(outfits, selectedOutfitIds, wardrobe)`：自动提取所选多套搭配方案中的所有单品并按 ID 去重、按品类排序，生成行李清单。
  - 支持创建多个行程清单（行程名、天数、关联搭配、已装箱勾选状态）并持久化至本机存储。
- 新增 `PackingListSheet.vue`（入口在「搭配」页顶部「行李箱」按钮），支持新建行程、勾选搭配自动汇总单品、逐件打勾装箱与查看装箱进度。

### 10.3 购物前心愿单试搭（AC-39）
- 新增纯逻辑模块 `wishlist-store.ts`：支持心愿单单品的增删查与持久化存储，及转化为正式入库参数。
- 新增 `WishlistSheet.vue`（入口在「衣橱」页顶部「心愿单」按钮），支持录入心仪单品（选图 + 可选快速去底 + 名称/价格/分类），提供：
  - **「去画布试搭」**：将心愿单品直接带入自由搭配画布，与现有衣橱真实衣物试搭，避免买错闲置。
  - **「已买 · 转入衣橱」**：一键转为正式衣橱单品并从心愿单移除。


---

## 11. v1.3.1 体验与算法修复规范（AC-40 ~ AC-42）

### 11.1 AI 虚拟试穿人体比例对齐与体型选择（AC-40）
- 新增纯布局引擎 `tryon-layout.ts`：`computeTryonOverlayStyle(category, bodyType, adjustments)`：
  - 按衣物品类精确锚定人体部位：`top` / `outerwear`（肩胸区）、`bottom`（腰腿区）、`dress`（肩至膝）、`shoes`（脚部）、`bag` / `accessory`（体侧）。
  - 结合所选体型（`slim` / `hourglass` / `pear` / `apple` / `rectangle` / `inverted_triangle` / `curvy`）动态调整各部位的肩宽/腰臀宽度与衣长比例。
  - 试穿页直接提供**体型切换胶囊**与**缩放/上下/宽窄微调控件**，适配任意全身照比例。

### 11.2 温度推荐严格合理性过滤（AC-41）
- 前后端推荐引擎与 AI 推荐前置过滤统一引入温度合理性规则：
  - `temperatureC <= 10`（严寒/深冬）：剔除仅标注 `summer` 的单品及夏装关键词（短袖/短裤/吊带/凉鞋/背心），优先保留冬/秋装并必配外套（若衣橱有）。
  - `temperatureC >= 26`（炎夏）：剔除仅标注 `winter` 的单品及冬装关键词（羽绒/棉服/呢大衣/加绒/高领毛衣），不强制配厚外套。
  - `11 ~ 25℃`（春秋过渡）：优先匹配对应季节及跨季单品，屏蔽极端反季单品；且单套搭配严禁品类冲突（不同时出现连衣裙+下装或两件下装）。

### 11.3 批量入库升级为 AI 精准抠图 + 去人只留衣（AC-42）
- `BatchImportSheet.vue` 批量去底升级为优先调用高精度 `runLocalOpenSourceCutout`（含浅色衣物护洞与边缘去噪），同时新增「批量去人留衣」（调用离线 `extractClothingOnly`），仅在模型异常时降级至快速去底。


---

## 12. v1.4.0 迭代规范（AC-43 ~ AC-46）

### 12.1 首次启动 4 步新手引导（AC-43）
- 新增 `onboarding.ts` 状态管理（`hasCompletedOnboarding` / `markOnboardingCompleted` / `resetOnboarding`）与 `OnboardingModal.vue`（4 步卡片式引导：拍衣入橱 → 自由搭与试穿 → 打卡算回本 → 换机备份与莫兰迪皮肤）。
- 首次打开衣橱页自动弹出，支持「跳过」「上一步」「下一步」「开始体验」；完成后持久化标记不再打扰，可在「我的」页随时重新打开。

### 12.2 原生微信转发备份（AC-44）
- 集成 `@capacitor/filesystem` 与 `@capacitor/share`，在 Android 原生环境下导出 `.shiyi.json` 备份时，自动写入缓存目录并调起安卓系统原生分享面板（支持一键转发至「微信 → 文件传输助手」）；H5 端保持浏览器下载兜底。

### 12.3 全站莫兰迪皮肤零延迟跨 Tab 同步（AC-45）
- `applyMorandiTheme` 仅在 `:root`（`document.documentElement`）写入 CSS 变量并清理 `uni-page`/`uni-page-body` 上的旧内联覆盖，且 5 个 Tab 页在 `onShow` 中自动同步已选主题，切换皮肤后切回衣橱等任意页面立即生效，无需切后台。

### 12.4 全站 UI 减法整理（AC-46）
- 「衣橱」页：批量入库收进录入抽屉顶部切换；顶部快捷区精简为轻巧 2 格胶囊条（`衣橱体检` · `购物心愿单`）。
- 「搭配」页：顶部精简为 3 个胶囊（`搭配册` | `更多 ⋯` + `保存`），`更多 ⋯` 收纳「生成杂志海报 / 出行行李箱 / 清空画布」。
- 「日历」页：当日无记录时隐藏右下角重复的悬浮 `+ 记今日穿搭` 按钮；月份栏恢复极简，本月海报移至下方标题右侧轻量文字入口。
- 「我的」页：修复备份按钮文字垂直居中对齐，并新增「重新查看新手引导」入口。


---

## 13. v1.5.0 极简智能合并版规范（AC-47 ~ AC-51）

### 13.1 单张 + 批量录入二合一（AC-47）
- 取消「单件 / 批量」模式切换栏，点 `+` 打开录入抽屉后，选图默认支持相册多选（1–9 张）：
  - 选 **1 张**：自动进入单件精修表单；
  - 选 **2–9 张**：同一抽屉自动切换为批量预览列表，支持批量 AI 精准抠图 / 去人留衣并一键存入。

### 13.2 录入页 5 按钮精简为 3 按钮（AC-48）
- 图片操作区精简为 **「智能抠图」「手动精修」「AI 识图填表」** 3 个核心按钮 + 轻量模式切换（`自动去底 / 去人留衣`），`AI 识图填表` 同时支持衣服图打标与淘宝截图自动识价。

### 13.3 衣橱首页极简减负（AC-49）
- 移除资产卡下方的独立快捷条；点击资产总览卡直接打开「衣橱体检报告」，「心愿单」收至顶部标题栏右侧轻量胶囊，让首屏直接露出更多衣物。

### 13.4 虚拟试穿比例微调默认折叠（AC-50）
- 试穿舞台保留 7 种体型切换，将 7 个位置/宽窄微调按钮默认折叠在「位置微调 ▾」开关内，按需展开。

### 13.5 备份入口 3 合 2 + 导入前防误操作确认（AC-51）
- 「我的」页备份区精简为 **「导出转发微信」** 与 **「导入恢复」** 两个主按钮；点击「导入恢复」选完备份文件后，弹出安全确认弹窗展示备份件数并二选一（合并导入 / 覆盖恢复），防止误覆盖。
- 新手引导同步更新为贴合 `v1.5.0` 极简交互的 4 步说明。
