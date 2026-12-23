<template>
  <view class="page-shell">
    <AppHeader title="我的衣橱" :subtitle="headerSubtitle">
      <template #right>
        <view class="header-right">
          <view class="wish-pill pressable" @tap="wishlistVisible = true">心愿单</view>
          <view class="icon-btn pressable" @tap="searchOpen = !searchOpen">
            <AppIcon name="search" size="36rpx" />
          </view>
        </view>
      </template>
    </AppHeader>

    <view v-if="searchOpen" class="search-bar">
      <AppIcon name="search" size="32rpx" />
      <input
        v-model="keyword"
        class="search-bar__input"
        placeholder="搜索单品名称 / 品牌 / 备注"
        @confirm="loadData"
      />
      <view v-if="keyword" class="search-bar__clear" @tap="clearKeyword">
        <AppIcon name="close" size="24rpx" />
      </view>
    </view>

    <view class="page-body">
      <!-- 资产氛围 Hero 卡片（点击整卡查看衣橱体检） -->
      <view class="hero pressable" @tap="reportVisible = true">
        <view class="hero__top">
          <view class="hero__value">
            <text class="hero__label">衣橱总价值 · 点击查看体检 ›</text>
            <text class="hero__amount num">¥{{ formatMoney(stats.totalValue) }}</text>
          </view>
          <view
            class="hero__idle pressable"
            :class="{ 'is-active': idleOnly }"
            @tap.stop="toggleIdle"
          >
            闲置 {{ stats.idleCount }} 件
          </view>
        </view>
        <view class="hero__metrics">
          <view class="metric">
            <text class="metric__val num">{{ stats.totalCount }}</text>
            <text class="metric__label">单品总数</text>
          </view>
          <view class="metric metric--divider">
            <text class="metric__val num">¥{{ formatCpw(stats.averageCpw) }}</text>
            <text class="metric__label">平均 CPW</text>
          </view>
          <view class="metric metric--divider">
            <text class="metric__val num">{{ wearRate }}%</text>
            <text class="metric__label">本月穿搭率</text>
          </view>
        </view>
      </view>

      <!-- 横向可滚动分类胶囊栏 -->
      <scroll-view scroll-x class="cat-bar" :show-scrollbar="false">
        <view class="cat-bar__inner">
          <view
            v-for="option in categoryChips"
            :key="option.value"
            class="capsule cat-chip"
            :class="{ 'is-active': activeCategory === option.value }"
            @tap="selectCategory(option.value)"
          >
            {{ option.label }}
          </view>
        </view>
      </scroll-view>

      <!-- 季节分段胶囊条（轻盈奶油轨 + 悬浮白胶囊，避免与分类黑胶囊视觉打架） -->
      <view class="season-seg">
        <view
          v-for="s in seasonChips"
          :key="s.value"
          class="season-seg__item"
          :class="{ 'is-active': activeSeason === s.value }"
          @tap="selectSeason(s.value)"
        >
          {{ s.label }}
        </view>
      </view>

      <view v-if="activeFilterLabel" class="filter-note">
        <text class="filter-note__text">{{ activeFilterLabel }}</text>
        <text class="filter-note__reset" @tap="resetFilters">查看全部</text>
      </view>

      <!-- 双列瀑布流单品列表 -->
      <view v-if="items.length > 0" class="grid">
        <WardrobeCard
          v-for="item in items"
          :key="item.id"
          :item="item"
          :image-url="resolveItemImage(item)"
          @tap-card="openDetail"
        />
      </view>
      <EmptyState
        v-else
        glyph="hanger"
        :title="emptyTitle"
        :hint="emptyHint"
        :button-text="emptyButtonText"
        @action="onEmptyAction"
      />

      <view class="page-tail" />
    </view>

    <!-- 右下角悬浮添加按钮 -->
    <view class="fab pressable" @tap="openAddSheet">
      <AppIcon name="plus" size="48rpx" />
    </view>

    <!-- 录入单品 BottomSheet（单张/批量 1–9 张自适应统一入口） -->
    <BottomSheet
      :visible="addVisible"
      :title="entryMode === 'batch' ? `批量入库（${batchDrafts.length} 件）` : '录入单品'"
      @close="closeAddSheet"
    >
      <!-- 批量模式：一次选了 2–9 张自动切换 -->
      <template v-if="entryMode === 'batch'">
        <view class="tri-actions" style="margin-bottom: 14rpx">
          <view class="btn-soft pressable tri-btn" :class="{ 'btn-disabled': busy }" @tap="pickImage">
            重新选图
          </view>
          <view class="btn-oat pressable tri-btn" :class="{ 'btn-disabled': busy }" @tap="runBatchSmartCutout">
            {{ cutoutMode === 'clothes_only' ? '批量去人留衣' : '批量智能抠图' }}
          </view>
        </view>
        <view class="cutout-mode-row">
          <text class="cutout-mode-lbl">抠图模式</text>
          <view class="cutout-mode-pills">
            <text
              class="cutout-mode-pill"
              :class="{ 'is-active': cutoutMode === 'auto' }"
              @tap="cutoutMode = 'auto'"
            >
              自动去底
            </text>
            <text
              class="cutout-mode-pill"
              :class="{ 'is-active': cutoutMode === 'clothes_only' }"
              @tap="cutoutMode = 'clothes_only'"
            >
              去人只留衣
            </text>
          </view>
        </view>
        <text v-if="statusTip" class="hint-text status-tip">{{ statusTip }}</text>

        <view v-for="(item, idx) in batchDrafts" :key="item.key" class="batch-row">
          <image class="batch-img checkerboard" :src="item.cutoutImageUrl || item.originalImageUrl" mode="aspectFit" />
          <view class="batch-fields">
            <input v-model="item.name" class="batch-input" placeholder="单品名称" />
            <view class="batch-meta">
              <view class="batch-cats">
                <text
                  v-for="opt in CATEGORY_OPTIONS.slice(0, 5)"
                  :key="opt.value"
                  class="batch-cat"
                  :class="{ 'is-active': item.category === opt.value }"
                  @tap="item.category = opt.value"
                >
                  {{ opt.label }}
                </text>
              </view>
              <input v-model="item.price" class="batch-price" type="digit" placeholder="¥价格" />
            </view>
          </view>
          <text class="batch-del" @tap="removeBatchDraft(idx)">×</text>
        </view>
      </template>

      <!-- 单件模式：未选图或选了 1 张 -->
      <template v-else>
        <view class="upload" @tap="pickImage">
          <view v-if="!form.originalImageUrl" class="upload__empty">
            <view class="upload__badge">
              <AppIcon name="camera" size="52rpx" />
            </view>
            <text class="upload__title">相册选图（支持单选或一次多选 9 张）</text>
            <text class="upload__hint">选 1 张精细打标 · 选多张自动批量入库</text>
          </view>
          <view v-else class="preview-pair">
            <view class="preview-box">
              <image class="preview-img" :src="resolveImageUrl(form.originalImageUrl)" mode="aspectFit" />
              <text class="preview-label">原图</text>
            </view>
            <view class="preview-box checkerboard">
              <image
                v-if="form.cutoutImageUrl"
                class="preview-img cutout-shadow"
                :src="resolveImageUrl(form.cutoutImageUrl)"
                mode="aspectFit"
              />
              <text v-else class="preview-empty">待抠图</text>
              <text class="preview-label">透明底抠图</text>
            </view>
          </view>
        </view>

        <view class="cutout-mode-row">
          <text class="cutout-mode-lbl">抠图模式</text>
          <view class="cutout-mode-pills">
            <text
              class="cutout-mode-pill"
              :class="{ 'is-active': cutoutMode === 'auto' }"
              @tap="cutoutMode = 'auto'"
            >
              自动去底
            </text>
            <text
              class="cutout-mode-pill"
              :class="{ 'is-active': cutoutMode === 'clothes_only' }"
              @tap="cutoutMode = 'clothes_only'"
            >
              去人只留衣
            </text>
          </view>
        </view>

        <view class="tri-actions">
          <view
            class="btn-oat pressable tri-btn"
            :class="{ 'btn-disabled': !form.originalImageUrl || busy }"
            @tap="runSmartCutout"
          >
            智能抠图
          </view>
          <view
            class="btn-soft pressable tri-btn"
            :class="{ 'btn-disabled': !form.originalImageUrl || busy }"
            @tap="openEraser"
          >
            手动精修
          </view>
          <view
            class="btn-soft pressable tri-btn"
            :class="{ 'btn-disabled': !form.originalImageUrl || busy }"
            @tap="runRecognize"
          >
            AI 识图填表
          </view>
        </view>
        <view class="taobao-link pressable" :class="{ 'btn-disabled': busy }" @tap="runTaobaoScreenshot">
          或从淘宝商品截图一键识价填表 ›
        </view>
        <text v-if="statusTip" class="hint-text status-tip">{{ statusTip }}</text>

        <view class="field">
          <text class="field__label">单品名称</text>
          <input v-model="form.name" class="field__input" placeholder="如：奶油白针织衫" />
        </view>

        <view class="field">
          <text class="field__label">分类</text>
          <view class="capsule-row">
            <view
              v-for="option in CATEGORY_OPTIONS"
              :key="option.value"
              class="capsule-soft"
              :class="{ 'is-active': form.category === option.value }"
              @tap="form.category = option.value"
            >
              {{ option.label }}
            </view>
          </view>
        </view>

        <view class="field">
          <text class="field__label">颜色 · {{ form.color || '未填写' }}</text>
          <view class="swatch-row">
            <view
              v-for="swatch in COLOR_SWATCHES"
              :key="swatch.hex"
              class="swatch"
              :class="{ 'is-active': form.colorHex === swatch.hex }"
              :style="{ backgroundColor: swatch.hex }"
              @tap="selectColor(swatch)"
            />
          </view>
          <input
            v-model="form.color"
            class="field__input"
            style="margin-top: 14rpx"
            placeholder="点击上方色卡，或直接输入自定义颜色（如：焦糖奶咖）"
            @input="onCustomColorInput"
          />
        </view>

        <view class="field">
          <text class="field__label">价格（元）</text>
          <input v-model="form.price" class="field__input" type="digit" placeholder="0" />
        </view>

        <view class="field">
          <text class="field__label">适用季节（可多选）</text>
          <view class="capsule-row">
            <view
              v-for="option in SEASON_OPTIONS"
              :key="option.value"
              class="capsule-soft"
              :class="{ 'is-active': form.seasons.includes(option.value) }"
              @tap="toggleSeason(option.value)"
            >
              {{ option.label }}
            </view>
          </view>
        </view>
      </template>

      <template #footer>
        <view
          v-if="entryMode === 'batch'"
          class="btn-dark pressable"
          :class="{ 'btn-disabled': submitting || busy || batchDrafts.length === 0 }"
          @tap="submitBatchDrafts"
        >
          {{ submitting ? '正在批量入库…' : `一键存入衣橱（${batchDrafts.length} 件）` }}
        </view>
        <view
          v-else
          class="btn-dark pressable"
          :class="{ 'btn-disabled': submitting }"
          @tap="submitItem"
        >
          存入衣橱
        </view>
      </template>
    </BottomSheet>

    <!-- 单品详情 / 编辑 BottomSheet -->
    <BottomSheet :visible="detailVisible" :title="detail ? detail.name : '单品详情'" @close="closeDetail">
      <view v-if="detail">
        <view class="detail-media checkerboard">
          <image
            class="detail-img cutout-shadow"
            :src="resolveImageUrl(editForm.cutoutImageUrl || editForm.originalImageUrl)"
            mode="aspectFit"
          />
        </view>

        <view class="ai-actions" style="margin-bottom: 14rpx">
          <view class="btn-soft pressable ai-actions__btn" :class="{ 'btn-disabled': detailBusy }" @tap="pickDetailImage">
            更换照片
          </view>
          <view
            class="btn-soft pressable ai-actions__btn"
            :class="{ 'btn-disabled': !editForm.originalImageUrl || detailBusy }"
            @tap="runDetailCutout"
          >
            一键抠图
          </view>
          <view
            class="btn-soft pressable ai-actions__btn"
            :class="{ 'btn-disabled': !editForm.originalImageUrl || detailBusy }"
            @tap="runDetailClothesOnly"
          >
            去人只留衣
          </view>
          <view
            class="btn-soft pressable ai-actions__btn"
            :class="{ 'btn-disabled': !editForm.originalImageUrl || detailBusy }"
            @tap="openDetailEraser"
          >
            手动橡皮擦
          </view>
        </view>
        <view v-if="detailStatusTip" class="status-tip">{{ detailStatusTip }}</view>

        <view class="detail-facts">
          <view class="fact">
            <text class="fact__label">分类</text>
            <text class="fact__val">{{ CATEGORY_LABELS[detail.category] }}</text>
          </view>
          <view class="fact">
            <text class="fact__label">颜色</text>
            <text class="fact__val">{{ detail.color }}</text>
          </view>
          <view class="fact">
            <text class="fact__label">穿着</text>
            <text class="fact__val num">{{ detail.wearCount }} 次</text>
          </view>
          <view class="fact">
            <text class="fact__label">CPW</text>
            <text class="fact__val num">¥{{ formatCpw(detail.cpw) }}</text>
          </view>
        </view>

        <view class="cpw-note">
          CPW = 价格 ÷ 穿着次数。当前 ¥{{ detail.price }} ÷ {{ Math.max(detail.wearCount, 1) }} =
          ¥{{ formatCpw(detail.cpw) }}，多穿几次它就会更划算。
        </view>

        <view class="field">
          <text class="field__label">单品名称</text>
          <input v-model="editForm.name" class="field__input" placeholder="单品名称" />
        </view>

        <view class="field">
          <text class="field__label">分类</text>
          <view class="capsule-row">
            <view
              v-for="option in CATEGORY_OPTIONS"
              :key="option.value"
              class="capsule-soft"
              :class="{ 'is-active': editForm.category === option.value }"
              @tap="editForm.category = option.value"
            >
              {{ option.label }}
            </view>
          </view>
        </view>

        <view class="field-row">
          <view class="field">
            <text class="field__label">颜色</text>
            <input v-model="editForm.color" class="field__input" placeholder="颜色" />
          </view>
          <view class="field">
            <text class="field__label">价格（元）</text>
            <input v-model="editForm.price" class="field__input" type="digit" placeholder="0" />
          </view>
        </view>

        <view class="field">
          <text class="field__label">适用季节（多选）</text>
          <view class="capsule-row">
            <view
              v-for="option in SEASON_OPTIONS"
              :key="option.value"
              class="capsule-soft"
              :class="{ 'is-active': editForm.seasons.includes(option.value) }"
              @tap="toggleEditSeason(option.value)"
            >
              {{ option.label }}
            </view>
          </view>
        </view>

        <view class="field">
          <text class="field__label">穿着次数（可点 +/- 或直接输入数字）</text>
          <view class="wear-stepper">
            <view class="wear-stepper__btn pressable" @tap="stepWearCount(-1)">−</view>
            <input
              v-model="editForm.wearCount"
              class="field__input wear-stepper__input"
              type="number"
              placeholder="0"
            />
            <view class="wear-stepper__btn pressable" @tap="stepWearCount(1)">+</view>
          </view>
        </view>
      </view>

      <template #footer>
        <view class="detail-foot">
          <view class="btn-rose pressable detail-foot__del" @tap="removeDetail">删除单品</view>
          <view class="btn-dark pressable detail-foot__save" @tap="saveDetail">保存修改</view>
        </view>
      </template>
    </BottomSheet>

    <CutoutEraserSheet
      :visible="eraserVisible"
      :image-url="eraserImageUrl"
      :original-image-url="eraserOriginalImageUrl"
      @close="eraserVisible = false"
      @applied="onEraserApplied"
    />

    <WardrobeReportSheet
      :visible="reportVisible"
      :items="items"
      @close="reportVisible = false"
      @select-item="onReportSelectItem"
    />

    <WishlistSheet
      :visible="wishlistVisible"
      @close="wishlistVisible = false"
      @converted="loadData"
    />

    <OnboardingModal :visible="guideVisible" @close="guideVisible = false" />

    <FloatingTabBar :active="0" />
  </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import AppHeader from '../../components/AppHeader.vue';
