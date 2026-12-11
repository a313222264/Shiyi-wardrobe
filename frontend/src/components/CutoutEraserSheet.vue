<template>
  <BottomSheet :visible="visible" :scroll="false" title="手动橡皮擦微调" @close="emit('close')">
    <view class="eraser-wrap">
      <view ref="hostRef" class="eraser-stage checkerboard" />
      <view
        v-if="cursor.visible"
        class="brush-ring"
        :style="{
          left: `${cursor.x}px`,
          top: `${cursor.y}px`,
          width: `${brushSize}px`,
          height: `${brushSize}px`
        }"
      />
    </view>

    <view class="eraser-tools">
      <view class="capsule-row">
        <view
          class="capsule-soft"
          :class="{ 'is-active': toolMode === 'erase' }"
          @tap="toolMode = 'erase'"
        >
          橡皮擦
        </view>
        <view
          v-if="originalImageUrl"
          class="capsule-soft"
          :class="{ 'is-active': toolMode === 'restore' }"
          @tap="toolMode = 'restore'"
        >
          恢复原图
        </view>
      </view>
      <view class="capsule-row">
        <view class="capsule-soft pressable" @tap="undo">撤销</view>
        <view class="capsule-soft pressable" @tap="resetCanvas">重置</view>
      </view>
    </view>
    <view class="capsule-row" style="margin-bottom: 12rpx">
      <view
        v-for="b in brushes"
        :key="b.size"
        class="capsule-soft"
        :class="{ 'is-active': brushSize === b.size }"
        @tap="brushSize = b.size"
      >
        {{ b.label }}
      </view>
    </view>
    <text class="muted eraser-tip">
      {{ toolMode === 'erase' ? '涂抹擦除多余背景/头发丝' : '涂抹从原图恢复被误抠掉的浅色衣角/下摆' }}
    </text>

    <template #footer>
      <view class="btn-dark pressable" :class="{ 'btn-disabled': saving }" @tap="applyErase">
        {{ saving ? '正在保存…' : '应用擦除结果' }}
      </view>
    </template>
  </BottomSheet>
</template>

<script setup lang="ts">
import { nextTick, onUnmounted, ref, watch } from 'vue';
import BottomSheet from './BottomSheet.vue';
import { uploadBase64Image } from '../api/client';
import { isOfflineMode } from '../api/storage-adapter';
import { resolveImageUrl } from '../utils/media';
import {
  interpolateStrokePoints,
  mapClientToCanvasPoint,
  type CanvasPoint
} from '../utils/eraser-stroke';

interface Props {
  visible: boolean;
  imageUrl: string;
  originalImageUrl?: string;
}

const props = defineProps<Props>();
const emit = defineEmits<{ (e: 'close'): void; (e: 'applied', url: string): void }>();

const brushes = [
  { label: '小笔刷', size: 18 },
  { label: '中笔刷', size: 36 },
  { label: '大笔刷', size: 60 }
];

const hostRef = ref<{ $el?: HTMLElement } | HTMLElement | null>(null);
const toolMode = ref<'erase' | 'restore'>('erase');
const brushSize = ref(36);
const saving = ref(false);
const cursor = ref({ visible: false, x: 0, y: 0 });
let canvasEl: HTMLCanvasElement | null = null;
let originalCanvasEl: HTMLCanvasElement | null = null;
let drawing = false;
let imageReady = false;
let lastPoint: CanvasPoint | null = null;
let history: ImageData[] = [];
let cleanupListeners: (() => void) | null = null;

function resolveHostEl(): HTMLElement | null {
  const raw = hostRef.value;
  if (!raw) return null;
  if (raw instanceof HTMLElement) return raw;
  return raw.$el ?? null;
}

function updateCursor(clientX: number, clientY: number, show: boolean): void {
  const host = resolveHostEl();
  if (!host) return;
  const hostRect = host.getBoundingClientRect();
  cursor.value = {
    visible: show,
    x: clientX - hostRect.left,
    y: clientY - hostRect.top
  };
}

