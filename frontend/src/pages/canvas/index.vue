<template>
  <view class="canvas-page">
    <!-- 顶部极简 3 胶囊悬浮工具栏 -->
    <view class="topbar">
      <view class="pill pill--oat pressable" @tap="outfitSheet = true">
        搭配册 · {{ outfits.length }}
      </view>
      <view class="topbar__right">
        <view class="pill pill--ghost pressable" @tap="moreSheet = true">更多 ⋯</view>
        <view class="pill pill--dark pressable" @tap="openSaveSheet">保存</view>
      </view>
    </view>

    <!-- 大尺寸沉浸画布区 -->
    <view
      class="stage"
      :style="{ backgroundColor: canvas.state.backgroundColor }"
      :class="[
        { 'is-grid': canvas.state.showGrid },
        stageStyle === 'editorial' ? 'is-editorial' : '',
        stageStyle === 'polaroid' ? 'is-polaroid' : ''
      ]"
    >
      <view v-if="seasonStampText" class="stage-stamp">{{ seasonStampText }}</view>
      <view
        v-for="ci in canvas.state.items"
        :key="ci.itemId"
        class="node"
        :class="{ 'is-selected': canvas.state.selectedItemId === ci.itemId }"
        :style="nodeStyle(ci)"
        @touchstart="onNodeTouchStart($event, ci.itemId)"
        @touchmove.stop.prevent="onNodeTouchMove($event, ci.itemId)"
        @touchend="onNodeTouchEnd"
        @mousedown.stop.prevent="onNodeMouseDown($event, ci.itemId)"
        @wheel.stop.prevent="onNodeWheel($event, ci.itemId)"
        @tap="selectNode(ci.itemId)"
      >
        <image class="node__img" :src="itemImage(ci.itemId)" mode="aspectFit" />
        <template v-if="canvas.state.selectedItemId === ci.itemId">
          <view class="frame" />
          <view
            class="handle handle--tl"
            @mousedown.stop.prevent="onScaleMouseDown($event, ci.itemId)"
            @touchstart.stop="onScaleTouchStart($event, ci.itemId)"
            @touchmove.stop.prevent="onScaleTouchMove($event)"
            @touchend.stop="onScaleEnd"
          />
          <view
            class="handle handle--bl"
            @mousedown.stop.prevent="onScaleMouseDown($event, ci.itemId)"
            @touchstart.stop="onScaleTouchStart($event, ci.itemId)"
            @touchmove.stop.prevent="onScaleTouchMove($event)"
            @touchend.stop="onScaleEnd"
          />
          <view
            class="handle handle--br"
            @mousedown.stop.prevent="onScaleMouseDown($event, ci.itemId)"
            @touchstart.stop="onScaleTouchStart($event, ci.itemId)"
            @touchmove.stop.prevent="onScaleTouchMove($event)"
            @touchend.stop="onScaleEnd"
          />
          <view class="node__close pressable" @mousedown.stop @tap.stop="removeNode(ci.itemId)">
            <AppIcon name="close" size="24rpx" />
          </view>
        </template>
      </view>

      <view v-if="canvas.state.items.length === 0" class="stage__empty">
        <view class="stage__badge">
          <AppIcon name="palette" size="64rpx" :stroke-width="1.6" />
        </view>
        <text class="stage__title">从下方衣橱轻点单品，飞入画布</text>
        <text class="stage__hint">拖动单品自由拼贴，捏合出你的今日造型</text>
      </view>

      <!-- 画布底部紧凑浮点条：放大 / 缩小 / 旋转 / 置顶 / 置底 -->
      <view v-if="selectedItem" class="float-bar">
        <view
          v-for="action in nodeActions"
          :key="action.key"
          class="float-bar__btn pressable"
          @mousedown.stop
          @tap.stop="runNodeAction(action.key)"
        >
          <AppIcon :name="action.icon" size="34rpx" />
        </view>
      </view>

      <!-- 画布背景色圆点栏（悬浮于画布左下角） -->
      <view class="bg-dots">
        <view
          v-for="bg in CANVAS_BACKGROUNDS"
          :key="bg.color"
          class="bg-dot"
          :class="{ 'is-active': canvas.state.backgroundColor === bg.color }"
          :style="{ backgroundColor: bg.color }"
          @tap="canvas.setBackground(bg.color)"
        />
        <view
          class="bg-dot bg-dot--grid"
          :class="{ 'is-active': canvas.state.showGrid }"
          @tap="toggleGrid"
        >
          <AppIcon name="grid" size="26rpx" />
        </view>
        <view class="style-chip pressable" @tap="cycleStageStyle">
          {{ stageStyleLabel }}
        </view>
        <view v-if="canvas.state.items.length > 0" class="style-chip pressable" @tap="applyLookbookLayout">
          一键排版
        </view>
      </view>
    </view>

    <!-- 底部可展开衣橱托盘 -->
    <view class="tray" :class="{ 'is-open': trayOpen }">
      <view class="tray__grip" @tap="trayOpen = !trayOpen">
        <view class="tray__handle" />
        <text class="tray__title">衣橱单品 · 轻点飞入画布</text>
        <view class="tray__toggle">
          <AppIcon :name="trayOpen ? 'chevronLeft' : 'chevronRight'" size="28rpx" />
        </view>
      </view>

      <scroll-view scroll-x class="tray__tabs" :show-scrollbar="false">
        <view class="tray__tabs-inner">
          <view
            v-for="tab in trayTabs"
            :key="tab.value"
            class="tray__tab"
            :class="{ 'is-active': trayCategory === tab.value }"
            @tap="trayCategory = tab.value"
          >
            {{ tab.label }}
          </view>
        </view>
      </scroll-view>

      <view class="tray-seasons">
        <view
          v-for="s in seasonFilterChips"
          :key="s.value"
          class="tray__season"
          :class="{ 'is-active': traySeason === s.value }"
          @tap="traySeason = s.value"
        >
          {{ s.label }}
        </view>
      </view>

      <scroll-view scroll-x class="tray__strip" :show-scrollbar="false">
        <view class="tray__strip-inner">
          <view
            v-for="item in trayItems"
            :key="item.id"
            class="thumb pressable"
            @tap="addToCanvas(item.id)"
          >
            <view class="thumb__media" :class="{ checkerboard: Boolean(item.cutoutImageUrl) }">
              <image class="thumb__img" :src="resolveItemImage(item)" mode="aspectFit" />
            </view>
            <view class="thumb__name">{{ item.name }}</view>
          </view>
        </view>
      </scroll-view>

      <view v-if="trayItems.length === 0" class="tray__empty">
        <text class="muted-text">这个分类下还没有单品</text>
      </view>
    </view>

    <view class="page-tail" />

    <!-- 保存搭配 BottomSheet -->
    <BottomSheet :visible="saveSheet" title="保存搭配方案" @close="saveSheet = false">
      <view class="field">
        <text class="field__label">搭配名称</text>
        <input v-model="outfitName" class="field__input" placeholder="如：极简黑白通勤" />
      </view>

      <view class="field">
        <text class="field__label">场合</text>
        <view class="capsule-row">
          <view
            v-for="option in OCCASION_OPTIONS"
            :key="option.value"
            class="capsule-soft"
            :class="{ 'is-active': occasion === option.value }"
            @tap="occasion = option.value"
          >
            {{ option.label }}
          </view>
        </view>
      </view>

      <view class="field">
        <text class="field__label">适用季节（可多选）</text>
        <view class="capsule-row">
          <view
            v-for="option in SEASON_OPTIONS"
            :key="option.value"
            class="capsule-soft"
            :class="{ 'is-active': seasons.includes(option.value) }"
            @tap="toggleSeason(option.value)"
          >
            {{ option.label }}
          </view>
        </view>
      </view>

      <text v-if="saveTip" class="hint-text">{{ saveTip }}</text>

      <template #footer>
        <view class="btn-dark pressable" @tap="saveOutfit">保存方案</view>
      </template>
    </BottomSheet>

    <!-- 搭配册 BottomSheet -->
    <BottomSheet :visible="outfitSheet" title="搭配册" @close="outfitSheet = false">
      <view class="capsule-row" style="margin-bottom: 18rpx">
        <view
          v-for="s in seasonFilterChips"
          :key="s.value"
          class="capsule-soft"
          :class="{ 'is-active': outfitSeasonFilter === s.value }"
          @tap="outfitSeasonFilter = s.value"
        >
          {{ s.label }}
        </view>
      </view>
      <view v-if="filteredOutfits.length > 0" class="outfit-list">
        <view v-for="outfit in filteredOutfits" :key="outfit.id" class="outfit-row">
          <view class="outfit-row__main pressable" @tap="loadOutfit(outfit)">
            <view class="outfit-row__title">{{ outfit.name }}</view>
            <view class="outfit-row__meta">
              {{ OCCASION_LABELS[outfit.occasion] }} · {{ formatOutfitSeasons(outfit.seasons) }} · {{ outfit.canvasItems.length }} 件单品
            </view>
          </view>
          <view class="outfit-row__del pressable" @tap="deleteOutfit(outfit.id)">
            <AppIcon name="trash" size="30rpx" />
          </view>
        </view>
      </view>
      <EmptyState
        v-else
        glyph="palette"
        title="搭配册还是空的"
        hint="在画布上拼好一套，再点右上角「保存方案」"
        button-text="去拼一套"
        @action="outfitSheet = false"
      />
    </BottomSheet>

    <!-- 更多工具菜单（收纳海报 / 行李箱 / 清空画布） -->
    <BottomSheet :visible="moreSheet" title="画布更多工具" @close="moreSheet = false">
      <view class="more-menu">
        <view class="more-item pressable" @tap="runMoreAction('poster')">
          <text class="more-item__title">生成杂志感搭配海报</text>
          <text class="more-item__sub">导出高清 1080×1440 长图发小红书 / 朋友圈</text>
        </view>
        <view class="more-item pressable" @tap="runMoreAction('packing')">
          <text class="more-item__title">出行打包行李箱</text>
          <text class="more-item__sub">勾选多套搭配，自动生成去重必带单品清单</text>
        </view>
        <view class="more-item more-item--danger pressable" @tap="runMoreAction('clear')">
          <text class="more-item__title">清空当前画布</text>
          <text class="more-item__sub">移除画布上的所有贴纸重新拼贴</text>
        </view>
      </view>
    </BottomSheet>

    <PosterPreviewSheet
      :visible="posterVisible"
      title="搭配杂志海报"
      :image-url="posterImageUrl"
      filename="shiyi-lookbook.png"
      @close="posterVisible = false"
    />

    <PackingListSheet
      :visible="packingSheet"
      :outfits="outfits"
      :wardrobe="wardrobe"
      @close="packingSheet = false"
    />

    <FloatingTabBar :active="1" />
  </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { onReady, onShow } from '@dcloudio/uni-app';
