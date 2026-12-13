<script setup lang="ts">
import { onLaunch, onShow } from '@dcloudio/uni-app';
import { hideNativeTabBar } from './utils/native';
import { applyMorandiTheme, loadSavedThemeId } from './utils/theme';

onLaunch(() => {
  // 自研悬浮胶囊 TabBar 接管导航，原生 TabBar 全程隐藏
  hideNativeTabBar();
  applyMorandiTheme(loadSavedThemeId());
});

onShow(() => {
  hideNativeTabBar();
  applyMorandiTheme(loadSavedThemeId());
});
</script>

<style>
/*
 * 拾衣（Shiyi）设计系统 —— 韩系低饱和 ins 奶油风
 * 所有页面/组件共享以下 CSS 变量与原子类，禁止在各页面重复硬编码色值。
 */
:root {
  /* 色彩体系 */
  --bg-canvas: #fbf8f3;
  --bg-surface: #ffffff;
  --bg-soft: #f5efe6;

  --accent-rose: #e9d6d0;
  --accent-rose-ink: #6b4c45;
  --accent-mist: #d8e2e8;
  --accent-mist-ink: #3f5463;
  --accent-oat: #ede4d8;
  --accent-oat-ink: #5c4d3c;
  --accent-sage: #dce5dc;
  --accent-sage-ink: #4a5a4b;

  --grad-cream: linear-gradient(135deg, #f7ece6 0%, #efe5dc 55%, #e7ebf0 100%);
  --grad-charcoal: linear-gradient(135deg, #4a403a 0%, #2f2925 100%);
  --grad-oat-rose: linear-gradient(135deg, #ede4d8 0%, #e9d6d0 100%);

  --text-primary: #332c28;
  --text-secondary: #7d736b;
  --text-muted: #b0a69d;
  --border-hairline: rgba(125, 115, 107, 0.12);

  /* 圆角 */
  --radius-card: 32rpx;
  --radius-hero: 36rpx;
  --radius-sheet: 44rpx;
  --radius-input: 24rpx;
  --radius-pill: 999rpx;

  /* 轻拟态微浮雕阴影 */
  --shadow-card: 0 12rpx 32rpx rgba(139, 117, 98, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.9);
  --shadow-float: 0 16rpx 40rpx rgba(74, 64, 58, 0.14);

  /* 留白节奏 */
  --gutter: 32rpx;
  --card-gap: 24rpx;
  --card-pad: 28rpx;

  /* 安全区 */
  --safe-top: var(--status-bar-height, 0px);
  --safe-bottom: env(safe-area-inset-bottom, 0px);
}

page {

  background-color: var(--bg-canvas);
  color: var(--text-primary);
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Helvetica Neue', 'Noto Sans SC', sans-serif;
  font-size: 28rpx;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}

/* H5 兜底：原生 TabBar 永远不出现（悬浮磨砂胶囊接管） */
uni-tabbar {
  display: none !important;
}

/* ---------- 布局骨架 ---------- */
.page-shell {
  min-height: 100vh;
  background-color: var(--bg-canvas);
}

.page-body {
  padding: 0 var(--gutter);
}

/* 页面底部统一预留 180rpx 滚动留白，避免内容被悬浮 TabBar 遮挡 */
.page-tail {
  height: 180rpx;
}

.surface-card {
  background-color: var(--bg-surface);
  border-radius: var(--radius-card);
  padding: var(--card-pad);
  box-shadow: var(--shadow-card);
}

.section-label {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--text-primary);
}

.muted-text {
  font-size: 22rpx;
  color: var(--text-muted);
}

.hint-text {
  font-size: 22rpx;
  color: var(--text-secondary);
}

.hairline {
  height: 1px;
  background-color: var(--border-hairline);
}

/* ---------- 杂志感数字 ---------- */
.num {
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  letter-spacing: -0.02em;
}

/* ---------- 物理按压手感 ---------- */
.pressable {
  transition: transform 160ms ease, opacity 160ms ease;
}

.pressable:active {
  transform: scale(0.97);
  opacity: 0.9;
}

/* ---------- 按钮与胶囊 ---------- */
.btn-dark {
  background-image: var(--grad-charcoal);
  color: #ffffff;
  border-radius: var(--radius-pill);
  padding: 22rpx 40rpx;
  font-size: 28rpx;
  font-weight: 600;
  text-align: center;
}

.btn-soft {
  background-color: var(--bg-soft);
  color: var(--text-primary);
  border-radius: var(--radius-pill);
  padding: 20rpx 34rpx;
  font-size: 26rpx;
  text-align: center;
}

.btn-oat {
  background-color: var(--accent-oat);
  color: var(--accent-oat-ink);
  border-radius: var(--radius-pill);
  padding: 20rpx 34rpx;
  font-size: 26rpx;
  font-weight: 600;
  text-align: center;
}

.btn-rose {
  background-color: var(--accent-rose);
  color: var(--accent-rose-ink);
  border-radius: var(--radius-pill);
  padding: 20rpx 34rpx;
  font-size: 26rpx;
  text-align: center;
}

.btn-disabled {
  opacity: 0.45;
}

.capsule-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.capsule {
  padding: 12rpx 26rpx;
  border-radius: var(--radius-pill);
  background-color: var(--bg-surface);
  color: var(--text-secondary);
  font-size: 24rpx;
  box-shadow: 0 4rpx 14rpx rgba(139, 117, 98, 0.07);
  transition: background-color 180ms ease, color 180ms ease;
}

.capsule.is-active {
  background-image: var(--grad-charcoal);
  color: #ffffff;
  font-weight: 600;
}

.capsule-soft {
  padding: 12rpx 26rpx;
  border-radius: var(--radius-pill);
  background-color: var(--bg-soft);
  color: var(--text-secondary);
  font-size: 24rpx;
  transition: background-color 180ms ease, color 180ms ease;
}

.capsule-soft.is-active {
  background-image: var(--grad-charcoal);
  color: #ffffff;
  font-weight: 600;
}

/* 圆形图标按钮（顶栏右侧 / 画布操作） */
.icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  background-color: var(--bg-surface);
  box-shadow: 0 6rpx 18rpx rgba(139, 117, 98, 0.1);
  color: var(--text-primary);
}

/* ---------- 表单 ---------- */
.field {
  margin-bottom: 24rpx;
}

.field__label {
  display: block;
  font-size: 22rpx;
  color: var(--text-secondary);
  margin-bottom: 12rpx;
}

.field__input {
  display: block;
  width: 100%;
  height: 84rpx;
  min-height: 84rpx;
  line-height: 84rpx;
  box-sizing: border-box;
  background-color: var(--bg-soft);
  border-radius: var(--radius-input);
  padding: 0 24rpx;
  font-size: 26rpx;
  color: var(--text-primary);
}

.field__input::placeholder {
  color: var(--text-muted);
}

.field-row {
  display: flex;
  gap: 16rpx;
}

.field-row > .field {
  flex: 1;
}

/* 颜色小圆点选择器 */
.swatch-row {
  display: flex;
  flex-wrap: wrap;
  gap: 20rpx;
}

.swatch {
  width: 56rpx;
  height: 56rpx;
  border-radius: 50%;
  border: 2rpx solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 4rpx 12rpx rgba(139, 117, 98, 0.14);
  transition: transform 180ms ease;
}

.swatch.is-active {
  transform: scale(1.12);
  box-shadow: 0 0 0 4rpx var(--bg-surface), 0 0 0 8rpx var(--text-primary);
}

/* 棋盘格透明底（抠图预览） */
.checkerboard {
  background-color: #fbf8f3;
  background-image:
    linear-gradient(45deg, rgba(125, 115, 107, 0.07) 25%, transparent 25%),
    linear-gradient(-45deg, rgba(125, 115, 107, 0.07) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, rgba(125, 115, 107, 0.07) 75%),
    linear-gradient(-45deg, transparent 75%, rgba(125, 115, 107, 0.07) 75%);
  background-size: 24rpx 24rpx;
  background-position: 0 0, 0 12rpx, 12rpx -12rpx, -12rpx 0;
}

/* 抠图单品「悬浮在卡片上」的画报感 */
.cutout-shadow {
  filter: drop-shadow(0 8rpx 16rpx rgba(51, 44, 40, 0.12));
}

/* 通用细线 SVG 图标尺寸 */
.svg-ico {
  width: 40rpx;
  height: 40rpx;
}

/* 横向滚动条统一隐藏 */
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
</style>