import AppIcon from '../../components/AppIcon.vue';
import BottomSheet from '../../components/BottomSheet.vue';
import CutoutEraserSheet from '../../components/CutoutEraserSheet.vue';
import OnboardingModal from '../../components/OnboardingModal.vue';
import WardrobeReportSheet from '../../components/WardrobeReportSheet.vue';
import WishlistSheet from '../../components/WishlistSheet.vue';
import EmptyState from '../../components/EmptyState.vue';
import FloatingTabBar from '../../components/FloatingTabBar.vue';
import WardrobeCard from '../../components/WardrobeCard.vue';
import { chooseAndSaveImage, chooseMultipleImages, requestData } from '../../api/storage-adapter';
import {
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  COLOR_SWATCHES,
  SEASON_OPTIONS,
  type Category,
  type OotdLog,
  type Season,
  type WardrobeCreateInput,
  type WardrobeItem,
  type WardrobeStats
} from '../../types/models';
import { formatCpw, formatMoney, matchColorHex, toMonthKey } from '../../utils/format';
import { runFastCanvasCutout, runLocalOpenSourceCutout } from '../../utils/ai-cutout';
import { extractClothingOnly } from '../../utils/clothes-segment';
import { resolveImageUrl, resolveItemImage } from '../../utils/media';
import { confirmDialog, hideNativeTabBar, showToast } from '../../utils/native';
import { hasCompletedOnboarding } from '../../utils/onboarding';
import { syncSavedTheme } from '../../utils/theme';
import { resolveEntryModeFromCount } from '../../utils/ux-helpers';