import AppIcon from '../../components/AppIcon.vue';
import BottomSheet from '../../components/BottomSheet.vue';
import EmptyState from '../../components/EmptyState.vue';
import FloatingTabBar from '../../components/FloatingTabBar.vue';
import PackingListSheet from '../../components/PackingListSheet.vue';
import PosterPreviewSheet from '../../components/PosterPreviewSheet.vue';
import { requestData } from '../../api/storage-adapter';
import { createCanvasStore, type CanvasItemState } from '../../stores/canvas';
import {
  CANVAS_BACKGROUNDS,
  OCCASION_LABELS,
  OCCASION_OPTIONS,
  SEASON_LABELS,
  SEASON_OPTIONS,
  type Category,
  type Occasion,
  type Outfit,
  type OutfitCreateInput,
  type Season,
  type WardrobeItem
} from '../../types/models';
import type { IconName } from '../../utils/icons';
import { computeLookbookLayout } from '../../utils/lookbook-layout';
import { renderOutfitPoster } from '../../utils/poster-renderer';
import { takePendingWishlistTry, type WishlistItem } from '../../utils/wishlist-store';
import { syncSavedTheme } from '../../utils/theme';
import { resolveItemImage } from '../../utils/media';
import {
  confirmDialog,
  hideNativeTabBar,
  measureRectSync,
  showToast,
  takePendingCanvasItems,
  type RectInfo
} from '../../utils/native';

