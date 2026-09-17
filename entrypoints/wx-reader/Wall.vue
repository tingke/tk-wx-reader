<script setup lang="ts">
import type { PageImage } from '@/utils/images';

defineProps<{
  images: PageImage[];
}>();

defineEmits<{
  pick: [index: number];
  close: [];
}>();
</script>

<template>
  <div class="wxr-wall">
    <header>
      <span>图片墙（{{ images.length }}）</span>
      <button class="wxr-close" title="关闭" @click="$emit('close')">
        <svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 2l8 8M10 2l-8 8" /></svg>
      </button>
    </header>
    <div class="wxr-wall-grid">
      <figure
        v-for="(im, i) in images"
        :key="i"
        @click="$emit('pick', i)"
      >
        <img :src="im.thumb || im.url" loading="lazy" alt="" />
        <figcaption>{{ i + 1 }}</figcaption>
      </figure>
    </div>
  </div>
</template>
