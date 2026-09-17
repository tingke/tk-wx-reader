<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { browser } from 'wxt/browser';
import { extFromUrl, type PageImage } from '@/utils/images';

const props = defineProps<{
  images: PageImage[];
  index: number;
  showThumbs: boolean;
}>();

const emit = defineEmits<{
  close: [];
  'update:index': [index: number];
}>();

const scale = ref(1);
const tx = ref(0);
const ty = ref(0);
const loading = ref(false);
/** 高清图加载失败时回落到缩略图 */
const hiResFailed = ref(false);
const thumbsOn = ref(props.showThumbs);
const imgEl = ref<HTMLImageElement | null>(null);
const rootEl = ref<HTMLElement | null>(null);

const current = computed(() => props.images[props.index]);
const zoomed = computed(() => scale.value > 1.02);

const imgSrc = computed(() => {
  const im = current.value;
  if (!im) return '';
  return hiResFailed.value && im.thumb ? im.thumb : im.url;
});

const imgStyle = computed(() => ({
  transform: `translate(${tx.value}px, ${ty.value}px) scale(${scale.value})`,
}));

// ---------- 导航 ----------

function go(i: number) {
  if (i < 0 || i >= props.images.length || i === props.index) return;
  emit('update:index', i);
}

const next = () => go(props.index + 1);
const prev = () => go(props.index - 1);

watch(
  () => props.index,
  () => {
    scale.value = 1;
    tx.value = 0;
    ty.value = 0;
    hiResFailed.value = false;
    loading.value = true;
    preload();
  },
);

function preload() {
  [props.index - 1, props.index + 1].forEach((i) => {
    const im = props.images[i];
    if (!im) return;
    const img = new Image();
    img.src = im.url;
  });
}

// ---------- 缩放 / 平移 ----------

function clampScale(s: number): number {
  return Math.min(10, Math.max(0.15, s));
}

/** 以 (cx, cy) 为不动点缩放 */
function zoomAt(factor: number, cx: number, cy: number) {
  const rect = rootEl.value?.getBoundingClientRect();
  if (!rect) return;
  const ns = clampScale(scale.value * factor);
  if (ns === scale.value) return;
  const px = cx - rect.width / 2;
  const py = cy - rect.height / 2;
  const ratio = ns / scale.value;
  tx.value = px - (px - tx.value) * ratio;
  ty.value = py - (py - ty.value) * ratio;
  scale.value = ns;
  if (!zoomed.value && ns <= 1.02) {
    scale.value = 1;
    tx.value = 0;
    ty.value = 0;
  }
}

function zoomBy(factor: number) {
  const rect = rootEl.value?.getBoundingClientRect();
  zoomAt(factor, rect ? rect.left + rect.width / 2 : 0, rect ? rect.top + rect.height / 2 : 0);
}

function resetZoom() {
  scale.value = 1;
  tx.value = 0;
  ty.value = 0;
}

function onWheel(e: WheelEvent) {
  e.preventDefault();
  const factor = Math.pow(1.0016, -e.deltaY);
  zoomAt(factor, e.clientX, e.clientY);
}

const dragState = {
  active: false,
  moved: false,
  lastX: 0,
  lastY: 0,
  downX: 0,
  downY: 0,
};

function onPointerDown(e: PointerEvent) {
  if (e.button !== 0) return;
  dragState.active = true;
  dragState.moved = false;
  dragState.lastX = dragState.downX = e.clientX;
  dragState.lastY = dragState.downY = e.clientY;
  // 仅在放大平移时捕获指针；无条件捕获会把后续 click 重定向到容器，
  // 导致点击图片也被判定为「点击空白」而关闭查看器
  if (zoomed.value) rootEl.value?.setPointerCapture(e.pointerId);
}

function onPointerMove(e: PointerEvent) {
  if (!dragState.active) return;
  const dx = e.clientX - dragState.lastX;
  const dy = e.clientY - dragState.lastY;
  dragState.lastX = e.clientX;
  dragState.lastY = e.clientY;
  if (
    Math.abs(e.clientX - dragState.downX) > 4 ||
    Math.abs(e.clientY - dragState.downY) > 4
  ) {
    dragState.moved = true;
  }
  if (zoomed.value) {
    tx.value += dx;
    ty.value += dy;
  }
}

