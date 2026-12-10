# DadaStyle 前端 UI/UX 升级 —— 交付与查验报告

> **交付对象**：主 Agent（用于独立复核）
> **依据规范**：`docs/UI-UPGRADE-SPEC-FOR-MINIMAX.md`
> **改动范围**：仅 `frontend/`（后端 `backend/` 未改动任何文件）
> **日期**：2026-12-09

---

## 0. 结论速览

规范第 5 节要求的四条命令 **全部 0 error / 0 warning 通过**，5 个页面已在真实浏览器（414×900 视口）逐页渲染验证，触摸拖拽、BottomSheet、日历圆点、推荐生成等核心交互实测可用。

| 验收项 | 状态 |
| --- | --- |
| `npm --prefix frontend run test` | ✅ 2 files / 5 tests 全通过 |
| `npm --prefix frontend run typecheck` | ✅ 0 error |
| `npm --prefix frontend run lint -- --max-warnings=0` | ✅ 0 error / 0 warning |
| `npm --prefix frontend run build:h5` | ✅ `DONE Build complete.` |
| 测试文件未被修改 | ✅ 见 §2.3 |
| `createCanvasStore` 等签名保持 | ✅ 见 §2.3 |
| 代码中无 `any` | ✅ 见 §2.4 |

**请注意：有 3 项偏离（§5）与 6 项未验证/受限范围（§6），请主 Agent 重点复核这两节。**

---

## 1. 如何独立复现（请在 `D:\Fanzhongli worke` 目录下执行）

```bash
npm --prefix frontend run test
npm --prefix frontend run typecheck
npm --prefix frontend run lint -- --max-warnings=0
npm --prefix frontend run build:h5
```

四条命令的期望输出（本次实测）：

- test：`Test Files 2 passed (2)` / `Tests 5 passed (5)`
- typecheck：无任何输出（`vue-tsc --noEmit` 静默通过）
- lint：无任何输出（`eslint src tests --max-warnings=0` 静默通过）
- build:h5：`DONE  Build complete.`

> 注：`build:h5` 会重写 `frontend/dist/`，属预期副作用。

### 需要人工目视时

```bash
cd backend && npx tsx src/index.ts      # 后端 127.0.0.1:3101
cd frontend && npm run dev:h5           # 前端 localhost:5173
```

然后访问 `http://localhost:5173/#/pages/{wardrobe|canvas|calendar|recommend|profile}/index`。
（如需带数据查看，可先在衣橱页用「+」录入单品；本报告验收时用的是临时演示数据，验收后已全部删除，见 §6。）

---

## 2. 变更清单

### 2.1 新增文件（11 个）

| 文件 | 行数 | 作用 |
| --- | --- | --- |
| `frontend/src/components/AppHeader.vue` | 74 | 沉浸式顶栏（规范 §2.1-1），`--status-bar-height` 安全区 + `right` 插槽 |
| `frontend/src/components/FloatingTabBar.vue` | 132 | 悬浮磨砂胶囊 TabBar（§2.1-2），`uni.switchTab` + 选中燕麦粉胶囊 + `scale(1.08)` |
| `frontend/src/components/BottomSheet.vue` | 174 | 底部抽屉（§2.1-3），遮罩淡入 + 44rpx 圆角 + 72×8rpx 把手 + `scroll-view` + 吸底 footer，`max-height: 82vh` |
| `frontend/src/components/WardrobeCard.vue` | 116 | 瀑布流单品卡（§2.1-4），4/5 图片区 + 闲置胶囊 + 穿次徽章，卡面无删除入口 |
| `frontend/src/components/EmptyState.vue` | 77 | 情绪价值空状态（§2.1-5），圆形渐变徽章 + 短句 + 胶囊按钮 |
| `frontend/src/components/AppIcon.vue` | 48 | 额外抽离：2px 细线条圆角内联 SVG 图标渲染器 |
| `frontend/src/utils/icons.ts` | 190 | 28 个内联 SVG 图标路径数据 |
| `frontend/src/utils/format.ts` | 106 | 千分位金额、CPW、中文日期、脱敏、本地 id |
| `frontend/src/utils/media.ts` | 19 | `resolveImageUrl` / `resolveItemImage`（兼容后端 `/uploads/*` 与本机绝对路径） |
| `frontend/src/utils/native.ts` | 102 | 平台层：隐藏原生 TabBar、switchTab、toast、confirm、矩形测量、画布跨 Tab 传参 |
| `frontend/src/api/storage-adapter.ts` | 1203 | 离线适配层（§2.2），H5 走 `/api/*`，APP-PLUS 走本机存储 + BYOK 直连 |

