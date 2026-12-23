<template>
  <BottomSheet :visible="visible" title="相册批量入库（最多 9 件）" @close="handleClose">
    <view class="batch-head">
      <view class="btn-soft pressable batch-btn" :class="{ 'btn-disabled': busy }" @tap="pickBatch">
        {{ drafts.length > 0 ? '重选图片' : '从相册多选（最多9张）' }}
      </view>
      <view
        v-if="drafts.length > 0"
        class="btn-soft pressable batch-btn"
        :class="{ 'btn-disabled': busy }"
        @tap="runBatchCutout('ai')"
      >
        AI 精准抠图
      </view>
      <view
        v-if="drafts.length > 0"
        class="btn-soft pressable batch-btn"
        :class="{ 'btn-disabled': busy }"
        @tap="runBatchCutout('clothes_only')"
      >
        去人只留衣
      </view>
    </view>
    <text v-if="tip" class="hint-text" style="display: block; margin-bottom: 14rpx">{{ tip }}</text>

    <view v-for="(item, idx) in drafts" :key="item.key" class="draft-row">
      <image class="draft-img checkerboard" :src="item.cutoutImageUrl || item.originalImageUrl" mode="aspectFit" />
      <view class="draft-fields">
        <input v-model="item.name" class="draft-input" placeholder="单品名称" />
        <view class="draft-meta">
          <view class="draft-cats">
            <text
              v-for="opt in quickCategories"
              :key="opt.value"
              class="draft-cat"
              :class="{ 'is-active': item.category === opt.value }"
              @tap="item.category = opt.value"
            >
              {{ opt.label }}
            </text>
          </view>
          <input v-model="item.price" class="draft-price" type="digit" placeholder="¥价格" />
        </view>
      </view>
      <text class="draft-del" @tap="removeDraft(idx)">×</text>
    </view>

    <template #footer>
      <view
        class="btn-dark pressable"
        :class="{ 'btn-disabled': busy || drafts.length === 0 }"
        @tap="saveAll"
      >
        {{ busy ? '正在入库…' : `一键存入衣橱（${drafts.length} 件）` }}
      </view>
    </template>
  </BottomSheet>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import BottomSheet from './BottomSheet.vue';
import { chooseMultipleImages, requestData } from '../api/storage-adapter';
import { CATEGORY_OPTIONS, type Category, type WardrobeCreateInput } from '../types/models';
import { runFastCanvasCutout, runLocalOpenSourceCutout } from '../utils/ai-cutout';
import { extractClothingOnly } from '../utils/clothes-segment';
import { showToast } from '../utils/native';

interface BatchDraft {
  key: string;
  name: string;
  category: Category;
  price: string;
  originalImageUrl: string;
  cutoutImageUrl: string;
}

defineProps<{ visible: boolean }>();
const emit = defineEmits<{ (e: 'close'): void; (e: 'imported', count: number): void }>();

const quickCategories = CATEGORY_OPTIONS.slice(0, 5);
const drafts = ref<BatchDraft[]>([]);
const busy = ref(false);
const tip = ref('');

function handleClose(): void {
  busy.value = false;
  emit('close');
}

async function pickBatch(): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  tip.value = '正在读取所选图片…';
  try {
    const urls = await chooseMultipleImages(9);
    drafts.value = urls.map((url, i) => ({
      key: `${Date.now()}-${i}`,
      name: `新单品 ${i + 1}`,
      category: 'top',
      price: '0',
      originalImageUrl: url,
      cutoutImageUrl: ''
    }));
    tip.value = `已选中 ${urls.length} 张，可微调名称/分类后一键入库`;
  } catch (err) {
    tip.value = (err as Error).message;
  } finally {
    busy.value = false;
  }
}

async function runBatchCutout(mode: 'ai' | 'clothes_only'): Promise<void> {
  if (busy.value || drafts.value.length === 0) return;
  busy.value = true;
  const label = mode === 'clothes_only' ? '去人只留衣' : 'AI 精准抠图';
  try {
    for (let i = 0; i < drafts.value.length; i += 1) {
      const d = drafts.value[i];
      if (!d) continue;
      tip.value = `正在${label} ${i + 1} / ${drafts.value.length}…`;
      try {
        if (mode === 'clothes_only') {
          d.cutoutImageUrl = await extractClothingOnly(d.originalImageUrl, (msg) => {
            tip.value = `[${i + 1}/${drafts.value.length}] ${msg}`;
          });
        } else {
          d.cutoutImageUrl = await runLocalOpenSourceCutout(d.originalImageUrl, (msg) => {
            tip.value = `[${i + 1}/${drafts.value.length}] ${msg}`;
          });
        }
      } catch {
        try {
          d.cutoutImageUrl = await runFastCanvasCutout(d.originalImageUrl);
        } catch {
          // 保留原图
        }
      }
    }
    tip.value = `批量${label}完成！`;
  } finally {
    busy.value = false;
  }
}

function removeDraft(idx: number): void {
  drafts.value.splice(idx, 1);
}

async function saveAll(): Promise<void> {
  if (busy.value || drafts.value.length === 0) return;
  busy.value = true;
  let saved = 0;
  try {
    for (let i = 0; i < drafts.value.length; i += 1) {
      const d = drafts.value[i];
      if (!d) continue;
      tip.value = `正在存入衣橱 ${i + 1} / ${drafts.value.length}…`;
      const payload: WardrobeCreateInput = {
        name: d.name.trim() || `新单品 ${i + 1}`,
        category: d.category,
        color: '奶油白',
        colorHex: '#F7F3EC',
        seasons: ['spring', 'autumn'],
        occasions: ['commute', 'casual'],
        price: Math.max(0, Number(d.price) || 0),
        originalImageUrl: d.originalImageUrl,
        cutoutImageUrl: d.cutoutImageUrl || null
      };
      await requestData('/api/wardrobe', { method: 'POST', body: payload });
      saved += 1;
    }
    drafts.value = [];
    tip.value = '';
    showToast(`已批量存入 ${saved} 件单品`, 'success');
    emit('imported', saved);
    emit('close');
  } catch (err) {
    tip.value = `入库中断：${(err as Error).message}`;
  } finally {
    busy.value = false;
  }
}
</script>

<style scoped>
.batch-head { display: flex; gap: 12rpx; margin-bottom: 14rpx; }
.batch-btn { flex: 1; height: 74rpx; font-size: 24rpx; }
.draft-row { display: flex; align-items: center; gap: 14rpx; padding: 14rpx; background: var(--bg-soft); border-radius: 20rpx; margin-bottom: 12rpx; }
.draft-img { width: 92rpx; height: 92rpx; border-radius: 14rpx; flex-shrink: 0; background-color: #ffffff; }
.draft-fields { flex: 1; min-width: 0; }
.draft-input { height: 58rpx; padding: 0 16rpx; border-radius: 12rpx; background: var(--bg-surface); font-size: 24rpx; margin-bottom: 8rpx; }
.draft-meta { display: flex; align-items: center; justify-content: space-between; gap: 8rpx; }
.draft-cats { display: flex; gap: 6rpx; flex-wrap: wrap; }
.draft-cat { font-size: 20rpx; padding: 4rpx 10rpx; border-radius: 999rpx; background: var(--bg-surface); color: var(--text-secondary); }
.draft-cat.is-active { background: var(--text-primary); color: #ffffff; }
.draft-price { width: 110rpx; height: 48rpx; padding: 0 10rpx; border-radius: 10rpx; background: var(--bg-surface); font-size: 22rpx; text-align: right; }
.draft-del { font-size: 36rpx; color: var(--text-muted); padding: 8rpx; }
</style>