type NodeActionKey = 'zoomIn' | 'zoomOut' | 'rotate' | 'front' | 'back';

const canvas = createCanvasStore();
const wardrobe = ref<WardrobeItem[]>([]);
const outfits = ref<Outfit[]>([]);

const trayOpen = ref(true);
const trayCategory = ref<'all' | Category>('all');
const traySeason = ref<'' | Season>('');
const outfitSeasonFilter = ref<'' | Season>('');
const stageStyle = ref<'clean' | 'editorial' | 'polaroid'>('clean');

const saveSheet = ref(false);
const outfitSheet = ref(false);
const moreSheet = ref(false);
const packingSheet = ref(false);
const posterVisible = ref(false);
const posterImageUrl = ref('');
const wishlistNodes = ref<Record<string, WishlistItem>>({});

function runMoreAction(action: 'poster' | 'packing' | 'clear'): void {
  moreSheet.value = false;
  if (action === 'poster') {
    void openCanvasPoster();
  } else if (action === 'packing') {
    packingSheet.value = true;
  } else {
    void clearCanvas();
  }
}

async function openCanvasPoster(): Promise<void> {
  if (canvas.state.items.length === 0) {
    showToast('先从下方衣橱点几件衣服放到画布上吧');
    return;
  }
  try {
    posterImageUrl.value = await renderOutfitPoster({
      title: outfitName.value.trim() || '今日灵感穿搭',
      subtitle: `${OCCASION_LABELS[occasion.value]} · ${new Date().toISOString().slice(0, 10)}`,
      backgroundColor: canvas.state.backgroundColor,
      canvasItems: canvas.state.items,
      wardrobe: wardrobe.value
    });
    posterVisible.value = true;
  } catch (err) {
    showToast(`生成海报失败：${(err as Error).message}`);
  }
}
const outfitName = ref('');
const occasion = ref<Occasion>('commute');
const seasons = ref<Season[]>(['spring', 'autumn']);
const saveTip = ref('');

