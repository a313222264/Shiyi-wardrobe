<template>
  <view class="page-shell">
    <AppHeader title="穿搭日历" subtitle="记录每一天的 OOTD，唤醒衣橱的价值" />

    <view class="page-body">
      <!-- 顶部月份切换条 -->
      <view class="month-bar">
        <view class="month-bar__nav pressable" @tap="shiftMonth(-1)">
          <AppIcon name="chevronLeft" size="32rpx" />
        </view>
        <text class="month-bar__title num">{{ monthTitle(viewYear, viewMonth) }}</text>
        <view class="month-bar__nav pressable" @tap="shiftMonth(1)">
          <AppIcon name="chevronRight" size="32rpx" />
        </view>
        <view class="month-bar__today pressable" @tap="goToday">今天</view>
      </view>

      <!-- 真实 7 列月历网格卡片 -->
      <view class="cal-card surface-card">
        <view class="cal-head">
          <text v-for="label in weekdayLabels" :key="label" class="cal-head__label">{{ label }}</text>
        </view>
        <view class="cal-grid">
          <view
            v-for="cell in cells"
            :key="cell.key"
            class="cell"
            :class="{ 'is-empty': !cell.inMonth }"
            @tap="onCellTap(cell)"
          >
            <view
              v-if="cell.inMonth"
              class="cell__day"
              :class="{ 'is-selected': cell.key === selectedDate, 'is-today': cell.isToday }"
            >
              {{ cell.day }}
            </view>
            <view v-if="cell.inMonth && cell.count > 0" class="cell__dots">
              <view v-for="n in Math.min(cell.count, 3)" :key="n" class="cell__dot" />
            </view>
          </view>
        </view>
      </view>

      <!-- 当日 OOTD 卡片流 -->
      <view class="day-head">
        <text class="day-head__title">{{ shortDateLabel(selectedDate) }} 的穿搭</text>
        <view class="day-head__right">
          <text v-if="monthLogs.length > 0" class="day-head__poster pressable" @tap="openMonthlyPoster">
            本月海报 →
          </text>
          <text class="day-head__count">{{ dayLogs.length }} 套</text>
        </view>
      </view>

      <view v-if="dayLogs.length > 0" class="ootd-list">
        <view v-for="log in dayLogs" :key="log.id" class="ootd">
          <view class="ootd__rail">
            <view
              class="ootd__tone"
              :style="{
                backgroundColor: OCCASION_TONES[log.occasion].bg,
                color: OCCASION_TONES[log.occasion].ink
              }"
            >
              {{ OCCASION_LABELS[log.occasion] }}
            </view>
            <view class="ootd__line" />
          </view>

          <view class="ootd__body">
            <view class="ootd__head">
              <text class="ootd__mood">{{ log.mood || '今日穿搭' }}</text>
              <view class="ootd__actions">
                <view class="ootd__menu pressable" @tap="openEditLogSheet(log)">
                  <AppIcon name="pencil" size="26rpx" />
                </view>
                <view class="ootd__menu pressable" @tap="removeLog(log)">
                  <AppIcon name="trash" size="28rpx" />
                </view>
              </view>
            </view>

            <view class="ootd__meta">
              <text v-if="log.weatherCondition" class="ootd__meta-item">
                {{ WEATHER_LABELS[log.weatherCondition] }}
              </text>
              <text v-if="log.temperatureC !== null" class="ootd__meta-item num">
                {{ log.temperatureC }}℃
              </text>
              <text class="ootd__meta-item num">{{ log.itemIds.length }} 件单品</text>
            </view>

            <scroll-view scroll-x class="ootd__strip" :show-scrollbar="false">
              <view class="ootd__strip-inner">
                <view v-for="item in itemsOf(log)" :key="item.id" class="ootd__thumb">
                  <image class="ootd__img" :src="resolveItemImage(item)" mode="aspectFit" />
                </view>
              </view>
            </scroll-view>

            <view v-if="log.notes" class="ootd__notes">{{ log.notes }}</view>
          </view>
        </view>
      </view>

      <EmptyState
        v-else
        glyph="calendar"
        title="这一天还没有穿搭记录"
        hint="记下今天穿了什么，单品穿着次数会自动累加"
        button-text="记今日穿搭"
        @action="openLogSheet"
      />

      <view class="page-tail" />
    </view>

    <!-- 右下角悬浮胶囊按钮（仅当日已有记录时展示，避免与空态主按钮重叠） -->
    <view v-if="dayLogs.length > 0" class="fab-pill pressable" @tap="openLogSheet">
      <AppIcon name="plus" size="34rpx" />
      <text class="fab-pill__text">记今日穿搭</text>
    </view>

    <!-- 记录 / 编辑 OOTD BottomSheet -->
    <BottomSheet
      :visible="logSheet"
      :title="editingLogId ? `修改 ${shortDateLabel(selectedDate)} 穿搭` : `记录 ${shortDateLabel(selectedDate)} 穿搭`"
      @close="closeLogSheet"
    >
      <view v-if="outfits.length > 0" class="field">
        <text class="field__label">套用已有搭配方案（可选）</text>
        <view class="capsule-row">
          <view
            class="capsule-soft"
            :class="{ 'is-active': logForm.outfitId === '' }"
            @tap="selectOutfit('')"
          >
            不关联
          </view>
          <view
            v-for="outfit in outfits"
            :key="outfit.id"
            class="capsule-soft"
            :class="{ 'is-active': logForm.outfitId === outfit.id }"
            @tap="selectOutfit(outfit.id)"
          >
            {{ outfit.name }}
          </view>
        </view>
      </view>

      <view class="field">
        <text class="field__label">点选穿着单品（已选 {{ logForm.itemIds.length }} 件）</text>
        <scroll-view scroll-x class="pick-cats" :show-scrollbar="false">
          <view class="pick-cats__inner">
            <view
              v-for="cat in pickCategoryChips"
              :key="cat.value || 'all'"
              class="capsule-soft"
              :class="{ 'is-active': pickCategory === cat.value }"
              @tap="pickCategory = cat.value"
            >
              {{ cat.label }}
            </view>
          </view>
        </scroll-view>
        <scroll-view scroll-x class="pick-strip" :show-scrollbar="false">
          <view class="pick-strip__inner">
            <view
              v-for="item in filteredPickWardrobe"
              :key="item.id"
              class="pick pressable"
              :class="{ 'is-active': logForm.itemIds.includes(item.id) }"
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
        <view v-else-if="filteredPickWardrobe.length === 0" class="pick-empty">
          <text class="muted-text">该分类下暂无单品</text>
        </view>
      </view>

      <view class="field">
        <text class="field__label">场合</text>
        <view class="capsule-row">
          <view
            v-for="option in OCCASION_OPTIONS"
            :key="option.value"
            class="capsule-soft"
            :class="{ 'is-active': logForm.occasion === option.value }"
            @tap="logForm.occasion = option.value"
          >
            {{ option.label }}
          </view>
        </view>
      </view>

      <view class="field">
        <text class="field__label">当日天气（可选）</text>
        <view class="capsule-row">
          <view
            class="capsule-soft"
            :class="{ 'is-active': logForm.weatherCondition === null }"
            @tap="logForm.weatherCondition = null"
          >
            不记录
          </view>
          <view
            v-for="option in WEATHER_OPTIONS"
            :key="option.value"
            class="capsule-soft"
            :class="{ 'is-active': logForm.weatherCondition === option.value }"
            @tap="logForm.weatherCondition = option.value"
          >
            {{ option.label }}
          </view>
        </view>
        <input
          v-model="logForm.temperatureC"
          class="field__input temperature-input"
          type="digit"
          placeholder="温度 ℃（可选）"
        />
      </view>

      <view class="field">
        <text class="field__label">心情 / 备注</text>
        <input v-model="logForm.mood" class="field__input" placeholder="如：通勤干练，被夸了" />
      </view>

      <text v-if="logTip" class="hint-text">{{ logTip }}</text>

      <template #footer>
        <view class="btn-dark pressable" :class="{ 'btn-disabled': saving }" @tap="submitLog">
          {{ editingLogId ? '保存修改' : '保存记录' }}
        </view>
      </template>
    </BottomSheet>

    <PosterPreviewSheet
      :visible="posterVisible"
      :title="`${monthTitle(viewYear, viewMonth)} 九宫格海报`"
      :image-url="posterImageUrl"
      :filename="`shiyi-ootd-${viewYear}-${pad2(viewMonth)}.png`"
      @close="posterVisible = false"
    />

    <FloatingTabBar :active="2" />
  </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import AppHeader from '../../components/AppHeader.vue';
