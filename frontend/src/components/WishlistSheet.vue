<template>
  <BottomSheet :visible="visible" title="购物前心愿单 · 试搭冷静器" @close="emit('close')">
    <view class="wish-form">
      <view class="wish-top">
        <view class="wish-thumb checkerboard pressable" @tap="pickWishPhoto">
          <image v-if="form.imageUrl" class="wish-thumb__img" :src="form.cutoutImageUrl || form.imageUrl" mode="aspectFit" />
          <text v-else class="wish-thumb__hint">+ 截图/商品图</text>
        </view>
        <view class="wish-inputs">
          <input v-model="form.name" class="field__input wish-in" placeholder="心仪单品名称" />
          <input v-model="form.price" class="field__input wish-in" type="digit" placeholder="标价 ¥" />
        </view>
      </view>
      <view class="capsule-row" style="margin: 12rpx 0">
        <view
          v-for="opt in CATEGORY_OPTIONS"
          :key="opt.value"
          class="capsule-soft"
          :class="{ 'is-active': form.category === opt.value }"
          @tap="form.category = opt.value"
        >
          {{ opt.label }}
        </view>
      </view>
      <view class="wish-btns">
        <view class="btn-soft pressable wish-btn" :class="{ 'btn-disabled': !form.imageUrl || busy }" @tap="quickCutout">
          快速去底
        </view>
        <view class="btn-dark pressable wish-btn" :class="{ 'btn-disabled': !form.imageUrl || busy }" @tap="saveWish">
          加入心愿单
        </view>
      </view>
    </view>

    <view v-for="item in list" :key="item.id" class="wish-card">
      <image class="wish-card__img checkerboard" :src="item.cutoutImageUrl || item.imageUrl" mode="aspectFit" />
      <view class="wish-card__body">
        <text class="wish-card__name">{{ item.name }}</text>
        <text class="wish-card__meta">{{ CATEGORY_LABELS[item.category] }} · ¥{{ item.price }}</text>
        <view class="wish-card__actions">
          <text class="wish-act wish-act--primary" @tap="tryOnCanvas(item)">去画布试搭</text>
          <text class="wish-act" @tap="buyToWardrobe(item)">已买转入衣橱</text>
          <text class="wish-act wish-act--del" @tap="removeWish(item.id)">移除</text>
        </view>
      </view>
    </view>
    <text v-if="list.length === 0" class="muted-text" style="display: block; text-align: center; padding: 28rpx 0">
      看到喜欢的衣服先丢进心愿单，去画布和现有衣橱试搭，不冲动消费～
    </text>
  </BottomSheet>
</template>

<script setup lang="ts">
/* global uni */
import { reactive, ref, watch } from 'vue';
import BottomSheet from './BottomSheet.vue';
import { chooseAndSaveImage, requestData } from '../api/storage-adapter';
import { CATEGORY_LABELS, CATEGORY_OPTIONS, type Category } from '../types/models';
import { runFastCanvasCutout } from '../utils/ai-cutout';
import { showToast } from '../utils/native';
import {
  addWishlistItem,
  loadWishlist,
  queueWishlistTry,
  removeWishlistItem,
  toWardrobePayload,
  type WishlistItem
} from '../utils/wishlist-store';

const props = defineProps<{ visible: boolean }>();
const emit = defineEmits<{ (e: 'close'): void; (e: 'converted'): void }>();

const list = ref<WishlistItem[]>([]);
const busy = ref(false);
const form = reactive({
  name: '',
  category: 'top' as Category,
  price: '',
  imageUrl: '',
  cutoutImageUrl: ''
});

watch(
  () => props.visible,
  (vis) => {
    if (vis) list.value = loadWishlist();
  },
  { immediate: true }
);

async function pickWishPhoto(): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  try {
    form.imageUrl = await chooseAndSaveImage();
    form.cutoutImageUrl = '';
  } catch (err) {
    showToast((err as Error).message);
  } finally {
    busy.value = false;
  }
}

async function quickCutout(): Promise<void> {
  if (!form.imageUrl || busy.value) return;
  busy.value = true;
  try {
    form.cutoutImageUrl = await runFastCanvasCutout(form.imageUrl);
    showToast('去底完成', 'success');
  } catch (err) {
    showToast((err as Error).message);
  } finally {
    busy.value = false;
  }
}

function saveWish(): void {
  if (!form.imageUrl) return;
  addWishlistItem({
    name: form.name || '心仪单品',
    category: form.category,
    color: '奶油白',
    price: Number(form.price) || 0,
    imageUrl: form.imageUrl,
    cutoutImageUrl: form.cutoutImageUrl || null
  });
  form.name = '';
  form.price = '';
  form.imageUrl = '';
  form.cutoutImageUrl = '';
  list.value = loadWishlist();
  showToast('已加入心愿单', 'success');
}

function tryOnCanvas(item: WishlistItem): void {
  queueWishlistTry(item);
  emit('close');
  uni.switchTab({ url: '/pages/canvas/index' });
}

async function buyToWardrobe(item: WishlistItem): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  try {
    await requestData('/api/wardrobe', { method: 'POST', body: toWardrobePayload(item) });
    removeWishlistItem(item.id);
    list.value = loadWishlist();
    showToast('已转入正式衣橱', 'success');
    emit('converted');
  } catch (err) {
    showToast((err as Error).message);
  } finally {
    busy.value = false;
  }
}

function removeWish(id: string): void {
  removeWishlistItem(id);
  list.value = loadWishlist();
}
</script>

<style scoped>
.wish-form { padding: 18rpx; background: var(--bg-soft); border-radius: 22rpx; margin-bottom: 20rpx; }
.wish-top { display: flex; gap: 14rpx; align-items: center; }
.wish-thumb { width: 136rpx; height: 136rpx; border-radius: 18rpx; background-color: #ffffff; display: flex; align-items: center; justify-content: center; overflow: hidden; flex-shrink: 0; }
.wish-thumb__img { width: 100%; height: 100%; }
.wish-thumb__hint { font-size: 20rpx; color: var(--text-muted); text-align: center; padding: 8rpx; }
.wish-inputs { flex: 1; display: flex; flex-direction: column; gap: 10rpx; }
.wish-in { height: 64rpx; background: var(--bg-surface); }
.wish-btns { display: flex; gap: 12rpx; }
.wish-btn { flex: 1; height: 72rpx; font-size: 24rpx; }
.wish-card { display: flex; gap: 16rpx; padding: 14rpx; background: var(--bg-surface); border: 1px solid var(--border-hairline); border-radius: 20rpx; margin-bottom: 12rpx; }
.wish-card__img { width: 112rpx; height: 112rpx; border-radius: 14rpx; background-color: #ffffff; flex-shrink: 0; }
.wish-card__body { flex: 1; min-width: 0; }
.wish-card__name { display: block; font-size: 26rpx; font-weight: 600; color: var(--text-primary); }
.wish-card__meta { display: block; font-size: 22rpx; color: var(--text-secondary); margin: 4rpx 0 10rpx; }
.wish-card__actions { display: flex; gap: 12rpx; flex-wrap: wrap; }
.wish-act { font-size: 22rpx; padding: 6rpx 14rpx; border-radius: 999rpx; background: var(--bg-soft); color: var(--text-primary); }
.wish-act--primary { background: var(--text-primary); color: #ffffff; }
.wish-act--del { color: var(--accent-rose-ink); }
</style>