const items = ref<WardrobeItem[]>([]);
const stats = ref<WardrobeStats>({
  totalCount: 0,
  totalValue: 0,
  averageCpw: 0,
  idleCount: 0,
  idleItems: [],
  byCategory: []
});
const monthLogs = ref<OotdLog[]>([]);

const activeCategory = ref<Category | ''>('');
const activeSeason = ref<Season | ''>('');
const idleOnly = ref(false);
const searchOpen = ref(false);
const keyword = ref('');

const addVisible = ref(false);
const eraserVisible = ref(false);
const eraserTarget = ref<'add' | 'detail'>('add');
const submitting = ref(false);
const busy = ref(false);
const detailBusy = ref(false);
const statusTip = ref('');
const detailStatusTip = ref('');

interface BatchDraft {
  key: string;
  name: string;
  category: Category;
  price: string;
  originalImageUrl: string;
  cutoutImageUrl: string;
}

const detailVisible = ref(false);
const reportVisible = ref(false);
const wishlistVisible = ref(false);
const guideVisible = ref(false);
const detail = ref<WardrobeItem | null>(null);
const cutoutMode = ref<'auto' | 'clothes_only'>('auto');
const batchDrafts = ref<BatchDraft[]>([]);
const entryMode = computed(() => resolveEntryModeFromCount(batchDrafts.value.length));