import AppIcon from '../../components/AppIcon.vue';
import BottomSheet from '../../components/BottomSheet.vue';
import EmptyState from '../../components/EmptyState.vue';
import FloatingTabBar from '../../components/FloatingTabBar.vue';
import PosterPreviewSheet from '../../components/PosterPreviewSheet.vue';
import { requestData } from '../../api/storage-adapter';
import {
  CATEGORY_OPTIONS,
  OCCASION_LABELS,
  OCCASION_OPTIONS,
  OCCASION_TONES,
  WEATHER_LABELS,
  WEATHER_OPTIONS,
  type Category,
  type Occasion,
  type OotdCreateInput,
  type OotdLog,
  type Outfit,
  type WardrobeItem,
  type WeatherCondition
} from '../../types/models';
import { monthTitle, pad2, shortDateLabel, todayKey } from '../../utils/format';
import { resolveItemImage } from '../../utils/media';
import { buildMonthlyPosterCells, renderMonthlyPoster } from '../../utils/poster-renderer';
import { confirmDialog, hideNativeTabBar, showToast } from '../../utils/native';
import { syncSavedTheme } from '../../utils/theme';

interface DayCell {
  key: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  count: number;
}

const weekdayLabels = ['一', '二', '三', '四', '五', '六', '日'];