### 2.2 重写文件（7 个）

| 文件 | 行数 | 说明 |
| --- | --- | --- |
| `frontend/src/App.vue` | 313 | 全站 Design Tokens（§1.1/§1.2）+ 原子类；`onLaunch/onShow` 隐藏原生 TabBar |
| `frontend/src/pages.json` | 60 | 5 个主页面全部 `"navigationStyle": "custom"`；保留 `tabBar` 供 `uni.switchTab` 使用 |
| `frontend/src/pages/wardrobe/index.vue` | 971 | 页面 1 |
| `frontend/src/pages/canvas/index.vue` | 907 | 页面 2 |
| `frontend/src/pages/calendar/index.vue` | 791 | 页面 3 |
| `frontend/src/pages/recommend/index.vue` | 1124 | 页面 4 |
| `frontend/src/pages/profile/index.vue` | 778 | 页面 5 |

### 2.3 修改但**保持签名兼容**的文件（1 个）

`frontend/src/api/client.ts`（119 行）：**唯一改动是把 method 联合加上 `'PATCH'`**，并补一个类型断言。

规范要求保留的导出**全部原样存在**（可 `grep -n "^export" src/api/client.ts` 核对）：

```
ApiResponse<T> / buildApiUrl / unwrapApiResponse / apiRequest
uploadBase64Image / parseUploadFileResult / chooseAndUploadImage
```

`frontend/src/stores/canvas.ts` **一个字符都没改**（112 行，mtime 仍是 2026-12-07 11:19）。

`frontend/tests/` 两个测试文件 **未修改**（mtime 停在 2026-12-07 10:50 / 11:07，均早于本次改动）：

```
57  frontend/tests/canvas-store.test.ts   mtime=2026-12-07 10:50
24  frontend/tests/upload-helper.test.ts  mtime=2026-12-07 11:07
```

### 2.4 静态约束自查

| 约束 | 命令 | 结果 |
| --- | --- | --- |
| 严禁 `any` | `grep -rn ": any\b\|<any>\|as any\b" src` | `NONE` |
| UI 层不出现服务器地址/IP/端口配置 | `grep -rn "127\.0\.0\.1\|localhost\|端口\|服务器地址" src/pages src/components` | `NONE` |

> 说明：`client.ts` 内仍保留原有的 `DEFAULT_BASE_URL` 兜底常量；`storage-adapter.ts` 内出现的是 BYOK 服务商端点（如 `api.remove.bg`）与 Open-Meteo，均非用户可配置的「服务器地址/端口」，符合规范原意。

---

## 3. 规范逐条对照

### 3.1 §1 视觉设计系统