function onReportSelectItem(id: string): void {
  reportVisible.value = false;
  openDetail(id);
}

const form = reactive({
  name: '',
  category: 'top' as Category,
  color: '奶油白',
  colorHex: '#F7F3EC',
  price: '0',
  seasons: ['spring', 'autumn'] as Season[],
  originalImageUrl: '',
  cutoutImageUrl: ''
});

const editForm = reactive({
  name: '',
  category: 'top' as Category,
  color: '',
  price: '0',
  wearCount: '0',
  seasons: ['spring', 'autumn'] as Season[],
  originalImageUrl: '',
  cutoutImageUrl: ''
});

const eraserImageUrl = computed(() =>
  eraserTarget.value === 'detail'
    ? editForm.cutoutImageUrl || editForm.originalImageUrl
    : form.cutoutImageUrl || form.originalImageUrl
);

const eraserOriginalImageUrl = computed(() =>
  eraserTarget.value === 'detail' ? editForm.originalImageUrl : form.originalImageUrl
);

const categoryChips: { value: Category | ''; label: string }[] = [
  { value: '', label: '全部' },
  ...CATEGORY_OPTIONS
];

const seasonChips: { value: Season | ''; label: string }[] = [
  { value: '', label: '四季' },
  ...SEASON_OPTIONS
];

const headerSubtitle = computed(() => `共 ${stats.value.totalCount} 件单品 · 唤醒每件衣服的价值`);

const wearRate = computed(() => {
  const total = stats.value.totalCount;
  if (total === 0) return 0;
  const worn = new Set<string>();
  for (const log of monthLogs.value) {
    for (const id of log.itemIds) worn.add(id);
  }
  return Math.round((worn.size / total) * 100);
});

const hasFilter = computed(
  () => activeCategory.value !== '' || idleOnly.value || keyword.value.trim() !== ''
);

const activeFilterLabel = computed(() => {
  const parts: string[] = [];
  if (idleOnly.value) parts.push('仅闲置');
  if (activeCategory.value) parts.push(CATEGORY_LABELS[activeCategory.value]);
  if (keyword.value.trim()) parts.push(`「${keyword.value.trim()}」`);
  return parts.length > 0 ? `当前筛选：${parts.join(' · ')}` : '';
});

const emptyTitle = computed(() =>
  hasFilter.value ? '这个筛选下还没有单品' : '衣橱还是空的，拍下第一件心仪单品吧'
);
const emptyHint = computed(() =>
  hasFilter.value ? '换个分类或关键词看看，说不定有惊喜' : '每件衣服都值得被唤醒，从一件开始记录'
);
const emptyButtonText = computed(() => (hasFilter.value ? '查看全部单品' : '录入第一件单品'));

async function loadData(): Promise<void> {
  const params: string[] = [];
  if (activeCategory.value) params.push(`category=${activeCategory.value}`);
  if (activeSeason.value) params.push(`season=${activeSeason.value}`);
  if (idleOnly.value) params.push('idleOnly=true');
  if (keyword.value.trim()) params.push(`q=${encodeURIComponent(keyword.value.trim())}`);
  const query = params.length > 0 ? `?${params.join('&')}` : '';

  try {
    const [list, st, logs] = await Promise.all([
      requestData<WardrobeItem[]>(`/api/wardrobe${query}`),
      requestData<WardrobeStats>('/api/wardrobe/stats'),
      requestData<OotdLog[]>(`/api/ootd?month=${toMonthKey(new Date())}`)
    ]);
    items.value = list;
    stats.value = st;
    monthLogs.value = logs;
  } catch (err) {
    showToast((err as Error).message);
  }
}

function selectCategory(category: Category | ''): void {
  activeCategory.value = category;
  void loadData();
}

function selectSeason(season: Season | ''): void {
  activeSeason.value = season;
  void loadData();
}

function toggleIdle(): void {
  idleOnly.value = !idleOnly.value;
  void loadData();
}

function clearKeyword(): void {
  keyword.value = '';
  void loadData();
}

function resetFilters(): void {
  activeCategory.value = '';
  activeSeason.value = '';
  idleOnly.value = false;
  keyword.value = '';
  void loadData();
}

function onEmptyAction(): void {
  if (hasFilter.value) {
    resetFilters();
    return;
  }
  openAddSheet();
}

function resetForm(): void {
  form.name = '';
  form.category = 'top';
  form.color = '奶油白';
  form.colorHex = '#F7F3EC';
  form.price = '0';
  form.seasons = ['spring', 'autumn'];
  form.originalImageUrl = '';
  form.cutoutImageUrl = '';
  batchDrafts.value = [];
  statusTip.value = '';
}

function openAddSheet(): void {
  resetForm();
  busy.value = false;
  addVisible.value = true;
}

function closeAddSheet(): void {
  addVisible.value = false;
  busy.value = false;
}

function selectColor(swatch: { name: string; hex: string }): void {
  form.color = swatch.name;
  form.colorHex = swatch.hex;
}

function onCustomColorInput(): void {
  if (form.color.trim()) {
    form.colorHex = matchColorHex(form.color);
  }
}

function toggleSeason(season: Season): void {
  if (form.seasons.includes(season)) {
    form.seasons = form.seasons.filter((s) => s !== season);
  } else {
    form.seasons = [...form.seasons, season];
  }
}