const now = new Date();
const today = todayKey();
const viewYear = ref(now.getFullYear());
const viewMonth = ref(now.getMonth() + 1);
const selectedDate = ref(today);

const monthLogs = ref<OotdLog[]>([]);
const wardrobe = ref<WardrobeItem[]>([]);
const outfits = ref<Outfit[]>([]);

const logSheet = ref(false);
const posterVisible = ref(false);
const posterImageUrl = ref('');

async function openMonthlyPoster(): Promise<void> {
  if (monthLogs.value.length === 0) {
    showToast('本月还没有穿搭记录，先去记几套吧');
    return;
  }
  try {
    const cells = buildMonthlyPosterCells(monthLogs.value, wardrobe.value);
    posterImageUrl.value = await renderMonthlyPoster({
      monthLabel: monthTitle(viewYear.value, viewMonth.value),
      totalCount: monthLogs.value.length,
      cells
    });
    posterVisible.value = true;
  } catch (err) {
    showToast(`生成月度海报失败：${(err as Error).message}`);
  }
}
const editingLogId = ref<string | null>(null);
const pickCategory = ref<Category | ''>('');
const saving = ref(false);
const logTip = ref('');

const pickCategoryChips: { value: Category | ''; label: string }[] = [
  { value: '', label: '全部' },
  ...CATEGORY_OPTIONS
];

const filteredPickWardrobe = computed(() =>
  pickCategory.value
    ? wardrobe.value.filter((item) => item.category === pickCategory.value)
    : wardrobe.value
);

const logForm = reactive({
  outfitId: '',
  itemIds: [] as string[],
  occasion: 'commute' as Occasion,
  mood: '',
  weatherCondition: null as WeatherCondition | null,
  temperatureC: ''
});

const logsByDate = computed(() => {
  const map = new Map<string, number>();
  for (const log of monthLogs.value) {
    map.set(log.date, (map.get(log.date) ?? 0) + 1);
  }
  return map;
});

const cells = computed<DayCell[]>(() => {
  const first = new Date(viewYear.value, viewMonth.value - 1, 1);
  // 周一为第一列：JS 的 getDay() 周日 = 0
  const startOffset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear.value, viewMonth.value, 0).getDate();
  const result: DayCell[] = [];

  for (let i = 0; i < startOffset; i += 1) {
    result.push({ key: `pad-${i}`, day: 0, inMonth: false, isToday: false, count: 0 });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const key = `${viewYear.value}-${pad2(viewMonth.value)}-${pad2(day)}`;
    result.push({
      key,
      day,
      inMonth: true,
      isToday: key === today,
      count: logsByDate.value.get(key) ?? 0
    });
  }
  return result;
});

const dayLogs = computed(() => monthLogs.value.filter((log) => log.date === selectedDate.value));

function itemsOf(log: OotdLog): WardrobeItem[] {
  const byId = new Map(wardrobe.value.map((w) => [w.id, w]));
  return log.itemIds
    .map((id) => byId.get(id))
    .filter((item): item is WardrobeItem => Boolean(item));
}

async function loadMonth(): Promise<void> {
  const monthKey = `${viewYear.value}-${pad2(viewMonth.value)}`;
  try {
    monthLogs.value = await requestData<OotdLog[]>(`/api/ootd?month=${monthKey}`);
  } catch (err) {
    showToast((err as Error).message);
  }
}

async function loadRefs(): Promise<void> {
  try {
    const [w, o] = await Promise.all([
      requestData<WardrobeItem[]>('/api/wardrobe'),
      requestData<Outfit[]>('/api/outfits')
    ]);
    wardrobe.value = w;
    outfits.value = o;
  } catch (err) {
    showToast((err as Error).message);
  }
}

