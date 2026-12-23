<template>
  <view class="page-shell">
    <AppHeader title="灵感 & 试穿" subtitle="让每件衣服都被温柔唤醒" />

    <view class="page-body">
      <!-- 顶部双段式胶囊切换 -->
      <view class="segmented">
        <view
          class="segmented__item"
          :class="{ 'is-active': tab === 'recommend' }"
          @tap="tab = 'recommend'"
        >
          今日灵感推荐
        </view>
        <view class="segmented__item" :class="{ 'is-active': tab === 'tryon' }" @tap="tab = 'tryon'">
          AI 虚拟试穿
        </view>
      </view>

      <!-- ============ 视图 A：今日灵感推荐 ============ -->
      <view v-if="tab === 'recommend'" class="view">
        <!-- 天气氛围头图卡 -->
        <view class="weather">
          <view class="weather__main">
            <text class="weather__temp num">{{ Math.round(temperatureC) }}°</text>
            <view class="weather__meta">
              <view class="weather__row">
                <AppIcon :name="weatherIcon" size="34rpx" />
                <text class="weather__desc">{{ weatherDescription }}</text>
              </view>
              <view class="weather__city pressable" @tap="openCitySheet">
                <text class="weather__city-name">{{ city }}</text>
                <AppIcon name="pencil" size="22rpx" />
              </view>
            </view>
          </view>
          <view class="weather__tweak pressable" @tap="tweakOpen = !tweakOpen">微调天气</view>
        </view>

        <view v-if="tweakOpen" class="tweak surface-card">
          <view class="tweak__head">
            <text class="field__label">手动覆盖温度</text>
            <text class="tweak__value num">{{ Math.round(temperatureC) }}℃</text>
          </view>
          <slider
            class="tweak__slider"
            :value="temperatureC"
            :min="-20"
            :max="42"
            :step="1"
            block-size="20"
            active-color="#4A403A"
            background-color="#EDE4D8"
            @change="onTemperatureChange"
          />
          <text class="field__label">晴雨</text>
          <view class="capsule-row">
            <view
              v-for="option in WEATHER_OPTIONS"
              :key="option.value"
              class="capsule-soft"
              :class="{ 'is-active': weatherCondition === option.value }"
              @tap="selectCondition(option.value)"
            >
              {{ option.label }}
            </view>
          </view>
        </view>

        <!-- 场合胶囊筛选条 + 主按钮 -->
        <scroll-view scroll-x class="occasion-bar" :show-scrollbar="false">
          <view class="occasion-bar__inner">
            <view
              v-for="option in OCCASION_OPTIONS"
              :key="option.value"
              class="capsule occasion-chip"
              :class="{ 'is-active': occasion === option.value }"
              @tap="occasion = option.value"
            >
              {{ option.label }}
            </view>
          </view>
        </scroll-view>

        <view
          class="btn-dark pressable generate-btn"
          :class="{ 'btn-disabled': generating }"
          @tap="getRecommendations"
        >
          {{ generating ? '正在搭配中…' : '为我生成今日穿搭' }}
        </view>
        <text v-if="recTip" class="hint-text rec-tip">{{ recTip }}</text>

        <!-- 推荐方案画报卡片 -->
        <view v-for="(rec, index) in recommendations" :key="index" class="rec surface-card">
          <view class="rec__head">
            <text class="rec__title">{{ rec.title }}</text>
            <view class="rec__badges">
              <text class="badge badge--score num">{{ Math.round(rec.score) }}% 契合</text>
              <text class="badge badge--engine">{{ engineLabel }}</text>
            </view>
          </view>

          <scroll-view scroll-x class="rec__strip" :show-scrollbar="false">
            <view class="rec__strip-inner">
              <view
                v-for="item in rec.items"
                :key="item.id"
                class="rec__item pressable"
                @tap="showItemName(item.name)"
              >
                <view class="rec__media" :class="{ checkerboard: Boolean(item.cutoutImageUrl) }">
                  <image
                    class="rec__img"
                    :class="{ 'cutout-shadow': Boolean(item.cutoutImageUrl) }"
                    :src="resolveItemImage(item)"
                    mode="aspectFit"
                  />
                </view>
                <text class="rec__item-name">{{ item.name }}</text>
              </view>
            </view>
          </scroll-view>

          <text class="rec__reason">{{ rec.reason }}</text>

          <view class="rec__actions">
            <view class="btn-soft pressable rec__btn" @tap="goCanvas(rec.itemIds)">去画布精修</view>
            <view class="btn-dark pressable rec__btn" @tap="runTryon(rec.itemIds)">一键虚拟试穿</view>
          </view>
        </view>

        <EmptyState
          v-if="recommendations.length === 0"
          glyph="sparkle"
          title="还没有今日灵感"
          hint="选好场合，点上方按钮，让 AI 造型师为你挑一套"
          button-text="为我生成今日穿搭"
          @action="getRecommendations"
        />
      </view>

      <!-- ============ 视图 B：AI 虚拟试穿 ============ -->
      <view v-else class="view">
        <view class="stage-card surface-card">
          <view class="stage-media">
            <image v-if="currentImage" class="stage-img" :src="currentImage" mode="aspectFit" />
            <view v-else class="stage-empty">
              <view class="stage-empty__badge">
                <AppIcon name="person" size="64rpx" :stroke-width="1.6" />
              </view>
              <text class="stage-empty__title">还没有默认全身照</text>
              <text class="stage-empty__hint">去「我的」上传一张全身照，试穿更真实</text>
            </view>

            <!-- 按人体部位与所选体型精准比例叠加预览 -->
            <view v-if="showOverlay" class="overlay">
              <image
                v-for="item in overlayItems"
                :key="item.id"
                class="overlay__img cutout-shadow"
                :style="overlayNodeStyle(item.category)"
                :src="resolveItemImage(item)"
                mode="aspectFit"
              />
            </view>

            <!-- 原图 / 试穿后 一键切换对比开关 -->
            <view v-if="tryonResult" class="compare">
              <view
                class="compare__item"
                :class="{ 'is-active': showOriginal }"
                @tap="showOriginal = true"
              >
                原图
              </view>
              <view
                class="compare__item"
                :class="{ 'is-active': !showOriginal }"
                @tap="showOriginal = false"
              >
                试穿后
              </view>
            </view>
          </view>

          <!-- 未配置 VTON Key 提示条 -->
          <view v-if="!hasVtonKey" class="notice">
            <view class="notice__text">
              <text class="notice__title">本地叠加预览模式</text>
              <text class="notice__desc">未配置 VTON Key，暂以单品叠加方式预览</text>
            </view>
            <view class="notice__btn pressable" @tap="goProfile">去配置 VTON Key</view>
          </view>

          <!-- 体型选择与按需展开的比例微调 -->
          <view class="body-head">
            <text class="field__label" style="margin-bottom: 0">选择试穿体型</text>
            <view
              v-if="showOverlay"
              class="fit-toggle pressable"
              @tap="fitToolsOpen = !fitToolsOpen"
            >
              {{ fitToolsOpen ? '收起微调 ▴' : '位置微调 ▾' }}
            </view>
          </view>
          <scroll-view scroll-x class="body-strip" :show-scrollbar="false">
            <view class="body-strip__inner">
              <view
                v-for="opt in TRYON_BODY_TYPES"
                :key="opt.value"
                class="capsule-soft"
                :class="{ 'is-active': selectedBodyType === opt.value }"
                @tap="selectedBodyType = opt.value"
              >
                {{ opt.label }}
              </view>
            </view>
          </scroll-view>

          <view v-if="showOverlay && fitToolsOpen" class="fit-bar">
            <view class="fit-btn pressable" @tap="adjustTryon('scale', -0.08)">缩小</view>
            <view class="fit-btn pressable" @tap="adjustTryon('scale', 0.08)">放大</view>
            <view class="fit-btn pressable" @tap="adjustTryon('offsetY', -3)">上移</view>
            <view class="fit-btn pressable" @tap="adjustTryon('offsetY', 3)">下移</view>
            <view class="fit-btn pressable" @tap="adjustTryon('widthScale', -0.08)">修身</view>
            <view class="fit-btn pressable" @tap="adjustTryon('widthScale', 0.08)">加宽</view>
            <view class="fit-btn pressable" @tap="resetTryonAdjust">复位</view>
          </view>

          <text class="field__label">选择要试穿的单品（已选 {{ selectedItemIds.length }} 件）</text>
          <scroll-view scroll-x class="pick-strip" :show-scrollbar="false">
            <view class="pick-strip__inner">
              <view
                v-for="item in wardrobe"
                :key="item.id"
                class="pick pressable"
                :class="{ 'is-active': selectedItemIds.includes(item.id) }"
                @tap="toggleItem(item.id)"
              >
                <view class="pick__media" :class="{ checkerboard: Boolean(item.cutoutImageUrl) }">
                  <image class="pick__img" :src="resolveItemImage(item)" mode="aspectFit" />
                </view>
                <view class="pick__name">{{ item.name }}</view>
              </view>
            </view>
          </scroll-view>
          <view v-if="wardrobe.length === 0" class="pick-empty">
            <text class="muted-text">衣橱还没有单品，先去「衣橱」录入吧</text>
          </view>

          <view
            class="btn-dark pressable tryon-btn"
            :class="{ 'btn-disabled': trying }"
            @tap="startTryon"
          >
            {{ trying ? '正在生成…' : '开始试穿' }}
          </view>
          <text v-if="tryonTip" class="hint-text rec-tip">{{ tryonTip }}</text>
        </view>

        <!-- 试穿历史画廊 -->
        <view class="history">
          <text class="section-label">试穿历史（{{ tryonHistory.length }}）</text>
          <scroll-view v-if="tryonHistory.length > 0" scroll-x class="history__strip" :show-scrollbar="false">
            <view class="history__strip-inner">
              <view
                v-for="record in tryonHistory"
                :key="record.id"
                class="history__card pressable"
                @tap="openHistory(record)"
              >
                <image
                  class="history__img"
                  :src="resolveImageUrl(record.resultImageUrl || record.personImageUrl)"
                  mode="aspectFit"
                />
                <text class="history__date">{{ shortDateLabel(record.createdAt.slice(0, 10)) }}</text>
                <view class="history__del pressable" @tap.stop="deleteTryon(record.id)">
                  <AppIcon name="close" size="20rpx" />
                </view>
              </view>
            </view>
          </scroll-view>
          <text v-else class="muted-text history__empty">还没有试穿记录</text>
        </view>
      </view>

      <view class="page-tail" />
    </view>

    <!-- 城市编辑 BottomSheet -->
    <BottomSheet :visible="citySheet" title="城市与天气" @close="citySheet = false">
      <view class="field">
        <text class="field__label">常驻城市</text>
        <input v-model="cityInput" class="field__input" placeholder="如：Shanghai / 杭州" />
      </view>
      <text class="hint-text">天气由 Open-Meteo 直连查询，无需任何服务器</text>
      <template #footer>
        <view class="btn-dark pressable" @tap="confirmCity">刷新天气</view>
      </template>
    </BottomSheet>

    <!-- 试穿历史放大查看 BottomSheet -->
    <BottomSheet :visible="previewVisible" title="试穿效果" @close="previewVisible = false">
      <view v-if="previewRecord" class="preview">
        <view class="preview__media">
          <image
            class="preview__img"
            :src="resolveImageUrl(previewRecord.resultImageUrl || previewRecord.personImageUrl)"
            mode="aspectFit"
          />
        </view>
        <view class="preview__meta">
          <text class="preview__line">
            {{ previewRecord.mode === 'ai_vton' ? 'AI 换装' : '本地叠加预览' }} · {{ previewRecord.provider }}
          </text>
          <text class="preview__line">{{ previewRecord.itemIds.length }} 件单品 · {{ previewRecord.createdAt.slice(0, 10) }}</text>
          <text v-if="previewRecord.errorMessage" class="preview__line preview__line--warn">
            {{ previewRecord.errorMessage }}
          </text>
        </view>
      </view>
    </BottomSheet>

    <FloatingTabBar :active="3" />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import AppHeader from '../../components/AppHeader.vue';
