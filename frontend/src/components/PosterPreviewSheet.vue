<template>
  <BottomSheet :visible="visible" :title="title || '杂志海报预览'" @close="emit('close')">
    <view class="poster-wrap">
      <image v-if="imageUrl" class="poster-img" :src="imageUrl" mode="widthFix" />
      <text class="poster-tip">点击下方按钮直接下载，或长按海报保存并分享到小红书 / 朋友圈</text>
    </view>
    <template #footer>
      <view class="btn-dark pressable" @tap="downloadPoster">保存海报图片</view>
    </template>
  </BottomSheet>
</template>

<script setup lang="ts">
import BottomSheet from './BottomSheet.vue';
import { showToast } from '../utils/native';

interface Props {
  visible: boolean;
  title?: string;
  imageUrl: string;
  filename?: string;
}

const props = defineProps<Props>();
const emit = defineEmits<{ (e: 'close'): void }>();

function downloadPoster(): void {
  if (!props.imageUrl || typeof document === 'undefined') return;
  try {
    const link = document.createElement('a');
    link.href = props.imageUrl;
    link.download = props.filename || `shiyi-poster-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('已开始下载海报（若未弹出请长按上方图片保存）', 'success');
  } catch {
    showToast('请长按上方海报图片保存到相册');
  }
}
</script>

<style scoped>
.poster-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
}

.poster-img {
  width: 100%;
  border-radius: 24rpx;
  box-shadow: 0 12rpx 32rpx rgba(51, 44, 40, 0.14);
}

.poster-tip {
  font-size: 22rpx;
  color: var(--text-secondary);
  text-align: center;
}
</style>