function shiftMonth(delta: number): void {
  const target = new Date(viewYear.value, viewMonth.value - 1 + delta, 1);
  viewYear.value = target.getFullYear();
  viewMonth.value = target.getMonth() + 1;
  void loadMonth();
}

function goToday(): void {
  const current = new Date();
  viewYear.value = current.getFullYear();
  viewMonth.value = current.getMonth() + 1;
  selectedDate.value = todayKey();
  void loadMonth();
}

function onCellTap(cell: DayCell): void {
  if (!cell.inMonth) return;
  selectedDate.value = cell.key;
}

function resetLogForm(): void {
  editingLogId.value = null;
  pickCategory.value = '';
  logForm.outfitId = '';
  logForm.itemIds = [];
  logForm.occasion = 'commute';
  logForm.mood = '';
  logForm.weatherCondition = null;
  logForm.temperatureC = '';
  logTip.value = '';
}

function openLogSheet(): void {
  resetLogForm();
  logSheet.value = true;
}

function openEditLogSheet(log: OotdLog): void {
  editingLogId.value = log.id;
  pickCategory.value = '';
  logForm.outfitId = log.outfitId ?? '';
  logForm.itemIds = [...log.itemIds];
  logForm.occasion = log.occasion;
  logForm.mood = log.mood ?? '';
  logForm.weatherCondition = log.weatherCondition;
  logForm.temperatureC = log.temperatureC === null ? '' : String(log.temperatureC);
  logTip.value = '';
  logSheet.value = true;
}

function closeLogSheet(): void {
  logSheet.value = false;
  editingLogId.value = null;
}

function selectOutfit(outfitId: string): void {
  logForm.outfitId = outfitId;
  if (!outfitId) return;
  const outfit = outfits.value.find((o) => o.id === outfitId);
  if (!outfit) return;
  logForm.itemIds = outfit.canvasItems.map((c) => c.itemId);
  logForm.occasion = outfit.occasion;
}

function toggleItem(itemId: string): void {
  if (logForm.itemIds.includes(itemId)) {
    logForm.itemIds = logForm.itemIds.filter((id) => id !== itemId);
  } else {
    logForm.itemIds = [...logForm.itemIds, itemId];
  }
}

async function submitLog(): Promise<void> {
  if (saving.value) return;
  if (logForm.itemIds.length === 0 && !logForm.outfitId) {
    logTip.value = '请至少点选 1 件单品，或套用一个搭配方案';
    return;
  }

  const temperature = logForm.temperatureC.trim();
  const payload: OotdCreateInput = {
    date: selectedDate.value,
    outfitId: logForm.outfitId || null,
    itemIds: logForm.itemIds,
    occasion: logForm.occasion,
    mood: logForm.mood.trim() || null,
    weatherCondition: logForm.weatherCondition,
    temperatureC: temperature === '' ? null : Number(temperature)
  };

  saving.value = true;
  try {
    if (editingLogId.value) {
      await requestData<OotdLog>(`/api/ootd/${editingLogId.value}`, { method: 'PUT', body: payload });
      showToast('穿搭已更新，穿着次数已同步', 'success');
    } else {
      await requestData<OotdLog>('/api/ootd', { method: 'POST', body: payload });
      showToast('已记录，单品穿着次数已同步 +1', 'success');
    }
    logSheet.value = false;
    resetLogForm();
    await Promise.all([loadMonth(), loadRefs()]);
  } catch (err) {
    logTip.value = (err as Error).message;
  } finally {
    saving.value = false;
  }
}

async function removeLog(log: OotdLog): Promise<void> {
  const confirmed = await confirmDialog('删除这套记录？对应单品穿着次数会自动回退。', '删除穿搭记录');
  if (!confirmed) return;
  try {
    await requestData(`/api/ootd/${log.id}`, { method: 'DELETE' });
    showToast('记录已删除，穿着次数已回退');
    await Promise.all([loadMonth(), loadRefs()]);
  } catch (err) {
    showToast((err as Error).message);
  }
}

onShow(() => {
  hideNativeTabBar();
  syncSavedTheme();
  void loadRefs();
  void loadMonth();
});
</script>

<style scoped>
/* ---------- 月份切换条 ---------- */
.month-bar {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 24rpx;
}

.month-bar__nav {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 60rpx;
  height: 60rpx;
  border-radius: 50%;
  background-color: var(--bg-surface);
  box-shadow: 0 6rpx 18rpx rgba(139, 117, 98, 0.1);
  color: var(--text-primary);
}

.month-bar__title {
  flex: 1;
  text-align: center;
  font-size: 30rpx;
  white-space: nowrap;
  color: var(--text-primary);
  letter-spacing: 0.02em;
}