import AppIcon from '../../components/AppIcon.vue';
import BottomSheet from '../../components/BottomSheet.vue';
import EmptyState from '../../components/EmptyState.vue';
import FloatingTabBar from '../../components/FloatingTabBar.vue';
import { requestData } from '../../api/storage-adapter';
import {
  OCCASION_OPTIONS,
  WEATHER_OPTIONS,
  type AiSettingsPublic,
  type Occasion,
  type RecommendationItem,
  type RecommendationResult,
  type TryonRecord,
  type UserProfile,
  type WardrobeItem,
  type WeatherCondition,
  type WeatherInfo
} from '../../types/models';
import { shortDateLabel } from '../../utils/format';
import type { IconName } from '../../utils/icons';
import { resolveImageUrl, resolveItemImage } from '../../utils/media';
import {
  confirmDialog,
  hideNativeTabBar,
  showToast,
  stashPendingCanvasItems,
  switchTabPage
} from '../../utils/native';
import {
  TRYON_BODY_TYPES,
  computeTryonOverlayBox,
  type TryonBodyType
} from '../../utils/tryon-layout';
import { syncSavedTheme } from '../../utils/theme';

const tab = ref<'recommend' | 'tryon'>('recommend');

const city = ref('Shanghai');
const temperatureC = ref(20);
const weatherCondition = ref<WeatherCondition>('sunny');
const weatherDescription = ref('晴朗');
const tweakOpen = ref(false);
const citySheet = ref(false);
const cityInput = ref('');