async function pickImage(): Promise<void> {
  if (busy.value) return;
  statusTip.value = '正在选择图片…';
  try {
    const urls = await chooseMultipleImages(9);
    if (urls.length === 1 && urls[0]) {
      batchDrafts.value = [];
      form.originalImageUrl = urls[0];
      form.cutoutImageUrl = '';
      statusTip.value = '图片已就绪，可点「智能抠图」或「AI 识图填表」';
      return;
    }
    if (urls.length > 1) {
      batchDrafts.value = urls.map((url, idx) => ({
        key: `${Date.now()}-${idx}`,
        name: `新单品 ${idx + 1}`,
        category: 'top',
        price: '0',
        originalImageUrl: url,
        cutoutImageUrl: ''
      }));
      statusTip.value = `已选 ${urls.length} 张，自动切换批量入库模式`;
    }
  } catch (err) {
    statusTip.value = (err as Error).message;
  }
}

async function runSmartCutout(): Promise<void> {
  if (cutoutMode.value === 'clothes_only') {
    await runClothesOnly();
  } else {
    await runCutout();
  }
}

async function runBatchSmartCutout(): Promise<void> {
  if (busy.value || batchDrafts.value.length === 0) return;
  busy.value = true;
  const label = cutoutMode.value === 'clothes_only' ? '去人只留衣' : 'AI 精准抠图';
  try {
    for (let i = 0; i < batchDrafts.value.length; i += 1) {
      const d = batchDrafts.value[i];
      if (!d) continue;
      statusTip.value = `正在${label} ${i + 1} / ${batchDrafts.value.length}…`;
      try {
        if (cutoutMode.value === 'clothes_only') {
          d.cutoutImageUrl = await extractClothingOnly(d.originalImageUrl, (msg) => {
            statusTip.value = `[${i + 1}/${batchDrafts.value.length}] ${msg}`;
          });
        } else {
          d.cutoutImageUrl = await runLocalOpenSourceCutout(d.originalImageUrl, (msg) => {
            statusTip.value = `[${i + 1}/${batchDrafts.value.length}] ${msg}`;
          });
        }
      } catch {
        try {
          d.cutoutImageUrl = await runFastCanvasCutout(d.originalImageUrl);
        } catch {
          // keep original
        }
      }
    }
    statusTip.value = `批量${label}完成！`;
  } finally {
    busy.value = false;
  }
}

function removeBatchDraft(idx: number): void {
  batchDrafts.value.splice(idx, 1);
}

async function submitBatchDrafts(): Promise<void> {
  if (submitting.value || busy.value || batchDrafts.value.length === 0) return;
  submitting.value = true;
  let saved = 0;
  try {
    for (let i = 0; i < batchDrafts.value.length; i += 1) {
      const d = batchDrafts.value[i];
      if (!d) continue;
      statusTip.value = `正在存入衣橱 ${i + 1} / ${batchDrafts.value.length}…`;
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
      await requestData<WardrobeItem>('/api/wardrobe', { method: 'POST', body: payload });
      saved += 1;
    }
    addVisible.value = false;
    resetForm();
    showToast(`已批量存入 ${saved} 件单品`, 'success');
    await loadData();
  } catch (err) {
    statusTip.value = `入库中断：${(err as Error).message}`;
  } finally {
    submitting.value = false;
  }
}

async function runCutout(): Promise<void> {
  if (!form.originalImageUrl || busy.value) return;
  busy.value = true;
  statusTip.value = '正在抠图…';
  try {
    const res = await requestData<{ cutoutImageUrl: string; engine: string }>('/api/wardrobe/cutout', {
      method: 'POST',
      body: { imageUrl: form.originalImageUrl }
    });
    if (res.engine === 'ai') {
      form.cutoutImageUrl = res.cutoutImageUrl;
      statusTip.value = '云端 AI 高精度抠图完成';
      return;
    }
    // 未配置云端抠图 Key 时，优先走本地开源语义分割 AI 抠图（支持复杂生活照）
    try {
      const aiUrl = await runLocalOpenSourceCutout(form.originalImageUrl, (msg) => {
        statusTip.value = msg;
      });
      form.cutoutImageUrl = aiUrl;
      statusTip.value = '本地开源 AI 语义抠图完成（免费离线模型）';
    } catch (aiErr) {
      try {
        form.cutoutImageUrl = await runFastCanvasCutout(form.originalImageUrl);
      } catch {
        form.cutoutImageUrl = res.cutoutImageUrl;
      }
      statusTip.value = `已使用本地快速去底（AI 模型暂不可用：${(aiErr as Error).message}）`;
    }
  } catch (err) {
    statusTip.value = (err as Error).message;
  } finally {
    busy.value = false;
  }
}

async function runClothesOnly(): Promise<void> {
  if (!form.originalImageUrl || busy.value) return;
  busy.value = true;
  statusTip.value = '正在准备开源衣物提取模型…';
  try {
    const url = await extractClothingOnly(form.originalImageUrl, (msg) => {
      statusTip.value = msg;
    });
    form.cutoutImageUrl = url;
    statusTip.value = '去人只留衣完成！如有细微残留可用「手动橡皮擦」微调';
  } catch (err) {
    statusTip.value = `去人只留衣失败：${(err as Error).message}`;
  } finally {
    busy.value = false;
  }
}

function openEraser(): void {
  if (!form.originalImageUrl || busy.value) return;
  eraserTarget.value = 'add';
  eraserVisible.value = true;
}

function onEraserApplied(url: string): void {
  if (eraserTarget.value === 'detail') {
    editForm.cutoutImageUrl = url;
    detailStatusTip.value = '手动擦除微调已应用，记得点击底部「保存修改」';
    return;
  }
  form.cutoutImageUrl = url;
  statusTip.value = '手动擦除微调已应用';
}