function onPointerUp(e: PointerEvent) {
  if (!dragState.active) return;
  dragState.active = false;
  if (dragState.moved && !zoomed.value) {
    // 适应比例下横向滑动切图
    const dx = e.clientX - dragState.downX;
    const dy = e.clientY - dragState.downY;
    if (Math.abs(dx) > 60 && Math.abs(dy) < 50) {
      dx < 0 ? next() : prev();
    }
  }
}

function onDblClick(e: MouseEvent) {
  if (zoomed.value) {
    resetZoom();
  } else {
    zoomAt(2.5, e.clientX, e.clientY);
  }
}

function onClick(e: MouseEvent) {
  // 点空白处关闭（拖动/点击在图片上不关闭）
  if (dragState.moved) return;
  if (e.target === rootEl.value) emit('close');
}

// ---------- 键盘 ----------

function onKey(e: KeyboardEvent) {
  switch (e.key) {
    case 'Escape':
      emit('close');
      break;
    case 'ArrowLeft':
      prev();
      break;
    case 'ArrowRight':
      next();
      break;
    case '+':
    case '=':
      zoomBy(1.3);
      break;
    case '-':
      zoomBy(0.75);
      break;
    case '0':
      resetZoom();
      break;
    case 't':
    case 'T':
      thumbsOn.value = !thumbsOn.value;
      break;
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKey, true);
  loading.value = true;
  preload();
});

onUnmounted(() => {
  window.removeEventListener('keydown', onKey, true);
});

function onImgLoad() {
  loading.value = false;
}

function onImgError() {
  loading.value = false;
  if (!hiResFailed.value) hiResFailed.value = true;
}

// ---------- 下载 / 新标签打开 ----------

async function download() {
  if (!current.value) return;
  const url = current.value.url;
  const filename = `wxr-img-${props.index + 1}.${extFromUrl(url)}`;
  try {
    const res = await browser.runtime.sendMessage({
      type: 'wxr-download',
      url,
      filename,
    }) as { ok?: boolean } | undefined;
    if (!res?.ok) window.open(url, '_blank');
  } catch {
    window.open(url, '_blank');
  }
}

function openInTab() {
  if (current.value) window.open(current.value.url, '_blank');
}
</script>

<template>
  <div
    ref="rootEl"
    class="wxr-viewer"
    :class="{ zoomed }"
    @wheel="onWheel"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
    @dblclick="onDblClick"
    @click="onClick"
  >
    <img
      v-if="current"
      ref="imgEl"
      class="wxr-vimg"
      :src="imgSrc"
      :style="imgStyle"
      @load="onImgLoad"
      @error="onImgError"
    />
    <div v-if="loading && current" class="wxr-vloading" />

    <div class="wxr-vtop">
      <span class="wxr-vcount">{{ index + 1 }} / {{ images.length }}</span>
      <div class="wxr-vactions">
        <button class="wxr-vbtn" title="放大" @click="zoomBy(1.3)">＋</button>
        <button class="wxr-vbtn" title="缩小" @click="zoomBy(0.75)">－</button>
        <button class="wxr-vbtn" title="适应屏幕 (0)" @click="resetZoom">适应</button>
        <button
          class="wxr-vbtn"
          :class="{ on: thumbsOn }"
          title="缩略图 (T)"
          @click="thumbsOn = !thumbsOn"
        >
          缩略图
        </button>
        <button class="wxr-vbtn" title="下载原图" @click="download">下载</button>
        <button class="wxr-vbtn" title="新标签打开" @click="openInTab">↗</button>
        <button class="wxr-vbtn" title="关闭 (Esc)" @click="$emit('close')">✕</button>
      </div>
    </div>

    <button v-if="index > 0" class="wxr-vnav prev" title="上一张 (←)" @click.stop="prev">‹</button>
    <button v-if="index < images.length - 1" class="wxr-vnav next" title="下一张 (→)" @click.stop="next">›</button>

    <div v-if="thumbsOn && images.length > 1" class="wxr-vthumbs">
      <img
        v-for="(im, i) in images"
        :key="i"
        :src="im.thumb || im.url"
        :class="{ active: i === index }"
        loading="lazy"
        alt=""
        @click.stop="go(i)"
      />
    </div>
  </div>
</template>