const occasion = ref<Occasion>('commute');
const generating = ref(false);
const recTip = ref('');
const recommendations = ref<RecommendationItem[]>([]);
const engine = ref<'ai' | 'local_rule'>('local_rule');

const wardrobe = ref<WardrobeItem[]>([]);
const profile = ref<UserProfile | null>(null);
const aiSettings = ref<AiSettingsPublic | null>(null);
const tryonHistory = ref<TryonRecord[]>([]);

const selectedItemIds = ref<string[]>([]);
const selectedBodyType = ref<TryonBodyType>('hourglass');
const fitToolsOpen = ref(false);
const tryonAdjust = ref({ scale: 1, offsetY: 0, widthScale: 1 });
const trying = ref(false);
const tryonTip = ref('');
const tryonResult = ref<TryonRecord | null>(null);
const showOriginal = ref(false);

function overlayNodeStyle(category: WardrobeItem['category']): Record<string, string | number> {
  const box = computeTryonOverlayBox(category, selectedBodyType.value, tryonAdjust.value);
  return {
    top: `${box.topPct}%`,
    left: `${box.leftPct}%`,
    width: `${box.widthPct}%`,
    height: `${box.heightPct}%`,
    zIndex: box.zIndex,
    transform: 'translateX(-50%)'
  };
}