const stageRect = ref<RectInfo | null>(null);
const drag = reactive({ itemId: '', dx: 0, dy: 0, active: false });

const trayTabs: { value: 'all' | Category; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'top', label: '上装' },
  { value: 'bottom', label: '下装' },
  { value: 'dress', label: '连衣裙' },
  { value: 'outerwear', label: '外套' },
  { value: 'shoes', label: '鞋履' },
  { value: 'bag', label: '包包' },
  { value: 'accessory', label: '配饰' }
];

const seasonFilterChips: { value: '' | Season; label: string }[] = [
  { value: '', label: '四季' },
  ...SEASON_OPTIONS
];

const STAGE_STYLE_LABELS: Record<'clean' | 'editorial' | 'polaroid', string> = {
  clean: '极简画布',
  editorial: '杂志边线',
  polaroid: '拍立得框'
};
const stageStyleLabel = computed(() => STAGE_STYLE_LABELS[stageStyle.value]);

const SEASON_STAMPS: Record<Season, string> = {
  spring: 'SPRING · LOOKBOOK',
  summer: 'SUMMER · LOOKBOOK',
  autumn: 'AUTUMN · LOOKBOOK',
  winter: 'WINTER · LOOKBOOK'
};
const seasonStampText = computed(() => (traySeason.value ? SEASON_STAMPS[traySeason.value] : ''));

const nodeActions: { key: NodeActionKey; icon: IconName }[] = [
  { key: 'zoomIn', icon: 'zoomIn' },
  { key: 'zoomOut', icon: 'zoomOut' },
  { key: 'rotate', icon: 'rotate' },
  { key: 'front', icon: 'bringFront' },
  { key: 'back', icon: 'sendBack' }
];

const selectedItem = computed(
  () => canvas.state.items.find((i) => i.itemId === canvas.state.selectedItemId) ?? null
);

const trayItems = computed(() => {
  let list = wardrobe.value;
  if (trayCategory.value !== 'all') {
    list = list.filter((item) => item.category === trayCategory.value);
  }
  if (traySeason.value) {
    list = list.filter((item) => item.seasons.includes(traySeason.value as Season));
  }
  return list;
});

const filteredOutfits = computed(() => {
  if (!outfitSeasonFilter.value) return outfits.value;
  return outfits.value.filter((o) => o.seasons.includes(outfitSeasonFilter.value as Season));
});

function formatOutfitSeasons(list: Season[]): string {
  return list.length > 0 ? list.map((s) => SEASON_LABELS[s]).join('·') : '四季';
}

function cycleStageStyle(): void {
  const order: ('clean' | 'editorial' | 'polaroid')[] = ['clean', 'editorial', 'polaroid'];
  const idx = order.indexOf(stageStyle.value);
  stageStyle.value = order[(idx + 1) % order.length] ?? 'clean';
}

function applyLookbookLayout(): void {
  if (canvas.state.items.length === 0) return;
  const inputs = canvas.state.items.map((ci) => ({
    itemId: ci.itemId,
    category: itemById(ci.itemId)?.category ?? 'top'
  }));
  const laid = computeLookbookLayout(inputs);
  canvas.loadItems(laid, canvas.state.backgroundColor, canvas.state.showGrid);
  showToast('已按杂志风自动排版');
}

function itemById(id: string): WardrobeItem | undefined {
  return wardrobe.value.find((w) => w.id === id);
}

function itemImage(id: string): string {
  const wish = wishlistNodes.value[id];
  if (wish) return wish.cutoutImageUrl || wish.imageUrl;
  const item = itemById(id);
  return item ? resolveItemImage(item) : '';
}

function nodeStyle(ci: CanvasItemState): Record<string, string | number> {
  return {
    left: `${ci.x}%`,
    top: `${ci.y}%`,
    zIndex: ci.zIndex,
    transform: `translate(-50%, -50%) scale(${ci.scale}) rotate(${ci.rotation}deg)`
  };
}

function selectNode(itemId: string): void {
  canvas.state.selectedItemId = itemId;
}

function removeNode(itemId: string): void {
  canvas.removeItem(itemId);
}

// ---- 真实触摸 & 桌面鼠标双端拖拽：相对画布容器偏移百分比实时驱动 moveItem ----

function beginDragAt(clientX: number, clientY: number, itemId: string): void {
  const item = canvas.state.items.find((i) => i.itemId === itemId);
  if (!item) return;

  // 拖拽开始时同步重新量取画布矩形（页面可能已滚动，缓存的矩形会失真）
  const rect = measureRectSync('.stage') ?? stageRect.value;
  if (!rect) return;
  stageRect.value = rect;

  canvas.state.selectedItemId = itemId;
  const centerX = rect.left + (item.x / 100) * rect.width;
  const centerY = rect.top + (item.y / 100) * rect.height;
  drag.itemId = itemId;
  drag.dx = clientX - centerX;
  drag.dy = clientY - centerY;
  drag.active = true;
}

