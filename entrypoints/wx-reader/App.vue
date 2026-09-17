<script setup lang="ts">
import { inject, onMounted, onUnmounted, ref, watch } from 'vue';
import Toc from './Toc.vue';
import Wall from './Wall.vue';
import Viewer from './Viewer.vue';
import {
  DEFAULT_PREFS,
  loadPrefs,
  savePrefs,
  THEME_LABELS,
  type Prefs,
} from '@/utils/prefs';
import { applyPageStyle } from '@/utils/theme';
import {
  collectPageImages,
  toHiRes,
  type PageImage,
} from '@/utils/images';
import { extractToc, type TocItem } from '@/utils/toc';

const pageKind = inject<'article' | 'gallery'>('pageKind', 'article');

const prefs = ref<Prefs>({ ...DEFAULT_PREFS });
const panelOpen = ref(false);
const tocOpen = ref(false);
const wallOpen = ref(false);
const toc = ref<TocItem[]>([]);
const activeId = ref('');
const gallery = ref<PageImage[]>([]);
const viewerOpen = ref(false);
const viewerIndex = ref(0);

let spy: IntersectionObserver | null = null;

// ---------- 初始化 ----------

onMounted(async () => {
  prefs.value = await loadPrefs();
  applyPageStyle(prefs.value);

  if (pageKind === 'article') {
    const root = document.querySelector('#js_content');
    toc.value = extractToc(root as HTMLElement | null);
    setupSpy();
  }

  document.addEventListener('click', onDocClick, true);
});

onUnmounted(() => {
  document.removeEventListener('click', onDocClick, true);
  spy?.disconnect();
});

// ---------- 排版/主题生效 ----------

watch(
  prefs,
  (p) => {
    applyPageStyle(p);
    savePrefs(p);
  },
  { deep: true },
);

function resetPrefs() {
  prefs.value = { ...DEFAULT_PREFS, fabY: prefs.value.fabY };
}

/** 字号/行距开关：开启时给一个舒适的默认值，关闭时回到跟随原文 */
function onFontToggle(e: Event) {
  const on = (e.target as HTMLInputElement).checked;
  prefs.value.fontSize = on ? 17 : 0;
}

function onLineToggle(e: Event) {
  const on = (e.target as HTMLInputElement).checked;
  prefs.value.lineHeight = on ? 1.75 : 0;
}

// ---------- 目录滚动高亮 ----------

function setupSpy() {
  spy?.disconnect();
  if (!toc.value.length) return;
  const els = toc.value
    .map((i) =>
      document.querySelector<HTMLElement>(`[data-wxr-anchor="${i.id}"]`),
    )
    .filter((el): el is HTMLElement => !!el);
  spy = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          activeId.value =
            (e.target as HTMLElement).dataset.wxrAnchor ?? activeId.value;
        }
      }
      if (window.scrollY < 80) activeId.value = toc.value[0]?.id ?? '';
    },
    { rootMargin: '-15% 0px -68% 0px', threshold: 0 },
  );
  els.forEach((el) => spy?.observe(el));
}

function jumpTo(id: string) {
  const el = document.querySelector(`[data-wxr-anchor="${id}"]`);
  el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  activeId.value = id;
}

// ---------- 图片：点击接管 + 画廊 ----------

function refreshGallery(): PageImage[] {
  gallery.value = collectPageImages();
  return gallery.value;
}

function onDocClick(e: MouseEvent) {
  if (viewerOpen.value || wallOpen.value) return;
  const target = e.target as HTMLElement | null;
  const img = target?.closest?.('img') as HTMLImageElement | null;
  if (!img) return;
  // 只接管正文 / 贴图区域内的图片
  if (!img.closest('#js_content, #img_list, .share_media')) return;
  e.preventDefault();
  e.stopPropagation();
  openViewerAt(img);
}

function openViewerAt(img: HTMLImageElement) {
  const list = refreshGallery();
  const src = toHiRes(
    img.getAttribute('data-src') || img.currentSrc || img.src || '',
  );
  let idx = list.findIndex(
    (i) => i.url === src || (i.thumb ?? i.url) === src,
  );
  if (idx === -1) {
    list.push({ url: src, thumb: img.currentSrc || img.src });
    idx = list.length - 1;
  }
  viewerIndex.value = idx;
  viewerOpen.value = true;
}

function openWall() {
  refreshGallery();
  wallOpen.value = true;
  panelOpen.value = false;
}

function pickFromWall(i: number) {
  wallOpen.value = false;
  viewerIndex.value = i;
  viewerOpen.value = true;
}

// ---------- 查看器打开时锁定页面滚动 ----------