function stampAt(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  if (!canvasEl) return;
  ctx.save();
  if (toolMode.value === 'restore' && originalCanvasEl) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(originalCanvasEl, 0, 0, canvasEl.width, canvasEl.height);
  } else {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function eraseAt(clientX: number, clientY: number, isStart: boolean): void {
  if (!canvasEl || !imageReady) return;
  const ctx = canvasEl.getContext('2d');
  if (!ctx) return;
  const hit = mapClientToCanvasPoint(
    clientX,
    clientY,
    canvasEl.getBoundingClientRect(),
    canvasEl.width,
    canvasEl.height,
    brushSize.value
  );
  if (!hit) return;
  const from = isStart || !lastPoint ? { x: hit.x, y: hit.y } : lastPoint;
  const points = interpolateStrokePoints(from, { x: hit.x, y: hit.y }, hit.radius);
  for (const pt of points) {
    stampAt(ctx, pt.x, pt.y, hit.radius);
  }
  lastPoint = { x: hit.x, y: hit.y };
}

function detachCanvasListeners(): void {
  if (cleanupListeners) {
    cleanupListeners();
    cleanupListeners = null;
  }
}

function mountNativeCanvas(): void {
  detachCanvasListeners();
  const host = resolveHostEl();
  if (!host || !props.imageUrl) return;
  host.innerHTML = '';
  imageReady = false;
  drawing = false;
  lastPoint = null;

  const canvas = document.createElement('canvas');
  canvas.style.maxWidth = '100%';
  canvas.style.maxHeight = '42vh';
  canvas.style.display = 'block';
  canvas.style.background = 'transparent';
  canvas.style.touchAction = 'none';
  canvas.style.userSelect = 'none';
  canvas.style.cursor = 'crosshair';
  canvasEl = canvas;

  const beginStroke = (clientX: number, clientY: number): void => {
    if (!imageReady) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      history.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
      if (history.length > 15) history.shift();
    }
    drawing = true;
    lastPoint = null;
    updateCursor(clientX, clientY, true);
    eraseAt(clientX, clientY, true);
  };

  const moveStroke = (clientX: number, clientY: number, showWhenIdle: boolean): void => {
    updateCursor(clientX, clientY, drawing || showWhenIdle);
    if (!drawing) return;
    eraseAt(clientX, clientY, false);
  };

  const stopStroke = (): void => {
    drawing = false;
    lastPoint = null;
    cursor.value = { ...cursor.value, visible: false };
  };

  const onTouchStart = (e: TouchEvent): void => {
    const t = e.touches[0];
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    beginStroke(t.clientX, t.clientY);
  };
  const onTouchMove = (e: TouchEvent): void => {
    const t = e.touches[0];
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    moveStroke(t.clientX, t.clientY, false);
  };
  const onTouchEnd = (e: TouchEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    stopStroke();
  };

  const onMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return;
    e.preventDefault();
    beginStroke(e.clientX, e.clientY);
  };
  const onMouseMove = (e: MouseEvent): void => {
    moveStroke(e.clientX, e.clientY, true);
  };
  const onWindowMouseMove = (e: MouseEvent): void => {
    if (!drawing) return;
    moveStroke(e.clientX, e.clientY, true);
  };
  const onMouseLeave = (): void => {
    if (!drawing) cursor.value = { ...cursor.value, visible: false };
  };

  host.addEventListener('touchstart', onTouchStart, { passive: false });
  host.addEventListener('touchmove', onTouchMove, { passive: false });
  host.addEventListener('touchend', onTouchEnd, { passive: false });
  host.addEventListener('touchcancel', onTouchEnd, { passive: false });
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mouseleave', onMouseLeave);
  window.addEventListener('mousemove', onWindowMouseMove);
  window.addEventListener('mouseup', stopStroke);

  cleanupListeners = () => {
    host.removeEventListener('touchstart', onTouchStart);
    host.removeEventListener('touchmove', onTouchMove);
    host.removeEventListener('touchend', onTouchEnd);
    host.removeEventListener('touchcancel', onTouchEnd);
    canvas.removeEventListener('mousedown', onMouseDown);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mouseleave', onMouseLeave);
    window.removeEventListener('mousemove', onWindowMouseMove);
    window.removeEventListener('mouseup', stopStroke);
  };

  host.appendChild(canvas);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const maxDim = 900;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    history = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
    imageReady = true;

    // 同步预加载原图到离屏画布，支持「恢复原图」画笔修补被误抠的浅色区域
    originalCanvasEl = null;
    if (props.originalImageUrl) {
      const origImg = new Image();
      origImg.crossOrigin = 'anonymous';
      origImg.onload = () => {
        const oc = document.createElement('canvas');
        oc.width = canvas.width;
        oc.height = canvas.height;
        const octx = oc.getContext('2d');
        if (octx) {
          octx.drawImage(origImg, 0, 0, oc.width, oc.height);
          originalCanvasEl = oc;
        }
      };
      const origRes = resolveImageUrl(props.originalImageUrl);
      origImg.src =
        origRes.startsWith('http') || origRes.startsWith('data:') || origRes.startsWith('blob:')
          ? origRes
          : new URL(origRes, window.location.origin).toString();
    }
  };
  const resolved = resolveImageUrl(props.imageUrl);
  img.src =
    resolved.startsWith('http') || resolved.startsWith('data:') || resolved.startsWith('blob:')
      ? resolved
      : new URL(resolved, window.location.origin).toString();
}

