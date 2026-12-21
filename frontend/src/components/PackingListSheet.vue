<template>
  <BottomSheet :visible="visible" title="出行打包清单" @close="emit('close')">
    <view class="trip-form">
      <view class="trip-row">
        <input v-model="tripTitle" class="field__input trip-input" placeholder="如：杭州出差 3天2夜" />
        <input v-model="tripDays" class="field__input trip-days" type="number" placeholder="天数" />
      </view>
      <text class="trip-lbl">勾选本次要带的搭配方案（自动汇总去重单品）</text>
      <view v-if="outfits.length > 0" class="capsule-row" style="margin-bottom: 14rpx">
        <view
          v-for="o in outfits"
          :key="o.id"
          class="capsule-soft"
          :class="{ 'is-active': selectedOutfitIds.includes(o.id) }"
          @tap="toggleOutfit(o.id)"
        >
          {{ o.name }}
        </view>
      </view>
      <text v-else class="muted-text" style="display: block; margin-bottom: 14rpx">
        还没有保存的搭配方案，先在画布保存几套吧～
      </text>
      <view
        class="btn-dark pressable"
        style="height: 76rpx; font-size: 26rpx"
        :class="{ 'btn-disabled': selectedOutfitIds.length === 0 }"
        @tap="createTrip"
      >
        生成行李清单（已选 {{ selectedOutfitIds.length }} 套）
      </view>
    </view>

    <view v-for="trip in trips" :key="trip.id" class="trip-card">
      <view class="trip-card__head">
        <view>
          <text class="trip-card__title">{{ trip.title }}</text>
          <text class="trip-card__sub">
            {{ trip.days }} 天 · 已装箱 {{ packedCount(trip) }} / {{ itemsOf(trip).length }} 件
          </text>
        </view>
        <text class="trip-card__del" @tap="removeTrip(trip.id)">删除</text>
      </view>
      <view
        v-for="item in itemsOf(trip)"
        :key="item.id"
        class="pack-item pressable"
        :class="{ 'is-packed': trip.packedItemIds.includes(item.id) }"
        @tap="onTogglePacked(trip.id, item.id)"
      >
        <view class="pack-check">{{ trip.packedItemIds.includes(item.id) ? '✓' : '' }}</view>
        <image class="pack-img" :src="resolveItemImage(item)" mode="aspectFit" />
        <text class="pack-name">{{ item.name }}</text>
        <text class="pack-cat">{{ CATEGORY_LABELS[item.category] }}</text>
      </view>
    </view>
  </BottomSheet>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import BottomSheet from './BottomSheet.vue';
import { CATEGORY_LABELS, type Outfit, type WardrobeItem } from '../types/models';
import { resolveItemImage } from '../utils/media';
import { showToast } from '../utils/native';
import {
  buildPackingItems,
  createPackingTrip,
  deletePackingTrip,
  loadPackingTrips,
  togglePackedItem,
  type TripPackingList
} from '../utils/packing-list';

const props = defineProps<{ visible: boolean; outfits: Outfit[]; wardrobe: WardrobeItem[] }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const trips = ref<TripPackingList[]>([]);
const tripTitle = ref('');
const tripDays = ref('3');
const selectedOutfitIds = ref<string[]>([]);

watch(
  () => props.visible,
  (vis) => {
    if (vis) trips.value = loadPackingTrips();
  },
  { immediate: true }
);

function toggleOutfit(id: string): void {
  if (selectedOutfitIds.value.includes(id)) {
    selectedOutfitIds.value = selectedOutfitIds.value.filter((x) => x !== id);
  } else {
    selectedOutfitIds.value = [...selectedOutfitIds.value, id];
  }
}

function createTrip(): void {
  if (selectedOutfitIds.value.length === 0) return;
  createPackingTrip(tripTitle.value || '周末出行清单', Number(tripDays.value) || 3, selectedOutfitIds.value);
  tripTitle.value = '';
  selectedOutfitIds.value = [];
  trips.value = loadPackingTrips();
  showToast('行李清单已生成', 'success');
}

function removeTrip(id: string): void {
  deletePackingTrip(id);
  trips.value = loadPackingTrips();
}

function onTogglePacked(tripId: string, itemId: string): void {
  togglePackedItem(tripId, itemId);
  trips.value = loadPackingTrips();
}

function itemsOf(trip: TripPackingList): WardrobeItem[] {
  return buildPackingItems(props.outfits, trip.outfitIds, props.wardrobe);
}

function packedCount(trip: TripPackingList): number {
  const valid = new Set(itemsOf(trip).map((i) => i.id));
  return trip.packedItemIds.filter((id) => valid.has(id)).length;
}
</script>

<style scoped>
.trip-form { padding: 20rpx; background: var(--bg-soft); border-radius: 24rpx; margin-bottom: 22rpx; }
.trip-row { display: flex; gap: 12rpx; margin-bottom: 14rpx; }
.trip-input { flex: 1; background: var(--bg-surface); }
.trip-days { width: 130rpx; background: var(--bg-surface); text-align: center; }
.trip-lbl { display: block; font-size: 22rpx; color: var(--text-secondary); margin-bottom: 10rpx; }
.trip-card { padding: 20rpx; background: var(--bg-surface); border: 1px solid var(--border-hairline); border-radius: 24rpx; margin-bottom: 18rpx; }
.trip-card__head { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 14rpx; }
.trip-card__title { display: block; font-size: 28rpx; font-weight: 700; color: var(--text-primary); }
.trip-card__sub { display: block; font-size: 22rpx; color: var(--text-secondary); margin-top: 4rpx; }
.trip-card__del { font-size: 22rpx; color: var(--accent-rose-ink); padding: 4rpx 10rpx; }
.pack-item { display: flex; align-items: center; gap: 14rpx; padding: 12rpx; border-radius: 16rpx; background: var(--bg-soft); margin-bottom: 10rpx; }
.pack-item.is-packed { opacity: 0.55; }
.pack-check { width: 38rpx; height: 38rpx; border-radius: 50%; border: 2px solid var(--text-primary); display: flex; align-items: center; justify-content: center; font-size: 22rpx; font-weight: 700; color: var(--text-primary); }
.pack-img { width: 64rpx; height: 64rpx; border-radius: 12rpx; background: #ffffff; }
.pack-name { flex: 1; font-size: 24rpx; color: var(--text-primary); }
.pack-cat { font-size: 20rpx; color: var(--text-secondary); }
</style>
