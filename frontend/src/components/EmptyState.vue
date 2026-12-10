<template>
  <view class="empty">
    <view class="empty__badge">
      <AppIcon :name="glyph" size="76rpx" :stroke-width="1.6" />
    </view>
    <text class="empty__title">{{ title }}</text>
    <text v-if="hint" class="empty__hint">{{ hint }}</text>
    <view v-if="buttonText" class="empty__action btn-dark pressable" @tap="emit('action')">
      {{ buttonText }}
    </view>
  </view>
</template>

<script setup lang="ts">
import AppIcon from './AppIcon.vue';
import type { IconName } from '../utils/icons';

/**
 * 情绪价值空状态：柔和低饱和圆形徽章插画 + 温暖短句 + 单个胶囊主按钮。
 */
interface Props {
  title: string;
  hint?: string;
  buttonText?: string;
  glyph?: IconName;
}

withDefaults(defineProps<Props>(), {
  hint: '',
  buttonText: '',
  glyph: 'hanger'
});

const emit = defineEmits<{ (e: 'action'): void }>();
</script>

<style scoped>
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 64rpx 40rpx 56rpx;
}

.empty__badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 168rpx;
  height: 168rpx;
  border-radius: 50%;
  background-image: var(--grad-cream);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 12rpx 32rpx rgba(139, 117, 98, 0.08);
  color: var(--accent-oat-ink);
  margin-bottom: 28rpx;
}

.empty__title {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.5;
}

.empty__hint {
  margin-top: 10rpx;
  font-size: 24rpx;
  color: var(--text-secondary);
  line-height: 1.6;
}

.empty__action {
  margin-top: 32rpx;
  padding: 20rpx 48rpx;
}
</style>
