<template>
  <view class="tabbar">
    <view class="tabbar__inner">
      <view
        v-for="(tab, index) in tabs"
        :key="tab.path"
        class="tabbar__item"
        :class="{ 'is-active': index === active }"
        @tap="switchTab(index)"
      >
        <view class="tabbar__capsule">
          <AppIcon :name="tab.icon" size="44rpx" />
        </view>
        <text class="tabbar__label">{{ tab.label }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import AppIcon from './AppIcon.vue';
import { switchTabPage } from '../utils/native';
import type { IconName } from '../utils/icons';

/**
 * 悬浮磨砂胶囊底部 TabBar：
 * 距离底部安全区 24rpx + env(safe-area-inset-bottom)，左右各缩进 36rpx，
 * 高度 112rpx，圆角 999rpx，背景 rgba(255,253,250,.88) + blur(20px)。
 * 使用 uni.switchTab 切换，页面实例被 KeepAlive 复用，无闪烁。
 */
interface TabDef {
  path: string;
  label: string;
  icon: IconName;
}

interface Props {
  active: number;
}

const props = defineProps<Props>();

const tabs: TabDef[] = [
  { path: 'pages/wardrobe/index', label: '衣橱', icon: 'hanger' },
  { path: 'pages/canvas/index', label: '搭配', icon: 'palette' },
  { path: 'pages/calendar/index', label: '日历', icon: 'calendar' },
  { path: 'pages/recommend/index', label: '推荐', icon: 'sparkle' },
  { path: 'pages/profile/index', label: '我的', icon: 'person' }
];

function switchTab(index: number): void {
  if (index === props.active) return;
  const target = tabs[index];
  if (!target) return;
  switchTabPage(target.path);
}
</script>

<style scoped>
.tabbar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: calc(24rpx + var(--safe-bottom));
  z-index: 60;
  padding: 0 36rpx;
  pointer-events: none;
}

.tabbar__inner {
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 112rpx;
  padding: 0 12rpx;
  border-radius: var(--radius-pill);
  background: rgba(255, 253, 250, 0.88);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.7);
  box-shadow: var(--shadow-float);
}

.tabbar__item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2rpx;
  height: 100%;
  color: var(--text-muted);
  transition: color 220ms ease;
}

.tabbar__capsule {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 76rpx;
  height: 56rpx;
  border-radius: var(--radius-pill);
  transition: background-color 220ms cubic-bezier(0.34, 1.56, 0.64, 1);
}

.tabbar__capsule :deep(.app-icon) {
  transition: transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1);
}

.tabbar__label {
  font-size: 20rpx;
  line-height: 1.2;
  transition: color 220ms ease;
}

.tabbar__item.is-active {
  color: var(--text-primary);
}

.tabbar__item.is-active .tabbar__capsule {
  background-image: var(--grad-oat-rose);
}

.tabbar__item.is-active .tabbar__capsule :deep(.app-icon) {
  transform: translateY(-2rpx) scale(1.08);
}

.tabbar__item.is-active .tabbar__label {
  font-weight: 600;
}
</style>