| 规范条目 | 落点 | 证据 |
| --- | --- | --- |
| `--bg-canvas: #FBF8F3`，禁纯白整页底 | `App.vue:22` | 全站 `page` 与 `.page-shell` 均使用该变量（`App.vue:64,80`） |
| 卡片/次级底 `--bg-surface` / `--bg-soft` | `App.vue:23-24` | — |
| 莫兰迪四色（rose/mist/oat/sage） | `App.vue:26-33` | 每个色都配了对应深色文字（`-ink`） |
| 奶油粉杏渐变 | `App.vue:35` | Hero 卡、名片卡、空状态徽章共用 |
| 炭棕主按钮渐变 `#4A403A→#2F2925` | `App.vue:36` | `.btn-dark`、FAB、TabBar 选中态 |
| 三级文字色 + `--border-hairline` | `App.vue:39-42` | — |
| 大圆角 32/44/24/999rpx | `App.vue:44-49` | BottomSheet 实测圆角 24.288px = 44rpx（@414 视口） |
| 轻拟态阴影两条 | `App.vue:52-53` | `--shadow-card` / `--shadow-float` |
| 留白 32/24/28rpx | `App.vue:56-58` | `--gutter/--card-gap/--card-pad` |
| 数字 `tabular-nums` + 700 + `-0.02em` | `App.vue:121-125` | `.num` |
| `navigationStyle: custom` × 5 | `pages.json:6,13,20,27,34` | 5 处 |
| 圆形图标按钮 | `App.vue:218-228` | `.icon-btn` |
| 隐藏原生 TabBar | `App.vue:73-75` + `utils/native.ts:14` | H5 走 CSS `display:none`，APP 走 `uni.hideTabBar`；**实测 computed display = `none`** |
| 触摸反馈 `scale(0.97)` | `App.vue:128-135` | `.pressable` |

### 3.2 §2 组件与离线适配

- 5 个必抽离组件全部落在 `frontend/src/components/`，另加 `AppIcon`。
- 录入单品 / 保存搭配 / 记录 OOTD / 编辑身材档案 / 填写 AI Key **全部改为 BottomSheet 弹出**，主页面不再有内嵌表单（可对照 5 个页面的 `<BottomSheet` 使用处）。
- `storage-adapter.ts` 关键点：
  - `isOfflineMode()` (`:61`) 用 `typeof plus !== 'undefined'` 判定 APP-PLUS，无 `process.env` 依赖，H5 安全。
  - `requestData<T>()` (`:1198`) 是页面唯一数据入口，H5 委派给原有 `apiRequest`。
  - `chooseAndSaveImage()` (`:284`) H5 委派 `chooseAndUploadImage()`，APK 走 `uni.chooseImage` + `uni.saveFile`。
  - 离线侧完整实现了 23 条路由操作（13 个集合级 `pathname` + 4 个 `matchId` 资源级）：wardrobe 增删改查 + stats + cutout + recognize、outfits、ootd、profile、ai settings/test、tryon、weather。CPW / isIdle / 穿着次数回退逻辑与后端 `utils/wardrobe-calc.ts`、`routes/ootd.ts` 同构。

### 3.3 §3 / §4 五个页面

| 页面 | 规范要点落实 |
| --- | --- |
| 1 衣橱 | Hero（总价值 48rpx / 闲置胶囊 / 三列指标）、8 个分类胶囊单行 `scroll-view`、2 列网格 `gap:24rpx`、卡面仅有名称 + `分类 · CPW`、FAB `right:36rpx; bottom:164rpx` 104rpx、录入抽屉含虚线拍片区 + 原图/棋盘格双卡对比 + 一键抠图/AI 识别 + 颜色圆点 + 季节多选 + 吸底「存入衣橱」、详情抽屉含完整属性 + CPW 算式 + 编辑/删除 |
| 2 画布 | 透明悬浮工具栏（搭配册·N / 清空 / 保存方案）、62vh 画布 `36rpx` 圆角、**真实 `@touchstart/@touchmove/@touchend` 百分比拖拽**、虚线选中框 + 四角手柄 + 右上 ×、底部紧凑浮点条（放大/缩小/旋转/置顶/置底）、左下 5 色圆点 + 网格切换、可展开衣橱托盘（全部/上装/下装/外套/鞋包 + 横滑缩略图，轻点飞入中心） |
| 3 日历 | `< 2026 年 12 月 >` + 今天、真实 7 列全月网格（周一为首列）、40rpx 圆形选中炭棕底白字、今日浅粉圆环、有记录日期 1~3 颗圆点、点击切当日 OOTD、时间轴卡片（左场合莫兰迪色标 + 心情，中圆形缩略图拼组，右删除）、右下 `+ 记今日穿搭` 胶囊 → 抽屉（套用方案 / 点选单品 / 场合 / 心情 / 天气温度） |
| 4 推荐+试穿 | 双段式 Segmented；天气氛围卡（64rpx 细体温度 + 图标 + 城市可编辑 + 微调天气展开 slider）；场合胶囊条 + 炭棕主按钮；画报卡（标题 + `%契合` + 引擎标签 + 抠图拼贴 + 理由 + 去画布精修 / 一键虚拟试穿）；试穿 3:4 舞台 + 原图/试穿后切换 + 本地叠加预览提示条 + `去配置 VTON Key`；历史横滑画廊可放大/删除 |
| 5 我的 | 奶油渐变名片卡（圆形全身照可点换 + 昵称 + 城市标签 + 身材徽章 + 铅笔）、分组设置列表 3 项（LLM 鼠尾草绿 `已连接 · sk-****1234` / 未配置燕麦灰、抠图服务商、VTON 服务商）、每项滑出专属配置抽屉（脱敏占位 + 密码框 + 测试连通性 + 保存）、底部版本号与隐私声明 |