watch(
  () => [props.visible, props.imageUrl] as const,
  ([vis]) => {
    if (vis) {
      void nextTick(() => { setTimeout(() => mountNativeCanvas(), 60); });
    } else {
      detachCanvasListeners();
      drawing = false;
      lastPoint = null;
    }
  }
);

onUnmounted(() => {
  detachCanvasListeners();
  canvasEl = null;
  history = [];
});

function undo(): void {
  const ctx = canvasEl?.getContext('2d');
  if (!ctx || history.length <= 1) return;
  const prev = history.pop();
  if (prev) ctx.putImageData(prev, 0, 0);
}

function resetCanvas(): void { mountNativeCanvas(); }

async function applyErase(): Promise<void> {
  if (!canvasEl || saving.value) return;
  saving.value = true;
  try {
    const dataUrl = canvasEl.toDataURL('image/png');
    const url = isOfflineMode() ? dataUrl : await uploadBase64Image(dataUrl, 'erased.png');
    emit('applied', url);
    emit('close');
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.eraser-wrap { position: relative; margin-bottom: 20rpx; touch-action: none; user-select: none; }
.eraser-stage {
  min-height: 360rpx;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 16rpx;
  border-radius: var(--radius-input);
  border: 2rpx dashed rgba(51, 44, 40, 0.45);
  touch-action: none;
  user-select: none;
  background-color: #ffffff;
  background-image:
    linear-gradient(45deg, #e3ddd4 25%, transparent 25%),
    linear-gradient(-45deg, #e3ddd4 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #e3ddd4 75%),
    linear-gradient(-45deg, transparent 75%, #e3ddd4 75%);
  background-size: 28rpx 28rpx;
  background-position: 0 0, 0 14rpx, 14rpx -14rpx, -14rpx 0;
  overflow: hidden;
}
.brush-ring { position: absolute; transform: translate(-50%, -50%); border-radius: 50%; border: 2px dashed #332c28; background: rgba(255, 255, 255, 0.18); pointer-events: none; z-index: 5; box-sizing: border-box; }
.eraser-tools { display: flex; justify-content: space-between; align-items: center; gap: 12rpx; margin-bottom: 12rpx; flex-wrap: wrap; }
.eraser-tip { display: block; font-size: 22rpx; margin-bottom: 8rpx; }
</style>