async function runTaobaoScreenshot(): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  statusTip.value = '请选择淘宝商品页截图…';
  try {
    const shotUrl = await chooseAndSaveImage();
    statusTip.value = 'AI 正在读取淘宝截图里的价格与商品信息…';
    const res = await requestData<{
      engine: string;
      suggestion: {
        name: string;
        category: Category;
        color: string;
        seasons: Season[];
        price?: number;
        brand?: string;
      } | null;
      message?: string;
    }>('/api/wardrobe/recognize', {
      method: 'POST',
      body: { imageUrl: shotUrl, mode: 'taobao_screenshot' }
    });
    if (!form.originalImageUrl) {
      form.originalImageUrl = shotUrl;
    }
    if (res.suggestion) {
      form.name = res.suggestion.name;
      form.category = res.suggestion.category;
      form.color = res.suggestion.color;
      form.colorHex = matchColorHex(res.suggestion.color);
      if (res.suggestion.seasons.length > 0) form.seasons = res.suggestion.seasons;
      if (typeof res.suggestion.price === 'number') {
        form.price = String(res.suggestion.price);
      }
      statusTip.value =
        typeof res.suggestion.price === 'number'
          ? `已从淘宝截图识别出「${res.suggestion.name}」¥${res.suggestion.price}，可继续微调`
          : `已识别出「${res.suggestion.name}」，截图未读到价格请手动补充`;
    } else {
      statusTip.value = res.message ?? '未识别到商品信息，请手动填写';
    }
  } catch (err) {
    statusTip.value = (err as Error).message;
  } finally {
    busy.value = false;
  }
}

async function runRecognize(): Promise<void> {
  if (!form.originalImageUrl || busy.value) return;
  busy.value = true;
  statusTip.value = '正在识别…';
  try {
    const res = await requestData<{
      engine: string;
      suggestion: { name: string; category: Category; color: string; seasons: Season[] } | null;
      message?: string;
    }>('/api/wardrobe/recognize', {
      method: 'POST',
      body: { imageUrl: form.originalImageUrl }
    });
    if (res.suggestion) {
      form.name = res.suggestion.name;
      form.category = res.suggestion.category;
      form.color = res.suggestion.color;
      if (res.suggestion.seasons.length > 0) form.seasons = res.suggestion.seasons;
      form.colorHex = matchColorHex(res.suggestion.color);
      statusTip.value = 'AI 识别填充完成，可继续微调';
    } else {
      statusTip.value = res.message ?? '请手动填写单品属性';
    }
  } catch (err) {
    statusTip.value = (err as Error).message;
  } finally {
    busy.value = false;
  }
}

async function submitItem(): Promise<void> {
  if (submitting.value) return;
  if (!form.name.trim()) {
    statusTip.value = '请填写单品名称';
    return;
  }
  if (!form.originalImageUrl) {
    statusTip.value = '请先拍照或从相册选图';
    return;
  }
  if (form.seasons.length === 0) {
    statusTip.value = '请至少选择 1 个适用季节';
    return;
  }

  const payload: WardrobeCreateInput = {
    name: form.name.trim(),
    category: form.category,
    color: form.color,
    colorHex: form.colorHex,
    seasons: form.seasons,
    occasions: ['commute', 'casual'],
    price: Number(form.price) || 0,
    originalImageUrl: form.originalImageUrl,
    cutoutImageUrl: form.cutoutImageUrl || null
  };

  submitting.value = true;
  try {
    await requestData<WardrobeItem>('/api/wardrobe', { method: 'POST', body: payload });
    addVisible.value = false;
    resetForm();
    showToast('已存入衣橱', 'success');
    await loadData();
  } catch (err) {
    statusTip.value = (err as Error).message;
  } finally {
    submitting.value = false;
  }
}

function openDetail(id: string): void {
  const target = items.value.find((item) => item.id === id);
  if (!target) return;
  detail.value = target;
  editForm.name = target.name;
  editForm.category = target.category;
  editForm.color = target.color;
  editForm.price = String(target.price);
  editForm.wearCount = String(target.wearCount);
  editForm.seasons = target.seasons.length > 0 ? [...target.seasons] : ['spring', 'autumn'];
  editForm.originalImageUrl = target.originalImageUrl;
  editForm.cutoutImageUrl = target.cutoutImageUrl ?? '';
  detailBusy.value = false;
  detailStatusTip.value = '';
  detailVisible.value = true;
}

async function pickDetailImage(): Promise<void> {
  if (detailBusy.value) return;
  detailBusy.value = true;
  detailStatusTip.value = '正在选择新照片…';
  try {
    const url = await chooseAndSaveImage();
    editForm.originalImageUrl = url;
    editForm.cutoutImageUrl = '';
    detailStatusTip.value = '已更换新照片，可点击「一键抠图」或直接「保存修改」';
  } catch (err) {
    detailStatusTip.value = (err as Error).message;
  } finally {
    detailBusy.value = false;
  }
}

async function runDetailCutout(): Promise<void> {
  if (!editForm.originalImageUrl || detailBusy.value) return;
  detailBusy.value = true;
  detailStatusTip.value = '正在重新抠图…';
  try {
    const res = await requestData<{ cutoutImageUrl: string; engine: string }>('/api/wardrobe/cutout', {
      method: 'POST',
      body: { imageUrl: editForm.originalImageUrl }
    });
    if (res.engine === 'ai') {
      editForm.cutoutImageUrl = res.cutoutImageUrl;
      detailStatusTip.value = '云端 AI 重新抠图完成，点击「保存修改」生效';
      return;
    }
    try {
      editForm.cutoutImageUrl = await runLocalOpenSourceCutout(editForm.originalImageUrl, (msg) => {
        detailStatusTip.value = msg;
      });
      detailStatusTip.value = '本地开源 AI 重新抠图完成，点击「保存修改」生效';
    } catch (aiErr) {
      try {
        editForm.cutoutImageUrl = await runFastCanvasCutout(editForm.originalImageUrl);
      } catch {
        editForm.cutoutImageUrl = res.cutoutImageUrl;
      }
      detailStatusTip.value = `已使用本地快速去底（${(aiErr as Error).message}）`;
    }
  } catch (err) {
    detailStatusTip.value = (err as Error).message;
  } finally {
    detailBusy.value = false;
  }
}

