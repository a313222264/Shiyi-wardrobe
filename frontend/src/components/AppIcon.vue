<template>
  <svg
    class="app-icon"
    :style="{ width: size, height: size }"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path v-for="(d, index) in def.strokes" :key="`s${index}`" :d="d" />
    <circle
      v-for="(dot, index) in def.dots"
      :key="`d${index}`"
      :cx="dot.cx"
      :cy="dot.cy"
      :r="dot.r"
      fill="currentColor"
      stroke="none"
    />
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { getIcon, type IconName } from '../utils/icons';

interface Props {
  name: IconName;
  size?: string;
  strokeWidth?: number;
}

const props = withDefaults(defineProps<Props>(), {
  size: '40rpx',
  strokeWidth: 2
});

const def = computed(() => getIcon(props.name));
</script>

<style scoped>
.app-icon {
  display: block;
  flex-shrink: 0;
}
</style>