watch([viewerOpen, wallOpen], ([v, w]) => {
  document.documentElement.style.overflow = v || w ? 'hidden' : '';
});

// ---------- 悬浮球拖拽 ----------

const fabEl = ref<HTMLElement | null>(null);
const drag = { active: false, startY: 0, startFabY: 0, moved: false };

function onFabDown(e: PointerEvent) {
  drag.active = true;
  drag.moved = false;
  drag.startY = e.clientY;
  drag.startFabY = prefs.value.fabY;
  fabEl.value?.setPointerCapture(e.pointerId);
}

function onFabMove(e: PointerEvent) {
  if (!drag.active) return;
  const dy = drag.startY - e.clientY;
  if (Math.abs(dy) > 4) drag.moved = true;
  if (drag.moved) {
    const max = window.innerHeight - 80;
    prefs.value.fabY = Math.min(max, Math.max(16, drag.startFabY + dy));
  }
}

function onFabUp() {
  if (!drag.active) return;
  drag.active = false;
  if (drag.moved) {
    savePrefs(prefs.value);
  } else {
    panelOpen.value = !panelOpen.value;
  }
}
</script>

<template>
  <div class="wxr-root">
    <!-- 悬浮球 -->
    <button
      ref="fabEl"
      class="wxr-fab"
      :style="{ bottom: `${prefs.fabY}px` }"
      title="WXReader · 公众号阅读增强"
      @pointerdown="onFabDown"
      @pointermove="onFabMove"
      @pointerup="onFabUp"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="#c084fc" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        <path d="M9 7h7M9 11h5" />
      </svg>
    </button>

    <!-- 设置面板 -->
    <div
      v-if="panelOpen"
      class="wxr-panel"
      :style="{ bottom: `${prefs.fabY + 54}px` }"
    >
      <div class="wxr-panel-title">
        <span class="wxr-logo">WXReader</span>
        <button class="wxr-close" title="收起" @click="panelOpen = false">
          <svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 2l8 8M10 2l-8 8" /></svg>
        </button>
      </div>

      <template v-if="pageKind === 'article'">
        <div class="wxr-row">
          <div class="wxr-row-label">
            <span><input :checked="prefs.fontSize > 0" type="checkbox" @change="onFontToggle" /> 字号</span>
            <span class="wxr-value" :class="{ off: prefs.fontSize === 0 }">
              {{ prefs.fontSize > 0 ? `${prefs.fontSize}px` : '跟随原文' }}
            </span>
          </div>
          <input
            v-model.number="prefs.fontSize"
            type="range"
            min="14"
            max="24"
            step="1"
            :disabled="prefs.fontSize === 0"
          />
        </div>

        <div class="wxr-row">
          <div class="wxr-row-label">
            <span><input :checked="prefs.lineHeight > 0" type="checkbox" @change="onLineToggle" /> 行距</span>
            <span class="wxr-value" :class="{ off: prefs.lineHeight === 0 }">
              {{ prefs.lineHeight > 0 ? prefs.lineHeight.toFixed(2) : '跟随原文' }}
            </span>
          </div>
          <input
            v-model.number="prefs.lineHeight"
            type="range"
            min="1.4"
            max="2.6"
            step="0.05"
            :disabled="prefs.lineHeight === 0"
          />
        </div>
      </template>

      <div class="wxr-row">
        <div class="wxr-row-label"><span>主题</span></div>
        <div class="wxr-chips">
          <button
            v-for="t in THEME_LABELS"
            :key="t.key"
            class="wxr-chip"
            :class="{ active: prefs.theme === t.key }"
            @click="prefs.theme = t.key"
          >
            {{ t.label }}
          </button>
        </div>
      </div>

      <div class="wxr-actions">
        <button
          v-if="pageKind === 'article'"
          class="wxr-btn"
          @click="tocOpen = !tocOpen; panelOpen = false"
        >
          目录
        </button>
        <button class="wxr-btn" @click="openWall">图片墙</button>
        <button class="wxr-btn" title="恢复默认排版与主题" @click="resetPrefs">重置</button>
      </div>
    </div>

    <!-- 目录侧栏 -->
    <Toc
      v-if="tocOpen"
      :items="toc"
      :active-id="activeId"
      @jump="jumpTo"
      @close="tocOpen = false"
    />

    <!-- 图片墙 -->
    <Wall
      v-if="wallOpen"
      :images="gallery"
      @pick="pickFromWall"
      @close="wallOpen = false"
    />

    <!-- 图片查看器 -->
    <Viewer
      v-if="viewerOpen"
      :images="gallery"
      :index="viewerIndex"
      :show-thumbs="prefs.showThumbs"
      @close="viewerOpen = false"
      @update:index="viewerIndex = $event"
    />
  </div>
</template>