function updateDragAt(clientX: number, clientY: number, itemId?: string): void {
  if (!drag.active) return;
  const activeId = itemId ?? drag.itemId;
  if (!activeId || drag.itemId !== activeId) return;
  const rect = stageRect.value;
  if (!rect || rect.width === 0 || rect.height === 0) return;

  const x = ((clientX - drag.dx - rect.left) / rect.width) * 100;
  const y = ((clientY - drag.dy - rect.top) / rect.height) * 100;
  canvas.moveItem(activeId, x, y);
}

function onNodeTouchStart(e: TouchEvent, itemId: string): void {
  const touch = e.touches[0];
  if (touch) beginDragAt(touch.clientX, touch.clientY, itemId);
}

function onNodeTouchMove(e: TouchEvent, itemId: string): void {
  const touch = e.touches[0];
  if (touch) updateDragAt(touch.clientX, touch.clientY, itemId);
}

function onNodeTouchEnd(): void {
  drag.active = false;
  drag.itemId = '';
}

function onWindowMouseMove(e: MouseEvent): void {
  if (!drag.active) return;
  e.preventDefault();
  updateDragAt(e.clientX, e.clientY);
}

function onWindowMouseUp(): void {
  onNodeTouchEnd();
  if (typeof window !== 'undefined') {
    window.removeEventListener('mousemove', onWindowMouseMove);
    window.removeEventListener('mouseup', onWindowMouseUp);
  }
}

function onNodeMouseDown(e: MouseEvent, itemId: string): void {
  beginDragAt(e.clientX, e.clientY, itemId);
  if (typeof window !== 'undefined') {
    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('mouseup', onWindowMouseUp);
  }
}

// ---- 四角手柄拖拽缩放 & 鼠标滚轮缩放 ----
const scaleDrag = { active: false, itemId: '', cx: 0, cy: 0, startDist: 1, startScale: 1 };

function beginScaleAt(clientX: number, clientY: number, itemId: string): void {
  const item = canvas.state.items.find((i) => i.itemId === itemId);
  const rect = measureRectSync('.stage') ?? stageRect.value;
  if (!item || !rect) return;
  stageRect.value = rect;
  canvas.state.selectedItemId = itemId;
  const cx = rect.left + (item.x / 100) * rect.width;
  const cy = rect.top + (item.y / 100) * rect.height;
  const dist = Math.max(12, Math.hypot(clientX - cx, clientY - cy));
  scaleDrag.active = true;
  scaleDrag.itemId = itemId;
  scaleDrag.cx = cx;
  scaleDrag.cy = cy;
  scaleDrag.startDist = dist;
  scaleDrag.startScale = item.scale;
}

function updateScaleAt(clientX: number, clientY: number): void {
  if (!scaleDrag.active || !scaleDrag.itemId) return;
  const dist = Math.max(8, Math.hypot(clientX - scaleDrag.cx, clientY - scaleDrag.cy));
  canvas.scaleItem(scaleDrag.itemId, scaleDrag.startScale * (dist / scaleDrag.startDist));
}

function onScaleEnd(): void {
  scaleDrag.active = false;
  scaleDrag.itemId = '';
}

function onWindowScaleMove(e: MouseEvent): void {
  if (!scaleDrag.active) return;
  e.preventDefault();
  updateScaleAt(e.clientX, e.clientY);
}

function onWindowScaleUp(): void {
  onScaleEnd();
  if (typeof window !== 'undefined') {
    window.removeEventListener('mousemove', onWindowScaleMove);
    window.removeEventListener('mouseup', onWindowScaleUp);
  }
}

function onScaleMouseDown(e: MouseEvent, itemId: string): void {
  beginScaleAt(e.clientX, e.clientY, itemId);
  if (typeof window !== 'undefined') {
    window.addEventListener('mousemove', onWindowScaleMove);
    window.addEventListener('mouseup', onWindowScaleUp);
  }
}

function onScaleTouchStart(e: TouchEvent, itemId: string): void {
  const t = e.touches[0];
  if (t) beginScaleAt(t.clientX, t.clientY, itemId);
}

function onScaleTouchMove(e: TouchEvent): void {
  const t = e.touches[0];
  if (t) updateScaleAt(t.clientX, t.clientY);
}

function onNodeWheel(e: WheelEvent, itemId: string): void {
  canvas.state.selectedItemId = itemId;
  const item = canvas.state.items.find((i) => i.itemId === itemId);
  if (!item) return;
  const delta = e.deltaY < 0 ? 0.12 : -0.12;
  canvas.scaleItem(itemId, item.scale + delta);
}