function adjustTryon(key: 'scale' | 'offsetY' | 'widthScale', delta: number): void {
  const cur = tryonAdjust.value;
  if (key === 'offsetY') {
    tryonAdjust.value = { ...cur, offsetY: Math.min(20, Math.max(-20, cur.offsetY + delta)) };
  } else if (key === 'scale') {
    tryonAdjust.value = {
      ...cur,
      scale: Math.round(Math.min(1.5, Math.max(0.6, cur.scale + delta)) * 100) / 100
    };
  } else {
    tryonAdjust.value = {
      ...cur,
      widthScale: Math.round(Math.min(1.4, Math.max(0.7, cur.widthScale + delta)) * 100) / 100
    };
  }
}

function resetTryonAdjust(): void {
  tryonAdjust.value = { scale: 1, offsetY: 0, widthScale: 1 };
}

const previewVisible = ref(false);
const previewRecord = ref<TryonRecord | null>(null);

const weatherIcon = computed<IconName>(() => {
  switch (weatherCondition.value) {
    case 'sunny':
      return 'sun';
    case 'cloudy':
      return 'cloud';
    case 'rainy':
      return 'rain';
    case 'snowy':
      return 'snow';
    default:
      return 'wind';
  }
});

const engineLabel = computed(() => (engine.value === 'ai' ? 'AI 造型师' : '本地规则引擎'));

