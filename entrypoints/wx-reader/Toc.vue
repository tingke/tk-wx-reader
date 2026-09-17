<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import type { TocItem } from '@/utils/toc';

const props = defineProps<{
  items: TocItem[];
  activeId: string;
}>();

defineEmits<{
  jump: [id: string];
  close: [];
}>();

const navEl = ref<HTMLElement | null>(null);

watch(
  () => props.activeId,
  async (id) => {
    if (!id) return;
    await nextTick();
    navEl.value
      ?.querySelector('.wxr-toc-item.active')
      ?.scrollIntoView({ block: 'nearest' });
  },
);
</script>

<template>
  <aside class="wxr-toc">
    <header>
      <span>目录</span>
      <button class="wxr-close" title="关闭目录" @click="$emit('close')">
        <svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 2l8 8M10 2l-8 8" /></svg>
      </button>
    </header>
    <nav ref="navEl">
      <div
        v-for="it in items"
        :key="it.id"
        class="wxr-toc-item"
        :class="[`lv${it.level}`, { active: it.id === activeId }]"
        :title="it.text"
        @click="$emit('jump', it.id)"
      >
        {{ it.text }}
      </div>
      <div v-if="!items.length" class="wxr-toc-empty">
        未识别到目录结构
      </div>
    </nav>
  </aside>
</template>