function runNodeAction(key: NodeActionKey): void {
  const item = selectedItem.value;
  if (!item) return;
  switch (key) {
    case 'zoomIn':
      canvas.scaleItem(item.itemId, item.scale + 0.15);
      break;
    case 'zoomOut':
      canvas.scaleItem(item.itemId, item.scale - 0.15);
      break;
    case 'rotate':
      canvas.rotateItem(item.itemId, item.rotation + 15);
      break;
    case 'front':
      canvas.bringToFront(item.itemId);
      break;
    case 'back':
      canvas.sendToBack(item.itemId);
      break;
  }
}

function toggleGrid(): void {
  canvas.setBackground(canvas.state.backgroundColor, !canvas.state.showGrid);
}

function addToCanvas(itemId: string): void {
  canvas.addItem(itemId);
  const meta = itemById(itemId);
  const categoryPos: Record<string, [number, number]> = {
    top: [50, 30],
    bottom: [50, 66],
    dress: [50, 48],
    outerwear: [30, 44],
    shoes: [50, 84],
    bag: [76, 58],
    accessory: [74, 28]
  };
  const base = (meta ? categoryPos[meta.category] : null) ?? [50, 50];
  const stagger = ((canvas.state.items.length - 1) % 3) * 3;
  canvas.moveItem(itemId, base[0] + stagger, base[1] + stagger);
}

async function clearCanvas(): Promise<void> {
  if (canvas.state.items.length === 0) return;
  const confirmed = await confirmDialog('清空画布上所有单品？已保存的方案不受影响。', '清空画布');
  if (!confirmed) return;
  canvas.loadItems([], canvas.state.backgroundColor, canvas.state.showGrid);
  showToast('画布已清空');
}