const hasVtonKey = computed(() => {
  const settings = aiSettings.value;
  if (!settings) return false;
  return settings.vtonProvider !== 'none' && settings.hasVtonApiKey;
});

const currentImage = computed(() => {
  const record = tryonResult.value;
  if (record && !showOriginal.value) {
    return resolveImageUrl(record.resultImageUrl || record.personImageUrl);
  }
  if (record) return resolveImageUrl(record.personImageUrl);
  return resolveImageUrl(profile.value?.defaultModelPhotoUrl ?? null);
});

const showOverlay = computed(
  () => tryonResult.value !== null && tryonResult.value.mode === 'fallback_overlay' && !showOriginal.value
);

const overlayItems = computed(() => {
  const record = tryonResult.value;
  if (!record) return [];
  const byId = new Map(wardrobe.value.map((w) => [w.id, w]));
  return record.itemIds
    .map((id) => byId.get(id))
    .filter((item): item is WardrobeItem => Boolean(item));
});

async function fetchWeather(): Promise<void> {
  try {
    const info = await requestData<WeatherInfo>(`/api/weather?city=${encodeURIComponent(city.value)}`);
    temperatureC.value = info.temperatureC;
    weatherCondition.value = info.condition;
    weatherDescription.value = info.description;
    recTip.value = `已同步 ${info.city} 实时天气：${info.temperatureC}℃ ${info.description}`;
  } catch (err) {
    recTip.value = `${(err as Error).message}（可直接用「微调天气」手动覆盖）`;
  }
}

function openCitySheet(): void {
  cityInput.value = city.value;
  citySheet.value = true;
}

async function confirmCity(): Promise<void> {
  const next = cityInput.value.trim();
  if (!next) {
    showToast('请填写城市名称');
    return;
  }
  city.value = next;
  citySheet.value = false;
  await fetchWeather();
}

function onTemperatureChange(event: { detail: { value: number } }): void {
  temperatureC.value = Number(event.detail.value) || 0;
}

function selectCondition(condition: WeatherCondition): void {
  weatherCondition.value = condition;
  const option = WEATHER_OPTIONS.find((o) => o.value === condition);
  weatherDescription.value = option ? option.label : condition;
}

async function getRecommendations(): Promise<void> {
  if (generating.value) return;
  generating.value = true;
  recTip.value = '';
  try {
    const res = await requestData<RecommendationResult>('/api/recommendations', {
      method: 'POST',
      body: {
        city: city.value,
        manualWeather: { condition: weatherCondition.value, temperatureC: temperatureC.value },
        occasion: occasion.value,
        count: 3
      }
    });
    recommendations.value = res.recommendations;
    engine.value = res.engine;
    recTip.value =
      res.fallbackReason ??
      (res.engine === 'ai' ? 'AI 造型师已为你生成今日穿搭' : '本地规则引擎已为你生成今日穿搭');
  } catch (err) {
    recTip.value = (err as Error).message;
  } finally {
    generating.value = false;
  }
}

function showItemName(name: string): void {
  showToast(name);
}

function goCanvas(itemIds: string[]): void {
  stashPendingCanvasItems(itemIds);
  switchTabPage('pages/canvas/index');
}

function goProfile(): void {
  switchTabPage('pages/profile/index');
}

function toggleItem(itemId: string): void {
  if (selectedItemIds.value.includes(itemId)) {
    selectedItemIds.value = selectedItemIds.value.filter((id) => id !== itemId);
  } else {
    selectedItemIds.value = [...selectedItemIds.value, itemId];
  }
}

