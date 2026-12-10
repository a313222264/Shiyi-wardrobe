<template>
  <view class="wcard pressable" @tap="emit('tap-card', item.id)">
    <view class="wcard__media" :class="{ checkerboard: Boolean(item.cutoutImageUrl) }">
      <image
        class="wcard__img"
        :class="{ 'cutout-shadow': Boolean(item.cutoutImageUrl) }"
        :src="imageUrl"
        mode="aspectFit"
      />
      <text v-if="item.isIdle" class="wcard__idle">闲置</text>
      <text class="wcard__wear">穿 {{ item.wearCount }} 次</text>
    </view>
    <view class="wcard__meta">
      <view class="wcard__name">{{ item.name }}</view>
      <view class="wcard__sub">{{ categoryLabel }} · {{ seasonText }} · CPW ¥{{ cpwText }}</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { CATEGORY_LABELS, SEASON_LABELS, type WardrobeItem } from '../types/models';
import { formatCpw } from '../utils/format';

/**
 * 瀑布流衣橱单品卡片：
 * 上部 aspect-ratio 4/5 的柔和奶油/棋盘格浅底图片区，抠图单品带轻微投影；
 * 左上角仅闲置时浮现莫兰迪柔粉「闲置」胶囊，右下角极简穿次徽章；
 * 下部仅两行信息。删除操作一律收进详情抽屉，卡片表面不裸露删除入口。
 */
interface Props {
  item: WardrobeItem;
  imageUrl: string;
}

const props = defineProps<Props>();
const emit = defineEmits<{ (e: 'tap-card', id: string): void }>();

const categoryLabel = computed(() => CATEGORY_LABELS[props.item.category]);
const seasonText = computed(() =>
  props.item.seasons.length > 0
    ? props.item.seasons.map((s) => SEASON_LABELS[s]).join('·')
    : '四季'
);
const cpwText = computed(() => formatCpw(props.item.cpw));
</script>

<style scoped>
.wcard {
  background-color: var(--bg-surface);
  border-radius: var(--radius-card);
  padding: 16rpx 16rpx 20rpx;
  box-shadow: var(--shadow-card);
}

.wcard__media {
  position: relative;
  width: 100%;
  aspect-ratio: 4 / 5;
  border-radius: 24rpx;
  background-color: var(--bg-soft);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.wcard__img {
  width: 84%;
  height: 84%;
}

.wcard__idle {
  position: absolute;
  top: 16rpx;
  left: 16rpx;
  padding: 6rpx 18rpx;
  border-radius: var(--radius-pill);
  background-color: var(--accent-rose);
  color: var(--accent-rose-ink);
  font-size: 20rpx;
  font-weight: 600;
  line-height: 1.4;
}

.wcard__wear {
  position: absolute;
  right: 16rpx;
  bottom: 16rpx;
  padding: 4rpx 16rpx;
  border-radius: var(--radius-pill);
  background-color: rgba(255, 255, 255, 0.88);
  color: var(--text-secondary);
  font-size: 20rpx;
  line-height: 1.4;
}

.wcard__meta {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  padding: 16rpx 8rpx 0;
}

.wcard__name {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wcard__sub {
  font-size: 21rpx;
  color: var(--text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