async function loadAll(): Promise<void> {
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

function toggleSeason(season: Season): void {
  if (seasons.value.includes(season)) {
    seasons.value = seasons.value.filter((s) => s !== season);
  } else {
    seasons.value = [...seasons.value, season];
  }
}

function openSaveSheet(): void {
  if (canvas.state.items.length === 0) {
    showToast('先从下方衣橱添加至少 1 件单品');
    return;
  }
  saveTip.value = '';
  saveSheet.value = true;
}

async function saveOutfit(): Promise<void> {
  if (!outfitName.value.trim()) {
    saveTip.value = '请填写搭配名称';
    return;
  }
  if (seasons.value.length === 0) {
    saveTip.value = '请至少选择 1 个适用季节';
    return;
  }
  if (canvas.state.items.length === 0) {
    saveTip.value = '画布至少需要 1 件单品';
    return;
  }

  const payload: OutfitCreateInput = {
    name: outfitName.value.trim(),
    occasion: occasion.value,
    seasons: seasons.value,
    backgroundColor: canvas.state.backgroundColor,
    showGrid: canvas.state.showGrid,
    canvasItems: canvas.state.items.map((item) => ({ ...item }))
  };

  try {
    await requestData<Outfit>('/api/outfits', { method: 'POST', body: payload });
    outfitName.value = '';
    saveSheet.value = false;
    showToast('搭配方案已保存', 'success');
    await loadAll();
  } catch (err) {
    saveTip.value = (err as Error).message;
  }
}

function loadOutfit(outfit: Outfit): void {
  canvas.loadItems(outfit.canvasItems, outfit.backgroundColor, outfit.showGrid);
  outfitName.value = outfit.name;
  occasion.value = outfit.occasion;
  seasons.value = outfit.seasons.length > 0 ? outfit.seasons : ['spring', 'autumn'];
  outfitSheet.value = false;
  showToast(`已载入「${outfit.name}」`);
}

async function deleteOutfit(id: string): Promise<void> {
  const confirmed = await confirmDialog('确定删除这套搭配方案吗？', '删除搭配');
  if (!confirmed) return;
  try {
    await requestData(`/api/outfits/${id}`, { method: 'DELETE' });
    showToast('搭配方案已删除');
    await loadAll();
  } catch (err) {
    showToast((err as Error).message);
  }
}

/** 接收「去画布精修」从推荐页带过来的单品方案 */
function applyPendingItems(): void {
  const pending = takePendingCanvasItems();
  if (pending.length === 0) return;
  canvas.loadItems([], canvas.state.backgroundColor, canvas.state.showGrid);
  pending.forEach((itemId, index) => {
    canvas.addItem(itemId);
    canvas.moveItem(itemId, 34 + index * 8, 38 + index * 7);
  });
  showToast('已载入推荐方案，可在画布精修');
}

function applyPendingWishlistTry(): void {
  const wish = takePendingWishlistTry();
  if (!wish) return;
  wishlistNodes.value[wish.id] = wish;
  canvas.addItem(wish.id);
  canvas.moveItem(wish.id, 50, 42);
  showToast(`已载入心愿单「${wish.name}」试搭`);
}

onShow(() => {
  hideNativeTabBar();
  syncSavedTheme();
  void loadAll().then(() => {
    applyPendingItems();
    applyPendingWishlistTry();
  });
});

onReady(() => {
  const rect = measureRectSync('.stage');
  if (rect) stageRect.value = rect;
});
</script>

<style scoped>
/*
 * 注意：画布区与顶部悬浮工具栏之间必须用 padding-top 留白。
 * 若把 margin-top 放在首个 in-flow 子节点（.stage）上，外边距会一路向上折叠到 <body>，
 * 把整个应用往下推（表现为顶部出现一条空白/黑边）。
 */
.canvas-page {
  box-sizing: border-box;
  min-height: 100vh;
  background-color: var(--bg-canvas);
  padding-top: calc(var(--safe-top) + 108rpx);
  padding-bottom: calc(180rpx + var(--safe-bottom));
}

/* ---------- 顶部透明悬浮工具栏 ---------- */
.topbar {
  position: fixed;
  top: calc(var(--safe-top) + 16rpx);
  left: var(--gutter);
  right: var(--gutter);
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.topbar__left {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.topbar__right {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.pill {
  padding: 12rpx 20rpx;
  border-radius: var(--radius-pill);
  font-size: 22rpx;
  font-weight: 600;
  white-space: nowrap;
  box-shadow: 0 8rpx 24rpx rgba(74, 64, 58, 0.12);
}

.pill--oat {
  background-color: rgba(255, 253, 250, 0.92);
  color: var(--text-primary);
}

.pill--ghost {
  background-color: rgba(255, 253, 250, 0.92);
  color: var(--text-secondary);
}

.pill--dark {
  background-image: var(--grad-charcoal);
  color: #ffffff;
}

.more-menu {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.more-item {
  padding: 22rpx 24rpx;
  border-radius: 24rpx;
  background-color: var(--bg-soft);
}

.more-item__title {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
  color: var(--text-primary);
}

.more-item__sub {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
}

.more-item--danger .more-item__title {
  color: var(--accent-rose-ink);
}

/* ---------- 沉浸画布 ---------- */
.stage {
  position: relative;
  margin: 0 var(--gutter);
  height: 62vh;
  border-radius: var(--radius-hero);
  overflow: hidden;
  box-shadow: var(--shadow-card);
}

.stage.is-grid {
  background-image: radial-gradient(rgba(125, 115, 107, 0.26) 1px, transparent 1px);
  background-size: 24rpx 24rpx;
}

.stage.is-editorial {
  box-shadow: inset 0 0 0 22rpx rgba(255, 253, 250, 0.92), inset 0 0 0 24rpx rgba(125, 115, 107, 0.28), var(--shadow-card);
}

.stage.is-polaroid {
  box-shadow: inset 0 18rpx 0 18rpx #ffffff, inset 0 -54rpx 0 18rpx #ffffff, var(--shadow-card);
}

.stage-stamp {
  position: absolute;
  top: 28rpx;
  left: 32rpx;
  z-index: 2;
  font-size: 20rpx;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: rgba(74, 64, 58, 0.45);
  pointer-events: none;
}

.style-chip {
  padding: 8rpx 18rpx;
  border-radius: var(--radius-pill);
  background: rgba(255, 253, 250, 0.92);
  color: var(--text-primary);
  font-size: 20rpx;
  font-weight: 600;
  box-shadow: 0 4rpx 12rpx rgba(74, 64, 58, 0.1);
}

.tray-seasons {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6rpx;
  padding: 6rpx;
  margin: 0 24rpx 16rpx;
  border-radius: var(--radius-pill);
  background: rgba(237, 228, 216, 0.55);
}

.tray__season {
  text-align: center;
  padding: 8rpx 0;
  border-radius: var(--radius-pill);
  color: var(--text-secondary);
  font-size: 21rpx;
}

.tray__season.is-active {
  background: var(--bg-surface);
  color: var(--text-primary);
  font-weight: 600;
  box-shadow: 0 4rpx 10rpx rgba(74, 64, 58, 0.08);
}

.node {
  position: absolute;
  width: 200rpx;
  height: 200rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  touch-action: none;
}

.node__img {
  width: 100%;
  height: 100%;
  filter: drop-shadow(0 8rpx 16rpx rgba(51, 44, 40, 0.14));
}

.node.is-selected .frame {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  border-radius: 24rpx;
  border: 2rpx dashed rgba(51, 44, 40, 0.55);
}

.handle {
  position: absolute;
  width: 28rpx;
  height: 28rpx;
  border-radius: 50%;
  background-color: var(--bg-surface);
  border: 2rpx solid var(--text-primary);
  z-index: 3;
  cursor: nwse-resize;
}

.handle--tl {
  top: -14rpx;
  left: -14rpx;
}

.handle--bl {
  bottom: -14rpx;
  left: -14rpx;
  cursor: nesw-resize;
}

.handle--br {
  bottom: -14rpx;
  right: -14rpx;
}

.node__close {
  position: absolute;
  top: -22rpx;
  right: -22rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48rpx;
  height: 48rpx;
  border-radius: 50%;
  background-image: var(--grad-charcoal);
  color: #ffffff;
  box-shadow: 0 6rpx 16rpx rgba(74, 64, 58, 0.22);
}

.stage__empty {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  padding: 0 60rpx;
  text-align: center;
}

.stage__badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 148rpx;
  height: 148rpx;
  border-radius: 50%;
  background-image: var(--grad-cream);
  color: var(--accent-oat-ink);
  margin-bottom: 12rpx;
}

.stage__title {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--text-secondary);
}

.stage__hint {
  font-size: 22rpx;
  color: var(--text-muted);
}

.float-bar {
  position: absolute;
  left: 50%;
  bottom: 96rpx;
  transform: translateX(-50%);
  z-index: 1010;
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 10rpx 14rpx;
  border-radius: var(--radius-pill);
  background: rgba(255, 253, 250, 0.92);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.7);
  box-shadow: var(--shadow-float);
}

.float-bar__btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 60rpx;
  height: 60rpx;
  border-radius: 50%;
  color: var(--text-primary);
}

.bg-dots {
  position: absolute;
  left: 24rpx;
  bottom: 24rpx;
  z-index: 14;
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 10rpx 16rpx;
  border-radius: var(--radius-pill);
  background: rgba(255, 253, 250, 0.9);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.7);
}

