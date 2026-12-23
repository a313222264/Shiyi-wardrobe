<template>
  <view v-if="visible" class="guide-mask">
    <view class="guide-card">
      <view class="guide-head">
        <text class="guide-badge">{{ step.badge }}</text>
        <text class="guide-skip pressable" @tap="finish">跳过</text>
      </view>

      <text class="guide-title">{{ step.title }}</text>
      <text class="guide-desc">{{ step.desc }}</text>
      <view class="guide-tip-box">
        <text class="guide-tip">{{ step.tip }}</text>
      </view>

      <view class="guide-dots">
        <view
          v-for="(item, idx) in ONBOARDING_STEPS"
          :key="item.badge"
          class="guide-dot"
          :class="{ 'is-active': idx === stepIndex }"
        />
      </view>

      <view class="guide-actions">
        <view
          v-if="stepIndex > 0"
          class="btn-soft pressable guide-btn"
          @tap="stepIndex -= 1"
        >
          上一步
        </view>
        <view
          v-if="stepIndex < ONBOARDING_STEPS.length - 1"
          class="btn-dark pressable guide-btn"
          @tap="stepIndex += 1"
        >
          下一步
        </view>
        <view v-else class="btn-dark pressable guide-btn" @tap="finish">
          开始使用拾衣
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ONBOARDING_STEPS, markOnboardingCompleted } from '../utils/onboarding';

const props = defineProps<{ visible: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const stepIndex = ref(0);
const step = computed(() => ONBOARDING_STEPS[stepIndex.value] ?? ONBOARDING_STEPS[0]!);

watch(
  () => props.visible,
  (vis) => {
    if (vis) stepIndex.value = 0;
  }
);

function finish(): void {
  markOnboardingCompleted();
  emit('close');
}
</script>

<style scoped>
.guide-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 120;
  background: rgba(51, 44, 40, 0.42);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40rpx;
}

.guide-card {
  width: 100%;
  max-width: 620rpx;
  background: var(--bg-surface);
  border-radius: 40rpx;
  padding: 36rpx 32rpx 32rpx;
  box-shadow: 0 24rpx 60rpx rgba(51, 44, 40, 0.22);
}

.guide-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20rpx;
}

.guide-badge {
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  background: var(--accent-oat);
  color: var(--accent-oat-ink);
  font-size: 22rpx;
  font-weight: 600;
}

.guide-skip {
  font-size: 24rpx;
  color: var(--text-muted);
  padding: 6rpx 10rpx;
}

.guide-title {
  display: block;
  font-size: 34rpx;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.35;
  margin-bottom: 16rpx;
}

.guide-desc {
  display: block;
  font-size: 26rpx;
  color: var(--text-secondary);
  line-height: 1.65;
  margin-bottom: 20rpx;
}

.guide-tip-box {
  padding: 16rpx 20rpx;
  border-radius: 20rpx;
  background: var(--bg-soft);
  margin-bottom: 26rpx;
}

.guide-tip {
  font-size: 22rpx;
  color: var(--text-secondary);
  line-height: 1.5;
}

.guide-dots {
  display: flex;
  justify-content: center;
  gap: 12rpx;
  margin-bottom: 26rpx;
}

.guide-dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 999rpx;
  background: var(--accent-oat);
  transition: width 180ms ease;
}

.guide-dot.is-active {
  width: 32rpx;
  background: var(--text-primary);
}

.guide-actions {
  display: flex;
  gap: 16rpx;
}

.guide-btn {
  flex: 1;
  height: 84rpx;
  padding: 0 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26rpx;
}
</style>