async function startTryon(): Promise<void> {
  if (trying.value) return;
  if (selectedItemIds.value.length === 0) {
    tryonTip.value = '请先选择要试穿的单品';
    return;
  }
  trying.value = true;
  tryonTip.value = '';
  try {
    const record = await requestData<TryonRecord>('/api/tryon', {
      method: 'POST',
      body: { itemIds: selectedItemIds.value }
    });
    tryonResult.value = record;
    showOriginal.value = false;
    tryonTip.value =
      record.mode === 'ai_vton'
        ? 'AI 虚拟试穿生成成功'
        : '未配置 VTON Key，已生成本地叠加预览（可在「我的」中配置 Key）';
    await loadTryonHistory();
  } catch (err) {
    tryonTip.value = (err as Error).message;
  } finally {
    trying.value = false;
  }
}

async function runTryon(itemIds: string[]): Promise<void> {
  selectedItemIds.value = [...itemIds];
  tab.value = 'tryon';
  await startTryon();
}

async function loadTryonHistory(): Promise<void> {
  try {
    tryonHistory.value = await requestData<TryonRecord[]>('/api/tryon/history');
  } catch (err) {
    showToast((err as Error).message);
  }
}

function openHistory(record: TryonRecord): void {
  previewRecord.value = record;
  previewVisible.value = true;
}

async function deleteTryon(id: string): Promise<void> {
  const confirmed = await confirmDialog('确定删除这条试穿记录吗？', '删除试穿记录');
  if (!confirmed) return;
  try {
    await requestData(`/api/tryon/${id}`, { method: 'DELETE' });
    if (tryonResult.value?.id === id) {
      tryonResult.value = null;
    }
    showToast('试穿记录已删除');
    await loadTryonHistory();
  } catch (err) {
    showToast((err as Error).message);
  }
}

async function loadRefs(): Promise<void> {
  try {
    const [w, p, s] = await Promise.all([
      requestData<WardrobeItem[]>('/api/wardrobe'),
      requestData<UserProfile>('/api/profile'),
      requestData<AiSettingsPublic>('/api/settings/ai')
    ]);
    wardrobe.value = w;
    profile.value = p;
    aiSettings.value = s;
    if (p.city) city.value = p.city;
  } catch (err) {
    showToast((err as Error).message);
  }
}

onShow(() => {
  hideNativeTabBar();
  syncSavedTheme();
  void loadRefs();
  void loadTryonHistory();
  void fetchWeather();
});
</script>

