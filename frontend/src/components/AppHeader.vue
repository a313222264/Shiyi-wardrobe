<template>
  <view class="app-header">
    <view class="app-header__row">
      <view class="app-header__titles">
        <text class="app-header__title">{{ title }}</text>
        <text v-if="subtitle" class="app-header__subtitle">{{ subtitle }}</text>
      </view>
      <view class="app-header__actions">
        <slot name="right" />
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
/**
 * 沉浸式顶栏：自动适配 --status-bar-height（安卓挖孔屏 / 刘海屏），
 * 左侧中文大标题 + 副标题小字，右侧 right 插槽放轻量圆形图标按钮。
 */
interface Props {
  title: string;
  subtitle?: string;
}

withDefaults(defineProps<Props>(), {
  subtitle: ''
});
</script>

<style scoped>
.app-header {
  position: sticky;
  top: 0;
  z-index: 30;
  padding-top: var(--safe-top);
  background-color: var(--bg-canvas);
}

.app-header__row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24rpx;
  padding: 28rpx var(--gutter) 20rpx;
}

.app-header__titles {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  min-width: 0;
}

.app-header__title {
  font-size: 40rpx;
  font-weight: 700;
  line-height: 1.25;
  color: var(--text-primary);
  letter-spacing: -0.01em;
}

.app-header__subtitle {
  font-size: 22rpx;
  color: var(--text-secondary);
}

.app-header__actions {
  display: flex;
  align-items: center;
  gap: 16rpx;
  flex-shrink: 0;
  padding-bottom: 4rpx;
}
</style>