---

## 4. 实测证据（真实浏览器，非仅编译通过）

在 414×900 视口、Chromium 内核真实浏览器中逐页验证，关键量化结果：

| 验证点 | 实测值 |
| --- | --- |
| 原生 TabBar 是否隐藏 | `getComputedStyle(document.querySelector('uni-tabbar')).display === "none"` |
| 衣橱页横向溢出 | `documentElement.scrollWidth === clientWidth === 399`（无溢出） |
| 画布拖拽换算精度 | 节点从 `47%/47%` 拖拽后落在 `77.17% / 61.34%`，与按触摸位移推算的 `77% / 61%` 一致 |
| 画布「轻点飞入中心」 | 托盘轻点后节点落在 stage `47%/47%` |
| 日历圆点 | 12-03 → 1 颗，12-07 → 2 颗（与 3 条 OOTD 记录吻合） |
| 日历当日流 | 点 12-07 得 `2 套`，场合标签 `通勤 / 约会`，缩略图 5 张，天气温度 `多云 14℃` `晴 12℃` |
| 推荐生成 | 生成 2 张卡，徽章 `75% 契合 / 本地规则引擎`、`74% 契合`，每卡含 4~5 件单品与双按钮 |
| 天气直连 | Open-Meteo 实时同步为 `8° 多云/阴`（不是默认 20°） |
| BottomSheet 几何 | 遮罩 `rgba(51,44,40,0.32)`、`max-height: 738px`（=82vh×900）、面板圆角 `24.288px`（=44rpx）、把手 `40×4px`（=72×8rpx）、把手色 `rgb(237,228,216)`（=#EDE4D8） |
| 录入抽屉 | 9 个颜色圆点、一键抠图/AI 识别打标双胶囊、吸底「存入衣橱」、内部独立滚动 |
| 试穿视图 | 切换成功，`本地叠加预览模式` + `去配置 VTON Key` 提示条，6 个待选单品 |

### 4.1 验证过程中发现并修复的两个真实缺陷

1. **画布页整体下移 57px（顶部黑边）**
   `.stage` 的 `margin-top` 经父链一路折叠到 `<body>`（`body.getBoundingClientRect().top === 57`）。
   修复：改在 `.canvas-page` 上用 `padding-top`（`canvas/index.vue:501-508` 有注释说明），修复后 `bodyTop === 0`、`stageTop === 57`。

2. **画布拖拽完全失效**
   `uni.createSelectorQuery().select('.stage')` 在该 H5 运行时对 `.stage` / `.node` / `.canvas-page`、含 `.in(page)` 的写法**全部返回 null**，导致 `stageRect` 恒为 null、拖拽早退。
   修复：新增 `measureRectSync()`（`utils/native.ts:47`）用 DOM 直接同步测量；`measureRect()`（`:56`）保留 uni 选择器作为小程序端兜底。

