<template>
  <BottomSheet :visible="visible" title="衣橱体检报告" @close="emit('close')">
    <view v-if="report.totalCount === 0" class="report-empty">
      <text class="muted-text">先录入几件单品，就能生成专属衣橱体检报告啦～</text>
    </view>
    <view v-else class="report">
      <view class="report-kpi">
        <view class="kpi-box">
          <text class="kpi-val num">{{ report.paybackRate }}%</text>
          <text class="kpi-lbl">回本率(≥3次)</text>
        </view>
        <view class="kpi-box">
          <text class="kpi-val num">¥{{ formatMoney(report.totalValue) }}</text>
          <text class="kpi-lbl">衣橱总资产</text>
        </view>
        <view class="kpi-box">
          <text class="kpi-val num">¥{{ formatCpw(report.averageCpw) }}</text>
          <text class="kpi-lbl">平均 CPW</text>
        </view>
      </view>

      <view class="r-sec">
        <text class="r-title">色系 DNA 分布</text>
        <view class="color-bar">
          <view
            v-for="c in report.colorStats"
            :key="c.color"
            class="color-bar__seg"
            :style="{ width: `${Math.max(c.percentage, 4)}%`, backgroundColor: c.hex }"
          />
        </view>
        <view class="color-legend">
          <view v-for="c in report.colorStats" :key="c.color" class="legend-item">
            <view class="legend-dot" :style="{ backgroundColor: c.hex }" />
            <text class="legend-txt">{{ c.color }} {{ c.count }}件 ({{ c.percentage }}%)</text>
          </view>
        </view>
      </view>

      <view class="r-sec">
        <text class="r-title">各品类花费占比</text>
        <view v-for="cat in report.categoryStats" :key="cat.category" class="cat-row">
          <view class="cat-row__head">
            <text class="cat-row__name">{{ cat.label }}（{{ cat.count }}件）</text>
            <text class="cat-row__val num">¥{{ formatMoney(cat.totalValue) }} · {{ cat.percentage }}%</text>
          </view>
          <view class="cat-track">
            <view class="cat-fill" :style="{ width: `${Math.max(cat.percentage, 3)}%` }" />
          </view>
        </view>
      </view>

      <view v-if="report.bestValueTop.length > 0" class="r-sec">
        <text class="r-title">最划算回本 Top 3（CPW 最低）</text>
        <view
          v-for="item in report.bestValueTop"
          :key="item.id"
          class="top-item pressable"
          @tap="emit('selectItem', item.id)"
        >
          <image class="top-img" :src="resolveItemImage(item)" mode="aspectFit" />
          <view class="top-info">
            <text class="top-name">{{ item.name }}</text>
            <text class="top-sub">穿 {{ item.wearCount }} 次 · 原价 ¥{{ item.price }}</text>
          </view>
          <text class="top-badge num">CPW ¥{{ formatCpw(item.cpw) }}</text>
        </view>
      </view>

      <view v-if="report.priciestIdleTop.length > 0" class="r-sec">
        <text class="r-title">最贵吃灰 Top 3（快去唤醒它们）</text>
        <view
          v-for="item in report.priciestIdleTop"
          :key="item.id"
          class="top-item pressable"
          @tap="emit('selectItem', item.id)"
        >
          <image class="top-img" :src="resolveItemImage(item)" mode="aspectFit" />
          <view class="top-info">
            <text class="top-name">{{ item.name }}</text>
            <text class="top-sub">当前闲置 · 穿 {{ item.wearCount }} 次</text>
          </view>
          <text class="top-badge top-badge--rose num">¥{{ item.price }}</text>
        </view>
      </view>
    </view>
  </BottomSheet>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import BottomSheet from './BottomSheet.vue';
import type { WardrobeItem } from '../types/models';
import { formatCpw, formatMoney } from '../utils/format';
import { resolveItemImage } from '../utils/media';
import { buildWardrobeReport } from '../utils/wardrobe-report';

const props = defineProps<{ visible: boolean; items: WardrobeItem[] }>();
const emit = defineEmits<{ (e: 'close'): void; (e: 'selectItem', id: string): void }>();
const report = computed(() => buildWardrobeReport(props.items));
</script>

<style scoped>
.report-empty { padding: 48rpx 0; text-align: center; }
.report-kpi { display: flex; gap: 12rpx; margin-bottom: 24rpx; }
.kpi-box { flex: 1; background: var(--bg-soft); border-radius: 20rpx; padding: 18rpx 12rpx; text-align: center; }
.kpi-val { display: block; font-size: 32rpx; font-weight: 700; color: var(--text-primary); }
.kpi-lbl { display: block; font-size: 20rpx; color: var(--text-secondary); margin-top: 4rpx; }
.r-sec { margin-bottom: 26rpx; }
.r-title { display: block; font-size: 26rpx; font-weight: 600; color: var(--text-primary); margin-bottom: 14rpx; }
.color-bar { display: flex; height: 24rpx; border-radius: 999rpx; overflow: hidden; margin-bottom: 12rpx; box-shadow: inset 0 0 0 1px rgba(51, 44, 40, 0.08); }
.color-bar__seg { height: 100%; }
.color-legend { display: flex; flex-wrap: wrap; gap: 10rpx 18rpx; }
.legend-item { display: flex; align-items: center; gap: 8rpx; }
.legend-dot { width: 18rpx; height: 18rpx; border-radius: 50%; border: 1px solid rgba(51, 44, 40, 0.15); }
.legend-txt { font-size: 22rpx; color: var(--text-secondary); }
.cat-row { margin-bottom: 14rpx; }
.cat-row__head { display: flex; justify-content: space-between; font-size: 22rpx; color: var(--text-secondary); margin-bottom: 6rpx; }
.cat-row__name { color: var(--text-primary); font-weight: 500; }
.cat-track { height: 12rpx; background: var(--bg-soft); border-radius: 999rpx; overflow: hidden; }
.cat-fill { height: 100%; background: var(--text-primary); border-radius: 999rpx; }
.top-item { display: flex; align-items: center; gap: 16rpx; padding: 14rpx; background: var(--bg-soft); border-radius: 20rpx; margin-bottom: 12rpx; }
.top-img { width: 76rpx; height: 76rpx; border-radius: 14rpx; background: #ffffff; flex-shrink: 0; }
.top-info { flex: 1; min-width: 0; }
.top-name { display: block; font-size: 24rpx; font-weight: 600; color: var(--text-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.top-sub { display: block; font-size: 20rpx; color: var(--text-secondary); margin-top: 4rpx; }
.top-badge { font-size: 22rpx; font-weight: 700; padding: 6rpx 14rpx; border-radius: 999rpx; background: var(--accent-sage); color: var(--accent-sage-ink); }
.top-badge--rose { background: var(--accent-rose); color: var(--accent-rose-ink); }
</style>