.month-bar__today {
  padding: 10rpx 22rpx;
  border-radius: var(--radius-pill);
  background-color: var(--accent-oat);
  color: var(--accent-oat-ink);
  font-size: 22rpx;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
}

.day-head__right {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.day-head__poster {
  font-size: 22rpx;
  font-weight: 600;
  color: var(--text-primary);
  padding: 6rpx 16rpx;
  border-radius: var(--radius-pill);
  background-color: var(--bg-soft);
}

/* ---------- 月历网格 ---------- */
.cal-card {
  padding: 24rpx 16rpx 20rpx;
}

.cal-head {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  margin-bottom: 12rpx;
}

.cal-head__label {
  text-align: center;
  font-size: 22rpx;
  color: var(--text-muted);
}

.cal-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  row-gap: 8rpx;
}

.cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 6rpx;
  height: 84rpx;
  padding-top: 6rpx;
}

.cell.is-empty {
  pointer-events: none;
}

.cell__day {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  font-size: 24rpx;
  color: var(--text-primary);
  transition: background-color 180ms ease, color 180ms ease;
}

.cell__day.is-today {
  box-shadow: 0 0 0 3rpx var(--accent-rose);
}

.cell__day.is-selected {
  background-image: var(--grad-charcoal);
  color: #ffffff;
  font-weight: 700;
  box-shadow: none;
}

.cell__dots {
  display: flex;
  align-items: center;
  gap: 6rpx;
  height: 10rpx;
}

.cell__dot {
  width: 8rpx;
  height: 8rpx;
  border-radius: 50%;
  background-color: var(--accent-mist-ink);
  opacity: 0.55;
}

/* ---------- 当日 OOTD 流 ---------- */
.day-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin: 32rpx 8rpx 20rpx;
}

.day-head__title {
  font-size: 30rpx;
  font-weight: 700;
  color: var(--text-primary);
}

.day-head__count {
  font-size: 22rpx;
  color: var(--text-muted);
}

.ootd-list {
  display: flex;
  flex-direction: column;
  gap: var(--card-gap);
  animation: ootd-fade 240ms ease;
}

@keyframes ootd-fade {
  from {
    opacity: 0;
    transform: translateY(12rpx);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.ootd {
  display: flex;
  gap: 20rpx;
}

.ootd__rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex-shrink: 0;
  width: 96rpx;
}

.ootd__tone {
  padding: 8rpx 16rpx;
  border-radius: var(--radius-pill);
  font-size: 20rpx;
  font-weight: 600;
  white-space: nowrap;
}

.ootd__line {
  flex: 1;
  width: 2rpx;
  margin-top: 12rpx;
  background-color: var(--border-hairline);
}

.ootd__actions {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.pick-cats {
  width: 100%;
  margin-bottom: 14rpx;
}

.pick-cats__inner {
  display: inline-flex;
  gap: 12rpx;
  padding-bottom: 4rpx;
}

.ootd__body {
  flex: 1;
  min-width: 0;
  background-color: var(--bg-surface);
  border-radius: var(--radius-card);
  padding: 24rpx;
  box-shadow: var(--shadow-card);
}

.ootd__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.ootd__mood {
  flex: 1;
  font-size: 26rpx;
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ootd__menu {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52rpx;
  height: 52rpx;
  border-radius: 50%;
  background-color: var(--bg-soft);
  color: var(--text-secondary);
}

.ootd__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
  margin-top: 10rpx;
}

.ootd__meta-item {
  font-size: 22rpx;
  color: var(--text-muted);
}

.ootd__strip {
  margin-top: 20rpx;
  white-space: nowrap;
}

.ootd__strip-inner {
  display: inline-flex;
  align-items: center;
  gap: 16rpx;
}

.ootd__thumb {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 120rpx;
  height: 120rpx;
  border-radius: 50%;
  background-color: var(--bg-soft);
  overflow: hidden;
}

.ootd__img {
  width: 82%;
  height: 82%;
}

.ootd__notes {
  margin-top: 18rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
  line-height: 1.6;
}

/* ---------- 悬浮胶囊按钮 ---------- */
.fab-pill {
  position: fixed;
  right: 36rpx;
  bottom: calc(164rpx + var(--safe-bottom));
  z-index: 55;
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 22rpx 32rpx;
  border-radius: var(--radius-pill);
  background-image: var(--grad-charcoal);
  color: #ffffff;
  box-shadow: var(--shadow-float);
}

.fab-pill__text {
  font-size: 26rpx;
  font-weight: 600;
}

/* ---------- 记录抽屉 ---------- */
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

.temperature-input {
  margin-top: 16rpx;
}
</style>