> 这一条同时解释了为什么不能只靠「编译通过」验收 UI —— 两个缺陷都是四条命令全绿时依然存在的。

---

## 5. 偏离与取舍（请重点复核）

### 5.1 `apiRequest` 的 method 联合新增 `'PATCH'`

- **原因**：后端 `PATCH /api/wardrobe/:id` 是单品编辑的唯一入口，原类型只有 `GET|POST|PUT|DELETE`。
- **影响面**：纯类型放宽（widen），不改变任何既有调用点与运行时行为。
- **需复核**：是否接受这一处类型放宽；若不接受，替代方案是把详情抽屉的保存改成「删除后重建」，但会丢掉 `createdAt`/`wearCount`，不建议。

### 5.2 `@dcloudio/types` 的 `uni.request` 缺 `PATCH`

- `@dcloudio/types` 的 method 联合为 `GET|POST|PUT|DELETE|OPTIONS|HEAD|TRACE|CONNECT`，**不含 PATCH**，但运行时（H5 走 XHR、APP 走原生网络层）支持。
- 处理：加了一处窄化断言并注明原因（`client.ts:25-30`、`storage-adapter.ts` 顶部 `UniRequestMethod`）。
- **需复核**：确认接受这种「库类型滞后」的断言写法。

### 5.3 额外抽离了第 6 个组件 `AppIcon.vue`

- 规范 §2.1 要求「必须抽离的 5 个」，未禁止更多。
- 5 个页面 + TabBar 共需 28 类细线条图标，内联到各处会重复 100+ 行 SVG。故抽成 `AppIcon` + `utils/icons.ts`。
- **需复核**：是否接受「5 个必选 + 1 个图标层」的组件结构。

---

## 6. 未验证范围（必须如实告知）

| 项目 | 状态 | 原因 |
| --- | --- | --- |
| **APP-PLUS / Android APK 离线模式** | ⚠️ **未运行验证** | 四条命令只覆盖 H5；无 APK 打包与真机环境。`storage-adapter.ts` 的离线路由、`uni.saveFile`、`plus.io` 读图、BYOK 直连均**只做了类型与逻辑正确性保证，未经真机跑通** |
| 离线 AI 产出图存储 | ⚠️ 有损降级 | `plus.io.FileWriter` 只有 `write(string)`，无二进制写入。故抠图/试穿结果图以 base64 data URI 落库，上限 1.6MB（`storage-adapter.ts:72`），超出则降级为本地叠加预览 |
| 小程序端（mp-weixin） | ⚠️ 会失效 | TabBar 图标用的是**内联 `<svg>`**，微信小程序的 WXML 不支持。规范明确要求「内联极简 SVG」，且交付目标是 H5 + Android APK，故按规范实现。若要支持小程序需改为 data-URI `<image>` |
| 真机触摸 | ⚠️ 用合成事件验证 | H5 下用真实 `TouchEvent` 派发验证了拖拽换算（普通 `Event` 不会被触摸监听器接收，这是验收时的坑），但未在真机手指操作下跑过 |
| 无障碍 / a11y | ❌ 未做 | 不在本次规范范围内 |
| 推荐理由文案语言 | ⚠️ 不一致 | H5 下理由为 `适配 8.1℃ winter 穿搭与 commute 场合`，来自**后端** `services/recommender.ts`（不在本次前端改动范围）。离线引擎已本地化为中文「适配 8.1℃ 冬日通勤，并优先唤醒闲置单品」。要统一需改后端 |
| 工具链污点 | ✅ 已清理 | 验收用的临时演示数据（6 件单品 / 1 套搭配 / 3 条 OOTD / 12 张 `demo-*.png`）已全部删除，`/api/wardrobe/stats` 已回到 `totalCount: 0`，`uploads/` 无 `demo-*` 残留；前后端 dev server 已停止 |

