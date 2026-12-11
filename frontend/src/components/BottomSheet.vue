<template>
  <view v-if="rendered" class="sheet-root" :class="{ 'is-open': open }">
    <view class="sheet-mask" @tap="emit('close')" @touchmove.stop.prevent />
    <view class="sheet-panel">
      <view class="sheet-handle" />
      <view v-if="title" class="sheet-head">
        <text class="sheet-title">{{ title }}</text>
        <view class="sheet-close pressable" @tap="emit('close')">
          <AppIcon name="close" size="32rpx" />
        </view>
      </view>
      <scroll-view v-if="scroll" scroll-y class="sheet-body">
        <slot />
      </scroll-view>
      <view v-else class="sheet-body sheet-body--static">
        <slot />
      </view>
      <view v-if="slots.footer" class="sheet-foot">
        <slot name="footer" />
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { nextTick, onUnmounted, ref, useSlots, watch } from 'vue';
import AppIcon from './AppIcon.vue';

/**
 * 底部弹出抽屉：彻底消灭网页内嵌表单。
 * 半透明暖灰遮罩（rgba(51,44,40,.32) 淡入）+ 底部滑出白色大圆角面板
 * （顶部圆角 44rpx + 顶部居中 72×8rpx 燕麦色拖拽把手），
 * 内部 scroll-view 独立滚动，footer 插槽吸底放主操作按钮，最大高度 82vh。
 */
interface Props {
  visible: boolean;
  title?: string;
  scroll?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  scroll: true
});

const emit = defineEmits<{ (e: 'close'): void }>();
const slots = useSlots();

const rendered = ref(false);
const open = ref(false);
let closeTimer: ReturnType<typeof setTimeout> | null = null;

function clearCloseTimer(): void {
  if (closeTimer !== null) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
}

watch(
  () => props.visible,
  (visible) => {
    clearCloseTimer();
    if (visible) {
      rendered.value = true;
      nextTick(() => {
        open.value = true;
      });
    } else {
      open.value = false;
      closeTimer = setTimeout(() => {
        rendered.value = false;
        closeTimer = null;
      }, 300);
    }
  },
  { immediate: true }
);

onUnmounted(() => {
  clearCloseTimer();
});
</script>

<style scoped>
.sheet-root {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 90;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.sheet-mask {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(51, 44, 40, 0.32);
  opacity: 0;
  transition: opacity 240ms ease;
}

.sheet-root.is-open .sheet-mask {
  opacity: 1;
}

.sheet-panel {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  max-height: 82vh;
  background-color: var(--bg-surface);
  border-radius: var(--radius-sheet) var(--radius-sheet) 0 0;
  box-shadow: 0 -12rpx 40rpx rgba(74, 64, 58, 0.16);
  padding-bottom: var(--safe-bottom);
  transform: translateY(100%);
  transition: transform 280ms cubic-bezier(0.32, 0.72, 0, 1);
}

.sheet-root.is-open .sheet-panel {
  transform: translateY(0);
}

.sheet-handle {
  flex-shrink: 0;
  width: 72rpx;
  height: 8rpx;
  margin: 16rpx auto 8rpx;
  border-radius: var(--radius-pill);
  background-color: var(--accent-oat);
}

.sheet-head {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  padding: 8rpx var(--gutter) 16rpx;
}

.sheet-title {
  font-size: 32rpx;
  font-weight: 700;
  color: var(--text-primary);
}

.sheet-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56rpx;
  height: 56rpx;
  border-radius: 50%;
  background-color: var(--bg-soft);
  color: var(--text-secondary);
}

.sheet-body {
  flex: 1;
  min-height: 0;
  box-sizing: border-box;
  padding: 0 var(--gutter) 24rpx;
}

.sheet-body--static {
  overflow: hidden;
  touch-action: none;
}

.sheet-foot {
  flex-shrink: 0;
  padding: 20rpx var(--gutter) 24rpx;
  border-top: 1px solid var(--border-hairline);
  background-color: var(--bg-surface);
}
</style>