async function runDetailClothesOnly(): Promise<void> {
  if (!editForm.originalImageUrl || detailBusy.value) return;
  detailBusy.value = true;
  detailStatusTip.value = '正在准备开源衣物提取模型…';
  try {
    editForm.cutoutImageUrl = await extractClothingOnly(editForm.originalImageUrl, (msg) => {
      detailStatusTip.value = msg;
    });
    detailStatusTip.value = '去人只留衣完成！点击「保存修改」生效';
  } catch (err) {
    detailStatusTip.value = `去人只留衣失败：${(err as Error).message}`;
  } finally {
    detailBusy.value = false;
  }
}

function openDetailEraser(): void {
  if (!editForm.originalImageUrl || detailBusy.value) return;
  eraserTarget.value = 'detail';
  eraserVisible.value = true;
}

function toggleEditSeason(season: Season): void {
  if (editForm.seasons.includes(season)) {
    if (editForm.seasons.length <= 1) {
      showToast('至少保留 1 个适用季节');
      return;
    }
    editForm.seasons = editForm.seasons.filter((s) => s !== season);
  } else {
    editForm.seasons = [...editForm.seasons, season];
  }
}

function stepWearCount(delta: number): void {
  const cur = Math.max(0, Math.floor(Number(editForm.wearCount) || 0));
  editForm.wearCount = String(Math.min(9999, Math.max(0, cur + delta)));
}

function closeDetail(): void {
  detailVisible.value = false;
  detailBusy.value = false;
  detailStatusTip.value = '';
  detail.value = null;
}

async function saveDetail(): Promise<void> {
  const target = detail.value;
  if (!target) return;
  if (!editForm.name.trim()) {
    showToast('单品名称不能为空');
    return;
  }
  const parsedWear = Math.floor(Number(editForm.wearCount));
  if (!Number.isFinite(parsedWear) || parsedWear < 0 || parsedWear > 9999) {
    showToast('穿着次数需为 0 ~ 9999 的整数');
    return;
  }
  try {
    await requestData<WardrobeItem>(`/api/wardrobe/${target.id}`, {
      method: 'PATCH',
      body: {
        name: editForm.name.trim(),
        category: editForm.category,
        color: editForm.color.trim() || target.color,
        price: Number(editForm.price) || 0,
        wearCount: parsedWear,
        seasons: editForm.seasons,
        originalImageUrl: editForm.originalImageUrl || target.originalImageUrl,
        cutoutImageUrl: editForm.cutoutImageUrl || null
      }
    });
    closeDetail();
    showToast('单品已更新', 'success');
    await loadData();
  } catch (err) {
    showToast((err as Error).message);
  }
}

async function removeDetail(): Promise<void> {
  const target = detail.value;
  if (!target) return;
  const confirmed = await confirmDialog(`确定从衣橱删除「${target.name}」吗？`, '删除单品');
  if (!confirmed) return;
  try {
    await requestData(`/api/wardrobe/${target.id}`, { method: 'DELETE' });
    closeDetail();
    showToast('单品已删除');
    await loadData();
  } catch (err) {
    showToast((err as Error).message);
  }
}

onShow(() => {
  hideNativeTabBar();
  syncSavedTheme();
  if (!hasCompletedOnboarding()) {
    guideVisible.value = true;
  }
  void loadData();
});
</script>

<style scoped>
/* ---------- 顶部搜索胶囊 ---------- */
.search-bar {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin: 0 var(--gutter) 24rpx;
  padding: 0 28rpx;
  height: 88rpx;
  border-radius: var(--radius-pill);
  background-color: var(--bg-surface);
  box-shadow: var(--shadow-card);
  color: var(--text-muted);
}

.search-bar__input {
  flex: 1;
  min-width: 0;
  font-size: 26rpx;
  color: var(--text-primary);
}

.search-bar__clear {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  background-color: var(--bg-soft);
}

/* ---------- Hero ---------- */
.hero {
  border-radius: var(--radius-hero);
  padding: 32rpx;
  background-image: var(--grad-cream);
  box-shadow: var(--shadow-card);
}

.hero__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24rpx;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.wish-pill {
  padding: 10rpx 22rpx;
  border-radius: var(--radius-pill);
  background-color: var(--bg-surface);
  color: var(--text-primary);
  font-size: 22rpx;
  font-weight: 600;
  box-shadow: var(--shadow-card);
  white-space: nowrap;
}

.cutout-mode-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14rpx;
}

.cutout-mode-lbl {
  font-size: 22rpx;
  color: var(--text-secondary);
}

.cutout-mode-pills {
  display: inline-flex;
  gap: 8rpx;
  padding: 6rpx;
  border-radius: var(--radius-pill);
  background-color: var(--bg-soft);
}

.cutout-mode-pill {
  padding: 6rpx 18rpx;
  border-radius: var(--radius-pill);
  font-size: 22rpx;
  color: var(--text-secondary);
}

.cutout-mode-pill.is-active {
  background-color: var(--bg-surface);
  color: var(--text-primary);
  font-weight: 600;
}

.tri-actions {
  display: flex;
  gap: 12rpx;
}

.tri-btn {
  flex: 1;
  height: 76rpx;
  padding: 0 10rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 23rpx;
  white-space: nowrap;
}

.taobao-link {
  margin-top: 12rpx;
  text-align: center;
  font-size: 22rpx;
  color: var(--text-secondary);
  padding: 6rpx 0;
}