---

## 7. 建议主 Agent 的复核动作（按性价比排序）

1. **跑四条命令**（§1），确认 0 error / 0 warning。
2. **核对未改动清单**：`git diff` 不可用（非 git 仓库），改用 §2.3 的 mtime 与 `grep "^export" src/api/client.ts` 交叉验证。
3. **重点读 3 个文件**：
   - `frontend/src/utils/native.ts`（平台层是否把所有 `uni.*` 收口，避免 `.vue` 里散落平台调用）
   - `frontend/src/api/storage-adapter.ts`（离线语义是否真的与后端一致：CPW 公式、isIdle 90 天、OOTD 删除回退穿次）
   - `frontend/src/pages/canvas/index.vue`（触摸手势 + margin 折叠修复注释）
4. **抽查视觉**：起 dev server 后按 §1 的 URL 逐页看，重点核对 §3.1 表格里的颜色/圆角/阴影是否与规范数值一致。
5. **决定 §5 三处偏离是否接受**，以及 §6 中 APK/小程序两项是否需要在本轮补齐。

---

## 附录 A：文件行数总览

```
   313  frontend/src/App.vue
   119  frontend/src/api/client.ts              ← 仅 +PATCH 类型
  1203  frontend/src/api/storage-adapter.ts     ← 新增
    74  frontend/src/components/AppHeader.vue        ← 新增
    48  frontend/src/components/AppIcon.vue           ← 新增(额外)
   174  frontend/src/components/BottomSheet.vue       ← 新增
    77  frontend/src/components/EmptyState.vue        ← 新增
   132  frontend/src/components/FloatingTabBar.vue    ← 新增
   116  frontend/src/components/WardrobeCard.vue      ← 新增
     7  frontend/src/env.d.ts                    ← 未改
     9  frontend/src/main.ts                     ← 未改
    23  frontend/src/manifest.json               ← 未改
    60  frontend/src/pages.json                  ← 重写(加 custom 导航)
   791  frontend/src/pages/calendar/index.vue    ← 重写
   907  frontend/src/pages/canvas/index.vue      ← 重写
   778  frontend/src/pages/profile/index.vue     ← 重写
  1124  frontend/src/pages/recommend/index.vue   ← 重写
   971  frontend/src/pages/wardrobe/index.vue    ← 重写
   112  frontend/src/stores/canvas.ts            ← 未改
   404  frontend/src/types/models.ts             ← 扩展(纯新增字段/常量)
   106  frontend/src/utils/format.ts             ← 新增
   190  frontend/src/utils/icons.ts              ← 新增
    19  frontend/src/utils/media.ts              ← 新增
   102  frontend/src/utils/native.ts             ← 新增
```

> `types/models.ts` 的改动是**向后兼容的纯扩展**：新增 `BodyType/SkinTone/CutoutProvider/VtonProvider` 类型、各 `*_OPTIONS` 常量、`COLOR_SWATCHES`、`CANVAS_BACKGROUNDS`、`OCCASION_TONES`，并为既有接口补齐后端本来就返回的字段（`purchasedAt`/`createdAt`/`updatedAt`/`idleItems`/`previewImageUrl`/`photoUrl` 等）。原有的 `Category/Season/Occasion/CATEGORY_LABELS` 等导出未改。

## 附录 B：本报告所有引用均可自查

```bash
cd "D:\Fanzhongli worke\frontend"
grep -n -- "--bg-canvas\|--grad-cream\|--shadow-card\|uni-tabbar {" src/App.vue
grep -n "navigationStyle" src/pages.json
grep -n "export function" src/utils/native.ts
grep -n "export function isOfflineMode\|export async function requestData" src/api/storage-adapter.ts
grep -n "外边距会一路向上折叠" src/pages/canvas/index.vue
grep -rn ": any\b\|as any\b" src || echo NONE
```
