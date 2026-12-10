# 拾衣 · Shiyi

> **拾起衣橱里的每一份心动，把日常穿搭过成诗意。**  
> 一款纯离线优先、韩系低饱和 ins 奶油风的个人电子衣橱与穿搭 APP（UniApp Vue 3 + TypeScript + Fastify + SQLite + Capacitor Android）。

- **隐私至上**：免登录、无广告、无社交信息流；所有衣物照片、搭配方案、日历记录与 AI 密钥均仅保存在用户本机（Android 端使用大容量 IndexedDB，桌面端使用本地 SQLite）。
- **BYOK 自带任意 AI 密钥**：一键选择主流厂商（智谱清言免费视觉模型、阿里云通义千问、硅基流动、OpenAI、DeepSeek 或自定义兼容端点），只需粘贴 API Key 即可开箱即用。
- **端侧离线 AI 抠图**：内置开源语义分割与 **18 类服饰「去人只留衣」** 模型（SegFormer B2 + ONNX WebAssembly），配合浅色衣物保洞精修算法与 **双模式手动橡皮擦（擦除 + 恢复原图）**，国内免代理即可在手机上把复杂室内自拍抠成透明底单品。

---

## 核心功能

1. **电子衣橱 & 资产统计**
   - 7 大女性穿搭品类（上装 / 下装 / 连衣裙 / 外套 / 鞋履 / 包包 / 配饰）+ 奶油轨「四季 / 春 / 夏 / 秋 / 冬」分段筛选。
   - **一键抠图**（云端 remove.bg → 本地开源 AI 语义分割 → 快速去白底三层降级）+ **「去人只留衣」** + **手动橡皮擦 / 恢复画笔**。
   - **AI 识别打标** & **淘宝商品截图一键识价填表**（自动提取名称、价格、分类、颜色、季节）。
   - 资产总览：单品总数、衣橱总价值、单品及全局 **CPW（单次穿着成本）**、闲置衣物提醒、穿着次数手动步进（`-1` / 数字编辑 / `+1`）。
2. **自由画布搭配（Lookbook Studio）**
   - 8 分组 + 季节筛选底栏，点击飞入画布；支持电脑鼠标与手机手指拖拽、四角手柄自由缩放、滚轮缩放、旋转、图层置顶/置底。
   - 内置莫兰迪 5 色背景、点阵网格、**极简画布 / 杂志边线 / 拍立得框** 风格切换与 **一键杂志风自动排版**。
3. **穿搭日历（OOTD）**
   - 真实 7 列月历网格，支持同日记录多套穿搭，自动联动对应单品穿着次数 `+1 / -1` 并重算 CPW 与最近穿着日期。
4. **智能搭配推荐 & AI 虚拟试穿**
   - 自动同步 Open-Meteo 实时天气（支持手动覆盖温度与晴雨），结合衣橱与场合生成搭配建议；未配置 AI Key 时自动降级至本地确定性规则引擎。
   - 支持配置 VTON 虚拟试穿服务商并管理试穿历史记录，未配置时提供本地叠加预览。
5. **个人身材档案 & 零门槛 BYOK 配置中心**
   - 预设主流 AI 厂商地址与视觉模型名，普通用户只需「选厂商 → 粘贴密钥」两步完成配置，界面仅回显脱敏片段。

---

## 快速开始（本地开发）

环境要求：**Node.js >= 22**（后端使用 Node 22 内置 `node:sqlite`，无需 C++ 编译环境）。

```bash
# 1. 安装前后端依赖
npm --prefix backend install
npm --prefix frontend install

# 2. 下载端侧离线 AI「去人只留衣」模型与 WASM 运行时（约 62MB）
npm run fetch:models

# 3. 分别启动后端（默认 127.0.0.1:3101）与前端 H5（默认 localhost:5173）
npm run dev:backend
npm run dev:h5
```

---

## 打包纯离线 Android APK

环境要求：JDK 17 + Android SDK（`ANDROID_HOME`）。

```bash
# 1. 确保已执行 npm run fetch:models
# 2. 构建生产包并同步至 Capacitor Android 工程
npm --prefix frontend run build:h5
cd frontend && npx cap sync android

# 3. 编译 APK（产物位于 frontend/android/app/build/outputs/apk/debug/app-debug.apk）
cd android && ./gradlew assembleDebug
```

---

## 测试与质量门禁

```bash
npm run test        # 运行前后端全部自动化测试（后端 25 条 + 前端 20 条）
npm run typecheck   # TypeScript + vue-tsc 严格类型检查
npm run lint        # ESLint + Vue + Security 插件 0 警告检查
```

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。