<style scoped>
.view {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

/* ---------- Segmented Control ---------- */
.segmented {
  display: flex;
  gap: 8rpx;
  padding: 8rpx;
  margin-bottom: 28rpx;
  border-radius: var(--radius-pill);
  background-color: var(--bg-soft);
}

.segmented__item {
  flex: 1;
  padding: 18rpx 0;
  border-radius: var(--radius-pill);
  text-align: center;
  font-size: 26rpx;
  color: var(--text-secondary);
  transition: background-color 200ms ease, color 200ms ease;
}

.segmented__item.is-active {
  background-color: var(--bg-surface);
  color: var(--text-primary);
  font-weight: 700;
  box-shadow: 0 6rpx 18rpx rgba(139, 117, 98, 0.12);
}

/* ---------- 天气氛围头图卡 ---------- */
.weather {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24rpx;
  padding: 32rpx;
  border-radius: var(--radius-hero);
  background-image: linear-gradient(135deg, #d8e2e8 0%, #e7e3dc 55%, #f3e9e1 100%);
  box-shadow: var(--shadow-card);
}

.weather__main {
  display: flex;
  align-items: center;
  gap: 24rpx;
}

.weather__temp {
  font-size: 64rpx;
  font-weight: 300;
  line-height: 1;
  color: var(--text-primary);
}

.weather__meta {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.weather__row {
  display: flex;
  align-items: center;
  gap: 10rpx;
  color: var(--accent-mist-ink);
}

.weather__desc {
  font-size: 24rpx;
  color: var(--accent-mist-ink);
}

.weather__city {
  display: flex;
  align-items: center;
  gap: 8rpx;
  color: var(--text-secondary);
}

.weather__city-name {
  font-size: 24rpx;
  color: var(--text-secondary);
}

.weather__tweak {
  flex-shrink: 0;
  padding: 10rpx 22rpx;
  border-radius: var(--radius-pill);
  background-color: rgba(255, 255, 255, 0.78);
  color: var(--text-primary);
  font-size: 22rpx;
  font-weight: 600;
}

.tweak {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.tweak__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.tweak__value {
  font-size: 28rpx;
  color: var(--text-primary);
}

.tweak__slider {
  margin: 0 8rpx 12rpx;
}

/* ---------- 场合胶囊条 ---------- */
.occasion-bar {
  margin: 0 calc(var(--gutter) * -1);
  white-space: nowrap;
}

.occasion-bar__inner {
  display: inline-flex;
  align-items: center;
  gap: 16rpx;
  padding: 0 var(--gutter);
}

.occasion-chip {
  flex-shrink: 0;
}

.generate-btn {
  margin-top: 4rpx;
}

.rec-tip {
  display: block;
  line-height: 1.6;
}

/* ---------- 推荐方案画报卡片 ---------- */
.rec {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.rec__head {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.rec__title {
  font-size: 30rpx;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.4;
}

.rec__badges {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.badge {
  padding: 6rpx 18rpx;
  border-radius: var(--radius-pill);
  font-size: 20rpx;
  font-weight: 600;
}

.badge--score {
  background-color: var(--accent-rose);
  color: var(--accent-rose-ink);
}

.badge--engine {
  background-color: var(--accent-mist);
  color: var(--accent-mist-ink);
}

.rec__strip {
  margin: 0 calc(var(--card-pad) * -1);
  white-space: nowrap;
}

.rec__strip-inner {
  display: inline-flex;
  align-items: flex-start;
  gap: 20rpx;
  padding: 0 var(--card-pad);
}

.rec__item {
  flex-shrink: 0;
  width: 168rpx;
}

.rec__media {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 168rpx;
  height: 210rpx;
  border-radius: 24rpx;
  background-color: var(--bg-soft);
  overflow: hidden;
}

.rec__img {
  width: 84%;
  height: 84%;
}

.rec__item-name {
  display: block;
  margin-top: 10rpx;
  font-size: 20rpx;
  color: var(--text-secondary);
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rec__reason {
  padding: 20rpx 24rpx;
  border-radius: var(--radius-input);
  background-color: var(--accent-oat);
  color: var(--accent-oat-ink);
  font-size: 24rpx;
  line-height: 1.6;
}

.rec__actions {
  display: flex;
  gap: 16rpx;
}

.rec__btn {
  flex: 1;
}

/* ---------- 试穿大舞台 ---------- */
.stage-card {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.stage-media {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 4;
  border-radius: var(--radius-input);
  background-color: var(--bg-soft);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stage-img {
  width: 100%;
  height: 100%;
}

.stage-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 0 48rpx;
  text-align: center;
}

.stage-empty__badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 148rpx;
  height: 148rpx;
  border-radius: 50%;
  background-image: var(--grad-cream);
  color: var(--accent-oat-ink);
  margin-bottom: 8rpx;
}

.stage-empty__title {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--text-secondary);
}

.stage-empty__hint {
  font-size: 22rpx;
  color: var(--text-muted);
}

.overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
}

.overlay__img {
  position: absolute;
}

.body-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10rpx;
}

.fit-toggle {
  padding: 6rpx 18rpx;
  border-radius: var(--radius-pill);
  background-color: var(--bg-soft);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 600;
}

.body-strip {
  white-space: nowrap;
  margin-bottom: 16rpx;
}

.body-strip__inner {
  display: inline-flex;
  gap: 12rpx;
  padding: 4rpx 0;
}

.fit-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-bottom: 18rpx;
}

.fit-btn {
  padding: 8rpx 18rpx;
  border-radius: var(--radius-pill);
  background-color: var(--bg-soft);
  color: var(--text-primary);
  font-size: 22rpx;
  font-weight: 500;
}

.compare {
  position: absolute;
  left: 50%;
  bottom: 24rpx;
  transform: translateX(-50%);
  display: flex;
  gap: 6rpx;
  padding: 6rpx;
  border-radius: var(--radius-pill);
  background: rgba(255, 253, 250, 0.9);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.7);
}

.compare__item {
  padding: 10rpx 26rpx;
  border-radius: var(--radius-pill);
  font-size: 22rpx;
  color: var(--text-secondary);
  transition: background-color 180ms ease, color 180ms ease;
}

.compare__item.is-active {
  background-image: var(--grad-charcoal);
  color: #ffffff;
  font-weight: 600;
}

.notice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  padding: 20rpx 24rpx;
  border-radius: var(--radius-input);
  background-color: var(--accent-mist);
}

.notice__text {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  min-width: 0;
}

.notice__title {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--accent-mist-ink);
}

.notice__desc {
  font-size: 20rpx;
  color: var(--accent-mist-ink);
  opacity: 0.85;
}

.notice__btn {
  flex-shrink: 0;
  padding: 12rpx 24rpx;
  border-radius: var(--radius-pill);
  background-color: var(--bg-surface);
  color: var(--text-primary);
  font-size: 22rpx;
  font-weight: 600;
}

.pick-strip {
  white-space: nowrap;
}

.pick-strip__inner {
  display: inline-flex;
  align-items: flex-start;
  gap: 16rpx;
  padding: 4rpx 0;
}

.pick {
  flex-shrink: 0;
  width: 140rpx;
}

.pick__media {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 140rpx;
  height: 176rpx;
  border-radius: 24rpx;
  background-color: var(--bg-soft);
  overflow: hidden;
  border: 4rpx solid transparent;
  transition: border-color 180ms ease;
}

.pick.is-active .pick__media {
  border-color: var(--text-primary);
}

.pick__img {
  width: 84%;
  height: 84%;
}

.pick__name {
  margin-top: 8rpx;
  font-size: 20rpx;
  color: var(--text-secondary);
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pick.is-active .pick__name {
  color: var(--text-primary);
  font-weight: 600;
}

.pick-empty {
  padding: 24rpx 0 8rpx;
  text-align: center;
}

.tryon-btn {
  margin-top: 4rpx;
}

/* ---------- 试穿历史画廊 ---------- */
.history {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.history__strip {
  margin: 0 calc(var(--gutter) * -1);
  white-space: nowrap;
}

.history__strip-inner {
  display: inline-flex;
  align-items: flex-start;
  gap: 20rpx;
  padding: 0 var(--gutter);
}

.history__card {
  position: relative;
  flex-shrink: 0;
  width: 200rpx;
  padding: 12rpx;
  border-radius: 24rpx;
  background-color: var(--bg-surface);
  box-shadow: var(--shadow-card);
}

.history__img {
  width: 176rpx;
  height: 220rpx;
  border-radius: 18rpx;
  background-color: var(--bg-soft);
}

.history__date {
  display: block;
  margin-top: 10rpx;
  font-size: 20rpx;
  color: var(--text-secondary);
  text-align: center;
}

.history__del {
  position: absolute;
  top: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  background-color: var(--accent-rose);
  color: var(--accent-rose-ink);
}

.history__empty {
  padding: 16rpx 0;
}

/* ---------- 历史放大查看 ---------- */
.preview {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.preview__media {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 3 / 4;
  border-radius: var(--radius-input);
  background-color: var(--bg-soft);
  overflow: hidden;
}

.preview__img {
  width: 100%;
  height: 100%;
}

.preview__meta {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.preview__line {
  font-size: 22rpx;
  color: var(--text-secondary);
}

.preview__line--warn {
  color: var(--accent-rose-ink);
}
</style>