.batch-row { display: flex; align-items: center; gap: 14rpx; padding: 14rpx; background: var(--bg-soft); border-radius: 20rpx; margin-bottom: 12rpx; }
.batch-img { width: 92rpx; height: 92rpx; border-radius: 14rpx; flex-shrink: 0; background-color: #ffffff; }
.batch-fields { flex: 1; min-width: 0; }
.batch-input { height: 58rpx; padding: 0 16rpx; border-radius: 12rpx; background: var(--bg-surface); font-size: 24rpx; margin-bottom: 8rpx; }
.batch-meta { display: flex; align-items: center; justify-content: space-between; gap: 8rpx; }
.batch-cats { display: flex; gap: 6rpx; flex-wrap: wrap; }
.batch-cat { font-size: 20rpx; padding: 4rpx 10rpx; border-radius: 999rpx; background: var(--bg-surface); color: var(--text-secondary); }
.batch-cat.is-active { background: var(--text-primary); color: #ffffff; }
.batch-price { width: 110rpx; height: 48rpx; padding: 0 10rpx; border-radius: 10rpx; background: var(--bg-surface); font-size: 22rpx; text-align: right; }
.batch-del { font-size: 36rpx; color: var(--text-muted); padding: 8rpx; }

.hero__value {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.hero__label {
  font-size: 22rpx;
  color: var(--text-secondary);
}

.hero__amount {
  font-size: 48rpx;
  line-height: 1.15;
  color: var(--text-primary);
}

.hero__idle {
  flex-shrink: 0;
  padding: 10rpx 22rpx;
  border-radius: var(--radius-pill);
  background-color: var(--accent-rose);
  color: var(--accent-rose-ink);
  font-size: 22rpx;
  font-weight: 600;
}

.hero__idle.is-active {
  background-image: var(--grad-charcoal);
  color: #ffffff;
}

.hero__metrics {
  display: flex;
  margin-top: 28rpx;
  padding-top: 24rpx;
  border-top: 1px solid rgba(255, 255, 255, 0.7);
}

.metric {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
}

.metric--divider {
  border-left: 1px solid var(--border-hairline);
}

.metric__val {
  font-size: 30rpx;
  color: var(--text-primary);
}

.metric__label {
  font-size: 20rpx;
  color: var(--text-secondary);
}

/* ---------- 分类胶囊栏 ---------- */
.cat-bar {
  margin: 28rpx calc(var(--gutter) * -1) 0;
  white-space: nowrap;
}

.cat-bar__inner {
  display: inline-flex;
  align-items: center;
  gap: 16rpx;
  padding: 0 var(--gutter);
}

.cat-chip {
  flex-shrink: 0;
}

.filter-note {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 20rpx;
  padding: 0 8rpx;
}

.filter-note__text {
  font-size: 22rpx;
  color: var(--text-secondary);
}

.filter-note__reset {
  font-size: 22rpx;
  color: var(--text-primary);
  font-weight: 600;
}

/* ---------- 双列网格 ---------- */
.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--card-gap);
  margin-top: 24rpx;
}

/* ---------- FAB ---------- */
.fab {
  position: fixed;
  right: 36rpx;
  bottom: calc(164rpx + var(--safe-bottom));
  z-index: 55;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 104rpx;
  height: 104rpx;
  border-radius: 50%;
  background-image: var(--grad-charcoal);
  color: #ffffff;
  box-shadow: var(--shadow-float);
}

/* ---------- 录入抽屉 ---------- */
.upload {
  margin-bottom: 24rpx;
}

.upload__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  padding: 56rpx 32rpx;
  border-radius: var(--radius-input);
  border: 2rpx dashed rgba(125, 115, 107, 0.28);
  background-color: var(--bg-canvas);
}

.upload__badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 112rpx;
  height: 112rpx;
  border-radius: 50%;
  background-image: var(--grad-cream);
  color: var(--accent-oat-ink);
}

.upload__title {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--text-primary);
}

.upload__hint {
  font-size: 22rpx;
  color: var(--text-muted);
}

.preview-pair {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20rpx;
}

.preview-box {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  aspect-ratio: 4 / 5;
  border-radius: var(--radius-input);
  background-color: var(--bg-soft);
  overflow: hidden;
}

.preview-img {
  width: 84%;
  height: 84%;
}

.preview-empty {
  font-size: 22rpx;
  color: var(--text-muted);
}

.preview-label {
  position: absolute;
  left: 16rpx;
  bottom: 16rpx;
  padding: 4rpx 16rpx;
  border-radius: var(--radius-pill);
  background-color: rgba(255, 255, 255, 0.88);
  font-size: 20rpx;
  color: var(--text-secondary);
}

.action-pair {
  display: flex;
  gap: 16rpx;
  margin-bottom: 20rpx;
}

.action-pair__btn {
  flex: 1;
}

.status-tip {
  display: block;
  margin-bottom: 24rpx;
  line-height: 1.6;
}

/* ---------- 详情抽屉 ---------- */
.detail-media {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 4 / 5;
  border-radius: var(--radius-input);
  margin-bottom: 24rpx;
  overflow: hidden;
}

.detail-img {
  width: 80%;
  height: 80%;
}

.detail-facts {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12rpx;
  margin-bottom: 20rpx;
}

.fact {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
  padding: 18rpx 8rpx;
  border-radius: var(--radius-input);
  background-color: var(--bg-soft);
}

.fact__label {
  font-size: 20rpx;
  color: var(--text-muted);
}

.fact__val {
  font-size: 24rpx;
  color: var(--text-primary);
  font-weight: 600;
}

.cpw-note {
  margin-bottom: 28rpx;
  padding: 20rpx 24rpx;
  border-radius: var(--radius-input);
  background-color: var(--accent-oat);
  color: var(--accent-oat-ink);
  font-size: 22rpx;
  line-height: 1.6;
}

.detail-foot {
  display: flex;
  gap: 16rpx;
}

.detail-foot__del {
  flex: 0 0 220rpx;
}

.detail-foot__save {
  flex: 1;
}

.wear-stepper {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.wear-stepper__btn {
  flex-shrink: 0;
  width: 84rpx;
  height: 84rpx;
  border-radius: var(--radius-input);
  background-color: var(--accent-oat);
  color: var(--accent-oat-ink);
  font-size: 36rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.wear-stepper__input {
  flex: 1;
  text-align: center;
  font-weight: 700;
}

.season-seg {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6rpx;
  padding: 6rpx;
  margin: 4rpx 0 26rpx;
  border-radius: var(--radius-pill);
  background-color: rgba(237, 228, 216, 0.55);
}

.season-seg__item {
  text-align: center;
  padding: 10rpx 0;
  border-radius: var(--radius-pill);
  font-size: 23rpx;
  color: var(--text-secondary);
  transition: background-color 180ms ease, color 180ms ease, box-shadow 180ms ease;
}

.season-seg__item.is-active {
  background-color: var(--bg-surface);
  color: var(--text-primary);
  font-weight: 600;
  box-shadow: 0 4rpx 12rpx rgba(74, 64, 58, 0.08);
}
</style>