.bg-dot {
  width: 44rpx;
  height: 44rpx;
  border-radius: 50%;
  border: 2rpx solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 2rpx 8rpx rgba(139, 117, 98, 0.18);
  transition: transform 180ms ease;
}

.bg-dot.is-active {
  box-shadow: 0 0 0 3rpx var(--bg-surface), 0 0 0 6rpx var(--text-primary);
  transform: scale(1.06);
}

.bg-dot--grid {
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--bg-soft);
  color: var(--text-secondary);
}

.bg-dot--grid.is-active {
  background-image: var(--grad-charcoal);
  color: #ffffff;
}

/* ---------- 衣橱托盘 ---------- */
.tray {
  margin: 24rpx var(--gutter) 0;
  padding: 12rpx 0 20rpx;
  border-radius: var(--radius-card);
  background-color: var(--bg-surface);
  box-shadow: var(--shadow-card);
}

.tray__grip {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 8rpx 28rpx 16rpx;
}

.tray__handle {
  width: 56rpx;
  height: 8rpx;
  border-radius: var(--radius-pill);
  background-color: var(--accent-oat);
}

.tray__title {
  flex: 1;
  font-size: 24rpx;
  font-weight: 600;
  color: var(--text-primary);
}

.tray__toggle {
  color: var(--text-muted);
}

.tray__tabs {
  white-space: nowrap;
}

.tray__tabs-inner {
  display: inline-flex;
  align-items: center;
  gap: 12rpx;
  padding: 0 28rpx;
}

.tray__tab {
  flex-shrink: 0;
  padding: 8rpx 22rpx;
  border-radius: var(--radius-pill);
  background-color: var(--bg-soft);
  color: var(--text-secondary);
  font-size: 22rpx;
  transition: background-color 180ms ease, color 180ms ease;
}

.tray__tab.is-active {
  background-image: var(--grad-charcoal);
  color: #ffffff;
  font-weight: 600;
}

.tray__strip {
  margin-top: 20rpx;
  white-space: nowrap;
}

.tray__strip-inner {
  display: inline-flex;
  align-items: flex-start;
  gap: 20rpx;
  padding: 0 28rpx;
}

.thumb {
  flex-shrink: 0;
  width: 152rpx;
}

.thumb__media {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 152rpx;
  height: 190rpx;
  border-radius: 24rpx;
  background-color: var(--bg-soft);
  overflow: hidden;
}

.tray.is-open .thumb__media {
  height: 240rpx;
}

.thumb__img {
  width: 84%;
  height: 84%;
}

.thumb__name {
  margin-top: 10rpx;
  font-size: 20rpx;
  color: var(--text-secondary);
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tray__empty {
  padding: 32rpx 0 12rpx;
  text-align: center;
}

/* ---------- 搭配册 ---------- */
.outfit-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.outfit-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 20rpx 24rpx;
  border-radius: var(--radius-input);
  background-color: var(--bg-soft);
}

.outfit-row__main {
  flex: 1;
  min-width: 0;
}

.outfit-row__title {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.outfit-row__meta {
  margin-top: 4rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
}

.outfit-row__del {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56rpx;
  height: 56rpx;
  border-radius: 50%;
  background-color: var(--accent-rose);
  color: var(--accent-rose-ink);
}
</style>
